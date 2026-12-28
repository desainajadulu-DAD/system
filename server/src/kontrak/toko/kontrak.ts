import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohAkunDemo from "./contoh/akun-demo.json";
import contohAkunProgramBelumDiatur from "./contoh/akun-program-belum-diatur.json";
import contohBantuanBerhasil from "./contoh/bantuan-berhasil.json";
import contohKeputusanKedaluwarsa from "./contoh/keputusan-kedaluwarsa.json";
import contohKeputusanSetuju from "./contoh/keputusan-setuju-berhasil.json";
import contohKeputusanSetujuPermintaan from "./contoh/keputusan-setuju-permintaan.json";
import contohKeputusanTolak from "./contoh/keputusan-tolak-berhasil.json";
import contohKeputusanTolakPermintaan from "./contoh/keputusan-tolak-permintaan.json";
import contohPenawaranKedaluwarsa from "./contoh/penawaran-kedaluwarsa.json";
import contohPenawaranMenunggu from "./contoh/penawaran-menunggu-persetujuan.json";
import contohPersetujuanBerhasil from "./contoh/persetujuan-berhasil.json";
import contohPersetujuanPermintaan from "./contoh/persetujuan-permintaan.json";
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
    /** Varian aktif untuk konsultasi. Tanpa HPP, catatan sumber atau identitas staf. */
    varian: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          nama: z.string().min(1),
          moq: z.int().positive().nullable(),
          kelipatan: z.int().positive().nullable(),
          tingkat: z.array(
            z.strictObject({
              jumlahMin: z.int().positive(),
              jumlahMaks: z.int().positive().nullable(),
              hargaRp: skemaRupiah,
            }),
          ),
        }),
      )
      .optional(),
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
// Penawaran dari staf dan keputusan pelanggan (TASK-131)
// ---------------------------------------------------------------------------------------------

export const skemaStatusPenawaran = z.enum(["MENUNGGU_PERSETUJUAN", "DISETUJUI", "DITOLAK", "KEDALUWARSA"]);

const skemaBarisPenawaran = z
  .object({
    deskripsi: z.string().trim().min(1).max(300),
    jumlah: z.int().min(1).max(100_000),
    satuan: z.string().trim().min(1).max(30).nullable(),
    hargaSatuanRp: skemaRupiah,
    subtotalRp: skemaRupiah,
  })
  .strict()
  .refine((b) => b.subtotalRp === b.hargaSatuanRp * b.jumlah, { error: "Subtotal harus harga × jumlah." });

const skemaKeputusanPenawaran = z
  .object({
    jenis: z.enum(["SETUJU", "TOLAK"]),
    pada: skemaWaktu,
    alasan: skemaTeksOpsional,
    /** Nomor pesanan yang terbentuk saat pelanggan menyetujui. */
    nomorPesanan: z.string().min(1).nullable(),
  })
  .strict()
  .refine((k) => (k.jenis === "SETUJU") === (k.nomorPesanan !== null), {
    error: "Nomor pesanan hanya dan wajib ada untuk penawaran yang disetujui.",
  });

/**
 * Penawaran disusun staf dari permintaan penawaran. Nominal DP (`dpRp`) ditulis staf di penawaran,
 * sehingga tidak ada pembulatan otomatis (aturan pembulatan N4 belum diputuskan). Nilai yang tidak
 * diisi staf bernilai `null` dan tampil "Belum diatur".
 */
