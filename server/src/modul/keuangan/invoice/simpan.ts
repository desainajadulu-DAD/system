import type { Kysely, Transaction } from "kysely";
import type { Basisdata, JenisInvoiceDb } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaPermintaanBuatInvoice,
  skemaPermintaanTerbitInvoice,
  skemaPermintaanVoidInvoice,
  type Invoice,
} from "@/kontrak/invoice/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import { alokasikanPesanan, kunciPesananPenawaran } from "@/modul/keuangan/pembayaran/alokasi";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { pastikanDisetujui } from "@/modul/persetujuan/periksa";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { bacaInvoice, invoiceTidakDitemukan, PESAN_REKENING_KOSONG, POLA_UUID } from "./baca";

/**
 * Tulis invoice (TASK-035; BYR-01, BYR-02, BYR-03, BYR-12; keputusan N58).
 *
 * - Draf dibuat dari satu termin versi penawaran yang disetujui; nominal dan rincian disalin, tidak diketik staf.
 * - Terbit: nomor `INV` diambil dari `penghitung_dokumen` di transaksi yang sama (R13) dan rekening resmi disalin.
 *   Rekening kosong berarti tidak bisa terbit (G1). Baris invoice dikunci `FOR UPDATE` dan diperiksa `versiData`.
 * - Void: draf langsung; invoice terbit oleh Owner langsung, peran lain lewat permintaan persetujuan `VOID` yang
 *   harus disetujui dulu (BYR-02). Pemicu basis data memeriksa ulang persetujuannya.
 * - Setiap perubahan memakai kunci idempotensi dan dicatat di jejak audit di transaksi yang sama.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface PelakuInvoice {
  id: string;
  nama?: string;
  peran: string;
}

export interface OpsiInvoice {
  sekarang?: Date;
  perangkat?: string | null;
}

type Respons = { invoice: Invoice };

const tanggalLewat = (jatuhTempo: string | null | undefined, sekarang: Date): boolean =>
  jatuhTempo !== null && jatuhTempo !== undefined && jatuhTempo < tanggalWib(sekarang);

function periksaJatuhTempo(jatuhTempo: string | null | undefined, sekarang: Date): void {
  if (tanggalLewat(jatuhTempo, sekarang)) throw buatGalat("VALIDASI_GAGAL", "Batas waktu bayar tidak boleh sebelum hari ini.");
}

// ---------------------------------------------------------------------------------------------
// Draf dari termin penawaran
// ---------------------------------------------------------------------------------------------

interface IsiDraf {
  penawaranId: string;
  terminUrutan: number;
  jatuhTempo: string | null;
  catatan: string | null;
  pelakuId: string | null;
  sekarang: Date;
}

function jenisTermin(urutan: number, terakhir: number): JenisInvoiceDb {
  if (urutan === 1) return "DP";
  return urutan === terakhir ? "PELUNASAN" : "TERMIN";
}

const persen = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

/** Tulis draf invoice; mengembalikan id dan nominalnya. Versi penawaran dikunci agar termin tidak dibuatkan dua kali. */
async function tulisDraf(trx: Trx, isi: IsiDraf): Promise<{ id: string; nomorPenawaran: string; nominalRp: number; jenis: JenisInvoiceDb }> {
  const v = await trx
    .selectFrom("versi_penawaran as v")
    .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
    .innerJoin("pelanggan as pl", "pl.id", "p.pelanggan_id")
    .select(["v.id", "v.nomor_versi", "v.total_rp", "v.ketentuan_pembatalan", "p.id as penawaran_id", "p.nomor", "p.pelanggan_id"])
    .select(["pl.nama", "pl.whatsapp"])
    .where("v.penawaran_id", "=", isi.penawaranId)
    .where("v.status", "=", "DISETUJUI")
    .forUpdate("v")
    .executeTakeFirst();
  if (v === undefined) throw buatGalat("PENAWARAN_BELUM_DISETUJUI", "Invoice hanya bisa dibuat dari penawaran yang sudah disetujui pelanggan.");
  const termin = await trx
    .selectFrom("termin_penawaran")
    .select(["id", "urutan", "nama", "persen_bp", "nominal_rp"])
    .where("versi_penawaran_id", "=", v.id)
    .orderBy("urutan")
    .execute();
  const t = termin.find((x) => x.urutan === isi.terminUrutan);
  if (t === undefined) throw buatGalat("VALIDASI_GAGAL", `Termin ${String(isi.terminUrutan)} tidak ada di penawaran ${v.nomor}.`);
  const nominalRp = Number(t.nominal_rp);
  if (nominalRp < 1) throw buatGalat("VALIDASI_GAGAL", `Nominal termin ${String(t.urutan)} nol, jadi tidak perlu invoice.`);
  const aktif = await trx
    .selectFrom("invoice")
    .select("nomor")
    .where("termin_penawaran_id", "=", t.id)
    .where("status", "<>", "VOID")
    .executeTakeFirst();
  if (aktif !== undefined) {
    throw buatGalat("INVOICE_SUDAH_ADA", `Termin ${String(t.urutan)} sudah punya invoice ${aktif.nomor ?? "draf"}. Buka invoice yang ada.`);
  }
  const jenis = jenisTermin(t.urutan, termin.at(-1)?.urutan ?? t.urutan);
  const sebelumnyaRp = termin.filter((x) => x.urutan < t.urutan).reduce((n, x) => n + Number(x.nominal_rp), 0);
  const { id } = await trx
    .insertInto("invoice")
    .values({
      jenis,
      penawaran_id: v.penawaran_id,
      versi_penawaran_id: v.id,
      termin_penawaran_id: t.id,
      pelanggan_id: v.pelanggan_id,
      nama_pelanggan: v.nama,
      whatsapp_pelanggan: v.whatsapp,
      termin_urutan: t.urutan,
      termin_nama: t.nama,
      termin_persen_bp: t.persen_bp,
      nominal_rp: nominalRp,
      total_pekerjaan_rp: Number(v.total_rp),
      termin_sebelumnya_rp: sebelumnyaRp,
      ketentuan_pembatalan: jenis === "DP" ? v.ketentuan_pembatalan : null,
      jatuh_tempo: isi.jatuhTempo,
      catatan: isi.catatan,
      dibuat_pada: isi.sekarang,
      diubah_pada: isi.sekarang,
      dibuat_oleh: isi.pelakuId,
      diubah_oleh: isi.pelakuId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  await trx
    .insertInto("item_invoice")
    .values({
      invoice_id: id,
      urutan: 1,
      deskripsi: `Termin ${String(t.urutan)} - ${t.nama} ${persen(t.persen_bp)} dari penawaran ${v.nomor} versi ${String(v.nomor_versi)}`,
      nominal_rp: nominalRp,
      dibuat_pada: isi.sekarang,
      dibuat_oleh: isi.pelakuId,
    })
    .execute();
  await catatAudit(trx, {
    pelakuId: isi.pelakuId,
    tindakan: "INVOICE_DIBUAT",
    jenisObjek: "INVOICE",
    objekId: id,
    dataSesudah: { penawaran: v.nomor, versi: v.nomor_versi, termin: t.urutan, jenis, nominalRp, jatuhTempo: isi.jatuhTempo },
  });
  return { id, nomorPenawaran: v.nomor, nominalRp, jenis };
}

// ---------------------------------------------------------------------------------------------
// Terbit
// ---------------------------------------------------------------------------------------------

async function kunciInvoice(trx: Trx, id: string, versiData: number | null) {
  if (!POLA_UUID.test(id)) throw invoiceTidakDitemukan();
  const inv = await trx
    .selectFrom("invoice")
    .select(["id", "nomor", "status", "versi", "jenis", "nominal_rp", "void_persetujuan_id", "void_alasan"])
    .where("id", "=", id)
    .forUpdate()
    .executeTakeFirst();
  if (inv === undefined) throw invoiceTidakDitemukan();
  if (versiData !== null && inv.versi !== versiData) throw buatGalat("INVOICE_SUDAH_DIUBAH");
  return inv;
}

/** Terbitkan draf yang sudah dikunci. `pelakuId` kosong bila diterbitkan sistem (invoice DP otomatis). */
async function terbitkanTerkunci(
  trx: Trx,
  inv: { id: string; versi: number; jenis: string; nominal_rp: string },
  pelakuId: string | null,
  jatuhTempo: string | null | undefined,
  opsi: { sekarang: Date; perangkat: string | null },
): Promise<string> {
  const rekening = await ambilPengaturan(trx, "rekening_resmi", opsi.sekarang);
  if (rekening === null) throw buatGalat("INVOICE_TIDAK_BISA_TERBIT", PESAN_REKENING_KOSONG);
  const nomor = await ambilNomorDokumen(trx, "INV", opsi.sekarang);
  await trx
    .updateTable("invoice")
    .set({
      status: "TERBIT",
      nomor,
      rekening_resmi: rekening,
      terbit_pada: opsi.sekarang,
      terbit_oleh: pelakuId,
      ...(jatuhTempo === undefined ? {} : { jatuh_tempo: jatuhTempo }),
      diubah_pada: opsi.sekarang,
      diubah_oleh: pelakuId,
      versi: inv.versi + 1,
    })
    .where("id", "=", inv.id)
    .execute();
  await catatAudit(trx, {
    pelakuId,
    tindakan: "INVOICE_DITERBITKAN",
    jenisObjek: "INVOICE",
    objekId: inv.id,
    dataSebelum: { status: "DRAF" },
    dataSesudah: { nomor, jenis: inv.jenis, nominalRp: Number(inv.nominal_rp), otomatis: pelakuId === null },
    perangkat: opsi.perangkat,
  });
  return nomor;
}

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

/** POST /api/v1/penawaran/{id}/invoice. */
export async function buatInvoice(db: Db, pelaku: PelakuInvoice, penawaranId: string, isiMentah: unknown, opsi: OpsiInvoice = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanBuatInvoice, isiMentah);
  if (!POLA_UUID.test(penawaranId)) throw buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");
  const sekarang = opsi.sekarang ?? new Date();
  periksaJatuhTempo(isi.jatuhTempo, sekarang);
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `buatInvoice ${penawaranId}`, isi }, async () => {
      const ada = await trx.selectFrom("penawaran").select("id").where("id", "=", penawaranId).executeTakeFirst();
      if (ada === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");
      const { id } = await tulisDraf(trx, {
        penawaranId,
        terminUrutan: isi.terminUrutan,
        jatuhTempo: isi.jatuhTempo,
        catatan: isi.catatan,
        pelakuId: pelaku.id,
        sekarang,
      });
      return bacaInvoice(trx, id, sekarang);
    }),
  );
}

