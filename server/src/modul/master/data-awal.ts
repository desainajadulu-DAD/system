import type { Estimasi, KodeSatuan, Produk, Satuan, Varian } from "@/kontrak/master/kontrak";

/**
 * Data awal katalog (TASK-020, MST-06), dipakai repositori contoh tahap frontend dan nanti migrasi data awal.
 *
 * Sumber tiap nilai:
 * - Nama, kategori, satuan jual, dan MOQ: `docs/bisnis/02-master-satuan.md` bagian 3 dan 4.
 * - MOQ keputusan Owner B4–B8, satuan nota BLOK (A4), durasi Workshop B1–B3 dan `01-katalog-workshop.md`.
 * - Bila dokumen memberi lebih dari satu pilihan ("PCS atau SET", "PCS, LBR, M2 sesuai material") atau rentang
 *   yang belum pasti ("500–1.000 PCS"), nilainya `null` dan kutipan dokumennya disimpan di `catatanSumber`.
 *   Owner yang memilih; sistem tidak menebak.
 * - Harga, HPP, subkategori, satuan pembelian, kelipatan order, dan durasi Printshop belum ada di dokumen: `null`.
 */

export const DATA_SATUAN: readonly Satuan[] = [
  {
    kode: "PCS",
    simbol: "pcs",
    nama: "Pieces / buah",
    penggunaan: "Produk yang dihitung satu per satu",
    catatan: null,
  },
  {
    kode: "LBR",
    simbol: "lembar",
    nama: "Lembar",
    penggunaan: "Media cetak atau bahan berbentuk lembar",
    catatan: null,
  },
  {
    kode: "BUKU",
    simbol: "buku",
    nama: "Buku",
    penggunaan: "Nota, invoice, kwitansi, dan cetakan berjilid",
    catatan: null,
  },
  {
    kode: "SET",
    simbol: "set",
    nama: "Paket lengkap",
    penggunaan: "Gabungan beberapa komponen",
    catatan: null,
  },
  {
    kode: "UNIT",
    simbol: "unit",
    nama: "Unit barang",
    penggunaan: "Gerobak, container, furniture, signage",
    catatan: null,
  },
  {
    kode: "PROYEK",
    simbol: "proyek",
    nama: "Pekerjaan/proyek",
    penggunaan: "Desain dan pekerjaan berdasarkan ruang lingkup",
    catatan: null,
  },
  {
    kode: "M2",
    simbol: "m²",
    nama: "Meter persegi",
    penggunaan: "Luas bidang atau material",
    catatan: null,
  },
  {
    kode: "M",
    simbol: "m",
    nama: "Meter",
    penggunaan: "Panjang material",
    catatan: null,
  },
  {
    kode: "M1",
    simbol: "m'",
    nama: "Meter lari",
    penggunaan: "Pekerjaan atau material berdasarkan panjang",
    catatan: null,
  },
  {
    kode: "ROLL",
    simbol: "roll",
    nama: "Gulungan",
    penggunaan: "Vinyl, sticker, banner, dan material gulungan",
    catatan: null,
  },
  {
    kode: "BATANG",
    simbol: "batang",
    nama: "Batang material",
    penggunaan: "Besi hollow atau profil",
    catatan: null,
  },
  {
    kode: "KG",
    simbol: "kg",
    nama: "Kilogram",
    penggunaan: "Material berdasarkan berat",
    catatan: null,
  },
  {
    kode: "GR",
    simbol: "gram",
    nama: "Gram",
    penggunaan: "Material berdasarkan berat kecil",
    catatan: null,
  },
  {
    kode: "L",
    simbol: "liter",
    nama: "Liter",
    penggunaan: "Cat, cairan, dan bahan finishing",
    catatan: null,
  },
  {
    kode: "ML",
    simbol: "ml",
    nama: "Mililiter",
    penggunaan: "Cairan dalam volume kecil",
    catatan: null,
  },
  {
    kode: "TITIK",
    simbol: "titik",
    nama: "Titik instalasi",
    penggunaan: "Lampu, listrik, atau titik pekerjaan",
    catatan: null,
  },
  {
    kode: "JAM",
    simbol: "jam",
    nama: "Jam kerja",
    penggunaan: "Jasa berdasarkan durasi, jika diberlakukan",
    catatan: null,
  },
  {
    kode: "HARI",
    simbol: "hari",
    nama: "Hari kerja",
    penggunaan: "Sewa atau jasa berdasarkan durasi, jika diberlakukan",
    catatan: null,
  },
  {
    kode: "BLOK",
    simbol: "blok",
    nama: "Blok",
    penggunaan: "Nota / invoice / NCR",
    catatan: "Ditambahkan atas keputusan A4: 1 blok = 50 lembar. Satuan RIM, PACK, BOX, LOT menunggu keputusan A3.",
  },
];

