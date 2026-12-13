/**
 * Membuat ulang contoh kontrak `toko-pengaturan` (TASK-134) dari keadaan awal dan logika
 * `src/modul/toko/pengaturan-toko.ts`, agar contoh dan logika selalu sama.
 * Jalankan: `npx tsx skrip/contoh-toko-pengaturan.ts`, lalu `npm run kontrak:ekspor`.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import contohUbahPengaturan from "@/kontrak/toko-pengaturan/contoh/ubah-pengaturan-permintaan.json";
import contohUbahProduk from "@/kontrak/toko-pengaturan/contoh/ubah-produk-permintaan.json";
import {
  skemaPermintaanUbahPengaturanToko,
  skemaPermintaanUbahProdukToko,
  type PengaturanToko,
} from "@/kontrak/toko-pengaturan/kontrak";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import { buatProdukAwal } from "@/modul/master/data-awal";
import { GalatToko } from "@/modul/toko/galat";
import { buatPengaturanTokoAwal, buatProdukTokoAwal, ubahPengaturanToko, ubahProdukToko } from "@/modul/toko/pengaturan-toko";

const WAKTU_CONTOH = "2026-12-13T10:00:00+07:00";
const ANANDA: StafPelaku = {
  id: "usr-ananda",
  nama: "Ananda Syafira",
  peran: "MANAGER",
};
/** Kebijakan (syarat, pembatalan, refund) belum diisi Owner: keputusan T6 masih terbuka. */
const KEBIJAKAN_TERSEDIA = false;
/** DP minimal dari pengaturan sistem `dp_persen` (migrasi 0010, aturan DP 50%). */
const DP_MINIMAL_BP = 5000;

const folder = join(import.meta.dirname, "../src/kontrak/toko-pengaturan/contoh");
const tulis = (nama: string, isi: unknown): void => {
  writeFileSync(join(folder, `${nama}.json`), `${JSON.stringify(isi, null, 2)}\n`);
};

const awal: PengaturanToko = buatPengaturanTokoAwal(KEBIJAKAN_TERSEDIA);
tulis("pengaturan-berhasil", { pengaturan: awal, riwayat: [] });

const ubah = ubahPengaturanToko(
  awal,
  [],
  skemaPermintaanUbahPengaturanToko.parse(contohUbahPengaturan),
  ANANDA,
  WAKTU_CONTOH,
  KEBIJAKAN_TERSEDIA,
);
tulis("ubah-pengaturan-berhasil", {
  pengaturan: ubah.pengaturan,
  riwayat: [ubah.entri],
});

try {
  ubahPengaturanToko(
    awal,
    [],
    {
      kunciIdempotensi: "0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d",
      perubahan: {
        bagian: "PEMBAYARAN",
        nilai: { transfer: null, qris: null, batasWaktuBayarJam: 24 },
      },
      alasan: "Manager mencoba mengubah pembayaran.",
    },
    ANANDA,
    WAKTU_CONTOH,
    KEBIJAKAN_TERSEDIA,
  );
  throw new Error("Manager seharusnya ditolak.");
} catch (e) {
  if (!(e instanceof GalatToko)) throw e;
  tulis("ubah-pengaturan-khusus-owner", { kode: e.kode, pesan: e.message });
}

const konteks = {
  checkoutTerbuka: awal.checkoutTerbuka,
  dpMinimalBp: DP_MINIMAL_BP,
};
const produk = buatProdukTokoAwal(buatProdukAwal(), () => "PENAWARAN", konteks);
tulis("produk-berhasil", { produk });

const w04 = produk.find((p) => p.kode === "W04");
if (!w04) throw new Error("W04");
tulis("ubah-produk-berhasil", {
  produk: ubahProdukToko(w04, skemaPermintaanUbahProdukToko.parse(contohUbahProduk), ANANDA, WAKTU_CONTOH, konteks),
});
