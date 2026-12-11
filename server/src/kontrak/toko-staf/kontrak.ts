import { z } from "zod";
import { skemaPeran, skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaMetodeBayarToko, skemaNomorWhatsApp, skemaPesananToko } from "@/kontrak/toko/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBuktiWhatsappBerhasil from "./contoh/bukti-whatsapp-berhasil.json";
import contohBuktiWhatsappPermintaan from "./contoh/bukti-whatsapp-permintaan.json";
import contohCatatanBerhasil from "./contoh/catatan-berhasil.json";
import contohCatatanPermintaan from "./contoh/catatan-permintaan.json";
import contohChecklistBerhasil from "./contoh/checklist-berhasil.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohKasusBerhasil from "./contoh/kasus-berhasil.json";
import contohKasusPermintaan from "./contoh/kasus-permintaan.json";
import contohPermintaanPenawaranBerhasil from "./contoh/permintaan-penawaran-berhasil.json";
import contohRekonsiliasiBerhasil from "./contoh/rekonsiliasi-berhasil.json";
import contohRekonsiliasiPermintaan from "./contoh/rekonsiliasi-permintaan.json";
import contohSelesaiKasusBerhasil from "./contoh/selesai-kasus-berhasil.json";
import contohSelesaiKasusPermintaan from "./contoh/selesai-kasus-permintaan.json";
import contohVerifikasiBerhasil from "./contoh/verifikasi-berhasil.json";
import contohVerifikasiDiriSendiri from "./contoh/verifikasi-diri-sendiri.json";
import contohVerifikasiPermintaan from "./contoh/verifikasi-permintaan.json";
import contohVerifikasiSudahDiverifikasi from "./contoh/verifikasi-sudah-diverifikasi.json";
import contohVerifikasiTidakCocokBerhasil from "./contoh/verifikasi-tidak-cocok-berhasil.json";
import contohVerifikasiTidakCocokPermintaan from "./contoh/verifikasi-tidak-cocok-permintaan.json";

/**
 * Kontrak panel staf toko online (TASK-132; `docs/toko-online.md` bagian 3.3, `docs/alur-pembayaran.md`).
 * Dipakai web manajemen dengan data contoh lebih dulu, lalu dipenuhi server di TASK-135.
 *
 * Aturan yang dikunci kontrak ini:
 * - Verifikasi punya empat hasil (keputusan T10): Terverifikasi, Nominal Tidak Cocok, Belum Masuk, dan
 *   Perlu Pemeriksaan. Hanya Terverifikasi yang menambah dana terverifikasi dan membuka antrean kasir.
 * - Verifikasi wajib mencatat referensi mutasi atau dasbor QRIS. Referensi tidak boleh memuat PIN, OTP,
 *   atau kata sandi.
 * - Pencatat pembayaran tidak boleh memverifikasi pembayaran yang sama.
 * - Bukti yang dikirim pelanggan lewat WhatsApp dicatat staf (saluran `WHATSAPP`) dan tetap menunggu
 *   verifikasi oleh orang lain; bukti bukan bukti dana masuk (TASK-142).
 * - Pembayaran, riwayat, catatan, dan kasus tidak pernah dihapus; koreksi lewat kasus atau pembalik.
 * - Catatan internal tidak pernah tampil ke pelanggan.
 * - Integrasi POS eksternal belum dikonfigurasi (T8); antrean yang dipakai adalah kasir sistem ini.
 */

const skemaRupiah = z.int().min(0);
const skemaKunciIdempotensi = z.uuid();

/** Kata yang menandakan rahasia bank; referensi verifikasi menolaknya agar tidak tersimpan. */
const POLA_RAHASIA = /\b(pin|otp|password|kata\s*sandi|sandi|cvv|token)\b/i;

const skemaReferensi = z
  .string()
  .trim()
  .min(3, "Isi referensi mutasi atau dasbor QRIS.")
  .max(200)
  .refine((r) => !POLA_RAHASIA.test(r), {
    error: "Referensi tidak boleh memuat PIN, OTP, kata sandi, atau token.",
  });

export const skemaStafPelaku = z.object({ id: z.string().min(1), nama: z.string().min(1), peran: skemaPeran }).strict();

// ---------------------------------------------------------------------------------------------
// Pembayaran online dan hasil verifikasi
// ---------------------------------------------------------------------------------------------

