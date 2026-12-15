import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaPermintaanJawabKlarifikasiSpk,
  skemaPermintaanKendalaSpk,
  skemaPermintaanKlarifikasiSpk,
  skemaPermintaanTahapSpk,
  TIPE_FOTO_PROGRES,
  type DetailSpk,
} from "@/kontrak/spk/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { catatBerkas, hapusIsiYatim, tulisIsi, type BarisBerkas } from "@/modul/berkas/layanan";
import { deteksiTipe } from "@/modul/berkas/jenis";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { bacaHak, POLA_UUID, type PelakuPesanan } from "@/modul/pesanan/baca";
import { pindahkanPekerjaan, type BarisPekerjaan } from "@/modul/pesanan/pindah-pekerjaan";
import { buatGalat, validasi } from "@/umum/galat";
import { PERAN_PENJAWAB_KLARIFIKASI, ALASAN_BUKAN_PENJAWAB } from "./aturan";
import { bacaBarisSpk, detailSpk, pastikanTerlihat } from "./baca";

/**
 * Tindakan pelaksana atas SPK (TASK-052; kontrak `spk`; SPK-04, SPK-06; keputusan N64 dan N69).
 *
 * - Hak: `SPK KELOLA` dan jalur SPK terlihat oleh peran pelaku. Manager hanya melihat.
 * - Tahap dikerjakan berurutan; tahap terakhir selesai menutup SPK dan memindahkan pekerjaan ke QC di transaksi yang
 *   sama (riwayat `SELESAI_PRODUKSI`).
 * - Selama SPK tertahan, tahap tidak bisa diubah (`SPK_TERTAHAN`); kendala dan foto tetap bisa dicatat.
 * - Kendala dan foto hanya ditambah dan tidak menaikkan `versiData`, agar kiriman dari antrean unggah HP tidak
 *   membuat tombol tahap tertolak.
 * - Setiap perubahan tercatat di `log_produksi` dan jejak audit di transaksi yang sama.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;
type Respons = { spk: DetailSpk };

export interface OpsiSpk {
  sekarang?: Date;
  perangkat?: string | null;
}

/** Kunci SPK untuk diubah: terlihat, pelaku berhak kelola, pekerjaan masih di produksi. */
async function kunciSpk(trx: Trx, pelaku: PelakuPesanan, id: string, versiData: number | null) {
  const s = pastikanTerlihat(await bacaBarisSpk(trx, id, true), pelaku.peran);
  if (!(await bacaHak(trx, pelaku.peran)).modulKelola.has("SPK")) throw buatGalat("AKSES_DITOLAK", "Peran Anda hanya boleh melihat SPK.");
  if (s.status_pekerjaan !== "PRODUKSI") throw buatGalat("TRANSISI_TIDAK_SAH", "Pekerjaan ini sudah tidak di produksi, jadi SPK hanya bisa dilihat.");
  if (versiData !== null && s.versi !== versiData) throw buatGalat("SPK_SUDAH_DIUBAH");
  return s;
}