export const skemaPenawaranToko = z
  .object({
    nomor: z.string().min(1),
    demo: z.boolean(),
    /** Naik setiap kali staf merevisi; keputusan pelanggan wajib menyebut versi yang dibaca. */
    versi: z.int().min(1),
    status: skemaStatusPenawaran,
    nomorPermintaan: z.string().min(1),
    kodeProduk: z.string().min(1).nullable(),
    judul: z.string().trim().min(1).max(150),
    dibuatPada: skemaWaktu,
    berlakuSampai: skemaWaktu.nullable(),
    pelanggan: z.object({ nama: z.string().min(1), whatsappTersamar: z.string().min(4) }).strict(),
    caraAmbil: skemaCaraAmbil,
    baris: z.array(skemaBarisPenawaran).min(1).max(50),
    totalRp: skemaRupiah,
    aturanBayar: skemaAturanBayar,
    /** Nominal yang dibayar lebih dulu: DP, atau seluruh total bila aturan `PENUH`. */
    dpRp: skemaRupiah,
    sisaSetelahDpRp: skemaRupiah,
    ketentuanRevisi: skemaTeksOpsional,
    estimasiPengerjaan: skemaTeksOpsional,
    ketentuanPembatalan: skemaTeksOpsional,
    catatan: skemaTeksOpsional,
    keputusan: skemaKeputusanPenawaran.nullable(),
  })
  .strict()
  .refine((p) => p.totalRp === p.baris.reduce((t, b) => t + b.subtotalRp, 0), {
    error: "Total harus jumlah subtotal.",
  })
  .refine((p) => p.dpRp + p.sisaSetelahDpRp === p.totalRp, { error: "DP ditambah sisa harus sama dengan total." })
  .refine((p) => (p.aturanBayar.jenis === "PENUH" ? p.sisaSetelahDpRp === 0 : p.dpRp > 0 && p.sisaSetelahDpRp > 0), {
    error: "Nominal DP tidak sesuai aturan bayar.",
  })
  .refine(
    (p) => {
      if (p.status === "DISETUJUI") return p.keputusan?.jenis === "SETUJU";
      if (p.status === "DITOLAK") return p.keputusan?.jenis === "TOLAK";
      return p.keputusan === null;
    },
    { error: "Keputusan tidak sesuai status penawaran." },
  );

export const skemaPermintaanKeputusanPenawaran = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versi: z.int().min(1),
    keputusan: z.enum(["SETUJU", "TOLAK"]),
    /** Wajib saat menyetujui: metode untuk membayar DP atau pelunasan pertama. */
    metodeBayar: skemaMetodeBayarToko.nullable(),
    alasan: skemaTeksOpsional,
    setujuKetentuan: z.boolean(),
  })
  .strict()
  .refine((p) => p.keputusan === "TOLAK" || (p.metodeBayar !== null && p.setujuKetentuan), {
    error: "Pilih metode bayar dan setujui ketentuan penawaran.",
    path: ["setujuKetentuan"],
  })
  .refine((p) => p.keputusan === "SETUJU" || p.metodeBayar === null, {
    error: "Metode bayar hanya diisi saat menyetujui.",
    path: ["metodeBayar"],
  });

const skemaResponsPenawaranToko = z.object({ penawaran: skemaPenawaranToko }).strict();
const skemaResponsKeputusanPenawaran = z
  .object({ penawaran: skemaPenawaranToko, pesanan: skemaPesananToko.nullable() })
  .strict()
  .refine((r) => (r.penawaran.status === "DISETUJUI") === (r.pesanan !== null), {
    error: "Pesanan hanya terbentuk saat penawaran disetujui.",
  });

// ---------------------------------------------------------------------------------------------
// Akun member: profil, persetujuan komunikasi, riwayat, poin, tier, voucher (TASK-131)
// ---------------------------------------------------------------------------------------------

export const skemaSumberPersetujuan = z.enum(["CHECKOUT", "PERMINTAAN_PENAWARAN", "AKUN", "STAF"]);

const skemaSatuPersetujuan = z
  .object({ aktif: z.boolean(), diubahPada: skemaWaktu.nullable(), sumber: skemaSumberPersetujuan.nullable() })
  .strict()
  .refine((p) => (p.diubahPada === null) === (p.sumber === null), {
    error: "Waktu dan sumber perubahan persetujuan harus diisi bersama.",
  });

