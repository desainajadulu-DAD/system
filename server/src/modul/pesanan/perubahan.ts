import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { ribuan } from "@/komponen/format-rupiah";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import {
  skemaPermintaanCatatPerubahan,
  skemaPermintaanTindakanPerubahan,
  skemaResponsPerubahanOrder,
  type PerubahanOrder,
  type PermintaanTindakanPerubahan,
  type ResponsPerubahanOrder,
  type TindakanPerubahan,
} from "@/kontrak/perubahan-order/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { buatInvoiceDpOtomatis } from "@/modul/keuangan/invoice/simpan";
import { bacaDanaBersih } from "@/modul/keuangan/koreksi/refund";
import { salinIsiVersi } from "@/modul/penjualan/penawaran/simpan";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { pastikanDisetujui } from "@/modul/persetujuan/periksa";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { namaJalur, POLA_UUID, pesananTidakDitemukan, type PelakuPesanan } from "./baca";
import { pindahkanPekerjaanOtomatis } from "./pindah-otomatis";
import { alasanPesananTidakBolehUbah, statusPerubahan, STATUS_PERUBAHAN_TUTUP, tindakanPerubahan, type HakPerubahan } from "./perubahan-aturan";

/**
 * Permintaan perubahan order (TASK-043b; F-038; PSN-06; SOP 03 bagian 12; `docs/workflow-tim.md` 4.3; keputusan N67).
 *
 * 1. Staf berhak kelola pesanan mencatat permintaan pelanggan (pesanan sampai tahap produksi, satu permintaan terbuka).
 * 2. Desainer (Jalur Cetak), tim produksi (Jalur Proyek), atau staf kelola menilai dampak bahan, jadwal, dan pekerjaan
 *    yang sudah berjalan. Penilai tanpa hak lihat pembayaran tidak menerima data uang.
 * 3. Staf membuat penawaran revisi dari versi yang dipakai pesanan, mengubah dan mengirimnya di layar penawaran;
 *    pelanggan memutuskan lewat tautan yang sama.
 * 4. Setelah pelanggan setuju, permintaan diajukan ke Owner (`PERUBAHAN_ORDER`, selalu masuk antrean, N67). Owner
 *    yang menerapkan sendiri dianggap memutuskan (N29).
 * 5. Diterapkan: pesanan berpindah ke versi revisi beserta salinan uang dan baris barangnya; invoice selisih DP
 *    dibuat seperti DP biasa. Sebelum itu produksi tetap memakai spesifikasi lama (N67).
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface OpsiPerubahan {
  sekarang?: Date;
  perangkat?: string | null;
}

interface KepalaPesanan {
  id: string;
  nomor: string;
  judul: string | null;
  status: StatusPesanan;
  versi: number;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  penawaran_id: string | null;
  versi_penawaran_id: string | null;
}

interface BarisPekerjaan {
  id: string;
  jalur: "CETAK" | "PROYEK";
  status: StatusPesanan;
}

interface BarisPerubahan {
  id: string;
  nomor: string;
  permintaan: string;
  versi_asal_id: string;
  versi_revisi_id: string | null;
  persetujuan_id: string | null;
  dampak_bahan: string | null;
  dampak_jadwal: string | null;
  dampak_pekerjaan: string | null;
  dibuat_oleh: string;
  dibuat_nama: string;
  dibuat_pada: Date;
  dinilai_oleh: string | null;
  dinilai_nama: string | null;
  dinilai_pada: Date | null;
  diterapkan_oleh: string | null;
  diterapkan_nama: string | null;
  diterapkan_pada: Date | null;
  dibatalkan_oleh: string | null;
  dibatalkan_nama: string | null;
  dibatalkan_pada: Date | null;
  alasan_batal: string | null;
  versi: number;
  penawaran_id: string;
  nomor_penawaran: string;
  revisi_nomor: number | null;
  revisi_status: "DRAF" | "TERKIRIM" | "DISETUJUI" | "DITOLAK" | "KEDALUWARSA" | null;
  revisi_berlaku: string | null;
  total_lama_rp: string;
  total_baru_rp: string | null;
  dp_lama_rp: string | null;
  dp_baru_rp: string | null;
  apv_nomor: string | null;
  apv_status: "MENUNGGU" | "DISETUJUI" | "DITOLAK" | null;
  apv_alasan_tolak: string | null;
}

const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;

// ---------------------------------------------------------------------------------------------
// Baca
// ---------------------------------------------------------------------------------------------

interface HakPelaku extends HakPerubahan {
  lihat: boolean;
  lihatUang: boolean;
}

/** Hak dari matriks `hak_akses`: lihat PSN; kelola PSN; penilai DSN (Cetak) atau SPK (Proyek); uang dari BYR LIHAT. */
async function bacaHakPerubahan(db: Db, pelaku: PelakuPesanan, pekerjaan: readonly BarisPekerjaan[]): Promise<HakPelaku> {
  const baris = await db
    .selectFrom("hak_akses as h")
    .innerJoin("peran as r", "r.id", "h.peran_id")
    .select(["h.modul", "h.tindakan"])
    .where("r.kode", "=", pelaku.peran)
    .where("r.aktif", "=", true)
    .execute();
  const punya = (modul: string, tindakan?: string) => baris.some((b) => b.modul === modul && (tindakan === undefined || b.tindakan === tindakan));
  const jalur = new Set(pekerjaan.filter((k) => k.status !== "DIBATALKAN").map((k) => k.jalur));
  const kelola = punya("PSN", "KELOLA");
  return {
    lihat: punya("PSN"),
    lihatUang: punya("BYR", "LIHAT"),
    kelola,
    owner: pelaku.peran === "OWNER",
    menilai: kelola || (jalur.has("CETAK") && punya("DSN", "KELOLA")) || (jalur.has("PROYEK") && punya("SPK", "KELOLA")),
  };
}

