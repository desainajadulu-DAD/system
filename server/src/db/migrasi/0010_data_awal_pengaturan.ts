import { sql, type Kysely } from "kysely";

/**
 * Data awal pengaturan sistem (TASK-015 langkah 2; PGT-01).
 *
 * Nilai awal hanya dari keputusan Owner 6 Desember 2026 (`docs/keputusan-terbuka.md`) dan SOP operasional
 * (`docs/bisnis/03-sop-operasional.md`, DP 50%); tidak ada angka yang dikarang (R18). Pengaturan yang belum
 * diputuskan Owner (rekening resmi G1, lokasi dan radius absensi N3, jam kerja N6) dibiarkan kosong sehingga
 * fitur yang membutuhkannya menolak berjalan (PGT-03).
 *
 * Label, kelompok, keterangan, dan sumber sama dengan data contoh kontrak `pengaturan` (TASK-018).
 */
const TANGGAL_KEPUTUSAN = "2026-12-06";

interface DataAwal {
  kunci: string;
  jenis: "persen_bp" | "rupiah" | "hari" | "kali" | "meter" | "teks";
  label: string;
  kelompok: "Pembayaran" | "Persetujuan" | "Penawaran dan desain" | "Absensi";
  keterangan: string;
  sumber: string;
  /** Angka nilai awal; `null` bila belum diputuskan Owner. Semua nilai awal saat ini berupa angka. */
  nilaiAwal: number | null;
}

const DATA_AWAL: readonly DataAwal[] = [
  {
    kunci: "dp_persen",
    jenis: "persen_bp",
    label: "Persentase DP",
    kelompok: "Pembayaran",
    keterangan: "Pesanan masuk produksi setelah DP ini terverifikasi.",
    sumber: "SOP operasional",
    nilaiAwal: 5000,
  },
  {
    kunci: "rekening_resmi",
    jenis: "teks",
    label: "Rekening dan e-wallet resmi",
    kelompok: "Pembayaran",
    keterangan: "Tujuan transfer yang dicantumkan di invoice.",
    sumber: "Keputusan G1 (terbuka)",
    nilaiAwal: null,
  },
  {
    kunci: "batas_persetujuan_owner",
    jenis: "rupiah",
    label: "Batas persetujuan Owner",
    kelompok: "Persetujuan",
    keterangan: "Diskon, refund, void, PO, dan penyesuaian di atas nilai ini butuh persetujuan Owner.",
    sumber: "Keputusan A5",
    nilaiAwal: 30_000,
  },
  {
    kunci: "tindak_lanjut_penawaran",
    jenis: "hari",
    label: "Pengingat tindak lanjut penawaran",
    kelompok: "Penawaran dan desain",
    keterangan: "Penawaran tanpa jawaban selama ini memunculkan pengingat.",
    sumber: "Keputusan E5",
    nilaiAwal: 1,
  },
  {
    kunci: "revisi_gratis_printshop",
    jenis: "kali",
    label: "Revisi gratis printshop",
    kelompok: "Penawaran dan desain",
    keterangan: "Revisi desain tanpa biaya untuk Jalur Cetak.",
    sumber: "Keputusan E4",
    nilaiAwal: 3,
  },
  {
    kunci: "revisi_gratis_desain_3d",
    jenis: "kali",
    label: "Revisi gratis desain 3D",
    kelompok: "Penawaran dan desain",
    keterangan: "Revisi desain 3D tanpa biaya untuk Jalur Proyek.",
    sumber: "Keputusan E4",
    nilaiAwal: 2,
  },
  {
    kunci: "lokasi_absensi",
    jenis: "teks",
    label: "Titik lokasi absensi",
    kelompok: "Absensi",
    keterangan: "Koordinat toko dan workshop untuk absen swafoto.",
    sumber: "Keputusan N3 (terbuka)",
    nilaiAwal: null,
  },
  {
    kunci: "radius_absensi",
    jenis: "meter",
    label: "Radius absensi",
    kelompok: "Absensi",
    keterangan: "Jarak maksimal dari titik lokasi agar absen dianggap sah.",
    sumber: "Keputusan N3 (terbuka)",
    nilaiAwal: null,
  },
  {
    kunci: "jam_kerja",
    jenis: "teks",
    label: "Jam kerja",
    kelompok: "Absensi",
    keterangan: "Jam masuk dan pulang per hari.",
    sumber: "Keputusan N6 (terbuka)",
    nilaiAwal: null,
  },
];

/** Pengaturan yang ditahan `down()` karena sudah punya riwayat tidak diisi ulang (`ON CONFLICT DO NOTHING`). */
export async function up(db: Kysely<unknown>): Promise<void> {
  for (const [indeks, p] of DATA_AWAL.entries()) {
    const berlakuSejak = p.nilaiAwal === null ? null : TANGGAL_KEPUTUSAN;
    await sql`
      INSERT INTO pengaturan (kunci, jenis, label, kelompok, keterangan, sumber, urutan, nilai_awal_angka, berlaku_sejak)
      VALUES (${p.kunci}, ${p.jenis}, ${p.label}, ${p.kelompok}, ${p.keterangan}, ${p.sumber}, ${indeks + 1},
              ${p.nilaiAwal}, ${berlakuSejak})
      ON CONFLICT (kunci) DO NOTHING
    `.execute(db);
  }
}

/** Hapus data awal yang belum punya riwayat; pengaturan yang sudah diubah Owner ditahan foreign key. */
export async function down(db: Kysely<unknown>): Promise<void> {
  const kunci = DATA_AWAL.map((p) => p.kunci);
  await sql`
    DELETE FROM pengaturan p
    WHERE p.kunci IN (${sql.join(kunci)})
      AND NOT EXISTS (SELECT 1 FROM riwayat_pengaturan r WHERE r.pengaturan_id = p.id)
  `.execute(db);
}