/**
 * Persetujuan promosi per kanal, terpisah dari pesan transaksi (status pesanan dan tagihan) yang
 * memang diperlukan untuk menjalankan pesanan. Setiap perubahan dicatat waktu dan sumbernya.
 */
export const skemaPersetujuanKomunikasi = z
  .object({ promosiWhatsapp: skemaSatuPersetujuan, promosiEmail: skemaSatuPersetujuan })
  .strict();

export const skemaJenisMutasiPoin = z.enum(["DAPAT", "PAKAI", "PEMBALIK", "PENYESUAIAN", "KEDALUWARSA"]);

const skemaMutasiPoin = z
  .object({
    id: z.string().min(1),
    waktu: skemaWaktu,
    jenis: skemaJenisMutasiPoin,
    /** Positif menambah saldo, negatif mengurangi. */
    poin: z.int().refine((n) => n !== 0, { error: "Mutasi poin tidak boleh nol." }),
    keterangan: z.string().min(1).max(200),
    nomorPesanan: z.string().min(1).nullable(),
  })
  .strict()
  .refine(
    (m) => {
      if (m.jenis === "DAPAT") return m.poin > 0;
      if (m.jenis === "PAKAI" || m.jenis === "KEDALUWARSA") return m.poin < 0;
      return true;
    },
    { error: "Tanda poin tidak sesuai jenis mutasi." },
  );

export const skemaTier = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1).max(60),
    minimalBelanjaRp: skemaRupiah.nullable(),
    benefit: z.array(z.string().min(1).max(200)),
  })
  .strict();

const skemaVoucher = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1).max(100),
    potonganRp: z.int().min(1).nullable(),
    potonganBp: skemaBasisPoin.nullable(),
    minimumBelanjaRp: skemaRupiah.nullable(),
    berlakuSampai: skemaWaktu.nullable(),
    memenuhiSyarat: z.boolean(),
    alasanTidakMemenuhi: skemaTeksOpsional,
    demo: z.boolean(),
  })
  .strict()
  .refine((v) => (v.potonganRp === null) !== (v.potonganBp === null), {
    error: "Voucher memakai salah satu: potongan rupiah atau persen.",
  })
  .refine((v) => v.memenuhiSyarat === (v.alasanTidakMemenuhi === null), {
    error: "Alasan wajib ada hanya bila voucher belum memenuhi syarat.",
  });

/**
 * Aturan program member diisi admin lewat wizard (TASK-133). Kolom yang belum diatur bernilai
 * `null` dan tampil "Belum diatur"; selama program tidak aktif, poin tidak bertambah.
 */
export const skemaAturanProgram = z
  .object({
    setiapBelanjaRp: z.int().min(1).nullable(),
    poinPerKelipatan: z.int().min(1).nullable(),
    nilaiTukarPoinRp: z.int().min(1).nullable(),
    minimumTransaksiRp: skemaRupiah.nullable(),
    plafonPemakaianBp: skemaBasisPoin.nullable(),
    masaBerlakuPoinBulan: z.int().min(1).max(120).nullable(),
    /** Poin terbit setelah pesanan lunas dan selesai; poin dibatalkan lewat mutasi pembalik bila refund. */
    syaratTerbit: skemaTeksOpsional,
    kategoriDikecualikan: z.array(z.string().min(1)),
    bolehGabungVoucher: z.boolean().nullable(),
  })
  .strict();

const skemaProgramMember = z
  .object({
    aktif: z.boolean(),
    demo: z.boolean(),
    aturan: skemaAturanProgram,
    tier: z.array(skemaTier),
    tierSaatIni: z.string().min(1).nullable(),
    belanjaTerhitungRp: skemaRupiah,
    saldoPoin: z.int().min(0),
    riwayatPoin: z.array(skemaMutasiPoin),
    voucher: z.array(skemaVoucher),
  })
  .strict()
  .refine((p) => p.tierSaatIni === null || p.tier.some((t) => t.kode === p.tierSaatIni), {
    error: "Tier saat ini harus salah satu tier program.",
  })
  .refine((p) => p.aktif || (p.saldoPoin === 0 && p.riwayatPoin.length === 0 && p.voucher.length === 0), {
    error: "Program yang belum aktif tidak punya poin atau voucher.",
  });