async function bacaKepala(db: Db, id: string, kunci: boolean): Promise<KepalaPesanan> {
  if (!POLA_UUID.test(id)) throw pesananTidakDitemukan();
  let q = db
    .selectFrom("pesanan")
    .select(["id", "nomor", "judul", "status", "versi", "pelanggan_id", "nama_pelanggan", "penawaran_id", "versi_penawaran_id"])
    .where("id", "=", id)
    .where("sumber", "=", "PENAWARAN");
  if (kunci) q = q.forUpdate();
  const p = await q.executeTakeFirst();
  if (p === undefined || p.pelanggan_id === null || p.penawaran_id === null || p.versi_penawaran_id === null) throw pesananTidakDitemukan();
  return { ...p, status: p.status as StatusPesanan };
}

async function bacaPekerjaan(db: Db, pesananId: string): Promise<BarisPekerjaan[]> {
  const baris = await db.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", pesananId).orderBy("jalur").execute();
  return baris.map((k) => ({ ...k, status: k.status as StatusPesanan }));
}

const DP_VERSI = (kolom: string) =>
  sql.raw(`(SELECT t.nominal_rp FROM termin_penawaran t WHERE t.versi_penawaran_id = ${kolom} AND t.urutan = 1)`);

async function bacaBarisPerubahan(db: Db, pesananId: string, perubahanId: string | null, kunci: boolean): Promise<BarisPerubahan[]> {
  const { rows } = await sql<BarisPerubahan>`
    SELECT o.id, o.nomor, o.permintaan, o.versi_asal_id, o.versi_revisi_id, o.persetujuan_id,
      o.dampak_bahan, o.dampak_jadwal, o.dampak_pekerjaan,
      o.dibuat_oleh, gc.nama AS dibuat_nama, o.dibuat_pada,
      o.dinilai_oleh, gn.nama AS dinilai_nama, o.dinilai_pada,
      o.diterapkan_oleh, gt.nama AS diterapkan_nama, o.diterapkan_pada,
      o.dibatalkan_oleh, gb.nama AS dibatalkan_nama, o.dibatalkan_pada, o.alasan_batal, o.versi,
      pw.id AS penawaran_id, pw.nomor AS nomor_penawaran,
      vr.nomor_versi AS revisi_nomor, vr.status AS revisi_status, vr.berlaku_sampai::text AS revisi_berlaku,
      va.total_rp AS total_lama_rp, vr.total_rp AS total_baru_rp,
      ${DP_VERSI("o.versi_asal_id")} AS dp_lama_rp, ${DP_VERSI("o.versi_revisi_id")} AS dp_baru_rp,
      a.nomor AS apv_nomor, a.status AS apv_status,
      (SELECT l.alasan FROM langkah_persetujuan l WHERE l.persetujuan_id = a.id AND l.status = 'TOLAK' ORDER BY l.urutan LIMIT 1) AS apv_alasan_tolak
    FROM perubahan_order o
    JOIN versi_penawaran va ON va.id = o.versi_asal_id
    JOIN penawaran pw ON pw.id = va.penawaran_id
    LEFT JOIN versi_penawaran vr ON vr.id = o.versi_revisi_id
    LEFT JOIN persetujuan a ON a.id = o.persetujuan_id
    JOIN pengguna gc ON gc.id = o.dibuat_oleh
    LEFT JOIN pengguna gn ON gn.id = o.dinilai_oleh
    LEFT JOIN pengguna gt ON gt.id = o.diterapkan_oleh
    LEFT JOIN pengguna gb ON gb.id = o.dibatalkan_oleh
    WHERE o.pesanan_id = ${pesananId} ${perubahanId === null ? sql`` : sql`AND o.id = ${perubahanId}`}
    ORDER BY o.dibuat_pada DESC, o.id DESC
    LIMIT 21
    ${kunci ? sql`FOR UPDATE OF o` : sql``}`.execute(db);
  return rows;
}