export const skemaHasilVerifikasi = z.enum(["TERVERIFIKASI", "NOMINAL_TIDAK_COCOK", "BELUM_MASUK", "PERLU_PEMERIKSAAN"]);
export const skemaStatusPembayaranOnline = z.enum(["MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITOLAK"]);

const skemaVerifikasi = z
  .object({
    hasil: skemaHasilVerifikasi,
    /** Dana yang benar-benar masuk menurut mutasi; `null` bila belum masuk atau perlu pemeriksaan. */
    nominalMasukRp: z.int().min(1).nullable(),
    referensi: skemaReferensi.nullable(),
    catatan: z.string().trim().min(1).max(500).nullable(),
    oleh: skemaStafPelaku,
    pada: skemaWaktu,
  })
  .strict()
  .refine(
    (v) =>
      v.hasil === "TERVERIFIKASI" || v.hasil === "NOMINAL_TIDAK_COCOK"
        ? v.nominalMasukRp !== null && v.referensi !== null
        : v.nominalMasukRp === null,
    { error: "Nominal masuk dan referensi wajib hanya bila dana ditemukan." },
  )
  .refine((v) => v.hasil !== "PERLU_PEMERIKSAAN" || v.catatan !== null, {
    error: "Perlu pemeriksaan wajib disertai catatan.",
  });

export const skemaPembayaranOnline = z
  .object({
    id: z.string().min(1),
    metode: skemaMetodeBayarToko,
    /** Nominal yang ditulis pelanggan; hanya petunjuk, bukan bukti dana. */
    nominalDiklaimRp: z.int().min(1),
    waktuBayarDiklaim: skemaWaktu,
    namaPengirim: z.string().trim().min(1).max(100).nullable(),
    idBerkas: z.string().min(1),
    diunggahPada: skemaWaktu,
    /** Staf yang mencatat atas nama pelanggan; `null` bila pelanggan mengunggah sendiri. */
    dicatatOleh: skemaStafPelaku.nullable(),
    /** Dari mana bukti datang: unggahan di halaman pesanan, atau kiriman WhatsApp yang dicatat staf. */
    saluran: z.enum(["UNGGAHAN", "WHATSAPP"]),
    status: skemaStatusPembayaranOnline,
    perluPemeriksaan: z.boolean(),
    /** Semua hasil verifikasi berurutan; hasil terakhir menentukan status. */
    riwayatVerifikasi: z.array(skemaVerifikasi),
  })
  .strict()
  .refine(
    (p) => {
      const akhir = p.riwayatVerifikasi.at(-1);
      if (akhir === undefined || akhir.hasil === "PERLU_PEMERIKSAAN") return p.status === "MENUNGGU_VERIFIKASI";
      return p.status === (akhir.hasil === "TERVERIFIKASI" ? "TERVERIFIKASI" : "DITOLAK");
    },
    { error: "Status pembayaran tidak sesuai hasil verifikasi terakhir." },
  )
  .refine((p) => p.perluPemeriksaan === (p.riwayatVerifikasi.at(-1)?.hasil === "PERLU_PEMERIKSAAN"), {
    error: "Tanda perlu pemeriksaan hanya dari hasil verifikasi terakhir.",
  })
  .refine((p) => p.saluran !== "WHATSAPP" || p.dicatatOleh !== null, {
    error: "Bukti dari WhatsApp wajib menyebut staf yang mencatatnya.",
  });

// ---------------------------------------------------------------------------------------------
// Riwayat, catatan internal, kasus khusus, antrean kasir
// ---------------------------------------------------------------------------------------------

const skemaRiwayat = z
  .object({
    waktu: skemaWaktu,
    peristiwa: z.string().min(1).max(200),
    oleh: skemaStafPelaku.nullable(),
  })
  .strict();

const skemaCatatanInternal = z
  .object({ id: z.string().min(1), waktu: skemaWaktu, oleh: skemaStafPelaku, isi: z.string().trim().min(1).max(1000) })
  .strict();

export const skemaJenisKasus = z.enum(["KURANG_BAYAR", "LEBIH_BAYAR", "BAYAR_GANDA", "PEMBATALAN", "REFUND"]);
export const skemaStatusKasus = z.enum(["TERBUKA", "MENUNGGU_PERSETUJUAN_OWNER", "SELESAI"]);