const skemaRingkasanPesananAkun = z
  .object({
    nomor: z.string().min(1),
    demo: z.boolean(),
    dibuatPada: skemaWaktu,
    status: z.enum(DAFTAR_STATUS_PESANAN),
    statusBayar: skemaStatusBayar,
    totalRp: skemaRupiah,
  })
  .strict();

export const skemaAkunToko = z
  .object({
    demo: z.boolean(),
    pelanggan: z
      .object({
        nama: z.string().min(1),
        whatsappTersamar: z.string().min(4),
        email: z.email().nullable(),
        anggotaSejak: skemaWaktu,
      })
      .strict(),
    persetujuan: skemaPersetujuanKomunikasi,
    riwayatPesanan: z.array(skemaRingkasanPesananAkun),
    program: skemaProgramMember,
  })
  .strict()
  .refine((a) => a.pelanggan.email !== null || !a.persetujuan.promosiEmail.aktif, {
    error: "Promosi email tidak bisa aktif tanpa alamat email.",
  });

export const skemaPermintaanUbahPersetujuan = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, promosiWhatsapp: z.boolean(), promosiEmail: z.boolean() })
  .strict();

const skemaResponsAkun = z.object({ akun: skemaAkunToko }).strict();
const skemaResponsPersetujuan = z.object({ persetujuan: skemaPersetujuanKomunikasi }).strict();

// ---------------------------------------------------------------------------------------------
// Bantuan dan kebijakan (teks dari pengaturan admin, keputusan T6)
// ---------------------------------------------------------------------------------------------

export const skemaTopikBantuan = z
  .object({
    kode: z.string().regex(/^[A-Z_]+$/),
    judul: z.string().min(1).max(100),
    isi: z.string().trim().min(1).max(5000).nullable(),
    diperbaruiPada: skemaWaktu.nullable(),
  })
  .strict()
  .refine((t) => (t.isi === null) === (t.diperbaruiPada === null), {
    error: "Topik yang terisi wajib punya waktu pembaruan.",
  });

const skemaResponsBantuan = z
  .object({ topik: z.array(skemaTopikBantuan) })
  .strict()
  .refine((r) => new Set(r.topik.map((t) => t.kode)).size === r.topik.length, { error: "Kode topik harus unik." });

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
    {
      nama: "tidak-ditemukan",
      jenis: "galat",
      berkas: "detail-tidak-ditemukan.json",
      data: contohDetailTidakDitemukan,
    },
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