function statusBaris(b: BarisPerubahan, hariIni: string) {
  const kedaluwarsa = b.revisi_status === "TERKIRIM" && b.revisi_berlaku !== null && b.revisi_berlaku < hariIni;
  return statusPerubahan({
    dibatalkan: b.dibatalkan_pada !== null,
    diterapkan: b.diterapkan_pada !== null,
    dinilai: b.dinilai_pada !== null,
    statusVersi: kedaluwarsa ? "KEDALUWARSA" : b.revisi_status,
    statusPersetujuan: b.apv_status,
  });
}

const orang = (id: string | null, nama: string | null) => ({ id: id ?? "", nama: nama ?? "Staf" });

function petakan(b: BarisPerubahan, hak: HakPelaku, alasanPesanan: string | null, hariIni: string): PerubahanOrder {
  const status = statusBaris(b, hariIni);
  const { tindakan, tindakanTertahan } = tindakanPerubahan(status, hak, alasanPesanan);
  const totalLamaRp = Number(b.total_lama_rp);
  const totalBaruRp = Number(b.total_baru_rp ?? 0);
  return {
    id: b.id,
    nomor: b.nomor,
    status,
    permintaan: b.permintaan,
    dicatat: { oleh: orang(b.dibuat_oleh, b.dibuat_nama), pada: waktuWib(b.dibuat_pada) },
    penilaian:
      b.dinilai_pada === null
        ? null
        : {
            bahan: b.dampak_bahan ?? "",
            jadwal: b.dampak_jadwal ?? "",
            pekerjaanBerjalan: b.dampak_pekerjaan ?? "",
            oleh: orang(b.dinilai_oleh, b.dinilai_nama),
            pada: waktuWib(b.dinilai_pada),
          },
    revisi:
      b.versi_revisi_id === null || b.revisi_nomor === null || b.revisi_status === null
        ? null
        : {
            penawaranId: b.penawaran_id,
            nomorPenawaran: b.nomor_penawaran,
            versiId: b.versi_revisi_id,
            nomorVersi: b.revisi_nomor,
            statusVersi: status === "KEDALUWARSA" ? "KEDALUWARSA" : b.revisi_status,
            uang: hak.lihatUang
              ? {
                  totalLamaRp,
                  totalBaruRp,
                  selisihRp: totalBaruRp - totalLamaRp,
                  dpSyaratLamaRp: Number(b.dp_lama_rp ?? 0),
                  dpSyaratBaruRp: Number(b.dp_baru_rp ?? 0),
                }
              : null,
          },
    persetujuan:
      b.persetujuan_id === null || b.apv_nomor === null || b.apv_status === null
        ? null
        : {
            id: b.persetujuan_id,
            nomor: b.apv_nomor,
            status: b.apv_status,
            alasanDitolak: b.apv_status === "DITOLAK" ? (b.apv_alasan_tolak ?? "Ditolak.") : null,
          },
    diterapkan: b.diterapkan_pada === null ? null : { oleh: orang(b.diterapkan_oleh, b.diterapkan_nama), pada: waktuWib(b.diterapkan_pada) },
    dibatalkan:
      b.dibatalkan_pada === null
        ? null
        : { oleh: orang(b.dibatalkan_oleh, b.dibatalkan_nama), pada: waktuWib(b.dibatalkan_pada), alasan: b.alasan_batal ?? "Dibatalkan." },
    versiData: b.versi,
    tindakan,
    tindakanTertahan,
  };
}

