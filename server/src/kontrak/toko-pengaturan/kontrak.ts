import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaKeadaanHarga, skemaStatusProduk } from "@/kontrak/master/kontrak";
import { skemaAturanBayar, skemaJalur, skemaJenisJual, skemaNomorWhatsApp } from "@/kontrak/toko/kontrak";
import { skemaStafPelaku } from "@/kontrak/toko-staf/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohPengaturanBerhasil from "./contoh/pengaturan-berhasil.json";
import contohUbahPengaturanPermintaan from "./contoh/ubah-pengaturan-permintaan.json";
import contohUbahPengaturanBerhasil from "./contoh/ubah-pengaturan-berhasil.json";
import contohUbahPengaturanKhususOwner from "./contoh/ubah-pengaturan-khusus-owner.json";
import contohProdukBerhasil from "./contoh/produk-berhasil.json";
import contohUbahProdukPermintaan from "./contoh/ubah-produk-permintaan.json";
import contohUbahProdukBerhasil from "./contoh/ubah-produk-berhasil.json";

/**
 * Kontrak pengaturan toko online dan isi produk toko (TASK-134; `docs/toko-online.md` bagian 3 dan 4;
 * keputusan N31). Dipakai web manajemen dengan data contoh lebih dulu, lalu dipenuhi server di TASK-134.
 *
 * Aturan yang dikunci kontrak ini:
 * - Nilai yang belum diberikan Owner bernilai `null` dan tampil "Belum diatur"; tidak ada nilai contoh yang
 *   tampil seolah data asli. Rekening dan QRIS hanya diisi dari data resmi Owner (G1). Tidak ada PIN, OTP,
 *   kata sandi bank, atau kredensial merchant di sini.
 * - Hak (N31): bagian PEMBAYARAN dan CHECKOUT, serta jenis jual, aturan bayar, dan harga tambahan opsi produk
 *   (bagian PENJUALAN) hanya Owner. Identitas, kontak, pengambilan, unggahan, dan isi produk: Owner dan Manager.
 * - Setiap perubahan wajib beralasan dan tercatat di riwayat; riwayat tidak pernah dihapus.
 * - Checkout produksi hanya bisa dibuka bila syaratnya lengkap; server yang memutuskan dan menyebut alasannya.
 * - Produk hanya tampil di toko bila berstatus AKTIF di katalog; harga diambil dari daftar harga yang disetujui.
 */

const skemaKunciIdempotensi = z.uuid();
const skemaTeks = (maks: number) => z.string().trim().min(1).max(maks);
const skemaAlasan = z.string().trim().min(3, "Tulis alasan perubahan.").max(500);

// ---------------------------------------------------------------------------------------------
// Pengaturan toko
// ---------------------------------------------------------------------------------------------

export const DAFTAR_BAGIAN_PENGATURAN = ["IDENTITAS_KONTAK", "PENGAMBILAN", "UNGGAHAN", "PEMBAYARAN", "CHECKOUT"] as const;
export const skemaBagianPengaturan = z.enum(DAFTAR_BAGIAN_PENGATURAN);
/** Bagian yang hanya boleh diubah Owner (keputusan N31). */
export const BAGIAN_KHUSUS_OWNER = ["PEMBAYARAN", "CHECKOUT"] as const;

const skemaIdentitasKontak = z
  .object({
    nama: skemaTeks(100),
    keterangan: skemaTeks(200),
    whatsapp: skemaNomorWhatsApp.nullable(),
    email: z.email("Email tidak valid.").nullable(),
    alamat: skemaTeks(300).nullable(),
    jamOperasional: skemaTeks(200).nullable(),
    tautanPeta: z.url("Tautan peta tidak valid.").nullable(),
  })
  .strict();

const skemaPengambilan = z
  .object({ ambilDiTempat: z.boolean(), kirim: z.boolean() })
  .strict()
  .refine((p) => p.ambilDiTempat || p.kirim, {
    error: "Pilih minimal satu cara pengambilan.",
  });

