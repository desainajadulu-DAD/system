import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  JUMLAH_BERKAS_PER_VERSI,
  skemaPermintaanSiapCetak,
  skemaPermintaanTindakanDesain,
  skemaPermintaanVersiDesain,
  TIPE_BERKAS_DESAIN,
  type DetailDesain,
} from "@/kontrak/desain/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { catatBerkas, hapusIsiYatim, periksaIsiBerkas, tulisIsi } from "@/modul/berkas/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { bacaHak, type PelakuPesanan } from "@/modul/pesanan/baca";
import { pindahkanPekerjaan, type BarisPekerjaan } from "@/modul/pesanan/pindah-pekerjaan";
import { alamatTautan, bacaKunciTautan, buatKodeTautan, dekripsiKode, enkripsiKode, hashKode } from "@/modul/tautan/kode";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { BUTIR_CEK_SIAP_CETAK, hitungRevisi, STATUS_PEKERJAAN_DESAIN } from "./aturan";
import { bacaBarisDesain, desainTidakDitemukan, detailDesain, type BarisDesain } from "./baca";

/**
 * Tindakan staf atas pekerjaan desain (TASK-051; kontrak `desain`; DSN-02, DSN-03, DSN-05; keputusan N63 dan N71).
 *
 * - Hak `DSN KELOLA` (Owner, Desainer); Manager dan Admin hanya melihat.
 * - Draf dua langkah: versi dibuka dengan jumlah berkas direncanakan, lalu berkas dikirim satu per satu; berkas sama
 *   (hash sama) di versi yang sama tidak berlipat. Kirim ke pelanggan terkunci sampai berkas lengkap.
 * - Kirim ke pelanggan memindahkan pekerjaan pesanan ke `MENUNGGU_PERSETUJUAN_DESAIN` dan membuat tautan desain bila
 *   belum ada. Persetujuan dan permintaan revisi hanya oleh pelanggan lewat tautan (N63 d).
 * - Revisi di atas jatah baru boleh dimulai setelah biaya tambahannya disetujui lewat perubahan order yang menaikkan
 *   jatah revisi pesanan (DSN-03, `REVISI_MELEBIHI_JATAH`).
 * - Cek siap cetak hanya Jalur Cetak; semua butir wajib dicentang, lalu desain final (DSN-05).
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;
type Respons = { desain: DetailDesain };

export interface OpsiDesain {
  sekarang?: Date;
  perangkat?: string | null;
}

async function kunciDesain(trx: Trx, pelaku: PelakuPesanan, id: string, versiData: number | null): Promise<BarisDesain> {
  const d = await bacaBarisDesain(trx, id, true);
  if (d === null) throw desainTidakDitemukan();
  if (!(await bacaHak(trx, pelaku.peran)).modulKelola.has("DSN")) throw buatGalat("AKSES_DITOLAK", "Peran Anda hanya boleh melihat desain.");
  if (!STATUS_PEKERJAAN_DESAIN.includes(d.status_pekerjaan)) {
    throw buatGalat("TRANSISI_TIDAK_SAH", "Pesanan ini sudah tidak di tahap desain, jadi desain hanya bisa dilihat.");
  }
  if (versiData !== null && d.versi !== versiData) throw buatGalat("DESAIN_SUDAH_DIUBAH");
  return d;
}

async function naikkanVersi(trx: Trx, d: BarisDesain, pelakuId: string, sekarang: Date, ubah: Partial<{ status: BarisDesain["status"]; desainer_id: string }> = {}) {
  await trx
    .updateTable("pekerjaan_desain")
    .set((eb) => ({ ...ubah, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", d.id)
    .execute();
}

async function versiTerbaru(trx: Trx, desainId: string) {
  return trx
    .selectFrom("versi_desain")
    .select(["id", "nomor", "status", "jumlah_berkas_direncanakan"])
    .where("desain_id", "=", desainId)
    .orderBy("nomor", "desc")
    .forUpdate()
    .executeTakeFirst();
}

async function jumlahBerkas(trx: Trx, versiId: string): Promise<number> {
  const { jumlah } = await trx
    .selectFrom("berkas_versi_desain")
    .select((eb) => eb.fn.countAll<string>().as("jumlah"))
    .where("versi_id", "=", versiId)
    .executeTakeFirstOrThrow();
  return Number(jumlah);
}

// ---------------------------------------------------------------------------------------------
// Versi draf (DSN-02)
// ---------------------------------------------------------------------------------------------

export async function buatVersiDesain(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiDesain = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanVersiDesain, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `versiDesain ${id}`, isi }, async () => {
      const d = await kunciDesain(trx, pelaku, id, isi.versiData);
      if (d.status !== "DIKERJAKAN") throw buatGalat("TRANSISI_TIDAK_SAH", "Versi baru hanya bisa dibuat saat desain sedang dikerjakan.");
      const terbaru = await versiTerbaru(trx, d.id);
      if (terbaru?.status === "DRAF") throw buatGalat("TRANSISI_TIDAK_SAH", `Versi ${String(terbaru.nomor)} belum dikirim. Lanjutkan unggah ke versi itu.`);
      const nomor = (terbaru?.nomor ?? 0) + 1;
      await trx
        .insertInto("versi_desain")
        .values({
          desain_id: d.id,
          nomor,
          catatan_desainer: isi.catatan,
          jumlah_berkas_direncanakan: isi.jumlahBerkasDirencanakan,
          dibuat_pada: sekarang,
          dibuat_oleh: pelaku.id,
        })
        .execute();
      // Desainer yang mengunggah draf pertama menjadi desainer pekerjaan ini bila belum ada.
      await naikkanVersi(trx, d, pelaku.id, sekarang, d.desainer_id === null && pelaku.peran === "DESAINER" ? { desainer_id: pelaku.id } : {});
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "DESAIN_VERSI_DIBUAT",
        jenisObjek: "PEKERJAAN_DESAIN",
        objekId: d.id,
        dataSesudah: { pesanan: d.nomor_pesanan, jalur: d.jalur, versi: nomor, jumlahBerkasDirencanakan: isi.jumlahBerkasDirencanakan },
        perangkat: opsi.perangkat ?? null,
      });
      return detailDesain(trx, pelaku, d.id, sekarang);
    }),
  );
}

export interface MasukanBerkasDesain {
  nama: string;
  isi: Uint8Array;
}

/** POST /api/v1/desain/{id}/versi/{nomor}/berkas: satu berkas draf; tidak menaikkan `versiData`. */
export async function unggahBerkasDesain(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  nomorVersi: string,
  m: MasukanBerkasDesain,
  opsi: OpsiDesain = {},
): Promise<Respons> {
  const sekarang = opsi.sekarang ?? new Date();
  const nomor = /^\d{1,4}$/.test(nomorVersi) ? Number(nomorVersi) : null;
  if (nomor === null) throw buatGalat("TIDAK_DITEMUKAN", "Versi desain tidak ditemukan.");
  const tipe = periksaIsiBerkas(m.nama, m.isi, { ukuranMaksimalByte: BATAS_TEKNIS_BYTE, jumlahMaksimal: JUMLAH_BERKAS_PER_VERSI, tipeDiizinkan: [...TIPE_BERKAS_DESAIN] });

  const periksa = async (trx: Trx) => {
    const d = await kunciDesain(trx, pelaku, id, null);
    const v = await trx
      .selectFrom("versi_desain")
      .select(["id", "status", "jumlah_berkas_direncanakan"])
      .where("desain_id", "=", d.id)
      .where("nomor", "=", nomor)
      .forUpdate()
      .executeTakeFirst();
    if (v === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Versi desain tidak ditemukan.");
    if (v.status !== "DRAF") throw buatGalat("TRANSISI_TIDAK_SAH", "Versi ini sudah dikirim ke pelanggan, jadi berkasnya tidak bisa ditambah.");
    return { d, v };
  };
  // Periksa dulu sebelum menulis ke disk agar versi yang tidak boleh diubah tidak meninggalkan berkas.
  await denganTransaksi(db, periksa);
  const tertulis = await tulisIsi(m.isi, sekarang);
  try {
    const { hasil, pakaiIsi } = await denganTransaksi(db, async (trx): Promise<{ hasil: Respons; pakaiIsi: boolean }> => {
      const { d, v } = await periksa(trx);
      const sama = await trx
        .selectFrom("berkas_versi_desain as bv")
        .innerJoin("berkas as b", "b.id", "bv.berkas_id")
        .select("b.id")
        .where("bv.versi_id", "=", v.id)
        .where("b.hash_sha256", "=", tertulis.hash)
        .executeTakeFirst();
      if (sama !== undefined) return { hasil: await detailDesain(trx, pelaku, d.id, sekarang), pakaiIsi: false };
      const ada = await jumlahBerkas(trx, v.id);
      if (ada >= v.jumlah_berkas_direncanakan) {
        throw buatGalat("TRANSISI_TIDAK_SAH", `Versi ini direncanakan ${String(v.jumlah_berkas_direncanakan)} berkas dan semuanya sudah terunggah.`);
      }
      const b = await catatBerkas(
        trx,
        { jenis: "DRAF_DESAIN", pesananId: d.pesanan_id, nama: m.nama, tipe, isi: m.isi, sekarang, pengunggah: { stafId: pelaku.id } },
        tertulis,
      );
      await trx.insertInto("berkas_versi_desain").values({ versi_id: v.id, berkas_id: b.id, urutan: ada + 1, dibuat_pada: sekarang, dibuat_oleh: pelaku.id }).execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "DESAIN_BERKAS_DIUNGGAH",
        jenisObjek: "PEKERJAAN_DESAIN",
        objekId: d.id,
        dataSesudah: { pesanan: d.nomor_pesanan, versi: nomor, berkasId: b.id, nama: m.nama, tipe, ukuranByte: m.isi.byteLength },
        perangkat: opsi.perangkat ?? null,
      });
      return { hasil: await detailDesain(trx, pelaku, d.id, sekarang), pakaiIsi: true };
    });
    if (!pakaiIsi) await hapusIsiYatim(tertulis.kunci);
    return hasil;
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------
// Tindakan: kirim ke pelanggan, mulai revisi
// ---------------------------------------------------------------------------------------------

async function semuaPekerjaan(trx: Trx, pesananId: string): Promise<BarisPekerjaan[]> {
  return trx.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", pesananId).orderBy("jalur").forUpdate().execute();
}

/** Kunci pesanan lalu pindahkan pekerjaan desain ini; dipakai juga saat pelanggan memutuskan revisi. */
export async function pindahPekerjaanDesain(
  trx: Trx,
  d: { pesanan_id: string; pekerjaan_id: string },
  tujuan: "MENUNGGU_PERSETUJUAN_DESAIN" | "PROSES_DESAIN",
  kode: "KIRIM_DRAF_DESAIN" | "MINTA_REVISI_DESAIN",
  catatan: string | null,
  pelakuId: string | null,
  sekarang: Date,
): Promise<void> {
  const p = await trx.selectFrom("pesanan").select(["id", "status"]).where("id", "=", d.pesanan_id).forUpdate().executeTakeFirstOrThrow();
  const semua = await semuaPekerjaan(trx, d.pesanan_id);
  const target = semua.find((k) => k.id === d.pekerjaan_id);
  // Pekerjaan lama yang sudah di status tujuan (data sebelum modul desain) dibiarkan.
  if (target === undefined || target.status === tujuan) return;
  await pindahkanPekerjaan(trx, { pesanan: p, semua, target, tujuan, kode, catatan, pelakuId, sekarang });
}

export async function tindakanDesain(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiDesain = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanTindakanDesain, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tindakanDesain ${id}`, isi }, async () => {
      const d = await kunciDesain(trx, pelaku, id, isi.versiData);
      const terbaru = await versiTerbaru(trx, d.id);
      if (isi.kode === "KIRIM_KE_PELANGGAN") {
        if (d.status !== "DIKERJAKAN" || terbaru?.status !== "DRAF") throw buatGalat("TRANSISI_TIDAK_SAH", "Unggah draf dulu sebelum dikirim ke pelanggan.");
        const ada = await jumlahBerkas(trx, terbaru.id);
        if (ada < terbaru.jumlah_berkas_direncanakan) {
          throw buatGalat("TRANSISI_TIDAK_SAH", `Baru ${String(ada)} dari ${String(terbaru.jumlah_berkas_direncanakan)} berkas terunggah.`);
        }
        await trx.updateTable("versi_desain").set({ status: "MENUNGGU_PERSETUJUAN", dikirim_pada: sekarang }).where("id", "=", terbaru.id).execute();
        await naikkanVersi(trx, d, pelaku.id, sekarang, { status: "MENUNGGU_PERSETUJUAN" });
        await pindahPekerjaanDesain(trx, d, "MENUNGGU_PERSETUJUAN_DESAIN", "KIRIM_DRAF_DESAIN", null, pelaku.id, sekarang);
        await pastikanTautanDesain(trx, d.pesanan_id, pelaku.id, sekarang);
      } else {
        if (d.status !== "REVISI_DIMINTA") throw buatGalat("TRANSISI_TIDAK_SAH", "Tidak ada revisi yang menunggu dikerjakan.");
        const statusVersi = await trx.selectFrom("versi_desain").select("status").where("desain_id", "=", d.id).execute();
        const revisi = hitungRevisi(
          statusVersi.map((v) => v.status),
          d.jatah_revisi,
          d.status,
        );
        if (revisi.menungguBiayaTambahan) {
          throw buatGalat(
            "REVISI_MELEBIHI_JATAH",
            `Revisi ke-${String(revisi.dipakai)} melebihi jatah ${String(revisi.jatah)}. Tunggu biaya tambahan disetujui pelanggan lewat perubahan order.`,
          );
        }
        await naikkanVersi(trx, d, pelaku.id, sekarang, { status: "DIKERJAKAN" });
      }
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: isi.kode === "KIRIM_KE_PELANGGAN" ? "DESAIN_DIKIRIM" : "DESAIN_REVISI_DIMULAI",
        jenisObjek: "PEKERJAAN_DESAIN",
        objekId: d.id,
        dataSebelum: { status: d.status },
        dataSesudah: { pesanan: d.nomor_pesanan, kode: isi.kode, versi: terbaru?.nomor ?? null },
        perangkat: opsi.perangkat ?? null,
      });
      return detailDesain(trx, pelaku, d.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Cek siap cetak (DSN-05)
// ---------------------------------------------------------------------------------------------

export async function siapCetakDesain(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiDesain = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanSiapCetak, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `siapCetakDesain ${id}`, isi }, async () => {
      const d = await kunciDesain(trx, pelaku, id, isi.versiData);
      if (d.jalur !== "CETAK" || d.status !== "DISETUJUI") throw buatGalat("TRANSISI_TIDAK_SAH", "Cek siap cetak hanya untuk desain Jalur Cetak yang sudah disetujui pelanggan.");
      const dicentang = new Set(isi.butirDicentang);
      const dikenal = new Set(BUTIR_CEK_SIAP_CETAK.map((b) => b.kode));
      if (isi.butirDicentang.some((k) => !dikenal.has(k))) throw buatGalat("VALIDASI_GAGAL", "Ada butir cek yang tidak dikenal. Muat ulang desain.");
      const kurang = BUTIR_CEK_SIAP_CETAK.filter((b) => !dicentang.has(b.kode));
      if (kurang.length > 0) throw buatGalat("CEK_SIAP_CETAK_BELUM_LENGKAP", `Belum dicentang: ${kurang.map((b) => b.label).join(", ")}.`);
      await trx
        .updateTable("pekerjaan_desain")
        .set((eb) => ({
          status: "FINAL",
          cek_siap_cetak: JSON.stringify(BUTIR_CEK_SIAP_CETAK),
          cek_oleh: pelaku.id,
          cek_pada: sekarang,
          diubah_pada: sekarang,
          diubah_oleh: pelaku.id,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", d.id)
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "DESAIN_SIAP_CETAK",
        jenisObjek: "PEKERJAAN_DESAIN",
        objekId: d.id,
        dataSebelum: { status: d.status },
        dataSesudah: { pesanan: d.nomor_pesanan, status: "FINAL", butir: isi.butirDicentang },
        perangkat: opsi.perangkat ?? null,
      });
      return detailDesain(trx, pelaku, d.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Tautan desain pelanggan
// ---------------------------------------------------------------------------------------------

type TautanDesain = { url: string | null; dibuatPada: string } | null;

async function buatTautan(trx: Trx, pesananId: string, pelakuId: string, sekarang: Date): Promise<{ id: string; url: string; dibuatPada: Date }> {
  const lama = await trx
    .updateTable("tautan_pelanggan")
    .set({ dicabut_pada: sekarang, dicabut_oleh: pelakuId, alasan_cabut: "Diganti tautan desain baru.", diubah_pada: sekarang, diubah_oleh: pelakuId })
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "DESAIN")
    .where("dicabut_pada", "is", null)
    .returning("id")
    .execute();
  const kode = buatKodeTautan();
  const kunci = bacaKunciTautan();
  const baru = await trx
    .insertInto("tautan_pelanggan")
    .values({
      jenis: "DESAIN",
      pesanan_id: pesananId,
      kode_hash: hashKode(kode),
      kode_terenkripsi: kunci === null ? null : enkripsiKode(kunci, kode),
      dibuat_pada: sekarang,
      diubah_pada: sekarang,
      dibuat_oleh: pelakuId,
      diubah_oleh: pelakuId,
    })
    .returning(["id", "dibuat_pada"])
    .executeTakeFirstOrThrow();
  await catatAudit(trx, {
    pelakuId,
    tindakan: "TAUTAN_DESAIN_DIBUAT",
    jenisObjek: "PESANAN",
    objekId: pesananId,
    dataSebelum: lama.length === 0 ? null : { tautanDicabut: lama.map((t) => t.id) },
    dataSesudah: { tautanId: baru.id },
  });
  return { id: baru.id, url: alamatTautan(kode, "d"), dibuatPada: baru.dibuat_pada };
}

async function pastikanTautanDesain(trx: Trx, pesananId: string, pelakuId: string, sekarang: Date): Promise<void> {
  const ada = await trx
    .selectFrom("tautan_pelanggan")
    .select("id")
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "DESAIN")
    .where("dicabut_pada", "is", null)
    .executeTakeFirst();
  if (ada === undefined) await buatTautan(trx, pesananId, pelakuId, sekarang);
}

export async function tautanDesainStaf(db: Db | Trx, id: string): Promise<{ tautanDesain: TautanDesain }> {
  const d = await bacaBarisDesain(db, id);
  if (d === null) throw desainTidakDitemukan();
  const t = await db
    .selectFrom("tautan_pelanggan")
    .select(["kode_terenkripsi", "dibuat_pada"])
    .where("pesanan_id", "=", d.pesanan_id)
    .where("jenis", "=", "DESAIN")
    .where("dicabut_pada", "is", null)
    .executeTakeFirst();
  if (t === undefined) return { tautanDesain: null };
  const kunci = bacaKunciTautan();
  const kode = kunci === null || t.kode_terenkripsi === null ? null : dekripsiKode(kunci, t.kode_terenkripsi);
  return { tautanDesain: { url: kode === null ? null : alamatTautan(kode, "d"), dibuatPada: waktuWib(t.dibuat_pada) } };
}

export async function buatTautanDesainStaf(db: Db, pelaku: PelakuPesanan, id: string, sekarang = new Date()): Promise<{ tautanDesain: TautanDesain }> {
  return denganTransaksi(db, async (trx) => {
    const d = await kunciDesain(trx, pelaku, id, null);
    const t = await buatTautan(trx, d.pesanan_id, pelaku.id, sekarang);
    return { tautanDesain: { url: t.url, dibuatPada: waktuWib(t.dibuatPada) } };
  });
}