async function susunRespons(db: Db, pelaku: PelakuPesanan, id: string, sekarang: Date): Promise<ResponsPerubahanOrder> {
  const p = await bacaKepala(db, id, false);
  const pekerjaan = await bacaPekerjaan(db, p.id);
  const hak = await bacaHakPerubahan(db, pelaku, pekerjaan);
  if (!hak.lihat) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh melihat perubahan order.");
  const hariIni = tanggalWib(sekarang);
  const alasanPesanan = alasanPesananTidakBolehUbah(p.status, pekerjaan);
  const semua = (await bacaBarisPerubahan(db, p.id, null, false)).map((b) => petakan(b, hak, alasanPesanan, hariIni));
  const aktif = semua.find((o) => !STATUS_PERUBAHAN_TUTUP.includes(o.status)) ?? null;
  const alasanTidakBoleh = !hak.kelola
    ? "Hanya Owner, Manager, atau Admin yang mencatat permintaan perubahan."
    : aktif !== null
      ? `Masih ada permintaan perubahan ${aktif.nomor} yang belum selesai.`
      : alasanPesanan;
  return skemaResponsPerubahanOrder.parse({
    demo: false,
    pesanan: {
      id: p.id,
      nomor: p.nomor,
      judul: p.judul ?? p.nomor,
      status: p.status,
      versiData: p.versi,
      jalur: [...new Set(pekerjaan.map((k) => k.jalur))],
      pelanggan: { id: p.pelanggan_id, nama: p.nama_pelanggan ?? "Pelanggan" },
    },
    aktif,
    riwayat: semua.filter((o) => STATUS_PERUBAHAN_TUTUP.includes(o.status)).slice(0, 20),
    bolehDicatat: alasanTidakBoleh === null,
    alasanTidakBoleh,
  });
}

/** GET /api/v1/pesanan/{id}/perubahan */
export async function bacaPerubahanOrder(db: Db, pelaku: PelakuPesanan, id: string, opsi: OpsiPerubahan = {}): Promise<ResponsPerubahanOrder> {
  return susunRespons(db, pelaku, id, opsi.sekarang ?? new Date());
}

// ---------------------------------------------------------------------------------------------
// Catat
// ---------------------------------------------------------------------------------------------