/** POST /api/v1/invoice/{id}/terbit. */
export async function terbitkanInvoice(db: Db, pelaku: PelakuInvoice, id: string, isiMentah: unknown, opsi: OpsiInvoice = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanTerbitInvoice, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  periksaJatuhTempo(isi.jatuhTempo, sekarang);
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `terbitkanInvoice ${id}`, isi }, async () => {
      // Pesanan dikunci sebelum invoice, sama dengan urutan pencatatan pembayaran (TASK-036), agar tidak saling mengunci.
      const asal = POLA_UUID.test(id) ? await trx.selectFrom("invoice").select("penawaran_id").where("id", "=", id).executeTakeFirst() : undefined;
      const pesananId = asal === undefined ? null : await kunciPesananPenawaran(trx, asal.penawaran_id);
      const inv = await kunciInvoice(trx, id, isi.versiData);
      if (inv.status !== "DRAF") {
        throw buatGalat(
          "INVOICE_TERKUNCI",
          inv.nomor === null ? "Invoice ini sudah dibatalkan." : `Invoice ${inv.nomor} sudah terbit; nomornya tidak bisa diambil ulang.`,
        );
      }
      await terbitkanTerkunci(trx, inv, pelaku.id, isi.jatuhTempo, { sekarang, perangkat: opsi.perangkat ?? null });
      // Pembayaran pesanan yang belum tertampung langsung menutup invoice yang baru terbit (BYR-06).
      if (pesananId !== null) await alokasikanPesanan(trx, pesananId, pelaku.id, sekarang);
      return bacaInvoice(trx, id, sekarang);
    }),
  );
}

