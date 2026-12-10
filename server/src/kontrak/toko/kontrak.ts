import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohBuktiBerhasil from "./contoh/bukti-berhasil.json";
import contohBuktiPermintaan from "./contoh/bukti-permintaan.json";
import contohBuktiSudahDiverifikasi from "./contoh/bukti-sudah-diverifikasi.json";
import contohCheckoutBerhasil from "./contoh/checkout-berhasil.json";
import contohCheckoutPermintaan from "./contoh/checkout-permintaan.json";
import contohCheckoutProdukTidakBisaDibeli from "./contoh/checkout-produk-tidak-bisa-dibeli.json";
import contohCheckoutTertutup from "./contoh/checkout-tertutup.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohKatalogBerhasil from "./contoh/katalog-berhasil.json";
import contohKatalogKosong from "./contoh/katalog-kosong.json";
import contohPenawaranBerhasil from "./contoh/penawaran-berhasil.json";
import contohPenawaranPermintaan from "./contoh/penawaran-permintaan.json";
import contohPesananDpTerverifikasi from "./contoh/pesanan-dp-terverifikasi.json";
import contohPesananMenungguPembayaran from "./contoh/pesanan-menunggu-pembayaran.json";
import contohPesananMenungguVerifikasi from "./contoh/pesanan-menunggu-verifikasi.json";
import contohProfilBelumDiatur from "./contoh/profil-belum-diatur.json";
import contohProfilDemo from "./contoh/profil-demo.json";

/**
 * Kontrak toko online pelanggan (TASK-130; `docs/toko-online.md`). Dipakai layar toko dengan data
 * contoh berlabel DEMO lebih dulu, lalu dipenuhi server di TASK-134 dan TASK-135.
 *
 * Aturan yang dikunci kontrak ini:
 * - Nilai bisnis yang belum diatur Owner bernilai `null` dan ditampilkan "Belum diatur"; kontrak
 *   tidak pernah memaksa angka karangan.
 * - Harga dihitung server. Permintaan checkout hanya membawa kode produk, opsi, dan jumlah; respons
 *   membawa salinan (snapshot) nama, opsi, dan harga.
 * - Produk hanya bisa dibeli bila `bisaDibeli`, yaitu jenis `SIAP_BELI` dengan harga, opsi wajib
 *   berharga, dan aturan bayar lengkap. Selain itu jalurnya "Minta Penawaran".
 * - Checkout online hanya transfer bank dan QRIS statis resmi (keputusan T12).
 * - Unggah bukti hanya membuat status bayar `MENUNGGU_VERIFIKASI`. Status `DP_TERVERIFIKASI` dan
 *   `LUNAS` hanya dari staf yang mencocokkan mutasi atau dasbor merchant (keputusan T10).
 * - Setiap permintaan yang membuat catatan membawa `kunciIdempotensi`.
 * - Data contoh bertanda `demo: true` dan bernomor `DEMO-…`; tidak boleh tampil sebagai data nyata.
 */

const skemaRupiah = z.int().min(0);
const skemaKunciIdempotensi = z.uuid();
const skemaTeksOpsional = z.string().trim().min(1).max(500).nullable();
/** Nomor WhatsApp Indonesia: 08… atau 628…, 10–15 digit. */
export const skemaNomorWhatsApp = z
  .string()
  .regex(/^(08|628)\d{8,13}$/, "Nomor WhatsApp harus diawali 08 atau 628 dan berisi 10–15 angka.");
/** Persentase dalam basis poin (5000 = 50%), aturan PRD 6.1. */
const skemaBasisPoin = z.int().min(1).max(10_000);

export const skemaMetodeBayarToko = z.enum(["TRANSFER", "QRIS"]);
export const skemaJenisJual = z.enum(["SIAP_BELI", "PENAWARAN"]);
export const skemaJalur = z.enum(["CETAK", "PROYEK"]);
export const skemaCaraAmbil = z.enum(["AMBIL_DI_TEMPAT", "KIRIM"]);
export const skemaStatusBayar = z.enum([
  "MENUNGGU_PEMBAYARAN",
  "MENUNGGU_VERIFIKASI",
  "DITOLAK",
  "DP_TERVERIFIKASI",
  "LUNAS",
]);
export const skemaAlasanDitolak = z.enum(["NOMINAL_TIDAK_COCOK", "BELUM_MASUK"]);