/** POST /api/v1/pesanan/{id}/perubahan */
export async function catatPerubahanOrder(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPerubahan = {},
): Promise<ResponsPerubahanOrder> {
  const isi = validasi(skemaPermintaanCatatPerubahan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `catatPerubahanOrder ${id}`, isi }, async () => {
      const p = await bacaKepala(trx, id, true);
      const pekerjaan = await bacaPekerjaan(trx, p.id);
      const hak = await bacaHakPerubahan(trx, pelaku, pekerjaan);
      if (!hak.kelola) throw buatGalat("AKSES_DITOLAK", "Hanya Owner, Manager, atau Admin yang mencatat permintaan perubahan.");
      if (p.versi !== isi.versiData) throw buatGalat("PESANAN_SUDAH_DIUBAH");
      const alasan = alasanPesananTidakBolehUbah(p.status, pekerjaan);
      if (alasan !== null) throw buatGalat("TRANSISI_TIDAK_SAH", alasan);
      const terbuka = await trx
        .selectFrom("perubahan_order")
        .select("nomor")
        .where("pesanan_id", "=", p.id)
        .where("diterapkan_pada", "is", null)
        .where("dibatalkan_pada", "is", null)
        .executeTakeFirst();
      if (terbuka !== undefined) {
        throw buatGalat("TRANSISI_TIDAK_SAH", `Masih ada permintaan perubahan ${terbuka.nomor} yang belum selesai. Selesaikan atau batalkan dulu.`);
      }
      const nomor = await ambilNomorDokumen(trx, "PRB", sekarang);
      const { id: perubahanId } = await trx
        .insertInto("perubahan_order")
        .values({
          nomor,
          pesanan_id: p.id,
          versi_asal_id: p.versi_penawaran_id ?? "",
          permintaan: isi.permintaan,
          dibuat_oleh: pelaku.id,
          dibuat_pada: sekarang,
          diubah_oleh: pelaku.id,
          diubah_pada: sekarang,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PERUBAHAN_ORDER_DICATAT",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSesudah: { perubahanId, nomor, pesanan: p.nomor, permintaan: isi.permintaan },
        perangkat: opsi.perangkat ?? null,
      });
      return susunRespons(trx, pelaku, p.id, sekarang);
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Tindakan
// ---------------------------------------------------------------------------------------------

interface Konteks {
  trx: Trx;
  pelaku: PelakuPesanan;
  p: KepalaPesanan;
  pekerjaan: BarisPekerjaan[];
  b: BarisPerubahan;
  sekarang: Date;
  perangkat: string | null;
}

/** POST /api/v1/pesanan/{id}/perubahan/tindakan */
export async function tindakanPerubahanOrder(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPerubahan = {},
): Promise<ResponsPerubahanOrder> {
  const isi = validasi(skemaPermintaanTindakanPerubahan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tindakanPerubahanOrder ${id}`, isi }, async () => {
      const p = await bacaKepala(trx, id, true);
      const pekerjaan = await bacaPekerjaan(trx, p.id);
      const hak = await bacaHakPerubahan(trx, pelaku, pekerjaan);
      if (!hak.lihat) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh mengubah perubahan order.");
      const b = POLA_UUID.test(isi.perubahanId) ? (await bacaBarisPerubahan(trx, p.id, isi.perubahanId, true)).at(0) : undefined;
      if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Permintaan perubahan tidak ditemukan.");
      if (b.versi !== isi.versiData) throw buatGalat("PERUBAHAN_SUDAH_DIUBAH");
      const hariIni = tanggalWib(sekarang);
      const status = statusBaris(b, hariIni);
      const daftar = tindakanPerubahan(status, hak, alasanPesananTidakBolehUbah(p.status, pekerjaan));
      pastikanBoleh(isi.tindakan, daftar, hak);
      const k: Konteks = { trx, pelaku, p, pekerjaan, b, sekarang, perangkat: opsi.perangkat ?? null };
      await jalankan(k, isi);
      return susunRespons(trx, pelaku, p.id, sekarang);
    }),
  );
}

function pastikanBoleh(tindakan: TindakanPerubahan, daftar: ReturnType<typeof tindakanPerubahan>, hak: HakPelaku): void {
  if (daftar.tindakan.includes(tindakan)) return;
  const tertahan = daftar.tindakanTertahan.find((t) => t.tindakan === tindakan);
  if (tertahan !== undefined) {
    throw buatGalat(tindakan === "TERAPKAN" && tertahan.alasan.includes("Owner") ? "PERSETUJUAN_BELUM_DISETUJUI" : "TRANSISI_TIDAK_SAH", tertahan.alasan);
  }
  const punyaHak = tindakan === "NILAI_DAMPAK" ? hak.menilai : tindakan === "AJUKAN_OWNER" ? hak.kelola && !hak.owner : hak.kelola;
  if (!punyaHak) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh menjalankan tindakan ini.");
  throw buatGalat("TRANSISI_TIDAK_SAH", "Tahap permintaan perubahan saat ini tidak memungkinkan tindakan ini. Muat ulang lalu periksa tahapnya.");
}

async function jalankan(k: Konteks, isi: PermintaanTindakanPerubahan): Promise<void> {
  switch (isi.tindakan) {
    case "NILAI_DAMPAK":
      await nilaiDampak(k, isi.penilaian);
      return;
    case "BUAT_REVISI":
      await buatRevisi(k);
      return;
    case "AJUKAN_OWNER":
      await ajukanOwner(k);
      return;
    case "TERAPKAN":
      await terapkan(k);
      return;
    case "BATALKAN":
      await batalkan(k, isi.alasan);
      return;
  }
}

async function perbaruiBaris(k: Konteks, kolom: Record<string, unknown>): Promise<void> {
  await k.trx
    .updateTable("perubahan_order")
    .set((eb) => ({ ...kolom, diubah_oleh: k.pelaku.id, diubah_pada: k.sekarang, versi: eb("versi", "+", 1) }))
    .where("id", "=", k.b.id)
    .execute();
}

async function audit(k: Konteks, tindakan: string, dataSesudah: Record<string, unknown>, alasan?: string): Promise<void> {
  await catatAudit(k.trx, {
    pelakuId: k.pelaku.id,
    tindakan,
    jenisObjek: "PESANAN",
    objekId: k.p.id,
    dataSebelum: { perubahanId: k.b.id, nomor: k.b.nomor, status: statusBaris(k.b, tanggalWib(k.sekarang)) },
    dataSesudah: { perubahanId: k.b.id, nomor: k.b.nomor, pesanan: k.p.nomor, ...dataSesudah },
    alasan: alasan ?? null,
    perangkat: k.perangkat,
  });
}

async function nilaiDampak(k: Konteks, n: { bahan: string; jadwal: string; pekerjaanBerjalan: string }): Promise<void> {
  await perbaruiBaris(k, {
    dampak_bahan: n.bahan,
    dampak_jadwal: n.jadwal,
    dampak_pekerjaan: n.pekerjaanBerjalan,
    dinilai_oleh: k.pelaku.id,
    dinilai_pada: k.sekarang,
  });
  await audit(k, "PERUBAHAN_ORDER_DINILAI", { penilaian: n });
}

/**
 * Draf revisi dari versi yang dipakai pesanan; setelah pelanggan menolak atau revisi kedaluwarsa, dari revisi
 * terakhir agar negosiasi berlanjut. Draf penawaran yang tertinggal dari permintaan yang dibatalkan dipakai lagi,
 * karena versi penawaran tidak bisa dihapus dan satu penawaran hanya boleh punya satu draf.
 */
async function buatRevisi(k: Konteks): Promise<void> {
  const { trx, b } = k;
  const semua = await trx
    .selectFrom("versi_penawaran")
    .select(["id", "nomor_versi", "status"])
    .where("penawaran_id", "=", b.penawaran_id)
    .orderBy("nomor_versi", "desc")
    .forUpdate()
    .execute();
  const asalId = b.versi_revisi_id ?? b.versi_asal_id;
  const draf = semua.find((v) => v.status === "DRAF");
  const tujuan = draf === undefined ? { penawaranId: b.penawaran_id, nomorVersi: (semua.at(0)?.nomor_versi ?? 0) + 1 } : { drafId: draf.id };
  const revisiId = await salinIsiVersi(trx, asalId, tujuan, k.pelaku.id, k.sekarang);
  await perbaruiBaris(k, { versi_revisi_id: revisiId });
  const nomorVersi = draf?.nomor_versi ?? (semua.at(0)?.nomor_versi ?? 0) + 1;
  await audit(k, "PERUBAHAN_ORDER_REVISI_DIBUAT", { penawaran: b.nomor_penawaran, versi: nomorVersi, dariVersiId: asalId });
}

function selisih(b: BarisPerubahan) {
  const totalLamaRp = Number(b.total_lama_rp);
  const totalBaruRp = Number(b.total_baru_rp ?? 0);
  return { totalLamaRp, totalBaruRp, selisihRp: totalBaruRp - totalLamaRp, dpLamaRp: Number(b.dp_lama_rp ?? 0), dpBaruRp: Number(b.dp_baru_rp ?? 0) };
}

async function ajukanOwner(k: Konteks): Promise<void> {
  const { b, p } = k;
  const u = selisih(b);
  const tanda = u.selisihRp > 0 ? "+" : u.selisihRp < 0 ? "−" : "";
  const rincian = [
    { label: "Pesanan", nilai: `${p.nomor} · ${p.judul ?? "Tanpa judul"}` },
    { label: "Pelanggan", nilai: p.nama_pelanggan ?? "Pelanggan" },
    { label: "Permintaan", nilai: b.permintaan },
    { label: "Dampak bahan", nilai: b.dampak_bahan ?? "-" },
    { label: "Dampak jadwal", nilai: b.dampak_jadwal ?? "-" },
    { label: "Pekerjaan berjalan", nilai: b.dampak_pekerjaan ?? "-" },
    { label: "Pekerjaan", nilai: k.pekerjaan.map((x) => namaJalur(x.jalur)).join(", ") },
    { label: "Penawaran revisi", nilai: `${b.nomor_penawaran} versi ${String(b.revisi_nomor ?? "-")} (disetujui pelanggan)` },
    { label: "Total lama", nilai: rupiah(u.totalLamaRp) },
    { label: "Total baru", nilai: rupiah(u.totalBaruRp) },
    { label: "Selisih", nilai: `${tanda}${rupiah(Math.abs(u.selisihRp))}` },
    { label: "Syarat DP lama", nilai: rupiah(u.dpLamaRp) },
    { label: "Syarat DP baru", nilai: rupiah(u.dpBaruRp) },
  ];
  const hasil = await ajukanPersetujuan(
    k.trx,
    { id: k.pelaku.id, peran: k.pelaku.peran },
    {
      jenis: "PERUBAHAN_ORDER",
      ringkasan: `Perubahan order ${b.nomor} pesanan ${p.nomor}`,
      nominalRp: Math.abs(u.selisihRp),
      rujukan: { jenis: "PERUBAHAN_ORDER", id: b.id, nomor: b.nomor },
      rincian,
      lampiran: [],
    },
    { sekarang: k.sekarang },
  );
  if (!hasil.perluPersetujuan) throw new Error("Perubahan order dari selain Owner wajib masuk antrean persetujuan (N67).");
  await perbaruiBaris(k, { persetujuan_id: hasil.id });
  await audit(k, "PERUBAHAN_ORDER_DIAJUKAN", { persetujuan: hasil.nomor, ...u });
}

async function terapkan(k: Konteks): Promise<void> {
  const { trx, b, p } = k;
  const revisiId = b.versi_revisi_id;
  if (revisiId === null) throw buatGalat("TRANSISI_TIDAK_SAH", "Belum ada penawaran revisi yang disetujui pelanggan.");
  if (b.persetujuan_id !== null) {
    await pastikanDisetujui(trx, b.persetujuan_id, { jenis: "PERUBAHAN_ORDER", rujukan: { jenis: "PERUBAHAN_ORDER", id: b.id } });
  }
  if (p.versi_penawaran_id !== b.versi_asal_id) {
    throw buatGalat("TRANSISI_TIDAK_SAH", "Pesanan sudah memakai versi penawaran lain. Batalkan permintaan ini lalu catat ulang.");
  }
  const item = await trx
    .selectFrom("item_penawaran as i")
    .leftJoin("varian_produk as vp", "vp.id", "i.varian_produk_id")
    .select(["i.id", "i.jalur", "i.deskripsi", "i.spesifikasi", "i.lebar_cm", "i.tinggi_cm", "i.jumlah", "i.satuan"])
    .select(["i.harga_satuan_rp", "i.subtotal_rp", "i.varian_produk_id", "i.kode_varian", "vp.produk_id"])
    .where("i.versi_penawaran_id", "=", revisiId)
    .orderBy("i.urutan")
    .execute();
  const jalurPekerjaan = new Map(k.pekerjaan.map((x) => [x.jalur, x.id]));
  const jalurBaru = [...new Set(item.map((i) => i.jalur))].sort();
  if (jalurBaru.join() !== [...jalurPekerjaan.keys()].sort().join()) {
    throw buatGalat(
      "TRANSISI_TIDAK_SAH",
      "Penawaran revisi mengubah jalur pekerjaan (Cetak atau Proyek). Perubahan jalur belum didukung; catat sebagai pesanan baru.",
    );
  }
  const drafLama = await trx
    .selectFrom("invoice")
    .select("id")
    .where("penawaran_id", "=", b.penawaran_id)
    .where("versi_penawaran_id", "<>", revisiId)
    .where("status", "=", "DRAF")
    .executeTakeFirst();
  if (drafLama !== undefined) {
    throw buatGalat("TRANSISI_TIDAK_SAH", "Masih ada draf invoice dari versi lama. Terbitkan atau void dulu agar tagihan selisih benar.");
  }

  // Urutan penting: penerapan dicatat dulu, karena pemicu pesanan hanya mengizinkan pindah versi lewat penerapan.
  await perbaruiBaris(k, { diterapkan_oleh: k.pelaku.id, diterapkan_pada: k.sekarang });
  const urutanAkhir = await trx
    .selectFrom("item_pesanan")
    .select((eb) => eb.fn.coalesce(eb.fn.max("urutan"), eb.lit(0)).as("n"))
    .where("pesanan_id", "=", p.id)
    .executeTakeFirstOrThrow();
  await trx
    .insertInto("item_pesanan")
    .values(
      item.map((i, n) => ({
        pesanan_id: p.id,
        urutan: urutanAkhir.n + n + 1,
        pekerjaan_id: jalurPekerjaan.get(i.jalur) ?? null,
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
        dibuat_pada: k.sekarang,
        dibuat_oleh: k.pelaku.id,
      })),
    )
    .execute();
  const versi = await trx.selectFrom("versi_penawaran").select(["total_rp", "diskon_rp"]).where("id", "=", revisiId).executeTakeFirstOrThrow();
  const biaya = await trx.selectFrom("biaya_penawaran").select("nominal_rp").where("versi_penawaran_id", "=", revisiId).execute();
  const u = selisih(b);
  await trx
    .updateTable("pesanan")
    .set((eb) => ({
      versi_penawaran_id: revisiId,
      total_rp: Number(versi.total_rp),
      biaya_tambahan_rp: biaya.reduce((n, x) => n + Number(x.nominal_rp), 0),
      diskon_rp: Number(versi.diskon_rp ?? 0),
      dp_syarat_rp: u.dpBaruRp,
      diubah_pada: k.sekarang,
      diubah_oleh: k.pelaku.id,
      versi: eb("versi", "+", 1),
    }))
    .where("id", "=", p.id)
    .execute();
  // Ikuti sistem (N67): DP versi revisi ditagih selisihnya seperti DP biasa; harga turun tidak menambah tagihan.
  const invoice = await buatInvoiceDpOtomatis(trx, b.penawaran_id, k.sekarang);
  // Syarat DP turun dan dana terverifikasi sudah mencukupi: pekerjaan yang menunggu DP maju seperti DP terverifikasi.
  const dana = await bacaDanaBersih(trx, p.id);
  if (p.status === "MENUNGGU_DP" && dana.terverifikasiRp - dana.direfundRp >= u.dpBaruRp) {
    await pindahkanPekerjaanOtomatis(trx, p, new Map([["MENUNGGU_DP", "PROSES_DESAIN"]]), "PERUBAHAN_ORDER", k.pelaku.id, k.sekarang);
  }
  await audit(k, "PERUBAHAN_ORDER_DITERAPKAN", {
    persetujuan: b.apv_nomor,
    versiLamaId: b.versi_asal_id,
    versiBaruId: revisiId,
    ...u,
    invoiceSelisih: invoice === null ? null : (invoice.nomor ?? "draf, rekening resmi belum diatur"),
  });
}

async function batalkan(k: Konteks, alasan: string): Promise<void> {
  await perbaruiBaris(k, { dibatalkan_oleh: k.pelaku.id, dibatalkan_pada: k.sekarang, alasan_batal: alasan });
  await audit(k, "PERUBAHAN_ORDER_DIBATALKAN", { versiRevisiId: k.b.versi_revisi_id }, alasan);
}
