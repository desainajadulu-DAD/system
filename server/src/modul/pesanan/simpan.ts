import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import {
  skemaPermintaanBuatPesanan,
  skemaPermintaanTindakanPesanan,
  skemaPermintaanUbahCatatan,
  TINDAKAN_SAH,
  type DetailPesanan,
} from "@/kontrak/pesanan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { buatGalat, validasi } from "@/umum/galat";
import { bacaDetailPesanan, bacaHak, danaPesanan, namaJalur, POLA_UUID, pesananTidakDitemukan, type PelakuPesanan } from "./baca";
import { ATURAN_TINDAKAN, bolehPeran, butuhDp, statusGabungan, type JalurPekerjaan } from "./mesin-status";

/**
 * Tulis pesanan dua jalur (TASK-034; PSN-01 sampai PSN-04).
 *
 * Setiap perubahan: satu transaksi, kunci idempotensi (ketukan ganda aman), penguncian optimis lewat `versiData`,
 * riwayat status append-only, dan jejak audit di transaksi yang sama.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface OpsiPesanan {
  sekarang?: Date;
  perangkat?: string | null;
}

type Respons = { pesanan: DetailPesanan };

const PERAN_PENANGGUNG_JAWAB = ["OWNER", "MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"];
const penawaranTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");

// ---------------------------------------------------------------------------------------------
// Buat dari penawaran (PSN-01)
// ---------------------------------------------------------------------------------------------

async function pastikanPenanggungJawab(trx: Trx, id: string): Promise<void> {
  const ada = await trx
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select("g.id")
    .where("g.id", "=", id)
    .where("g.status", "=", "AKTIF")
    .where("r.kode", "in", PERAN_PENANGGUNG_JAWAB)
    .executeTakeFirst();
  if (ada === undefined) throw buatGalat("VALIDASI_GAGAL", "Penanggung jawab tidak ditemukan atau akunnya tidak aktif.");
}

async function bacaVersiDisetujui(trx: Trx, penawaranId: string) {
  const pw = await trx
    .selectFrom("penawaran as p")
    .innerJoin("pelanggan as pl", "pl.id", "p.pelanggan_id")
    .select(["p.id", "p.nomor", "p.pelanggan_id", "pl.nama", "pl.whatsapp"])
    .where("p.id", "=", penawaranId)
    .forUpdate("p")
    .executeTakeFirst();
  if (pw === undefined) throw penawaranTidakDitemukan();
  const versi = await trx
    .selectFrom("versi_penawaran")
    .select(["id", "nomor_versi", "total_rp", "diskon_rp"])
    .where("penawaran_id", "=", penawaranId)
    .where("status", "=", "DISETUJUI")
    .executeTakeFirst();
  if (versi === undefined) throw buatGalat("PENAWARAN_BELUM_DISETUJUI");
  const sudah = await trx.selectFrom("pesanan").select("nomor").where("penawaran_id", "=", penawaranId).executeTakeFirst();
  if (sudah !== undefined) throw buatGalat("PESANAN_SUDAH_ADA", `Penawaran ini sudah menjadi pesanan ${sudah.nomor}.`);
  const [item, biaya, termin] = await Promise.all([
    trx
      .selectFrom("item_penawaran as i")
      .leftJoin("varian_produk as vp", "vp.id", "i.varian_produk_id")
      .select(["i.id", "i.jalur", "i.deskripsi", "i.spesifikasi", "i.lebar_cm", "i.tinggi_cm", "i.jumlah", "i.satuan"])
      .select(["i.harga_satuan_rp", "i.subtotal_rp", "i.varian_produk_id", "i.kode_varian", "vp.produk_id"])
      .where("i.versi_penawaran_id", "=", versi.id)
      .orderBy("i.urutan")
      .execute(),
    trx.selectFrom("biaya_penawaran").select("nominal_rp").where("versi_penawaran_id", "=", versi.id).execute(),
    trx.selectFrom("termin_penawaran").select("nominal_rp").where("versi_penawaran_id", "=", versi.id).orderBy("urutan").limit(1).executeTakeFirst(),
  ]);
  return { pw, versi, item, biayaRp: biaya.reduce((t, b) => t + Number(b.nominal_rp), 0), dpSyaratRp: Number(termin?.nominal_rp ?? 0) };
}

export async function buatPesananDariPenawaran(
  db: Db,
  pelaku: PelakuPesanan,
  penawaranId: string,
  isiMentah: unknown,
  opsi: OpsiPesanan = {},
): Promise<Respons> {
  const isi = validasi(skemaPermintaanBuatPesanan, isiMentah);
  if (!POLA_UUID.test(penawaranId)) throw penawaranTidakDitemukan();
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `buatPesananDariPenawaran ${penawaranId}`, isi }, async () => {
      const { pw, versi, item, biayaRp, dpSyaratRp } = await bacaVersiDisetujui(trx, penawaranId);
      const penanggungJawabId = isi.penanggungJawabId ?? pelaku.id;
      await pastikanPenanggungJawab(trx, penanggungJawabId);
      const daftarJalur = [...new Set(item.map((i) => i.jalur))].sort() as JalurPekerjaan[];
      const jalur = daftarJalur.length > 1 ? "GABUNGAN" : daftarJalur[0];
      const nomor = await ambilNomorDokumen(trx, "PSN", sekarang);
      const catatan = isi.catatan === null || isi.catatan === "" ? null : isi.catatan;
      const p = await trx
        .insertInto("pesanan")
        .values({
          nomor,
          sumber: "PENAWARAN",
          status: "MENUNGGU_DP",
          pelanggan_id: pw.pelanggan_id,
          nama_pelanggan: pw.nama,
          whatsapp_pelanggan: pw.whatsapp,
          total_rp: Number(versi.total_rp),
          jalur,
          judul: isi.judul,
          penawaran_id: pw.id,
          versi_penawaran_id: versi.id,
          tenggat: isi.tenggat,
          penanggung_jawab_id: penanggungJawabId,
          catatan,
          biaya_tambahan_rp: biayaRp,
          diskon_rp: Number(versi.diskon_rp ?? 0),
          dp_syarat_rp: dpSyaratRp,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      const pekerjaan = await trx
        .insertInto("pekerjaan")
        .values(daftarJalur.map((j) => ({ pesanan_id: p.id, jalur: j, status: "MENUNGGU_DP", dibuat_pada: sekarang, diubah_pada: sekarang, dibuat_oleh: pelaku.id, diubah_oleh: pelaku.id })))
        .returning(["id", "jalur"])
        .execute();
      const idPekerjaan = new Map(pekerjaan.map((k) => [k.jalur, k.id]));
      await trx
        .insertInto("item_pesanan")
        .values(
          item.map((i, n) => ({
            pesanan_id: p.id,
            urutan: n + 1,
            pekerjaan_id: idPekerjaan.get(i.jalur) ?? null,
            item_penawaran_id: i.id,
            produk_id: i.produk_id,
            varian_produk_id: i.varian_produk_id,
            kode_varian: i.kode_varian,
            nama_produk: i.deskripsi,
            nama_varian: null,
            spesifikasi: i.spesifikasi,
            lebar_cm: i.lebar_cm,
            tinggi_cm: i.tinggi_cm,
            satuan: i.satuan,
            harga_satuan_rp: Number(i.harga_satuan_rp),
            jumlah: i.jumlah,
            subtotal_rp: Number(i.subtotal_rp),
            dibuat_pada: sekarang,
            dibuat_oleh: pelaku.id,
          })),
        )
        .execute();
      await trx
        .insertInto("riwayat_status_pesanan")
        .values({
          pesanan_id: p.id,
          ke_status: "MENUNGGU_DP",
          tindakan: "BUAT_PESANAN",
          catatan: `Dibuat dari penawaran ${pw.nomor} versi ${String(versi.nomor_versi)}.`,
          oleh: pelaku.id,
          pada: sekarang,
        })
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PESANAN_DIBUAT",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSesudah: {
          nomor,
          penawaran: pw.nomor,
          versiPenawaran: versi.nomor_versi,
          jalur,
          totalRp: Number(versi.total_rp),
          dpSyaratRp,
          tenggat: isi.tenggat,
          penanggungJawabId,
        },
        perangkat: opsi.perangkat ?? null,
      });
      return bacaDetailPesanan(trx, pelaku, p.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Tindakan (PSN-02, PSN-04)
// ---------------------------------------------------------------------------------------------

async function kunciPesanan(trx: Trx, id: string, versiData: number) {
  if (!POLA_UUID.test(id)) throw pesananTidakDitemukan();
  const p = await trx
    .selectFrom("pesanan")
    .select(["id", "nomor", "versi", "status", "total_rp", "dp_syarat_rp", "catatan"])
    .where("id", "=", id)
    .where("sumber", "=", "PENAWARAN")
    .forUpdate()
    .executeTakeFirst();
  if (p === undefined) throw pesananTidakDitemukan();
  if (p.versi !== versiData) throw buatGalat("PESANAN_SUDAH_DIUBAH");
  return p;
}

type BarisPekerjaan = { id: string; jalur: JalurPekerjaan; status: string };

/** Pekerjaan yang dipindahkan: pilihan pelaku, atau satu-satunya pekerjaan pesanan satu jalur. */
function pilihPekerjaan(semua: readonly BarisPekerjaan[], pekerjaanId: string | null): BarisPekerjaan {
  if (pekerjaanId === null) {
    if (semua.length !== 1) throw buatGalat("TRANSISI_TIDAK_SAH", "Pilih pekerjaan Cetak atau Proyek untuk tindakan ini.");
    return semua[0];
  }
  const k = semua.find((x) => x.id === pekerjaanId);
  if (k === undefined) throw buatGalat("VALIDASI_GAGAL", "Pekerjaan tidak ditemukan di pesanan ini.");
  return k;
}

