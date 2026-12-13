import { sql, type Kysely } from "kysely";

/**
 * Data awal satuan resmi (TASK-019; MST-01): semua kode di `docs/bisnis/02-master-satuan.md` bagian 2
 * ditambah `BLOK` (keputusan A4). RIM, PACK, BOX, dan LOT ditambahkan lewat migrasi baru setelah keputusan A3.
 *
 * Isi data diulang di sini (tidak diimpor dari kode aplikasi) agar migrasi tidak berubah bila kode berubah.
 * Urutan baris = urutan tampil. `ON CONFLICT DO NOTHING` membuat migrasi aman dijalankan ulang.
 */
const DATA_AWAL: readonly (readonly [kode: string, simbol: string, nama: string, penggunaan: string, catatan: string | null])[] = [
  ["PCS", "pcs", "Pieces / buah", "Produk yang dihitung satu per satu", null],
  ["LBR", "lembar", "Lembar", "Media cetak atau bahan berbentuk lembar", null],
  ["BUKU", "buku", "Buku", "Nota, invoice, kwitansi, dan cetakan berjilid", null],
  ["SET", "set", "Paket lengkap", "Gabungan beberapa komponen", null],
  ["UNIT", "unit", "Unit barang", "Gerobak, container, furniture, signage", null],
  ["PROYEK", "proyek", "Pekerjaan/proyek", "Desain dan pekerjaan berdasarkan ruang lingkup", null],
  ["M2", "m²", "Meter persegi", "Luas bidang atau material", null],
  ["M", "m", "Meter", "Panjang material", null],
  ["M1", "m'", "Meter lari", "Pekerjaan atau material berdasarkan panjang", null],
  ["ROLL", "roll", "Gulungan", "Vinyl, sticker, banner, dan material gulungan", null],
  ["BATANG", "batang", "Batang material", "Besi hollow atau profil", null],
  ["KG", "kg", "Kilogram", "Material berdasarkan berat", null],
  ["GR", "gram", "Gram", "Material berdasarkan berat kecil", null],
  ["L", "liter", "Liter", "Cat, cairan, dan bahan finishing", null],
  ["ML", "ml", "Mililiter", "Cairan dalam volume kecil", null],
  ["TITIK", "titik", "Titik instalasi", "Lampu, listrik, atau titik pekerjaan", null],
  ["JAM", "jam", "Jam kerja", "Jasa berdasarkan durasi, jika diberlakukan", null],
  ["HARI", "hari", "Hari kerja", "Sewa atau jasa berdasarkan durasi, jika diberlakukan", null],
  [
    "BLOK",
    "blok",
    "Blok",
    "Nota / invoice / NCR",
    "Ditambahkan atas keputusan A4: 1 blok = 50 lembar. Satuan RIM, PACK, BOX, LOT menunggu keputusan A3.",
  ],
];

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    INSERT INTO satuan (kode, simbol, nama, penggunaan, catatan, urutan)
    VALUES ${sql.join(
      DATA_AWAL.map(([kode, simbol, nama, penggunaan, catatan], i) => sql`(${kode}, ${simbol}, ${nama}, ${penggunaan}, ${catatan}, ${i + 1})`),
    )}
    ON CONFLICT (kode) DO NOTHING
  `.execute(db);
}

/** Hapus data awal; satuan yang sudah dirujuk bahan atau konversi dibiarkan (tidak ada penghapusan diam-diam). */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DELETE FROM satuan s
    WHERE s.kode IN (${sql.join(DATA_AWAL.map(([kode]) => kode))})
      AND NOT EXISTS (SELECT 1 FROM bahan b WHERE b.satuan_pakai_id = s.id)
      AND NOT EXISTS (SELECT 1 FROM konversi_satuan k WHERE s.id IN (k.satuan_asal_id, k.satuan_tujuan_id))
  `.execute(db);
}