const skemaUnggahan = z
  .object({
    ukuranMaksimalByte: z.int().min(1).max(50_000_000).nullable(),
    jumlahMaksimal: z.int().min(1).max(20),
    tipeDiizinkan: z.array(z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"])).min(1),
  })
  .strict();

const skemaRekeningResmi = z
  .object({
    bank: skemaTeks(60),
    nomorRekening: z.string().regex(/^\d{5,20}$/, "Nomor rekening hanya angka, 5–20 digit."),
    atasNama: skemaTeks(100),
  })
  .strict();

const skemaQrisResmi = z
  .object({
    namaMerchant: skemaTeks(100),
    nmid: skemaTeks(40),
    gambarUrl: skemaTeks(500),
  })
  .strict();

/** Rekening dan QRIS resmi toko; dipakai juga sebagai rekening tujuan pencatatan pembayaran (TASK-036, N59). */
export const skemaPembayaranToko = z
  .object({
    /** `null` = belum diisi Owner. Hanya transfer bank dan QRIS (keputusan Owner untuk toko online). */
    transfer: skemaRekeningResmi.nullable(),
    qris: skemaQrisResmi.nullable(),
    batasWaktuBayarJam: z.int().min(1).max(720).nullable(),
  })
  .strict();

const skemaCheckout = z
  .object({
    /** `DEMO`: pesanan ditandai uji coba dan tidak diproses. */
    mode: z.enum(["DEMO", "PRODUKSI"]),
    /** Saklar Owner; checkout benar-benar terbuka hanya bila syaratnya juga lengkap. */
    dibuka: z.boolean(),
  })
  .strict();

export const skemaPengaturanToko = z
  .object({
    identitasKontak: skemaIdentitasKontak,
    pengambilan: skemaPengambilan,
    unggahan: skemaUnggahan,
    pembayaran: skemaPembayaranToko,
    checkout: skemaCheckout,
    /** Hasil penilaian server: terbuka bila saklar dibuka dan semua syarat terpenuhi. */
    checkoutTerbuka: z.boolean(),
    alasanCheckoutTertutup: z.array(z.string().min(1)),
    diubah: z.object({ oleh: skemaStafPelaku, pada: skemaWaktu }).strict().nullable(),
  })
  .strict()
  .refine((p) => p.checkoutTerbuka === (p.alasanCheckoutTertutup.length === 0), {
    error: "Checkout tertutup wajib punya alasan, checkout terbuka tidak boleh punya alasan.",
  });

export const skemaRiwayatPengaturanToko = z
  .object({
    id: z.string().regex(/^RPT-\d+$/),
    bagian: skemaBagianPengaturan,
    /** Ringkasan perubahan tanpa data rahasia (nomor rekening ditampilkan tersamar). */
    ringkasan: z.string().min(1),
    alasan: z.string().min(1),
    oleh: skemaStafPelaku,
    pada: skemaWaktu,
  })
  .strict();

const skemaResponsPengaturan = z
  .object({
    pengaturan: skemaPengaturanToko,
    riwayat: z.array(skemaRiwayatPengaturanToko),
  })
  .strict();

export const skemaPermintaanUbahPengaturanToko = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    perubahan: z.discriminatedUnion("bagian", [
      z
        .object({
          bagian: z.literal("IDENTITAS_KONTAK"),
          nilai: skemaIdentitasKontak,
        })
        .strict(),
      z.object({ bagian: z.literal("PENGAMBILAN"), nilai: skemaPengambilan }).strict(),
      z.object({ bagian: z.literal("UNGGAHAN"), nilai: skemaUnggahan }).strict(),
      z.object({ bagian: z.literal("PEMBAYARAN"), nilai: skemaPembayaranToko }).strict(),
      z.object({ bagian: z.literal("CHECKOUT"), nilai: skemaCheckout }).strict(),
    ]),
    alasan: skemaAlasan,
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Isi produk toko
// ---------------------------------------------------------------------------------------------

const skemaKodeOpsi = z.string().regex(/^[A-Z][A-Z0-9_]{0,29}$/, "Kode huruf besar, angka, atau garis bawah.");

export const skemaFotoProdukToko = z
  .object({
    url: skemaTeks(500),
    alt: skemaTeks(150),
    /** Catatan izin foto (pemilik foto atau persetujuan pelanggan); foto tanpa izin tidak boleh dipasang. */
    izin: skemaTeks(300),
  })
  .strict();

export const skemaOpsiProdukToko = z
  .object({
    kode: skemaKodeOpsi,
    nama: skemaTeks(80),
    wajib: z.boolean(),
    pilihan: z
      .array(
        z
          .object({
            kode: skemaKodeOpsi,
            nama: skemaTeks(80),
            /** Harga tambahan rupiah bulat; `null` = belum diatur Owner. */
            tambahanRp: z.int().min(0).nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(30),
  })
  .strict();

export const skemaProdukTokoStaf = z
  .object({
    kode: z.string().regex(/^[PW]\d{2}$/),
    nama: z.string().min(1),
    kategori: z.string().min(1),
    jalur: skemaJalur,
    statusKatalog: skemaStatusProduk,
    hargaKatalog: skemaKeadaanHarga,
    tampilDiToko: z.boolean(),
    ringkasan: skemaTeks(200).nullable(),
    deskripsi: skemaTeks(3000).nullable(),
    foto: z.array(skemaFotoProdukToko).max(8),
    opsi: z.array(skemaOpsiProdukToko).max(10),
    kebutuhanBerkas: skemaTeks(500).nullable(),
    jenisJual: skemaJenisJual,
    aturanBayar: skemaAturanBayar.nullable(),
    /** Alasan produk belum bisa dibeli langsung di toko; kosong = bisa dibeli. */
    alasanTidakBisaDibeli: z.array(z.string().min(1)),
    diubah: z.object({ oleh: skemaStafPelaku, pada: skemaWaktu }).strict().nullable(),
  })
  .strict();

export const skemaPermintaanUbahProdukToko = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    perubahan: z.discriminatedUnion("bagian", [
      z
        .object({
          bagian: z.literal("ISI"),
          tampilDiToko: z.boolean(),
          ringkasan: skemaTeks(200).nullable(),
          deskripsi: skemaTeks(3000).nullable(),
          foto: z.array(skemaFotoProdukToko).max(8),
          /** Harga tambahan pilihan tidak diubah di bagian ini; pilihan baru bernilai `null`. */
          opsi: z
            .array(
              skemaOpsiProdukToko.extend({
                pilihan: z
                  .array(z.object({ kode: skemaKodeOpsi, nama: skemaTeks(80) }).strict())
                  .min(1)
                  .max(30),
              }),
            )
            .max(10),
          kebutuhanBerkas: skemaTeks(500).nullable(),
        })
        .strict(),
      z
        .object({
          bagian: z.literal("PENJUALAN"),
          jenisJual: skemaJenisJual,
          aturanBayar: skemaAturanBayar.nullable(),
          hargaTambahan: z
            .array(
              z
                .object({
                  kodeOpsi: skemaKodeOpsi,
                  kodePilihan: skemaKodeOpsi,
                  tambahanRp: z.int().min(0).nullable(),
                })
                .strict(),
            )
            .max(300),
        })
        .strict(),
    ]),
    alasan: skemaAlasan,
  })
  .strict();

const skemaResponsProduk = z.object({ produk: skemaProdukTokoStaf }).strict();

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const galatAkses = {
  nama: "akses-ditolak",
  jenis: "galat",
  berkas: "akses-ditolak.json",
  data: contohAksesDitolak,
} as const;

export const endpointPengaturanToko = {
  id: "pengaturanTokoStaf",
  metode: "GET",
  jalur: "/api/v1/staf/toko/pengaturan",
  ringkasan: "Pengaturan toko online beserta riwayat perubahannya (Owner dan Manager)",
  respons: {
    status: 200,
    deskripsi: "Pengaturan dan riwayat",
    skema: skemaResponsPengaturan,
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "pengaturan-berhasil.json",
      data: contohPengaturanBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointUbahPengaturanToko = {
  id: "ubahPengaturanToko",
  metode: "PUT",
  jalur: "/api/v1/staf/toko/pengaturan",
  ringkasan: "Ubah satu bagian pengaturan toko; pembayaran dan checkout hanya Owner (N31)",
  permintaan: skemaPermintaanUbahPengaturanToko,
  respons: {
    status: 200,
    deskripsi: "Pengaturan dan riwayat terbaru",
    skema: skemaResponsPengaturan,
  },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "CHECKOUT_TERTUTUP"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "ubah-pengaturan-permintaan.json",
      data: contohUbahPengaturanPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "ubah-pengaturan-berhasil.json",
      data: contohUbahPengaturanBerhasil,
    },
    {
      nama: "khusus-owner",
      jenis: "galat",
      berkas: "ubah-pengaturan-khusus-owner.json",
      data: contohUbahPengaturanKhususOwner,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointProdukToko = {
  id: "produkTokoStaf",
  metode: "GET",
  jalur: "/api/v1/staf/toko/produk",
  ringkasan: "Isi produk toko per produk katalog, dengan alasan belum bisa dibeli",
  respons: {
    status: 200,
    deskripsi: "Produk toko",
    skema: z.object({ produk: z.array(skemaProdukTokoStaf) }).strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "produk-berhasil.json",
      data: contohProdukBerhasil,
    },
    galatAkses,
  ],
} as const satisfies KontrakEndpoint;

export const endpointUbahProdukToko = {
  id: "ubahProdukToko",
  metode: "PUT",
  jalur: "/api/v1/staf/toko/produk/{kode}",
  ringkasan: "Ubah isi produk toko (Owner dan Manager) atau penjualannya (hanya Owner, N31)",
  permintaan: skemaPermintaanUbahProdukToko,
  respons: {
    status: 200,
    deskripsi: "Produk toko terbaru",
    skema: skemaResponsProduk,
  },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "ubah-produk-permintaan.json",
      data: contohUbahProdukPermintaan,
    },
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "ubah-produk-berhasil.json",
      data: contohUbahProdukBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const kontrakTokoPengaturan: KontrakModul = {
  modul: "toko-pengaturan",
  endpoint: [endpointPengaturanToko, endpointUbahPengaturanToko, endpointProdukToko, endpointUbahProdukToko],
};

export type BagianPengaturan = z.infer<typeof skemaBagianPengaturan>;
export type PengaturanToko = z.infer<typeof skemaPengaturanToko>;
export type RiwayatPengaturanToko = z.infer<typeof skemaRiwayatPengaturanToko>;
export type PermintaanUbahPengaturanToko = z.infer<typeof skemaPermintaanUbahPengaturanToko>;
export type ProdukTokoStaf = z.infer<typeof skemaProdukTokoStaf>;
export type OpsiProdukToko = z.infer<typeof skemaOpsiProdukToko>;
export type PermintaanUbahProdukToko = z.infer<typeof skemaPermintaanUbahProdukToko>;