export async function jalankanTindakanPesanan(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPesanan = {},
): Promise<Respons> {
  const isi = validasi(skemaPermintaanTindakanPesanan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const aturan = ATURAN_TINDAKAN[isi.kode];
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tindakanPesanan ${id}`, isi }, async () => {
      const p = await kunciPesanan(trx, id, isi.versiData);
      if (!bolehPeran(isi.kode, (await bacaHak(trx, pelaku.peran)).modulKelola)) throw buatGalat("AKSES_DITOLAK");
      const semua = await trx.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", p.id).orderBy("jalur").forUpdate().execute();
      // Tindakan tingkat pesanan diperiksa terhadap status pesanan; semuanya masih ditahan (N53).
      const target = aturan.tingkatPesanan ? null : pilihPekerjaan(semua, isi.pekerjaanId);
      const asal = (target?.status ?? p.status) as StatusPesanan;
      if (!TINDAKAN_SAH[isi.kode].includes(asal)) throw buatGalat("TRANSISI_TIDAK_SAH");
      if (isi.kode === "AJUKAN_PEMBATALAN") {
        throw buatGalat("TRANSISI_TIDAK_SAH", "Pembatalan diajukan lewat formulir pembatalan agar alasan dan biaya tercatat.");
      }
      if (aturan.ditahan !== null || target === null) throw buatGalat("TRANSISI_TIDAK_SAH", aturan.ditahan ?? undefined);
      if (aturan.butuhAlasan && isi.alasan === null) throw buatGalat("VALIDASI_GAGAL", "Tulis alasan minimal 5 huruf.");
      const dana = await danaPesanan(trx, p.id, Number(p.total_rp), Number(p.dp_syarat_rp ?? 0));
      const tujuan = aturan.tujuan(dana);
      if (butuhDp(tujuan) && !dana.dpTerverifikasi) throw buatGalat("DP_BELUM_TERVERIFIKASI");

      await trx
        .updateTable("pekerjaan")
        .set((eb) => ({ status: tujuan, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
        .where("id", "=", target.id)
        .execute();
      const catatan = aturan.butuhAlasan ? isi.alasan : null;
      await trx
        .insertInto("riwayat_status_pesanan")
        .values({ pesanan_id: p.id, pekerjaan_id: target.id, dari_status: asal, ke_status: tujuan, tindakan: isi.kode, catatan, oleh: pelaku.id, pada: sekarang })
        .execute();
      const statusBaru = statusGabungan(semua.map((k) => (k.id === target.id ? tujuan : (k.status as StatusPesanan))));
      await trx
        .updateTable("pesanan")
        .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
        .where("id", "=", p.id)
        .execute();
      if (semua.length > 1 && statusBaru !== p.status) {
        await trx
          .insertInto("riwayat_status_pesanan")
          .values({ pesanan_id: p.id, dari_status: p.status, ke_status: statusBaru, tindakan: isi.kode, oleh: pelaku.id, pada: sekarang })
          .execute();
      }
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PESANAN_TINDAKAN",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSebelum: { nomor: p.nomor, status: p.status, pekerjaan: { jalur: namaJalur(target.jalur), status: asal } },
        dataSesudah: { kode: isi.kode, status: statusBaru, pekerjaan: { jalur: namaJalur(target.jalur), status: tujuan } },
        alasan: catatan,
        perangkat: opsi.perangkat ?? null,
      });
      return bacaDetailPesanan(trx, pelaku, p.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Catatan internal
// ---------------------------------------------------------------------------------------------

export async function ubahCatatanPesanan(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPesanan = {},
): Promise<Respons> {
  const isi = validasi(skemaPermintaanUbahCatatan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ubahCatatanPesanan ${id}`, isi }, async () => {
      const p = await kunciPesanan(trx, id, isi.versiData);
      const catatan = isi.catatan === null || isi.catatan === "" ? null : isi.catatan;
      await trx
        .updateTable("pesanan")
        .set((eb) => ({ catatan, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
        .where("id", "=", p.id)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PESANAN_CATATAN_DIUBAH",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSebelum: { nomor: p.nomor, catatan: p.catatan },
        dataSesudah: { catatan },
        perangkat: opsi.perangkat ?? null,
      });
      return bacaDetailPesanan(trx, pelaku, p.id, sekarang);
    }),
  );
}
