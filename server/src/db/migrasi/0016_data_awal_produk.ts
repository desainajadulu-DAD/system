import { sql, type Kysely } from "kysely";

/**
 * Data awal 18 produk P01–P12 dan W01–W06 (TASK-020; MST-06; keputusan A4, B1–B8), semuanya `DRAF` dan
 * tanpa harga. Sumber tiap nilai: `docs/bisnis/02-master-satuan.md` bagian 3 dan 4 serta
 * `01-katalog-workshop.md`. Bila dokumen memberi lebih dari satu pilihan atau rentang yang belum pasti, nilainya
 * kosong dan kutipan dokumennya disimpan di `catatan_sumber`; Owner yang memilih.
 *
 * Isi data diulang di sini (tidak diimpor dari kode aplikasi) agar migrasi tidak berubah bila kode berubah.
 * Sama persis dengan data contoh layar TASK-023 (dijaga tes `tes/integrasi/master-produk.test.ts`).
 * Waktu dibuat dan diubah memakai tanggal data awal, agar layar bisa menandai produk yang belum pernah diubah.
 */
const WAKTU_DATA_AWAL = "2026-12-11T00:00:00+07:00";

interface ProdukAwal {
  kode: string;
  nama: string;
  kategori: string;
  satuanJual: string | null;
  satuanProduksi: string | null;
  estimasi: readonly [min: number, maks: number, satuan: "HARI_KERJA" | "MINGGU"] | null;
  catatanSumber: string | null;
  varian: readonly (readonly [nama: string, spesifikasi: string | null, moq: number | null])[];
}

const DATA_AWAL: readonly ProdukAwal[] = [
  {
    kode: "P01",
    nama: "Paperbag Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: PCS, LBR, M2 sesuai material. MOQ 100 PCS (keputusan B4).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P02",
    nama: "Tote Bag Custom",
    kategori: "Tas & Apparel",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: PCS; bahan kain dapat dihitung M atau M2. MOQ 100 PCS (keputusan B5).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P03",
    nama: "Paper Cup Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: PCS atau LOT produksi. MOQ menurut dokumen: 500–1.000 PCS (belum pasti). Kapasitas oz adalah varian.",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "P04",
    nama: "Kaos & Hoodie",
    kategori: "Apparel",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: PCS; kain dapat dihitung M atau KG. MOQ keputusan B6. Ukuran XS–XXXL adalah varian, bukan satuan.",
    varian: [["Sablon DTF", null, 2], ["Sablon standar", null, 12]],
  },
  {
    kode: "P05",
    nama: "ID Card & Lanyard",
    kategori: "Identitas",
    satuanJual: null,
    satuanProduksi: "PCS",
    estimasi: null,
    catatanSumber: "Satuan jual menurut dokumen: PCS atau SET (bila SET, komposisi wajib dijelaskan). MOQ menurut dokumen: ID card instan 1 PCS, bulk 50 PCS.",
    varian: [["ID card instan", null, 1], ["ID card bulk", null, 50]],
  },
  {
    kode: "P06",
    nama: "Stempel",
    kategori: "Identitas & Administrasi",
    satuanJual: "PCS",
    satuanProduksi: "PCS",
    estimasi: null,
    catatanSumber: "Menurut dokumen: dapat dipesan satuan.",
    varian: [["Varian utama", null, 1]],
  },
  {
    kode: "P07",
    nama: "Nota / Invoice / NCR",
    kategori: "Administrasi",
    satuanJual: "BLOK",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: blok dan LBR. MOQ 40 blok (keputusan A4 dan B7). Jumlah rangkap dicantumkan sebagai spesifikasi.",
    varian: [["Varian utama", "1 blok = 50 lembar", 40]],
  },
  {
    kode: "P08",
    nama: "Packaging Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: PCS, LBR, M2 sesuai material. MOQ menurut dokumen: 100–500 PCS sesuai tipe (tipe belum dirinci).",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "P09",
    nama: "Menu / Brosur / Flyer",
    kategori: "Media Promosi",
    satuanJual: "LBR",
    satuanProduksi: "LBR",
    estimasi: null,
    catatanSumber: "MOQ menurut dokumen: sesuai jenis cetakan; katalog menyebut 100 LBR untuk layanan terkait (belum pasti).",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "P10",
    nama: "Sticker Custom",
    kategori: "Label & Sticker",
    satuanJual: "LBR",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: LBR, M2, atau ROLL sesuai bahan. Jangan mencampur lembar, meter, dan roll dalam satu varian.",
    varian: [["Lembar A3", "Ukuran A3", 1]],
  },
  {
    kode: "P11",
    nama: "Undangan",
    kategori: "Media Cetak",
    satuanJual: "PCS",
    satuanProduksi: "PCS",
    estimasi: null,
    catatanSumber: "MOQ 100 PCS (keputusan B8).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P12",
    nama: "Banner / Spanduk",
    kategori: "Media Promosi",
    satuanJual: "PCS",
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan produksi menurut dokumen: M2 atau M1 sesuai metode produksi. Dijual per PCS berdasarkan ukuran pesanan.",
    varian: [["Varian utama", "Ukuran custom", null]],
  },
  {
    kode: "W01",
    nama: "Desain 3D Interior & Eksterior",
    kategori: "Desain",
    satuanJual: "PROYEK",
    satuanProduksi: null,
    estimasi: [3, 7, "HARI_KERJA"],
    catatanSumber: "Durasi 3–7 hari kerja (keputusan B1). Quotation wajib menyebut area, output, jumlah revisi, dan batas pekerjaan.",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "W02",
    nama: "Gerobak Custom",
    kategori: "Produk Fabrikasi",
    satuanJual: "UNIT",
    satuanProduksi: null,
    estimasi: [2, 3, "MINGGU"],
    catatanSumber: "Estimasi rata-rata 2–3 minggu setelah brief dan quotation disepakati (01-katalog-workshop.md). Ukuran custom, mulai 80 × 60 cm.",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "W03",
    nama: "Container Booth",
    kategori: "Produk Fabrikasi",
    satuanJual: "UNIT",
    satuanProduksi: null,
    estimasi: [2, 3, "MINGGU"],
    catatanSumber: "Durasi 2–3 minggu (keputusan B2). Ukuran 10/20/40 ft adalah varian; modifikasi dicatat terpisah.",
    varian: [["Container 10 ft", "10 ft", null], ["Container 20 ft", "20 ft", null], ["Container 40 ft", "40 ft", null]],
  },
  {
    kode: "W04",
    nama: "Furniture Cafe & Bar",
    kategori: "Furniture",
    satuanJual: null,
    satuanProduksi: null,
    estimasi: [2, 3, "MINGGU"],
    catatanSumber: "Satuan jual menurut dokumen: PCS untuk satu barang atau SET untuk paket. Estimasi rata-rata 2–3 minggu (01-katalog-workshop.md).",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "W05",
    nama: "Signage & Neon Box",
    kategori: "Signage",
    satuanJual: null,
    satuanProduksi: null,
    estimasi: null,
    catatanSumber: "Satuan jual menurut dokumen: UNIT atau SET sesuai bentuk pesanan. Estimasi pengerjaan belum ada di dokumen.",
    varian: [["Varian utama", null, null]],
  },
  {
    kode: "W06",
    nama: "Fit-out & Interior",
    kategori: "Jasa Konstruksi Interior",
    satuanJual: "PROYEK",
    satuanProduksi: null,
    estimasi: [3, 4, "MINGGU"],
    catatanSumber: "Durasi 3–4 minggu (keputusan B3). Rincian pekerjaan dihitung per M2, M1, PCS, TITIK, atau satuan lain.",
    varian: [["Varian utama", null, null]],
  },
];

