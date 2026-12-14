/**
 * Membuat ulang contoh kontrak `master` (TASK-023) dari data awal `src/modul/master/data-awal.ts` dan logika
 * `src/modul/master/katalog.ts`, agar contoh dan aturan selalu sama.
 * Jalankan: `npx tsx skrip/contoh-master.ts`, lalu `npm run kontrak:ekspor`.
 *
 * Angka harga di contoh usulan hanya bentuk API dan ditandai "bukan harga asli"; layar tidak memakainya.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  PelakuMaster,
  PermintaanKeputusanHarga,
  PermintaanKonfirmasi,
  PermintaanUbahProduk,
  PermintaanUbahStatus,
  PermintaanUsulanHarga,
  Produk,
} from "@/kontrak/master/kontrak";
import { buatProdukAwal, DATA_SATUAN } from "@/modul/master/data-awal";
import {
  ajukanHarga,
  detailProduk,
  konfirmasiButir,
  putuskanHarga,
  ringkasProduk,
  ubahProduk,
  ubahStatus,
} from "@/modul/master/katalog";
import { GalatToko } from "@/modul/toko/galat";
import { entriGalat, type KodeGalat } from "@/umum/galat";

const FOLDER = join(import.meta.dirname, "..", "src", "kontrak", "master", "contoh");
const TANGGAL = "2026-12-11";
const WAKTU = (jam: string): string => `${TANGGAL}T${jam}:00.000+07:00`;
const SURYA: PelakuMaster = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const ANANDA: PelakuMaster = {
  id: "usr-ananda",
  nama: "Ananda Syafira",
  peran: "MANAGER",
};

function tulis(nama: string, isi: unknown): void {
  writeFileSync(join(FOLDER, `${nama}.json`), `${JSON.stringify(isi, null, 2)}\n`);
}

function galat(kode: KodeGalat, pesan?: string): { kode: KodeGalat; pesan: string } {
  return { kode, pesan: pesan ?? entriGalat(kode).pesan };
}

function galatDari(kerja: () => unknown): { kode: KodeGalat; pesan: string } {
  try {
    kerja();
  } catch (e) {
    if (e instanceof GalatToko) return galat(e.kode, e.message);
    throw e;
  }
  throw new Error("Contoh galat tidak menghasilkan galat.");
}

function ambil(semua: Produk[], kode: string): Produk {
  const p = semua.find((x) => x.kode === kode);
  if (p === undefined) throw new Error(`Produk ${kode} tidak ada di data awal.`);
  return p;
}

const produk = buatProdukAwal();

tulis("satuan-berhasil", { satuan: DATA_SATUAN });
tulis("produk-berhasil", {
  produk: produk.map((p) => ringkasProduk(p, [], TANGGAL)),
  usulanMenunggu: [],
});
tulis("detail-berhasil", detailProduk(ambil(produk, "P04"), [], TANGGAL));
tulis("tidak-ditemukan", galat("TIDAK_DITEMUKAN", "Produk tidak ditemukan di katalog."));
tulis("akses-ditolak", galat("AKSES_DITOLAK"));

// Ubah: kirim ulang data P10 apa adanya (contoh bentuk; tidak mengarang isi baru).
const p10 = ambil(produk, "P10");
const ubah: PermintaanUbahProduk = {
  kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e51",
  nama: p10.nama,
  kategori: p10.kategori,
  subkategori: p10.subkategori,
  satuanJual: p10.satuanJual,
  satuanProduksi: p10.satuanProduksi,
  satuanPembelian: p10.satuanPembelian,
  estimasi: p10.estimasi,
  bolehKasir: p10.bolehKasir,
  wajibCatatanKasir: p10.wajibCatatanKasir,
  perluDikerjakanKasir: p10.perluDikerjakanKasir,
  varian: p10.varian.map((v) => ({ ...v })),
};
const p10Ubah = ubahProduk(p10, ubah, [], ANANDA, WAKTU("09:00"), TANGGAL);
tulis("ubah-permintaan", ubah);
tulis("ubah-berhasil", detailProduk(p10Ubah, [], TANGGAL));

const konfirmasi: PermintaanKonfirmasi = {
  kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e52",
  butir: "KONVERSI",
  terpenuhi: true,
};
const p10Konfirmasi = konfirmasiButir(p10Ubah, konfirmasi, SURYA, WAKTU("09:10"));
tulis("konfirmasi-permintaan", konfirmasi);
tulis("konfirmasi-berhasil", detailProduk(p10Konfirmasi, [], TANGGAL));

const status: PermintaanUbahStatus = {
  kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e53",
  status: "PERLU_VERIFIKASI",
  alasan: "Data produk mulai dilengkapi untuk diperiksa Owner.",
};
const p10Status = ubahStatus(p10Konfirmasi, status, [], SURYA, WAKTU("09:20"), TANGGAL);
tulis("status-permintaan", status);
tulis("status-berhasil", detailProduk(p10Status, [], TANGGAL));
tulis(
  "status-belum-lengkap",
  galatDari(() =>
    ubahStatus(p10Status, { ...status, status: "AKTIF", alasan: "Coba aktifkan." }, [], SURYA, WAKTU("09:30"), TANGGAL),
  ),
);

const harga: PermintaanUsulanHarga = {
  kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e54",
  tingkat: [{ idVarian: "P10-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 1000 }],
  berlakuMulai: TANGGAL,
  alasan: "CONTOH BENTUK API, bukan harga asli DAD.",
};
const usulan = ajukanHarga(p10Status, [], harga, ANANDA, WAKTU("10:00"), TANGGAL);
tulis("harga-permintaan", harga);
tulis("harga-berhasil", { usulan });
tulis(
  "harga-masih-menunggu",
  galatDari(() =>
    ajukanHarga(
      p10Status,
      [usulan],
      { ...harga, kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e55" },
      ANANDA,
      WAKTU("10:05"),
      TANGGAL,
    ),
  ),
);

const keputusan: PermintaanKeputusanHarga = {
  kunciIdempotensi: "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e56",
  keputusan: "SETUJUI",
  catatan: null,
};
tulis("keputusan-permintaan", keputusan);
tulis("keputusan-berhasil", {
  usulan: putuskanHarga(p10Status, usulan, keputusan, SURYA, WAKTU("11:00")),
});
tulis("keputusan-diri-sendiri", galat("TIDAK_BOLEH_MENYETUJUI_SENDIRI"));

process.stdout.write(`[master] contoh ditulis ke ${FOLDER}\n`);