/** Waktu data awal dibuat; dipakai sebagai `diubahPada` produk yang belum pernah diubah. */
export const WAKTU_DATA_AWAL = "2026-12-11T00:00:00+07:00";

interface BentukAwal {
  kode: string;
  nama: string;
  kategori: string;
  satuanJual: KodeSatuan | null;
  satuanProduksi?: KodeSatuan | null;
  estimasi?: Estimasi | null;
  catatanSumber?: string | null;
  /** Varian: [nama, spesifikasi, moq]. Kosong berarti satu varian "Varian utama" tanpa MOQ. */
  varian?: readonly (readonly [string, string | null, number | null])[];
}

const AWAL: readonly BentukAwal[] = [
  {
    kode: "P01",
    nama: "Paperbag Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    catatanSumber: "Satuan produksi menurut dokumen: PCS, LBR, M2 sesuai material. MOQ 100 PCS (keputusan B4).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P02",
    nama: "Tote Bag Custom",
    kategori: "Tas & Apparel",
    satuanJual: "PCS",
    catatanSumber:
      "Satuan produksi menurut dokumen: PCS; bahan kain dapat dihitung M atau M2. MOQ 100 PCS (keputusan B5).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P03",
    nama: "Paper Cup Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    catatanSumber:
      "Satuan produksi menurut dokumen: PCS atau LOT produksi. MOQ menurut dokumen: 500–1.000 PCS (belum pasti). Kapasitas oz adalah varian.",
  },
  {
    kode: "P04",
    nama: "Kaos & Hoodie",
    kategori: "Apparel",
    satuanJual: "PCS",
    catatanSumber:
      "Satuan produksi menurut dokumen: PCS; kain dapat dihitung M atau KG. MOQ keputusan B6. Ukuran XS–XXXL adalah varian, bukan satuan.",
    varian: [
      ["Sablon DTF", null, 2],
      ["Sablon standar", null, 12],
    ],
  },
  {
    kode: "P05",
    nama: "ID Card & Lanyard",
    kategori: "Identitas",
    satuanJual: null,
    satuanProduksi: "PCS",
    catatanSumber:
      "Satuan jual menurut dokumen: PCS atau SET (bila SET, komposisi wajib dijelaskan). MOQ menurut dokumen: ID card instan 1 PCS, bulk 50 PCS.",
    varian: [
      ["ID card instan", null, 1],
      ["ID card bulk", null, 50],
    ],
  },
  {
    kode: "P06",
    nama: "Stempel",
    kategori: "Identitas & Administrasi",
    satuanJual: "PCS",
    satuanProduksi: "PCS",
    catatanSumber: "Menurut dokumen: dapat dipesan satuan.",
    varian: [["Varian utama", null, 1]],
  },
  {
    kode: "P07",
    nama: "Nota / Invoice / NCR",
    kategori: "Administrasi",
    satuanJual: "BLOK",
    catatanSumber:
      "Satuan produksi menurut dokumen: blok dan LBR. MOQ 40 blok (keputusan A4 dan B7). Jumlah rangkap dicantumkan sebagai spesifikasi.",
    varian: [["Varian utama", "1 blok = 50 lembar", 40]],
  },
  {
    kode: "P08",
    nama: "Packaging Custom",
    kategori: "Kemasan",
    satuanJual: "PCS",
    catatanSumber:
      "Satuan produksi menurut dokumen: PCS, LBR, M2 sesuai material. MOQ menurut dokumen: 100–500 PCS sesuai tipe (tipe belum dirinci).",
  },
  {
    kode: "P09",
    nama: "Menu / Brosur / Flyer",
    kategori: "Media Promosi",
    satuanJual: "LBR",
    satuanProduksi: "LBR",
    catatanSumber:
      "MOQ menurut dokumen: sesuai jenis cetakan; katalog menyebut 100 LBR untuk layanan terkait (belum pasti).",
  },
  {
    kode: "P10",
    nama: "Sticker Custom",
    kategori: "Label & Sticker",
    satuanJual: "LBR",
    catatanSumber:
      "Satuan produksi menurut dokumen: LBR, M2, atau ROLL sesuai bahan. Jangan mencampur lembar, meter, dan roll dalam satu varian.",
    varian: [["Lembar A3", "Ukuran A3", 1]],
  },
  {
    kode: "P11",
    nama: "Undangan",
    kategori: "Media Cetak",
    satuanJual: "PCS",
    satuanProduksi: "PCS",
    catatanSumber: "MOQ 100 PCS (keputusan B8).",
    varian: [["Varian utama", null, 100]],
  },
  {
    kode: "P12",
    nama: "Banner / Spanduk",
    kategori: "Media Promosi",
    satuanJual: "PCS",
    catatanSumber:
      "Satuan produksi menurut dokumen: M2 atau M1 sesuai metode produksi. Dijual per PCS berdasarkan ukuran pesanan.",
    varian: [["Varian utama", "Ukuran custom", null]],
  },
  {
    kode: "W01",
    nama: "Desain 3D Interior & Eksterior",
    kategori: "Desain",
    satuanJual: "PROYEK",
    estimasi: { min: 3, maks: 7, satuan: "HARI_KERJA" },
    catatanSumber:
      "Durasi 3–7 hari kerja (keputusan B1). Quotation wajib menyebut area, output, jumlah revisi, dan batas pekerjaan.",
  },
  {
    kode: "W02",
    nama: "Gerobak Custom",
    kategori: "Produk Fabrikasi",
    satuanJual: "UNIT",
    estimasi: { min: 2, maks: 3, satuan: "MINGGU" },
    catatanSumber:
      "Estimasi rata-rata 2–3 minggu setelah brief dan quotation disepakati (01-katalog-workshop.md). Ukuran custom, mulai 80 × 60 cm.",
  },
  {
    kode: "W03",
    nama: "Container Booth",
    kategori: "Produk Fabrikasi",
    satuanJual: "UNIT",
    estimasi: { min: 2, maks: 3, satuan: "MINGGU" },
    catatanSumber: "Durasi 2–3 minggu (keputusan B2). Ukuran 10/20/40 ft adalah varian; modifikasi dicatat terpisah.",
    varian: [
      ["Container 10 ft", "10 ft", null],
      ["Container 20 ft", "20 ft", null],
      ["Container 40 ft", "40 ft", null],
    ],
  },
  {
    kode: "W04",
    nama: "Furniture Cafe & Bar",
    kategori: "Furniture",
    satuanJual: null,
    estimasi: { min: 2, maks: 3, satuan: "MINGGU" },
    catatanSumber:
      "Satuan jual menurut dokumen: PCS untuk satu barang atau SET untuk paket. Estimasi rata-rata 2–3 minggu (01-katalog-workshop.md).",
  },
  {
    kode: "W05",
    nama: "Signage & Neon Box",
    kategori: "Signage",
    satuanJual: null,
    catatanSumber:
      "Satuan jual menurut dokumen: UNIT atau SET sesuai bentuk pesanan. Estimasi pengerjaan belum ada di dokumen.",
  },
  {
    kode: "W06",
    nama: "Fit-out & Interior",
    kategori: "Jasa Konstruksi Interior",
    satuanJual: "PROYEK",
    estimasi: { min: 3, maks: 4, satuan: "MINGGU" },
    catatanSumber:
      "Durasi 3–4 minggu (keputusan B3). Rincian pekerjaan dihitung per M2, M1, PCS, TITIK, atau satuan lain.",
  },
];

/** 18 produk P01–P12 dan W01–W06 berstatus DRAF, tanpa harga. */
export function buatProdukAwal(): Produk[] {
  return AWAL.map((a) => {
    const daftar = a.varian ?? [["Varian utama", null, null] as const];
    const varian: Varian[] = daftar.map(([nama, spesifikasi, moq], i) => ({
      id: `${a.kode}-V${String(i + 1)}`,
      nama,
      spesifikasi,
      moq,
      kelipatan: null,
      aktif: true,
    }));
    return {
      kode: a.kode,
      nama: a.nama,
      kategori: a.kategori,
      subkategori: null,
      jalur: a.kode.startsWith("P") ? "CETAK" : "PROYEK",
      satuanJual: a.satuanJual,
      satuanProduksi: a.satuanProduksi ?? null,
      satuanPembelian: null,
      estimasi: a.estimasi ?? null,
      bolehKasir: false,
      wajibCatatanKasir: false,
      perluDikerjakanKasir: false,
      status: "DRAF",
      catatanSumber: a.catatanSumber ?? null,
      varian,
      konfirmasi: [],
      terpakaiTransaksi: false,
      diubahPada: WAKTU_DATA_AWAL,
    };
  });
}