/** POST /api/v1/invoice/{id}/void. */
export async function voidInvoice(db: Db, pelaku: PelakuInvoice, id: string, isiMentah: unknown, opsi: OpsiInvoice = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanVoidInvoice, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const perangkat = opsi.perangkat ?? null;
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `voidInvoice ${id}`, isi }, async () => {
      const inv = await kunciInvoice(trx, id, isi.versiData);
      if (inv.status !== "DRAF" && inv.status !== "TERBIT") {
        throw buatGalat(
          "INVOICE_TERKUNCI",
          inv.status === "VOID"
            ? "Invoice ini sudah dibatalkan."
            : "Invoice yang sudah ada pembayarannya tidak bisa di-void. Koreksi lewat refund atau nota kredit.",
        );
      }

      const batalkan = async (dasar: "DRAF" | "OWNER" | "PERSETUJUAN", alasan: string) => {
        await trx
          .updateTable("invoice")
          .set({
            status: "VOID",
            void_alasan: alasan,
            void_dasar: dasar,
            void_pada: sekarang,
            void_oleh: pelaku.id,
            diubah_pada: sekarang,
            diubah_oleh: pelaku.id,
            versi: inv.versi + 1,
          })
          .where("id", "=", inv.id)
          .execute();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "INVOICE_DIBATALKAN",
          jenisObjek: "INVOICE",
          objekId: inv.id,
          dataSebelum: { status: inv.status, nomor: inv.nomor },
          dataSesudah: { status: "VOID", dasar, persetujuanId: dasar === "PERSETUJUAN" ? inv.void_persetujuan_id : null },
          alasan,
          perangkat,
        });
        return bacaInvoice(trx, id, sekarang);
      };

      if (inv.status === "DRAF") return batalkan("DRAF", isi.alasan);

      // Invoice terbit: periksa permintaan persetujuan void yang sudah ada.
      const nomor = inv.nomor ?? "";
      if (inv.void_persetujuan_id !== null) {
        const p = await trx.selectFrom("persetujuan").select(["nomor", "status"]).where("id", "=", inv.void_persetujuan_id).executeTakeFirstOrThrow();
        if (p.status === "MENUNGGU") {
          throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI", `Permintaan ${p.nomor} masih menunggu persetujuan. Putuskan di antrean persetujuan.`);
        }
        if (p.status === "DISETUJUI") {
          await pastikanDisetujui(trx, inv.void_persetujuan_id, { jenis: "VOID", rujukan: { jenis: "INVOICE", id: inv.id } });
          return batalkan("PERSETUJUAN", inv.void_alasan ?? isi.alasan);
        }
      }
      if (pelaku.peran === "OWNER") return batalkan("OWNER", isi.alasan);

      const ajuan = await ajukanPersetujuan(
        trx,
        { id: pelaku.id, peran: pelaku.peran },
        {
          jenis: "VOID",
          ringkasan: `Void invoice ${nomor}`,
          nominalRp: Number(inv.nominal_rp),
          rujukan: { jenis: "INVOICE", id: inv.id, nomor },
          rincian: [
            { label: "Invoice", nilai: nomor },
            { label: "Nominal", nilai: `Rp${Number(inv.nominal_rp).toLocaleString("id-ID")}` },
            { label: "Alasan", nilai: isi.alasan },
          ],
          lampiran: [],
        },
        { sekarang },
      );
      if (!ajuan.perluPersetujuan) throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI");
      await trx
        .updateTable("invoice")
        .set({ void_alasan: isi.alasan, void_persetujuan_id: ajuan.id, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: inv.versi + 1 })
        .where("id", "=", inv.id)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "INVOICE_VOID_DIAJUKAN",
        jenisObjek: "INVOICE",
        objekId: inv.id,
        dataSesudah: { nomor, persetujuan: ajuan.nomor },
        alasan: isi.alasan,
        perangkat,
      });
      return bacaInvoice(trx, id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Invoice DP otomatis saat pelanggan menyetujui penawaran
// ---------------------------------------------------------------------------------------------

/**
 * Dipanggil di transaksi keputusan pelanggan (TASK-033) setelah versi menjadi `DISETUJUI`: invoice DP dari termin
 * pertama dibuat dan langsung diterbitkan bila rekening resmi sudah diatur. Bila belum, invoice tetap draf dengan
 * alasan "Rekening resmi belum diatur" sehingga staf melihatnya dan bisa menerbitkan setelah Owner mengisi rekening.
 * Termin pertama bernominal nol (penawaran gratis) tidak dibuatkan invoice.
 */
export async function buatInvoiceDpOtomatis(trx: Trx, penawaranId: string, sekarang: Date): Promise<{ id: string; nomor: string | null } | null> {
  const t = await trx
    .selectFrom("termin_penawaran as t")
    .innerJoin("versi_penawaran as v", "v.id", "t.versi_penawaran_id")
    .select("t.nominal_rp")
    .where("v.penawaran_id", "=", penawaranId)
    .where("v.status", "=", "DISETUJUI")
    .where("t.urutan", "=", 1)
    .executeTakeFirst();
  if (t === undefined || Number(t.nominal_rp) < 1) return null;
  const draf = await tulisDraf(trx, { penawaranId, terminUrutan: 1, jatuhTempo: null, catatan: null, pelakuId: null, sekarang });
  const rekening = await ambilPengaturan(trx, "rekening_resmi", sekarang);
  if (rekening === null) return { id: draf.id, nomor: null };
  const nomor = await terbitkanTerkunci(
    trx,
    { id: draf.id, versi: 1, jenis: draf.jenis, nominal_rp: String(draf.nominalRp) },
    null,
    undefined,
    { sekarang, perangkat: null },
  );
  const pesananId = await kunciPesananPenawaran(trx, penawaranId);
  if (pesananId !== null) await alokasikanPesanan(trx, pesananId, null, sekarang);
  return { id: draf.id, nomor };
}