const skemaKasus = z
  .object({
    id: z.string().min(1),
    jenis: skemaJenisKasus,
    status: skemaStatusKasus,
    nominalRp: z.int().min(1).nullable(),
    keterangan: z.string().trim().min(5).max(1000),
    dibuka: z.object({ oleh: skemaStafPelaku, pada: skemaWaktu }).strict(),
    selesai: z
      .object({ oleh: skemaStafPelaku, pada: skemaWaktu, penyelesaian: z.string().trim().min(5).max(1000) })
      .strict()
      .nullable(),
  })
  .strict()
  .refine((k) => (k.status === "SELESAI") === (k.selesai !== null), {
    error: "Penyelesaian hanya dan wajib ada untuk kasus selesai.",
  })
  .refine((k) => k.jenis === "PEMBATALAN" || k.nominalRp !== null, {
    error: "Kasus uang wajib menyebut nominal.",
  });

/**
 * Kiriman ke antrean kasir sistem ini (TASK-116, TASK-139). `posEksternal` tetap `BELUM_DIKONFIGURASI`
 * sampai Owner menyebut POS yang dipakai dan aksesnya (T8); tidak ada koneksi palsu.
 */
const skemaAntreanKasir = z
  .object({
    status: z.enum(["BELUM", "MASUK"]),
    pada: skemaWaktu.nullable(),
    kunciKiriman: z.string().min(1).nullable(),
    posEksternal: z.literal("BELUM_DIKONFIGURASI"),
  })
  .strict()
  .refine((a) => (a.status === "MASUK") === (a.pada !== null && a.kunciKiriman !== null), {
    error: "Waktu dan kunci kiriman hanya ada setelah masuk antrean.",
  });

export const skemaPesananStaf = z
  .object({
    pesanan: skemaPesananToko,
    sumber: z.enum(["TOKO_ONLINE", "PENAWARAN_ONLINE"]),
    pelanggan: z
      .object({ nama: z.string().min(1), whatsapp: skemaNomorWhatsApp, email: z.email().nullable() })
      .strict(),
    pembayaran: z.array(skemaPembayaranOnline),
    riwayat: z.array(skemaRiwayat).min(1),
    catatanInternal: z.array(skemaCatatanInternal),
    kasus: z.array(skemaKasus),
    antreanKasir: skemaAntreanKasir,
  })
  .strict()
  .refine(
    (s) =>
      s.pesanan.tagihan.terverifikasiRp ===
      s.pembayaran
        .filter((p) => p.status === "TERVERIFIKASI")
        .reduce((t, p) => t + (p.riwayatVerifikasi.at(-1)?.nominalMasukRp ?? 0), 0),
    { error: "Nominal terverifikasi harus sama dengan jumlah pembayaran terverifikasi." },
  )
  .refine((s) => (s.antreanKasir.status === "MASUK") === (s.pesanan.tagihan.terverifikasiRp > 0), {
    error: "Hanya pesanan dengan pembayaran terverifikasi yang masuk antrean kasir.",
  });

// ---------------------------------------------------------------------------------------------
// Permintaan dan respons
// ---------------------------------------------------------------------------------------------

export const skemaPermintaanVerifikasi = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    idPembayaran: z.string().min(1),
    hasil: skemaHasilVerifikasi,
    nominalMasukRp: z.int().min(1).nullable(),
    referensi: skemaReferensi.nullable(),
    catatan: z.string().trim().min(1).max(500).nullable(),
  })
  .strict()
  .refine(
    (p) =>
      p.hasil === "TERVERIFIKASI" || p.hasil === "NOMINAL_TIDAK_COCOK"
        ? p.nominalMasukRp !== null && p.referensi !== null
        : p.nominalMasukRp === null,
    { error: "Isi nominal masuk dan referensi mutasi bila dana ditemukan.", path: ["nominalMasukRp"] },
  )
  .refine((p) => p.hasil !== "PERLU_PEMERIKSAAN" || p.catatan !== null, {
    error: "Tulis apa yang perlu diperiksa.",
    path: ["catatan"],
  });