export const endpointPenawaranToko = {
  id: "penawaranToko",
  metode: "GET",
  jalur: "/api/v1/toko/penawaran/{nomor}",
  ringkasan: "Rincian penawaran dari staf untuk diperiksa pelanggan",
  respons: { status: 200, deskripsi: "Penawaran", skema: skemaResponsPenawaranToko },
  galat: ["TIDAK_DITEMUKAN"],
  contoh: [
    {
      nama: "menunggu-persetujuan",
      jenis: "berhasil",
      berkas: "penawaran-menunggu-persetujuan.json",
      data: contohPenawaranMenunggu,
    },
    { nama: "kedaluwarsa", jenis: "berhasil", berkas: "penawaran-kedaluwarsa.json", data: contohPenawaranKedaluwarsa },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKeputusanPenawaran = {
  id: "keputusanPenawaranToko",
  metode: "POST",
  jalur: "/api/v1/toko/penawaran/{nomor}/keputusan",
  ringkasan: "Pelanggan menyetujui atau menolak penawaran; setuju membentuk pesanan menunggu DP",
  permintaan: skemaPermintaanKeputusanPenawaran,
  respons: { status: 200, deskripsi: "Penawaran diputuskan", skema: skemaResponsKeputusanPenawaran },
  galat: [
    "VALIDASI_GAGAL",
    "TIDAK_DITEMUKAN",
    "PENAWARAN_KEDALUWARSA",
    "PENAWARAN_SUDAH_DIPUTUSKAN",
    "PENAWARAN_BERUBAH",
    "CHECKOUT_TERTUTUP",
  ],
  contoh: [
    {
      nama: "setuju-permintaan",
      jenis: "permintaan",
      berkas: "keputusan-setuju-permintaan.json",
      data: contohKeputusanSetujuPermintaan,
    },
    {
      nama: "setuju-berhasil",
      jenis: "berhasil",
      berkas: "keputusan-setuju-berhasil.json",
      data: contohKeputusanSetuju,
    },
    {
      nama: "tolak-permintaan",
      jenis: "permintaan",
      berkas: "keputusan-tolak-permintaan.json",
      data: contohKeputusanTolakPermintaan,
    },
    { nama: "tolak-berhasil", jenis: "berhasil", berkas: "keputusan-tolak-berhasil.json", data: contohKeputusanTolak },
    { nama: "kedaluwarsa", jenis: "galat", berkas: "keputusan-kedaluwarsa.json", data: contohKeputusanKedaluwarsa },
  ],
} as const satisfies KontrakEndpoint;

export const endpointAkunToko = {
  id: "akunToko",
  metode: "GET",
  jalur: "/api/v1/toko/akun",
  ringkasan: "Profil member, persetujuan komunikasi, riwayat pesanan, poin, tier, dan voucher",
  respons: { status: 200, deskripsi: "Akun member", skema: skemaResponsAkun },
  galat: ["SESI_KEDALUWARSA"],
  contoh: [
    { nama: "demo", jenis: "berhasil", berkas: "akun-demo.json", data: contohAkunDemo },
    {
      nama: "program-belum-diatur",
      jenis: "berhasil",
      berkas: "akun-program-belum-diatur.json",
      data: contohAkunProgramBelumDiatur,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointUbahPersetujuanToko = {
  id: "ubahPersetujuanToko",
  metode: "PUT",
  jalur: "/api/v1/toko/akun/persetujuan",
  ringkasan: "Ubah persetujuan promosi per kanal; tercatat waktu dan sumbernya",
  permintaan: skemaPermintaanUbahPersetujuan,
  respons: { status: 200, deskripsi: "Persetujuan terbaru", skema: skemaResponsPersetujuan },
  galat: ["VALIDASI_GAGAL", "SESI_KEDALUWARSA"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "persetujuan-permintaan.json",
      data: contohPersetujuanPermintaan,
    },
    { nama: "berhasil", jenis: "berhasil", berkas: "persetujuan-berhasil.json", data: contohPersetujuanBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointBantuanToko = {
  id: "bantuanToko",
  metode: "GET",
  jalur: "/api/v1/toko/bantuan",
  ringkasan: "Topik Bantuan dan kebijakan; teks diisi admin, yang kosong bernilai null",
  respons: { status: 200, deskripsi: "Daftar topik", skema: skemaResponsBantuan },
  galat: [],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "bantuan-berhasil.json", data: contohBantuanBerhasil }],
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
    endpointPenawaranToko,
    endpointKeputusanPenawaran,
    endpointAkunToko,
    endpointUbahPersetujuanToko,
    endpointBantuanToko,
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
export type PenawaranToko = z.infer<typeof skemaPenawaranToko>;
export type PermintaanKeputusanPenawaran = z.infer<typeof skemaPermintaanKeputusanPenawaran>;
export type AkunToko = z.infer<typeof skemaAkunToko>;
export type PersetujuanKomunikasi = z.infer<typeof skemaPersetujuanKomunikasi>;
export type TopikBantuan = z.infer<typeof skemaTopikBantuan>;