async function naikkanVersi(trx: Trx, id: string, pelakuId: string, sekarang: Date, ubah: { status?: DetailSpk["status"]; status_sebelum_tertahan?: "SIAP_DIKERJAKAN" | "DIKERJAKAN" | null } = {}) {
  await trx
    .updateTable("spk")
    .set((eb) => ({ ...ubah, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", id)
    .execute();
}

// ---------------------------------------------------------------------------------------------
// Tahap (SPK-04)
// ---------------------------------------------------------------------------------------------

export async function perbaruiTahapSpk(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiSpk = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanTahapSpk, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tahapSpk ${id}`, isi }, async () => {
      const s = await kunciSpk(trx, pelaku, id, isi.versiData);
      if (s.status === "SELESAI") throw buatGalat("TRANSISI_TIDAK_SAH", "SPK sudah selesai.");
      if (s.status === "TERTAHAN") throw buatGalat("SPK_TERTAHAN");
      const tahap = await trx.selectFrom("tahap_spk").select(["id", "urutan", "nama", "status"]).where("spk_id", "=", s.id).orderBy("urutan").forUpdate().execute();
      const aktif = tahap.find((t) => t.status !== "SELESAI");
      if (aktif === undefined || aktif.id !== isi.tahapId) throw buatGalat("TRANSISI_TIDAK_SAH", "Hanya tahap aktif yang bisa diperbarui. Muat ulang SPK.");
      const sah = isi.aksi === "MULAI" ? aktif.status === "BELUM" : aktif.status === "DIKERJAKAN";
      if (!sah) throw buatGalat("TRANSISI_TIDAK_SAH", isi.aksi === "MULAI" ? "Tahap ini sudah dimulai." : "Mulai tahap ini dulu sebelum diselesaikan.");

      const terakhir = isi.aksi === "SELESAI" && aktif.urutan === tahap[tahap.length - 1]?.urutan;
      if (isi.aksi === "MULAI") {
        await trx.updateTable("tahap_spk").set({ status: "DIKERJAKAN", mulai_pada: sekarang, oleh: pelaku.id }).where("id", "=", aktif.id).execute();
      } else {
        await trx.updateTable("tahap_spk").set({ status: "SELESAI", selesai_pada: sekarang, oleh: pelaku.id }).where("id", "=", aktif.id).execute();
      }
      await trx
        .insertInto("log_produksi")
        .values({ spk_id: s.id, jenis: isi.aksi === "MULAI" ? "TAHAP_MULAI" : "TAHAP_SELESAI", tahap_id: aktif.id, oleh: pelaku.id, pada: sekarang })
        .execute();
      await naikkanVersi(trx, s.id, pelaku.id, sekarang, { status: terakhir ? "SELESAI" : "DIKERJAKAN" });
      if (terakhir) await selesaikanProduksi(trx, s.pesanan_id, s.pekerjaan_id, pelaku.id, sekarang);
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: isi.aksi === "MULAI" ? "SPK_TAHAP_DIMULAI" : "SPK_TAHAP_SELESAI",
        jenisObjek: "SPK",
        objekId: s.id,
        dataSebelum: { nomor: s.nomor, status: s.status, tahap: { urutan: aktif.urutan, nama: aktif.nama, status: aktif.status } },
        dataSesudah: { status: terakhir ? "SELESAI" : "DIKERJAKAN", tahap: { urutan: aktif.urutan, status: isi.aksi === "MULAI" ? "DIKERJAKAN" : "SELESAI" }, masukQc: terakhir },
        perangkat: opsi.perangkat ?? null,
      });
      return detailSpk(trx, pelaku, s.id, sekarang);
    }),
  );
}

/** Tahap terakhir selesai: pekerjaan pindah dari PRODUKSI ke QC dengan aturan yang sama seperti tindakan pesanan. */
async function selesaikanProduksi(trx: Trx, pesananId: string, pekerjaanId: string, pelakuId: string, sekarang: Date): Promise<void> {
  const p = await trx.selectFrom("pesanan").select(["id", "status"]).where("id", "=", pesananId).forUpdate().executeTakeFirstOrThrow();
  const semua = (await trx.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", pesananId).orderBy("jalur").forUpdate().execute()) as BarisPekerjaan[];
  const target = semua.find((k) => k.id === pekerjaanId);
  if (target?.status !== "PRODUKSI") throw buatGalat("TRANSISI_TIDAK_SAH", "Pekerjaan ini sudah tidak di produksi.");
  await pindahkanPekerjaan(trx, { pesanan: p, semua, target, tujuan: "QC", kode: "SELESAI_PRODUKSI", catatan: null, pelakuId, sekarang });
}

// ---------------------------------------------------------------------------------------------
// Kendala (SPK-04)
// ---------------------------------------------------------------------------------------------

export async function catatKendalaSpk(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiSpk = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanKendalaSpk, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `kendalaSpk ${id}`, isi }, async () => {
      const s = await kunciSpk(trx, pelaku, id, null);
      if (s.status === "SELESAI") throw buatGalat("TRANSISI_TIDAK_SAH", "SPK sudah selesai.");
      const log = await trx
        .insertInto("log_produksi")
        .values({ spk_id: s.id, jenis: "KENDALA", catatan: isi.catatan, oleh: pelaku.id, pada: sekarang })
        .returning("id")
        .executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "SPK_KENDALA_DICATAT",
        jenisObjek: "SPK",
        objekId: s.id,
        dataSesudah: { nomor: s.nomor, logId: log.id, catatan: isi.catatan },
        perangkat: opsi.perangkat ?? null,
      });
      return detailSpk(trx, pelaku, s.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Klarifikasi (SPK-06)
// ---------------------------------------------------------------------------------------------

export async function mintaKlarifikasiSpk(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiSpk = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanKlarifikasiSpk, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `klarifikasiSpk ${id}`, isi }, async () => {
      const s = await kunciSpk(trx, pelaku, id, isi.versiData);
      if (s.status !== "SIAP_DIKERJAKAN" && s.status !== "DIKERJAKAN") {
        throw buatGalat("TRANSISI_TIDAK_SAH", s.status === "TERTAHAN" ? "SPK sudah tertahan menunggu klarifikasi." : "SPK sudah selesai.");
      }
      const log = await trx
        .insertInto("log_produksi")
        .values({ spk_id: s.id, jenis: "KLARIFIKASI", catatan: isi.alasan, oleh: pelaku.id, pada: sekarang })
        .returning("id")
        .executeTakeFirstOrThrow();
      await naikkanVersi(trx, s.id, pelaku.id, sekarang, { status: "TERTAHAN", status_sebelum_tertahan: s.status });
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "SPK_KLARIFIKASI_DIMINTA",
        jenisObjek: "SPK",
        objekId: s.id,
        dataSebelum: { nomor: s.nomor, status: s.status },
        dataSesudah: { status: "TERTAHAN", logId: log.id },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return detailSpk(trx, pelaku, s.id, sekarang);
    }),
  );
}

export async function jawabKlarifikasiSpk(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiSpk = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanJawabKlarifikasiSpk, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `jawabKlarifikasiSpk ${id}`, isi }, async () => {
      const s = await kunciSpk(trx, pelaku, id, isi.versiData);
      if (!PERAN_PENJAWAB_KLARIFIKASI.includes(pelaku.peran)) throw buatGalat("AKSES_DITOLAK", ALASAN_BUKAN_PENJAWAB);
      if (s.status !== "TERTAHAN") throw buatGalat("TRANSISI_TIDAK_SAH", "SPK tidak sedang menunggu klarifikasi.");
      const asal = await trx.selectFrom("spk").select("status_sebelum_tertahan").where("id", "=", s.id).executeTakeFirstOrThrow();
      const tanya = await trx
        .selectFrom("log_produksi as l")
        .select("l.id")
        .where("l.spk_id", "=", s.id)
        .where("l.jenis", "=", "KLARIFIKASI")
        .where((eb) => eb.not(eb.exists(eb.selectFrom("log_produksi as j").select("j.id").whereRef("j.merujuk_id", "=", "l.id"))))
        .orderBy("l.pada", "desc")
        .executeTakeFirstOrThrow();
      await trx
        .insertInto("log_produksi")
        .values({ spk_id: s.id, jenis: "JAWABAN", catatan: isi.jawaban, merujuk_id: tanya.id, oleh: pelaku.id, pada: sekarang })
        .execute();
      const kembali = asal.status_sebelum_tertahan ?? "SIAP_DIKERJAKAN";
      await naikkanVersi(trx, s.id, pelaku.id, sekarang, { status: kembali, status_sebelum_tertahan: null });
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "SPK_KLARIFIKASI_DIJAWAB",
        jenisObjek: "SPK",
        objekId: s.id,
        dataSebelum: { nomor: s.nomor, status: "TERTAHAN", klarifikasiId: tanya.id },
        dataSesudah: { status: kembali, jawaban: isi.jawaban },
        perangkat: opsi.perangkat ?? null,
      });
      return detailSpk(trx, pelaku, s.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Foto progres (SPK-04)
// ---------------------------------------------------------------------------------------------

const EKSTENSI_FOTO: Record<(typeof TIPE_FOTO_PROGRES)[number], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export interface MasukanFoto {
  isi: Uint8Array;
  /** Kepala `X-Tahap-Id`; kosong bila SPK belum dimulai saat foto diambil. */
  tahapId: string | null;
}

/**
 * Simpan satu foto progres. Isi ditulis ke penyimpanan sebelum transaksi; foto yang sama (hash sama) untuk SPK yang
 * sama tidak berlipat, sehingga kiriman ulang dari antrean unggah HP aman (N64 f).
 */
export async function unggahFotoSpk(db: Db, pelaku: PelakuPesanan, id: string, m: MasukanFoto, opsi: OpsiSpk = {}): Promise<Respons> {
  const sekarang = opsi.sekarang ?? new Date();
  const tipe = deteksiTipe(m.isi);
  if (tipe === null || !(TIPE_FOTO_PROGRES as readonly string[]).includes(tipe)) {
    throw buatGalat("BERKAS_TIDAK_DIDUKUNG", "Foto progres harus JPG, PNG, atau WEBP.");
  }
  const tahapId = m.tahapId === null || m.tahapId.trim() === "" ? null : m.tahapId.trim();
  if (tahapId !== null && !POLA_UUID.test(tahapId)) throw buatGalat("TRANSISI_TIDAK_SAH", "Tahap foto bukan tahap SPK ini.");
  // Periksa dulu sebelum menulis ke disk agar SPK yang tidak boleh diubah tidak meninggalkan berkas.
  await denganTransaksi(db, async (trx) => {
    const s = await kunciSpk(trx, pelaku, id, null);
    if (s.status === "SELESAI") throw buatGalat("TRANSISI_TIDAK_SAH", "SPK sudah selesai.");
  });
  const tertulis = await tulisIsi(m.isi, sekarang);
  try {
    const { hasil, pakaiIsi } = await denganTransaksi(db, async (trx): Promise<{ hasil: Respons; pakaiIsi: boolean }> => {
      const s = await kunciSpk(trx, pelaku, id, null);
      if (s.status === "SELESAI") throw buatGalat("TRANSISI_TIDAK_SAH", "SPK sudah selesai.");
      if (tahapId !== null) {
        const t = await trx.selectFrom("tahap_spk").select("id").where("id", "=", tahapId).where("spk_id", "=", s.id).executeTakeFirst();
        if (t === undefined) throw buatGalat("TRANSISI_TIDAK_SAH", "Tahap foto bukan tahap SPK ini.");
      }
      const sama = await trx
        .selectFrom("foto_progres as f")
        .innerJoin("berkas as b", "b.id", "f.berkas_id")
        .select("f.id")
        .where("f.spk_id", "=", s.id)
        .where("b.hash_sha256", "=", tertulis.hash)
        .executeTakeFirst();
      if (sama !== undefined) return { hasil: await detailSpk(trx, pelaku, s.id, sekarang), pakaiIsi: false };
      const b = await catatBerkas(
        trx,
        {
          jenis: "FOTO_PROGRES_SPK",
          pesananId: s.pesanan_id,
          nama: `foto-progres-${s.nomor}.${EKSTENSI_FOTO[tipe as keyof typeof EKSTENSI_FOTO]}`,
          tipe,
          isi: m.isi,
          sekarang,
          pengunggah: { stafId: pelaku.id },
        },
        tertulis,
      );
      const foto = await trx
        .insertInto("foto_progres")
        .values({ spk_id: s.id, berkas_id: b.id, tahap_id: tahapId, dibuat_pada: sekarang, dibuat_oleh: pelaku.id })
        .returning("id")
        .executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "SPK_FOTO_DIUNGGAH",
        jenisObjek: "SPK",
        objekId: s.id,
        dataSesudah: { nomor: s.nomor, fotoId: foto.id, berkasId: b.id, tahapId, ukuranByte: m.isi.byteLength },
        perangkat: opsi.perangkat ?? null,
      });
      return { hasil: await detailSpk(trx, pelaku, s.id, sekarang), pakaiIsi: true };
    });
    if (!pakaiIsi) await hapusIsiYatim(tertulis.kunci);
    return hasil;
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
}

/** Berkas yang boleh dibuka dari SPK: file final pesanan dan foto progres SPK itu sendiri. */
export async function berkasUntukSpk(
  db: Db,
  pelaku: PelakuPesanan,
  spkId: string,
  jenis: "berkas" | "foto",
  objekId: string,
): Promise<BarisBerkas | undefined> {
  const s = pastikanTerlihat(await bacaBarisSpk(db, spkId), pelaku.peran);
  if (!POLA_UUID.test(objekId)) return undefined;
  if (jenis === "foto") {
    return db
      .selectFrom("foto_progres as f")
      .innerJoin("berkas as b", "b.id", "f.berkas_id")
      .selectAll("b")
      .where("f.id", "=", objekId)
      .where("f.spk_id", "=", s.id)
      .executeTakeFirst();
  }
  return db
    .selectFrom("berkas")
    .selectAll()
    .where("id", "=", objekId)
    .where("pesanan_id", "=", s.pesanan_id)
    .where("jenis", "=", "FILE_PELANGGAN")
    .executeTakeFirst();
}