/** Staf mencatat bukti yang dikirim pelanggan lewat WhatsApp (TASK-142). Nominal hanya klaim pelanggan. */
export const skemaPermintaanBuktiWhatsapp = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    metode: skemaMetodeBayarToko,
    nominalDiklaimRp: z.int("Isi nominal angka bulat rupiah.").min(1, "Isi nominal yang ditulis pelanggan."),
    waktuBayarDiklaim: skemaWaktu,
    namaPengirim: z.string().trim().min(1).max(100).nullable(),
    /** Foto bukti dari chat WhatsApp yang disimpan staf ke berkas pesanan. */
    idBerkas: z.string().min(1, "Simpan foto bukti dari WhatsApp lebih dulu."),
  })
  .strict();

export const skemaPermintaanCatatan = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, isi: z.string().trim().min(1, "Catatan tidak boleh kosong.").max(1000) })
  .strict();

export const skemaPermintaanKasus = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    jenis: skemaJenisKasus,
    nominalRp: z.int().min(1).nullable(),
    keterangan: z.string().trim().min(5, "Jelaskan kasus minimal 5 huruf.").max(1000),
  })
  .strict()
  .refine((k) => k.jenis === "PEMBATALAN" || k.nominalRp !== null, {
    error: "Isi nominal untuk kasus uang.",
    path: ["nominalRp"],
  });

export const skemaPermintaanSelesaiKasus = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    penyelesaian: z.string().trim().min(5, "Tulis penyelesaian minimal 5 huruf.").max(1000),
  })
  .strict();

const skemaPermintaanPenawaranStaf = z
  .object({
    nomor: z.string().min(1),
    demo: z.boolean(),
    dibuatPada: skemaWaktu,
    status: z.enum(["INQUIRY", "PENAWARAN_TERKIRIM"]),
    pelanggan: z.object({ nama: z.string().min(1), whatsapp: skemaNomorWhatsApp }).strict(),
    kodeProduk: z.string().min(1).nullable(),
    jenisKebutuhan: z.string().min(1),
    ringkasan: z.string().min(1).max(2000),
    tanggalDibutuhkan: z.iso.date().nullable(),
    jumlahBerkas: z.int().min(0),
    nomorPenawaran: z.string().min(1).nullable(),
  })
  .strict()
  .refine((p) => (p.status === "PENAWARAN_TERKIRIM") === (p.nomorPenawaran !== null), {
    error: "Nomor penawaran hanya ada setelah penawaran dikirim.",
  });

const skemaBarisRekonsiliasi = z
  .object({
    waktu: skemaWaktu,
    nomorPesanan: z.string().min(1),
    idPembayaran: z.string().min(1),
    metode: skemaMetodeBayarToko,
    nominalRp: z.int().min(1),
    referensi: z.string().min(1),
    oleh: z.string().min(1),
  })
  .strict();

export const skemaRekonsiliasi = z
  .object({
    tanggal: z.iso.date(),
    demo: z.boolean(),
    baris: z.array(skemaBarisRekonsiliasi),
    totalPerMetode: z.object({ TRANSFER: skemaRupiah, QRIS: skemaRupiah }).strict(),
    menungguVerifikasi: z.object({ jumlah: z.int().min(0), nominalDiklaimRp: skemaRupiah }).strict(),
    kasusTerbuka: z.int().min(0),
  })
  .strict()
  .refine(
    (r) =>
      (["TRANSFER", "QRIS"] as const).every(
        (m) => r.totalPerMetode[m] === r.baris.filter((b) => b.metode === m).reduce((t, b) => t + b.nominalRp, 0),
      ),
    { error: "Total per metode harus jumlah baris." },
  );

export const skemaButirChecklist = z
  .object({
    kode: z.string().regex(/^[A-Z_]+$/),
    judul: z.string().min(1),
    terpenuhi: z.boolean(),
    /** Wajib terpenuhi sebelum mode produksi dibuka. */
    wajib: z.boolean(),
    keterangan: z.string().min(1),
    /** Kode keputusan di `docs/keputusan-terbuka.md` bila menunggu Owner. */
    keputusan: z.string().min(1).nullable(),
  })
  .strict();

export const skemaChecklist = z
  .object({ siapProduksi: z.boolean(), butir: z.array(skemaButirChecklist).min(1) })
  .strict()
  .refine((c) => c.siapProduksi === c.butir.every((b) => !b.wajib || b.terpenuhi), {
    error: "Siap produksi hanya bila semua butir wajib terpenuhi.",
  });

