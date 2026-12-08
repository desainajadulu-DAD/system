import { sql, type Kysely } from "kysely";

/**
 * Data awal 8 peran (PRD bagian 2) dan matriks hak akses awal per modul (TASK-010 langkah 2).
 *
 * Sumber tiap baris disebut di komentar. Matriks ini adalah tafsiran awal dari PRD bagian 2 dan 4,
 * `docs/workflow-tim.md` bagian 2, serta keputusan N16 dan N17; menunggu konfirmasi Owner (keputusan N18).
 * Hak atas data milik sendiri (absen sendiri ABS-01, pengajuan izin ABS-05, slip gaji sendiri GAJ-05)
 * berlaku untuk semua karyawan dan diperiksa server di modulnya, bukan lewat matriks ini.
 *
 * Isi data diulang di sini (tidak diimpor dari kode aplikasi) agar migrasi tidak berubah bila kode berubah.
 * `ON CONFLICT DO NOTHING` membuat migrasi aman dijalankan ulang.
 */

type Tindakan = "LIHAT" | "KELOLA" | "SETUJUI";

const L: Tindakan[] = ["LIHAT"];
const LK: Tindakan[] = ["LIHAT", "KELOLA"];
const LS: Tindakan[] = ["LIHAT", "SETUJUI"];
const LKS: Tindakan[] = ["LIHAT", "KELOLA", "SETUJUI"];

/** Kode, nama tampilan, dan apakah peran ini dipakai akun internal (karyawan). */
const PERAN: readonly (readonly [kode: string, nama: string, akunInternal: boolean])[] = [
  ["OWNER", "Owner", true],
  ["MANAGER", "Manager", true],
  ["ADMIN", "Admin", true],
  ["DESAINER", "Desainer", true],
  ["PERIKLANAN", "Periklanan", true],
  ["KEPALA_PRODUKSI", "Kepala produksi", true],
  ["PRODUKSI", "Produksi", true],
  // Pelanggan tidak punya akun internal (PRD bagian 2); barisnya ada untuk matriks tautan dan aplikasi member.
  ["PELANGGAN", "Pelanggan", false],
];

/** Semua modul internal PRD bagian 4 (tanpa WEB, SIT, MBR, dan LNJ yang bukan modul data internal). */
const MODUL_INTERNAL = [
  "AKS", "PGT", "MST", "PLG", "PNW", "PSN", "DSN", "SPK", "QC", "SRT", "BYR", "KSR", "TTS",
  "NTF", "KMP", "ABS", "SOP", "GAJ", "KAS", "STK", "HPP", "APV", "LAP", "KNL", "MIG",
] as const;