export async function up(db: Kysely<unknown>): Promise<void> {
  for (const p of DATA_AWAL) {
    const [min, maks, satuanEstimasi] = p.estimasi ?? [null, null, null];
    await sql`
      INSERT INTO produk (kode, nama, kategori, jalur, satuan_jual_id, satuan_produksi_id, estimasi_min, estimasi_maks,
        estimasi_satuan, catatan_sumber, dibuat_pada, diubah_pada)
      VALUES (${p.kode}, ${p.nama}, ${p.kategori}, ${p.kode.startsWith("P") ? "CETAK" : "PROYEK"},
        (SELECT id FROM satuan WHERE kode = ${p.satuanJual}), (SELECT id FROM satuan WHERE kode = ${p.satuanProduksi}),
        ${min}, ${maks}, ${satuanEstimasi}, ${p.catatanSumber}, ${WAKTU_DATA_AWAL}, ${WAKTU_DATA_AWAL})
      ON CONFLICT (kode) DO NOTHING
    `.execute(db);
    await sql`
      INSERT INTO varian_produk (produk_id, kode, urutan, nama, spesifikasi, moq, dibuat_pada, diubah_pada)
      SELECT pr.id, v.kode, v.urutan, v.nama, v.spesifikasi, v.moq, ${WAKTU_DATA_AWAL}, ${WAKTU_DATA_AWAL}
      FROM (VALUES ${sql.join(
        p.varian.map(([nama, spesifikasi, moq], i) => sql`(${`${p.kode}-V${String(i + 1)}`}, ${i + 1}::int, ${nama}, ${spesifikasi}::text, ${moq}::int)`),
      )}) AS v (kode, urutan, nama, spesifikasi, moq)
      JOIN produk pr ON pr.kode = ${p.kode}
      ON CONFLICT (kode) DO NOTHING
    `.execute(db);
  }

  // Keputusan A4: 1 blok nota = 50 lembar, terikat ke kemasan varian nota (MST-04).
  await sql`
    INSERT INTO konversi_satuan (varian_produk_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber,
      dibuat_pada, diubah_pada)
    SELECT v.id, (SELECT id FROM satuan WHERE kode = 'BLOK'), (SELECT id FROM satuan WHERE kode = 'LBR'), 50, 1,
      'Keputusan Owner A4: 1 blok = 50 lembar', ${WAKTU_DATA_AWAL}, ${WAKTU_DATA_AWAL}
    FROM varian_produk v WHERE v.kode = 'P07-V1'
    ON CONFLICT DO NOTHING
  `.execute(db);
}

/** Hapus data awal yang belum pernah diubah atau dirujuk (tidak ada penghapusan diam-diam). */
export async function down(db: Kysely<unknown>): Promise<void> {
  const kode = DATA_AWAL.map((p) => p.kode);
  await sql`
    DELETE FROM konversi_satuan k USING varian_produk v
    WHERE k.varian_produk_id = v.id AND v.kode = 'P07-V1' AND k.dibuat_pada = ${WAKTU_DATA_AWAL}
  `.execute(db);
  await sql`
    DELETE FROM varian_produk v USING produk p
    WHERE v.produk_id = p.id AND p.kode IN (${sql.join(kode)}) AND p.versi = 1
      AND NOT EXISTS (SELECT 1 FROM konversi_satuan k WHERE k.varian_produk_id = v.id)
  `.execute(db);
  await sql`
    DELETE FROM produk p
    WHERE p.kode IN (${sql.join(kode)}) AND p.versi = 1
      AND NOT EXISTS (SELECT 1 FROM varian_produk v WHERE v.produk_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM konfirmasi_produk k WHERE k.produk_id = p.id)
  `.execute(db);
}