/** Aturan bayar per produk; `null` berarti belum diatur dan produk tidak bisa dibeli langsung. */
export const skemaAturanBayar = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("PENUH") }).strict(),
  z.object({ jenis: z.literal("DP"), dpBp: skemaBasisPoin }).strict(),
]);

// ---------------------------------------------------------------------------------------------
// Profil toko
// ---------------------------------------------------------------------------------------------

const skemaRekening = z
  .object({ bank: z.string().min(1), nomorRekening: z.string().regex(/^\d{5,20}$/), atasNama: z.string().min(1) })
  .strict();
const skemaQris = z
  .object({ namaMerchant: z.string().min(1), nmid: z.string().min(1), gambarUrl: z.string().min(1) })
  .strict();

export const skemaProfilToko = z
  .object({
    /** `DEMO`: semua data contoh, pesanan tidak diproses. */
    mode: z.enum(["DEMO", "PRODUKSI"]),
    nama: z.string().min(1),
    keterangan: z.string().min(1),
    kontak: z
      .object({
        whatsapp: skemaNomorWhatsApp.nullable(),
        email: z.email().nullable(),
        alamat: skemaTeksOpsional,
        jamOperasional: skemaTeksOpsional,
        tautanPeta: z.url().nullable(),
      })
      .strict(),
    /** `null` = rekening atau QRIS resmi belum diisi admin (keputusan G1). */
    transfer: skemaRekening.nullable(),
    qris: skemaQris.nullable(),
    pengambilan: z.object({ ambilDiTempat: z.boolean(), kirim: z.boolean() }).strict(),
    batasWaktuBayarJam: z.int().min(1).max(720).nullable(),
    batasUnggah: z
      .object({
        ukuranMaksimalByte: z.int().min(1).nullable(),
        jumlahMaksimal: z.int().min(1).max(20),
        tipeDiizinkan: z.array(z.string().min(3)).min(1),
      })
      .strict(),
    kebijakanTersedia: z.boolean(),
    /** Server yang memutuskan; layar hanya menampilkan alasannya. */
    checkoutTerbuka: z.boolean(),
    alasanCheckoutTertutup: z.array(z.string().min(1)),
  })
  .strict()
  .refine((p) => p.checkoutTerbuka === (p.alasanCheckoutTertutup.length === 0), {
    error: "Checkout tertutup wajib punya alasan, checkout terbuka tidak boleh punya alasan.",
  })
  .refine((p) => p.mode === "DEMO" || !p.checkoutTerbuka || p.transfer !== null || p.qris !== null, {
    error: "Checkout produksi tidak boleh terbuka tanpa rekening atau QRIS resmi.",
  });

// ---------------------------------------------------------------------------------------------
// Katalog
// ---------------------------------------------------------------------------------------------

export const skemaKategoriToko = z
  .object({ kode: z.string().min(1), nama: z.string().min(1), jalur: skemaJalur })
  .strict();

const skemaPilihanOpsi = z
  .object({ kode: z.string().min(1), nama: z.string().min(1), tambahanRp: skemaRupiah.nullable() })
  .strict();

export const skemaOpsiProduk = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1),
    wajib: z.boolean(),
    pilihan: z.array(skemaPilihanOpsi).min(1),
  })
  .strict();

export const skemaProdukToko = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1),
    kategoriKode: z.string().min(1),
    jalur: skemaJalur,
    jenisJual: skemaJenisJual,
    ringkasan: z.string().min(1),
    deskripsi: z.string().min(1),
    /** Hanya foto yang izinnya sudah dicatat admin. Kosong = tampil ilustrasi kategori. */
    foto: z.array(z.object({ url: z.string().min(1), alt: z.string().min(1) }).strict()),
    hargaRp: skemaRupiah.nullable(),
    satuan: z.string().min(1).nullable(),
    opsi: z.array(skemaOpsiProduk),
    estimasiPengerjaan: skemaTeksOpsional,
    kebutuhanBerkas: skemaTeksOpsional,
    aturanBayar: skemaAturanBayar.nullable(),
    bisaDibeli: z.boolean(),
    alasanTidakBisaDibeli: z.array(z.string().min(1)),
    demo: z.boolean(),
  })
  .strict()
  .refine((p) => p.bisaDibeli === (p.alasanTidakBisaDibeli.length === 0), {
    error: "Produk yang tidak bisa dibeli wajib punya alasan.",
  })
  .refine(
    (p) =>
      !p.bisaDibeli ||
      (p.jenisJual === "SIAP_BELI" &&
        p.hargaRp !== null &&
        p.aturanBayar !== null &&
        p.opsi.every((o) => !o.wajib || o.pilihan.every((x) => x.tambahanRp !== null))),
    { error: "Produk yang bisa dibeli wajib SIAP_BELI dengan harga, aturan bayar, dan opsi wajib berharga." },
  );