const skemaResponsPesanan = z.object({ pesanan: skemaPesananStaf }).strict();

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

export const endpointDaftarPesananStaf = {
  id: "daftarPesananOnline",
  metode: "GET",
  jalur: "/api/v1/staf/toko/pesanan",
  ringkasan: "Pesanan toko online untuk staf, terbaru dulu",
  respons: {
    status: 200,
    deskripsi: "Daftar pesanan online",
    skema: z.object({ pesanan: z.array(skemaPesananStaf) }).strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak },
  ],
} as const satisfies KontrakEndpoint;

export const endpointDetailPesananStaf = {
  id: "detailPesananOnline",
  metode: "GET",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}",
  ringkasan: "Detail pesanan online: pembayaran, riwayat, catatan internal, kasus",
  respons: { status: 200, deskripsi: "Pesanan online", skema: skemaResponsPesanan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint;

export const endpointVerifikasiPembayaranOnline = {
  id: "verifikasiPembayaranOnline",
  metode: "POST",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}/verifikasi",
  ringkasan: "Catat hasil verifikasi pembayaran dari mutasi rekening atau dasbor QRIS",
  permintaan: skemaPermintaanVerifikasi,
  respons: { status: 200, deskripsi: "Pesanan setelah verifikasi", skema: skemaResponsPesanan },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PEMBAYARAN_SUDAH_DIVERIFIKASI",
    "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "verifikasi-permintaan.json", data: contohVerifikasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "verifikasi-berhasil.json", data: contohVerifikasiBerhasil },
    {
      nama: "tidak-cocok-permintaan",
      jenis: "permintaan",
      berkas: "verifikasi-tidak-cocok-permintaan.json",
      data: contohVerifikasiTidakCocokPermintaan,
    },
    {
      nama: "tidak-cocok-berhasil",
      jenis: "berhasil",
      berkas: "verifikasi-tidak-cocok-berhasil.json",
      data: contohVerifikasiTidakCocokBerhasil,
    },
    {
      nama: "sudah-diverifikasi",
      jenis: "galat",
      berkas: "verifikasi-sudah-diverifikasi.json",
      data: contohVerifikasiSudahDiverifikasi,
    },
    { nama: "diri-sendiri", jenis: "galat", berkas: "verifikasi-diri-sendiri.json", data: contohVerifikasiDiriSendiri },
  ],
} as const satisfies KontrakEndpoint;