const MATRIKS: Record<string, Record<string, Tindakan[]>> = {
  // PRD bagian 2: Owner memegang semua modul; semua tindakannya tetap tercatat di jejak audit.
  OWNER: Object.fromEntries(MODUL_INTERNAL.map((modul) => [modul, LKS])),

  MANAGER: {
    MST: L, // PRD 2: tidak mengubah harga katalog tanpa persetujuan Owner
    PLG: L,
    PNW: L,
    PSN: LK, // PSN-08 menutup pesanan
    DSN: L,
    SPK: L,
    QC: LS, // QC-03 hasil TOLAK wajib keputusan Manager
    SRT: L,
    BYR: LKS, // BYR-05 verifikasi; BYR-10 mentransfer refund
    KSR: LS, // KSR-06 memverifikasi tutup kasir
    TTS: L,
    NTF: LK, // NTF-02 mengubah templat pesan
    KMP: LK, // KMP-03 menetapkan tindakan komplain
    ABS: LS, // ABS-03 melihat swafoto dan lokasi; ABS-05, ABS-06 menyetujui izin dan lembur
    SOP: LKS, // SOP-01 memverifikasi tutup toko; SOP-04 mengubah isi checklist
    GAJ: LK, // GAJ-04 memeriksa draf; GAJ-05 melihat semua slip
    KAS: LK, // workflow-tim bagian 2: mencatat pengeluaran
    APV: LS, // N16 membuka antrean; N17 memutuskan langkah Manager
    LAP: L, // PRD 2: laporan
  },

  ADMIN: {
    MST: L, // katalog dan harga untuk penawaran dan kasir (PNW-01, KSR-03)
    PLG: LK, // PRD 2: pelanggan
    PNW: LK, // PRD 2: penawaran dan tindak lanjut
    PSN: LK, // PSN-01 pesanan cepat dari kasir
    DSN: L,
    SPK: LK, // PRD 2: SPK
    QC: LK, // QC-02 QC Jalur Cetak
    SRT: LK, // SRT-05 serah terima Jalur Cetak
    BYR: LK, // BYR-04 mencatat pembayaran; tidak memverifikasi (BYR-05)
    KSR: LK, // PRD 2: kasir; KSR-06 menghitung uang fisik
    TTS: LK, // TTS-01 mencabut dan membuat ulang tautan
    NTF: L, // NTF-01 kirim WhatsApp satu ketuk; templat diubah Manager (NTF-02)
    KMP: LK, // KMP-01 mencatat komplain
    SOP: LK, // SOP-01 checklist buka dan tutup toko
    APV: L, // N16 membuka antrean; N17 Admin tidak memutuskan
  },

  DESAINER: {
    PSN: L, // antrean desain berasal dari pesanan; data pembayaran disaring server (PRD 2)
    DSN: LK, // PRD 2: antrean desain, revisi, file final
    SPK: LK, // PRD 2: produksi cetak; SPK-02 penanggung jawab cetak
  },

  PERIKLANAN: {
    MST: L, // PRD 2: katalog untuk konten
    LAP: L, // LAP-04 laporan sumber pelanggan per kanal
    KNL: LK, // PRD 2: pengaturan kanal digital
  },

  KEPALA_PRODUKSI: {
    PSN: L, // PSN-10 survei lokasi Jalur Proyek
    SPK: LK, // PRD 2: SPK workshop, status, foto progres
    QC: LK, // QC-02 QC Jalur Proyek
    SRT: LK, // SRT-03, SRT-05 serah terima dan instalasi workshop
    SOP: LK, // SOP-01 checklist workshop harian
  },

  PRODUKSI: {
    SPK: LK, // PRD 2: daftar pekerjaan, status, foto progres
    SRT: LK, // workflow-tim bagian 2: instalasi
  },

  PELANGGAN: {
    TTS: L, // PRD 2: tautan status, hanya pesanannya sendiri
    MBR: L, // PRD 2: aplikasi member
  },
};

function barisHakAkses(): [kode: string, modul: string, tindakan: Tindakan][] {
  return Object.entries(MATRIKS).flatMap(([kode, perModul]) =>
    Object.entries(perModul).flatMap(([modul, daftar]) => daftar.map((t) => [kode, modul, t] as [string, string, Tindakan])),
  );
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    INSERT INTO peran (kode, nama, akun_internal)
    VALUES ${sql.join(PERAN.map(([kode, nama, internal]) => sql`(${kode}, ${nama}, ${internal})`))}
    ON CONFLICT (kode) DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO hak_akses (peran_id, modul, tindakan)
    SELECT p.id, v.modul, v.tindakan
    FROM (VALUES ${sql.join(barisHakAkses().map(([k, m, t]) => sql`(${k}, ${m}, ${t})`))}) AS v (kode, modul, tindakan)
    JOIN peran p ON p.kode = v.kode
    ON CONFLICT (peran_id, modul, tindakan) DO NOTHING
  `.execute(db);
}

/** Hapus data awal. Peran yang sudah dipakai akun dibiarkan (tidak ada penghapusan diam-diam). */
export async function down(db: Kysely<unknown>): Promise<void> {
  const kodePeran = PERAN.map(([kode]) => kode);
  await sql`
    DELETE FROM hak_akses h USING peran p
    WHERE h.peran_id = p.id AND p.kode IN (${sql.join(kodePeran)})
  `.execute(db);
  await sql`
    DELETE FROM peran p
    WHERE p.kode IN (${sql.join(kodePeran)})
      AND NOT EXISTS (SELECT 1 FROM peran_pengguna pp WHERE pp.peran_id = p.id)
  `.execute(db);
}