const skemaResponsKatalog = z
  .object({ kategori: z.array(skemaKategoriToko), produk: z.array(skemaProdukToko) })
  .strict();
const skemaResponsDetail = z.object({ produk: skemaProdukToko }).strict();
const skemaResponsProfil = z.object({ profil: skemaProfilToko }).strict();

// ---------------------------------------------------------------------------------------------
// Pesanan dan pembayaran
// ---------------------------------------------------------------------------------------------

const skemaDataPelanggan = z
  .object({
    nama: z.string().trim().min(2, "Nama minimal 2 huruf.").max(100),
    whatsapp: skemaNomorWhatsApp,
    email: z.email("Email tidak valid.").nullable(),
  })
  .strict();

export const skemaBarisCheckout = z
  .object({
    kodeProduk: z.string().min(1),
    jumlah: z.int().min(1).max(100_000),
    opsi: z.array(z.object({ kodeOpsi: z.string().min(1), kodePilihan: z.string().min(1) }).strict()),
    catatan: skemaTeksOpsional,
  })
  .strict();

export const skemaPermintaanCheckout = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    pelanggan: skemaDataPelanggan,
    caraAmbil: skemaCaraAmbil,
    alamat: skemaTeksOpsional,
    metodeBayar: skemaMetodeBayarToko,
    baris: z.array(skemaBarisCheckout).min(1).max(50),
    setujuSyarat: z.literal(true, "Syarat dan ketentuan wajib disetujui."),
    /** Persetujuan promosi terpisah dari pesanan; tidak dicentang otomatis. */
    setujuPromosi: z.boolean(),
  })
  .strict()
  .refine((p) => p.caraAmbil !== "KIRIM" || p.alamat !== null, {
    error: "Alamat wajib diisi untuk pengiriman.",
    path: ["alamat"],
  });

const skemaBarisPesanan = z
  .object({
    kodeProduk: z.string().min(1),
    nama: z.string().min(1),
    opsi: z.array(z.object({ nama: z.string().min(1), pilihan: z.string().min(1) }).strict()),
    jumlah: z.int().min(1),
    hargaSatuanRp: skemaRupiah,
    subtotalRp: skemaRupiah,
    catatan: skemaTeksOpsional,
  })
  .strict()
  .refine((b) => b.subtotalRp === b.hargaSatuanRp * b.jumlah, { error: "Subtotal harus harga × jumlah." });

const skemaInstruksiBayar = z.discriminatedUnion("metode", [
  z.object({ metode: z.literal("TRANSFER"), rekening: skemaRekening.nullable() }).strict(),
  z.object({ metode: z.literal("QRIS"), qris: skemaQris.nullable() }).strict(),
]);

export const skemaPesananToko = z
  .object({
    nomor: z.string().min(1),
    demo: z.boolean(),
    dibuatPada: skemaWaktu,
    status: z.enum(DAFTAR_STATUS_PESANAN),
    pelanggan: z.object({ nama: z.string().min(1), whatsappTersamar: z.string().min(4) }).strict(),
    caraAmbil: skemaCaraAmbil,
    baris: z.array(skemaBarisPesanan).min(1),
    totalRp: skemaRupiah,
    tagihan: z
      .object({
        aturan: skemaAturanBayar,
        /** Nominal yang diminta sekarang (DP atau penuh), dihitung server. */
        nominalDimintaRp: skemaRupiah,
        terverifikasiRp: skemaRupiah,
        sisaRp: skemaRupiah,
      })
      .strict(),
    pembayaran: z
      .object({
        metode: skemaMetodeBayarToko,
        statusBayar: skemaStatusBayar,
        alasanDitolak: skemaAlasanDitolak.nullable(),
        buktiDiunggahPada: skemaWaktu.nullable(),
        batasWaktuBayar: skemaWaktu.nullable(),
      })
      .strict(),
    instruksi: skemaInstruksiBayar,
  })
  .strict()
  .refine((p) => p.totalRp === p.baris.reduce((t, b) => t + b.subtotalRp, 0), {
    error: "Total harus jumlah subtotal.",
  })
  .refine((p) => p.tagihan.sisaRp === p.totalRp - p.tagihan.terverifikasiRp, {
    error: "Sisa harus total dikurangi pembayaran terverifikasi.",
  })
  .refine((p) => p.instruksi.metode === p.pembayaran.metode, { error: "Instruksi harus sesuai metode bayar." })
  .refine(
    (p) => {
      const s = p.pembayaran.statusBayar;
      if (s === "LUNAS") return p.tagihan.sisaRp === 0;
      if (s === "DP_TERVERIFIKASI") return p.tagihan.terverifikasiRp > 0 && p.tagihan.sisaRp > 0;
      return p.tagihan.terverifikasiRp === 0;
    },
    { error: "Status bayar tidak sesuai dengan nominal terverifikasi." },
  )
  .refine((p) => (p.pembayaran.statusBayar === "DITOLAK") === (p.pembayaran.alasanDitolak !== null), {
    error: "Alasan ditolak hanya dan wajib ada untuk status DITOLAK.",
  })
  .refine((p) => p.pembayaran.statusBayar !== "MENUNGGU_VERIFIKASI" || p.pembayaran.buktiDiunggahPada !== null, {
    error: "Menunggu verifikasi berarti bukti sudah diunggah.",
  });