export const endpointBuktiWhatsapp = {
  id: "catatBuktiWhatsapp",
  metode: "POST",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}/bukti-whatsapp",
  ringkasan: "Catat bukti pembayaran yang dikirim pelanggan lewat WhatsApp; status menjadi Menunggu Verifikasi",
  permintaan: skemaPermintaanBuktiWhatsapp,
  respons: { status: 201, deskripsi: "Pesanan dengan pembayaran baru menunggu verifikasi", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PEMBAYARAN_SUDAH_DIVERIFIKASI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "bukti-whatsapp-permintaan.json", data: contohBuktiWhatsappPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "bukti-whatsapp-berhasil.json", data: contohBuktiWhatsappBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointCatatanPesananOnline = {
  id: "catatanPesananOnline",
  metode: "POST",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}/catatan",
  ringkasan: "Tambah catatan internal (tidak tampil ke pelanggan)",
  permintaan: skemaPermintaanCatatan,
  respons: { status: 201, deskripsi: "Pesanan dengan catatan baru", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "catatan-permintaan.json", data: contohCatatanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "catatan-berhasil.json", data: contohCatatanBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointKasusPesananOnline = {
  id: "kasusPesananOnline",
  metode: "POST",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}/kasus",
  ringkasan: "Buka kasus kurang bayar, lebih bayar, bayar ganda, pembatalan, atau refund",
  permintaan: skemaPermintaanKasus,
  respons: { status: 201, deskripsi: "Pesanan dengan kasus baru", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "kasus-permintaan.json", data: contohKasusPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "kasus-berhasil.json", data: contohKasusBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointSelesaiKasus = {
  id: "selesaiKasusPesananOnline",
  metode: "POST",
  jalur: "/api/v1/staf/toko/pesanan/{nomor}/kasus/{id}/selesai",
  ringkasan: "Tutup kasus dengan penyelesaian; refund hanya oleh Owner",
  permintaan: skemaPermintaanSelesaiKasus,
  respons: { status: 200, deskripsi: "Pesanan dengan kasus selesai", skema: skemaResponsPesanan },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PERSETUJUAN_SUDAH_DIPUTUSKAN"],
  contoh: [
    {
      nama: "permintaan",
      jenis: "permintaan",
      berkas: "selesai-kasus-permintaan.json",
      data: contohSelesaiKasusPermintaan,
    },
    { nama: "berhasil", jenis: "berhasil", berkas: "selesai-kasus-berhasil.json", data: contohSelesaiKasusBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointPermintaanPenawaranStaf = {
  id: "daftarPermintaanPenawaranOnline",
  metode: "GET",
  jalur: "/api/v1/staf/toko/permintaan-penawaran",
  ringkasan: "Permintaan penawaran dari toko online",
  respons: {
    status: 200,
    deskripsi: "Daftar permintaan penawaran",
    skema: z.object({ permintaan: z.array(skemaPermintaanPenawaranStaf) }).strict(),
  },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    {
      nama: "berhasil",
      jenis: "berhasil",
      berkas: "permintaan-penawaran-berhasil.json",
      data: contohPermintaanPenawaranBerhasil,
    },
  ],
} as const satisfies KontrakEndpoint;

export const endpointRekonsiliasiToko = {
  id: "rekonsiliasiTokoOnline",
  metode: "GET",
  jalur: "/api/v1/staf/toko/rekonsiliasi",
  ringkasan: "Rekonsiliasi harian pembayaran online terverifikasi per metode",
  kueri: z.object({ tanggal: z.iso.date() }).strict(),
  respons: { status: 200, deskripsi: "Rekonsiliasi satu tanggal (WIB)", skema: z.object({ rekonsiliasi: skemaRekonsiliasi }).strict() },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "rekonsiliasi-permintaan.json", data: contohRekonsiliasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "rekonsiliasi-berhasil.json", data: contohRekonsiliasiBerhasil },
  ],
} as const satisfies KontrakEndpoint;

export const endpointChecklistToko = {
  id: "checklistProduksiToko",
  metode: "GET",
  jalur: "/api/v1/staf/toko/checklist",
  ringkasan: "Checklist konfigurasi sebelum toko dibuka ke mode produksi",
  respons: { status: 200, deskripsi: "Butir checklist", skema: z.object({ checklist: skemaChecklist }).strict() },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "checklist-berhasil.json", data: contohChecklistBerhasil }],
} as const satisfies KontrakEndpoint;

export const kontrakTokoStaf: KontrakModul = {
  modul: "toko-staf",
  endpoint: [
    endpointDaftarPesananStaf,
    endpointDetailPesananStaf,
    endpointVerifikasiPembayaranOnline,
    endpointBuktiWhatsapp,
    endpointCatatanPesananOnline,
    endpointKasusPesananOnline,
    endpointSelesaiKasus,
    endpointPermintaanPenawaranStaf,
    endpointRekonsiliasiToko,
    endpointChecklistToko,
  ],
};

export type StafPelaku = z.infer<typeof skemaStafPelaku>;
export type PesananStaf = z.infer<typeof skemaPesananStaf>;
export type PembayaranOnline = z.infer<typeof skemaPembayaranOnline>;
export type HasilVerifikasi = z.infer<typeof skemaHasilVerifikasi>;
export type JenisKasus = z.infer<typeof skemaJenisKasus>;
export type KasusPesanan = PesananStaf["kasus"][number];
export type PermintaanVerifikasi = z.infer<typeof skemaPermintaanVerifikasi>;
export type PermintaanCatatan = z.infer<typeof skemaPermintaanCatatan>;
export type PermintaanBuktiWhatsapp = z.infer<typeof skemaPermintaanBuktiWhatsapp>;
export type PermintaanKasus = z.infer<typeof skemaPermintaanKasus>;
export type PermintaanSelesaiKasus = z.infer<typeof skemaPermintaanSelesaiKasus>;
export type PermintaanPenawaranStaf = z.infer<typeof skemaPermintaanPenawaranStaf>;
export type Rekonsiliasi = z.infer<typeof skemaRekonsiliasi>;
export type Checklist = z.infer<typeof skemaChecklist>;
export type ButirChecklist = z.infer<typeof skemaButirChecklist>;