const skemaResponsPesanan = z.object({ pesanan: skemaPesananToko }).strict();

export const skemaPermintaanBukti = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    metode: skemaMetodeBayarToko,
    nominalDibayarRp: z.int().min(1),
    waktuBayar: skemaWaktu,
    namaPengirim: skemaTeksOpsional,
    /** ID berkas dari unggahan berkas (TASK-050); bukti hanya pendukung, bukan bukti dana masuk. */
    idBerkas: z.string().min(1),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Permintaan penawaran (produk custom)
// ---------------------------------------------------------------------------------------------

export const skemaPermintaanPenawaran = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    pelanggan: skemaDataPelanggan,
    kodeProduk: z.string().min(1).nullable(),
    jenisKebutuhan: z.string().trim().min(2).max(100),
    ukuran: skemaTeksOpsional,
    jumlah: z.int().min(1).max(100_000).nullable(),
    bahanFinishing: skemaTeksOpsional,
    catatan: z.string().trim().min(10, "Ceritakan kebutuhan Anda minimal 10 huruf.").max(2000),
    tanggalDibutuhkan: z.iso.date().nullable(),
    caraAmbil: skemaCaraAmbil,
    idBerkasReferensi: z.array(z.string().min(1)).max(20),
    setujuSyarat: z.literal(true, "Syarat dan ketentuan wajib disetujui."),
    setujuPromosi: z.boolean(),
  })
  .strict();

const skemaResponsPenawaran = z
  .object({
    permintaan: z
      .object({ nomor: z.string().min(1), demo: z.boolean(), status: z.literal("INQUIRY"), dibuatPada: skemaWaktu })
      .strict(),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

export const endpointProfilToko = {
  id: "profilToko",
  metode: "GET",
  jalur: "/api/v1/toko/profil",
  ringkasan: "Identitas, kontak, metode bayar, dan keadaan checkout toko",
  respons: { status: 200, deskripsi: "Profil toko; nilai belum diatur bernilai null", skema: skemaResponsProfil },
  galat: [],
  contoh: [
    { nama: "demo", jenis: "berhasil", berkas: "profil-demo.json", data: contohProfilDemo },
    { nama: "belum-diatur", jenis: "berhasil", berkas: "profil-belum-diatur.json", data: contohProfilBelumDiatur },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKatalogToko = {
  id: "katalogToko",
  metode: "GET",
  jalur: "/api/v1/toko/katalog",
  ringkasan: "Kategori dan produk aktif untuk toko",
  respons: { status: 200, deskripsi: "Kategori dan produk", skema: skemaResponsKatalog },
  galat: [],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "katalog-berhasil.json", data: contohKatalogBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "katalog-kosong.json", data: contohKatalogKosong },
  ],
} as const satisfies KontrakEndpoint;

export const endpointDetailProdukToko = {
  id: "detailProdukToko",
  metode: "GET",
  jalur: "/api/v1/toko/katalog/{kode}",
  ringkasan: "Detail satu produk toko",
  respons: { status: 200, deskripsi: "Produk", skema: skemaResponsDetail },
  galat: ["TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint;

export const endpointCheckoutToko = {
  id: "checkoutToko",
  metode: "POST",
  jalur: "/api/v1/toko/pesanan",
  ringkasan: "Buat pesanan online berstatus menunggu pembayaran",
  permintaan: skemaPermintaanCheckout,
  respons: { status: 201, deskripsi: "Pesanan dibuat dengan salinan harga", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "TIDAK_DITEMUKAN", "PRODUK_TIDAK_BISA_DIBELI", "CHECKOUT_TERTUTUP"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "checkout-permintaan.json", data: contohCheckoutPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "checkout-berhasil.json", data: contohCheckoutBerhasil },
    {
      nama: "produk-tidak-bisa-dibeli",
      jenis: "galat",
      berkas: "checkout-produk-tidak-bisa-dibeli.json",
      data: contohCheckoutProdukTidakBisaDibeli,
    },
    { nama: "tertutup", jenis: "galat", berkas: "checkout-tertutup.json", data: contohCheckoutTertutup },
  ],
} as const satisfies KontrakEndpoint;

export const endpointPesananToko = {
  id: "pesananToko",
  metode: "GET",
  jalur: "/api/v1/toko/pesanan/{nomor}",
  ringkasan: "Status pesanan dan pembayaran untuk pelanggan",
  respons: { status: 200, deskripsi: "Pesanan", skema: skemaResponsPesanan },
  galat: ["TIDAK_DITEMUKAN"],
  contoh: [
    {
      nama: "menunggu-pembayaran",
      jenis: "berhasil",
      berkas: "pesanan-menunggu-pembayaran.json",
      data: contohPesananMenungguPembayaran,
    },
    {
      nama: "menunggu-verifikasi",
      jenis: "berhasil",
      berkas: "pesanan-menunggu-verifikasi.json",
      data: contohPesananMenungguVerifikasi,
    },
    {
      nama: "dp-terverifikasi",
      jenis: "berhasil",
      berkas: "pesanan-dp-terverifikasi.json",
      data: contohPesananDpTerverifikasi,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointBuktiBayarToko = {
  id: "buktiBayarToko",
  metode: "POST",
  jalur: "/api/v1/toko/pesanan/{nomor}/bukti",
  ringkasan: "Unggah bukti bayar; status menjadi menunggu verifikasi manual",
  permintaan: skemaPermintaanBukti,
  respons: { status: 201, deskripsi: "Bukti tercatat, menunggu verifikasi staf", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "TIDAK_DITEMUKAN", "PEMBAYARAN_SUDAH_DIVERIFIKASI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "bukti-permintaan.json", data: contohBuktiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "bukti-berhasil.json", data: contohBuktiBerhasil },
    {
      nama: "sudah-diverifikasi",
      jenis: "galat",
      berkas: "bukti-sudah-diverifikasi.json",
      data: contohBuktiSudahDiverifikasi,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointPermintaanPenawaran = {
  id: "permintaanPenawaranToko",
  metode: "POST",
  jalur: "/api/v1/toko/permintaan-penawaran",
  ringkasan: "Kirim brief dan referensi untuk penawaran pekerjaan custom",
  permintaan: skemaPermintaanPenawaran,
  respons: { status: 201, deskripsi: "Permintaan tercatat sebagai inquiry", skema: skemaResponsPenawaran },
  galat: ["VALIDASI_GAGAL"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "penawaran-permintaan.json", data: contohPenawaranPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "penawaran-berhasil.json", data: contohPenawaranBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const kontrakToko: KontrakModul = {
  modul: "toko",
  endpoint: [
    endpointProfilToko,
    endpointKatalogToko,
    endpointDetailProdukToko,
    endpointCheckoutToko,
    endpointPesananToko,
    endpointBuktiBayarToko,
    endpointPermintaanPenawaran,
  ],
};

export type ProfilToko = z.infer<typeof skemaProfilToko>;
export type KategoriToko = z.infer<typeof skemaKategoriToko>;
export type ProdukToko = z.infer<typeof skemaProdukToko>;
export type OpsiProduk = z.infer<typeof skemaOpsiProduk>;
export type AturanBayar = z.infer<typeof skemaAturanBayar>;
export type PesananToko = z.infer<typeof skemaPesananToko>;
export type PermintaanCheckout = z.infer<typeof skemaPermintaanCheckout>;
export type PermintaanBukti = z.infer<typeof skemaPermintaanBukti>;
export type PermintaanPenawaran = z.infer<typeof skemaPermintaanPenawaran>;
export type MetodeBayarToko = z.infer<typeof skemaMetodeBayarToko>;
export type StatusBayar = z.infer<typeof skemaStatusBayar>;
