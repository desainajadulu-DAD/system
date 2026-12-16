import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohAntreanBerhasil from "./contoh/antrean-berhasil.json";
import contohAntreanCari from "./contoh/antrean-cari.json";
import contohAntreanKosong from "./contoh/antrean-kosong.json";
import contohBukaBerhasil from "./contoh/buka-berhasil.json";
import contohBukaPermintaan from "./contoh/buka-permintaan.json";
import contohBukaSudahDibuka from "./contoh/buka-sudah-dibuka.json";
import contohIndikatorBerhasil from "./contoh/indikator-berhasil.json";
import contohProdukBerhasil from "./contoh/produk-berhasil.json";
import contohProdukKosong from "./contoh/produk-kosong.json";
import contohSesiAktifBuka from "./contoh/sesi-aktif-buka.json";
import contohSesiAktifKosong from "./contoh/sesi-aktif-kosong.json";
import contohTahapBerubah from "./contoh/tahap-berubah.json";
import contohTahapBerhasil from "./contoh/tahap-berhasil.json";
import contohTahapPerbaikanTanpaAlasan from "./contoh/tahap-perbaikan-tanpa-alasan.json";
import contohTahapPermintaan from "./contoh/tahap-permintaan.json";
import contohTahapSerahkanBerhasil from "./contoh/tahap-serahkan-berhasil.json";
import contohTahapSerahkanPermintaan from "./contoh/tahap-serahkan-permintaan.json";
import contohTransaksiBerhasilQris from "./contoh/transaksi-berhasil-qris.json";
import contohTransaksiBerhasilTunai from "./contoh/transaksi-berhasil-tunai.json";
import contohTransaksiKasirBelumDibuka from "./contoh/transaksi-kasir-belum-dibuka.json";
import contohTransaksiPermintaanQris from "./contoh/transaksi-permintaan-qris.json";
import contohTransaksiPermintaanTunai from "./contoh/transaksi-permintaan-tunai.json";
import contohTransaksiUangKurang from "./contoh/transaksi-uang-kurang.json";
import contohTutupBerhasil from "./contoh/tutup-berhasil.json";
import contohTutupPermintaan from "./contoh/tutup-permintaan.json";
import contohTutupSudahDitutup from "./contoh/tutup-sudah-ditutup.json";
import contohTutupTanpaAlasan from "./contoh/tutup-tanpa-alasan.json";
import contohVerifikasiBerhasil from "./contoh/verifikasi-berhasil.json";
import contohVerifikasiDiriSendiri from "./contoh/verifikasi-diri-sendiri.json";
import contohVerifikasiPermintaan from "./contoh/verifikasi-permintaan.json";

/**
 * Kontrak kasir (F-070; KSR-01 sampai KSR-03, KSR-05, KSR-06; TASK-071b). Dipakai layar kasir Android
 * dengan data contoh lebih dulu, lalu dipenuhi server di TASK-070.
 *
 * Aturan yang dikunci kontrak ini:
 * - Uang dalam bilangan bulat rupiah. Selisih tutup kasir boleh negatif (kurang) atau positif (lebih).
 * - Harga tidak dikirim HP. HP hanya mengirim kode produk dan jumlah; server menghitung harga dari katalog
 *   dan menyimpan salinan (snapshot) nama, varian, satuan, dan harga di transaksi.
 * - Setiap permintaan yang mencatat uang membawa `kunciIdempotensi` agar ketukan ganda atau kirim ulang
 *   saat sinyal buruk hanya membuat satu catatan.
 * - Tunai tercatat `LUNAS`. QRIS dan transfer tercatat `MENUNGGU_VERIFIKASI` sampai Manager mencocokkan
 *   dengan mutasi (`docs/alur-pembayaran.md`); bukti tangkapan layar bukan bukti dana masuk.
 * - Status sesi kasir mengikuti PRD 5.3: `DIBUKA → DITUTUP → TERVERIFIKASI`. Selisih wajib beralasan dan
 *   tidak bisa diubah setelah ditutup. Pencatat tidak boleh memverifikasi tutup kasirnya sendiri.
 */

/** Uang dalam bilangan bulat rupiah, tidak pernah pecahan. */
export const skemaRupiah = z.int().min(0);

/** Pecahan uang rupiah yang dihitung saat tutup kasir (kertas dan koin 1.000 digabung). */
export const DAFTAR_PECAHAN_RUPIAH = [100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000, 500, 200, 100] as const;

export const skemaMetodeBayar = z.enum(["TUNAI", "QRIS", "TRANSFER"]);
export const skemaStatusSesiKasir = z.enum(["DIBUKA", "DITUTUP", "TERVERIFIKASI"]);
export const skemaStatusTransaksiKasir = z.enum(["LUNAS", "MENUNGGU_VERIFIKASI"]);

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaKunciIdempotensi = z.uuid();
const skemaAlasan = z.string().trim().min(1, "Alasan selisih wajib diisi.").max(500);
/** Catatan per baris (TASK-115), misalnya teks stempel, ukuran huruf, dan warna tinta. */
const skemaCatatanBaris = z.string().trim().min(1, "Catatan tidak boleh kosong.").max(500, "Catatan maksimal 500 huruf.");

/** Nomor ambil: angka urut pesanan tanpa nol di depan, misalnya `PSN-2026-00012` → `12` (TASK-116). */
export const skemaNomorAmbil = z.string().regex(/^[1-9][0-9]{0,8}$/, "Nomor ambil berupa angka.");

/** Nomor ambil dari nomor pesanan `PSN-TTTT-NNNNN`. */
export function nomorAmbilDari(nomorPesanan: string): string {
  const cocok = /^PSN-\d{4}-(\d+)$/.exec(nomorPesanan);
  if (cocok === null) throw new Error(`Nomor pesanan tidak dikenal: ${nomorPesanan}`);
  return String(Number(cocok[1]));
}

export const skemaRincianPecahan = z
  .object({
    pecahanRp: z.union(DAFTAR_PECAHAN_RUPIAH.map((p) => z.literal(p))),
    jumlah: z.int().min(0).max(100_000),
  })
  .strict();

/**
 * Ringkasan uang satu sesi kasir. `seharusnyaDiLaciRp` = saldo awal + tunai masuk. `tunaiMasukRp` sudah dikurangi
 * tunai yang dikembalikan karena void disetujui (TASK-117); `jumlahTransaksi` tetap menghitung transaksi yang
 * dibatalkan karena transaksi asal tidak pernah dihapus.
 */
export const skemaRingkasanSesi = z
  .object({
    jumlahTransaksi: z.int().min(0),
    tunaiMasukRp: skemaRupiah,
    nonTunaiMenungguRp: skemaRupiah,
    seharusnyaDiLaciRp: skemaRupiah,
    /** Transaksi yang dibatalkan dengan void yang disetujui. */
    jumlahVoid: z.int().min(0),
    /** Tunai yang diambil dari laci untuk void yang disetujui. */
    tunaiDikembalikanRp: skemaRupiah,
    /** Pengajuan void yang belum diputuskan; menjadi kedaluwarsa saat kasir ditutup. */
    voidMenunggu: z.int().min(0),
  })
  .strict();

export const skemaPenutupanSesi = z
  .object({
    rincianPecahan: z.array(skemaRincianPecahan),
    uangFisikRp: skemaRupiah,
    /** Uang fisik dikurangi jumlah seharusnya; negatif berarti kurang. */
    selisihRp: z.int(),
    alasanSelisih: skemaAlasan.nullable(),
    ditutupOleh: skemaOrang,
    ditutupPada: skemaWaktu,
  })
  .strict()
  .refine((p) => p.selisihRp === 0 || p.alasanSelisih !== null, {
    error: "Selisih yang tidak nol wajib beralasan.",
    path: ["alasanSelisih"],
  });

export const skemaSesiKasir = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    status: skemaStatusSesiKasir,
    kasir: skemaOrang,
    dibukaPada: skemaWaktu,
    saldoAwalRp: skemaRupiah,
    ringkasan: skemaRingkasanSesi,
    penutupan: skemaPenutupanSesi.nullable(),
    verifikasi: z
      .object({ oleh: skemaOrang, pada: skemaWaktu, catatan: z.string().trim().min(1).max(500).nullable() })
      .strict()
      .nullable(),
  })
  .strict()
  .refine((s) => (s.status === "DIBUKA") === (s.penutupan === null), {
    error: "Sesi yang sudah ditutup wajib punya data penutupan, dan sebaliknya.",
    path: ["penutupan"],
  })
  .refine((s) => (s.status === "TERVERIFIKASI") === (s.verifikasi !== null), {
    error: "Data verifikasi hanya ada pada sesi terverifikasi.",
    path: ["verifikasi"],
  });

export const skemaPermintaanBukaKasir = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, saldoAwalRp: skemaRupiah })
  .strict();

export const skemaPermintaanTransaksiKasir = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    sesiId: z.string().min(1),
    /** Pelanggan terdaftar; `null` atau tidak dikirim = "Pelanggan umum" (TASK-114). */
    pelangganId: z.string().min(1).nullable().optional(),
    baris: z
      .array(
        z
          .object({
            kodeProduk: z.string().min(1),
            hargaKonfirmasiRp: z.int().nonnegative().optional(),
            jumlah: z.int().min(1).max(100_000),
            /** Wajib untuk produk `wajibCatatan`; `null` atau tidak dikirim = tanpa catatan. */
            catatan: skemaCatatanBaris.nullable().optional(),
          })
          .strict(),
      )
      .min(1, "Keranjang masih kosong."),
    metode: skemaMetodeBayar,
    /** Wajib untuk tunai; `null` untuk QRIS dan transfer. */
    diterimaRp: skemaRupiah.nullable(),
  })
  .strict()
  .refine((t) => (t.metode === "TUNAI") === (t.diterimaRp !== null), {
    error: "Uang diterima wajib diisi untuk tunai dan kosong untuk non-tunai.",
    path: ["diterimaRp"],
  });

export const skemaBarisTransaksi = z
  .object({
    kodeProduk: z.string().min(1),
    nama: z.string().min(1),
    varian: z.string().min(1),
    satuan: z.string().min(1),
    hargaSatuanRp: skemaRupiah,
    jumlah: z.int().min(1),
    subtotalRp: skemaRupiah,
    catatan: skemaCatatanBaris.nullable(),
  })
  .strict()
  .refine((b) => b.subtotalRp === b.hargaSatuanRp * b.jumlah, {
    error: "Subtotal harus harga satuan × jumlah.",
    path: ["subtotalRp"],
  });

/**
 * Salinan pelanggan saat transaksi dibuat (TASK-114). Semua peran kasir (Owner, Manager, Admin) berhak melihat data
 * pelanggan (`docs/workflow-tim.md` bagian 2), jadi nomor dikirim utuh untuk struk WhatsApp. `whatsapp` `null`
 * setelah pelanggan dianonimkan.
 */
export const skemaPelangganTransaksi = z
  .object({ id: z.string().min(1), nama: z.string().min(1).max(100), whatsapp: z.string().regex(/^628\d{8,13}$/).nullable() })
  .strict();

export const skemaTransaksiKasir = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    sesiId: z.string().min(1),
    kasir: skemaOrang,
    /** `null` = "Pelanggan umum". */
    pelanggan: skemaPelangganTransaksi.nullable(),
    dibuatPada: skemaWaktu,
    baris: z.array(skemaBarisTransaksi).min(1),
    totalRp: skemaRupiah,
    metode: skemaMetodeBayar,
    diterimaRp: skemaRupiah.nullable(),
    kembalianRp: skemaRupiah.nullable(),
    status: skemaStatusTransaksiKasir,
    /**
     * Pesanan berisi produk "perlu dikerjakan" dan masuk antrean (TASK-116, keputusan N42).
     */
    perluDikerjakan: z.boolean(),
    /**
     * Nomor ambil yang dicetak di struk: angka urut dari nomor pesanan. `null` bila barang langsung diserahkan
     * (tunai dan tidak perlu dikerjakan).
     */
    nomorAmbil: skemaNomorAmbil.nullable(),
  })
  .strict()
  .refine((t) => t.totalRp === t.baris.reduce((jumlah, b) => jumlah + b.subtotalRp, 0), {
    error: "Total harus jumlah semua subtotal.",
    path: ["totalRp"],
  })
  .refine((t) => (t.metode === "TUNAI" ? t.status === "LUNAS" : t.status === "MENUNGGU_VERIFIKASI"), {
    error: "Tunai langsung lunas; non-tunai menunggu verifikasi mutasi.",
    path: ["status"],
  })
  .refine(
    (t) =>
      t.metode === "TUNAI"
        ? t.diterimaRp !== null && t.kembalianRp === t.diterimaRp - t.totalRp && t.kembalianRp >= 0
        : t.diterimaRp === null && t.kembalianRp === null,
    { error: "Kembalian harus uang diterima dikurangi total.", path: ["kembalianRp"] },
  )
  .refine((t) => (t.nomorAmbil === null) === (t.metode === "TUNAI" && !t.perluDikerjakan), {
    error: "Nomor ambil ada untuk setiap pesanan yang tidak langsung diserahkan.",
    path: ["nomorAmbil"],
  });

export const skemaPermintaanTutupKasir = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    rincianPecahan: z.array(skemaRincianPecahan),
    uangFisikRp: skemaRupiah,
    /** Wajib bila hasil hitung berbeda dengan jumlah seharusnya; server yang memeriksa. */
    alasanSelisih: skemaAlasan.nullable(),
  })
  .strict()
  .refine((t) => t.uangFisikRp === t.rincianPecahan.reduce((j, r) => j + r.pecahanRp * r.jumlah, 0), {
    error: "Uang fisik harus sama dengan jumlah rincian pecahan.",
    path: ["uangFisikRp"],
  });

export const skemaPermintaanVerifikasiTutupKasir = z
  .object({ catatan: z.string().trim().min(1).max(500).nullable() })
  .strict();

/** Indikator dasar KSR-05. Saldo pelanggan yang dilayani menyusul di TASK-114; isi tambahan menunggu D4. */
export const skemaIndikatorKasir = z
  .object({
    siapDiambil: z.int().min(0),
    jatuhTempoHariIni: z.int().min(0),
    pesananSiap: z
      .array(
        z.object({ nomor: z.string().min(1), pelanggan: z.string().min(1), ringkasan: z.string().min(1) }).strict(),
      )
      .max(5),
  })
  .strict();

/**
 * Produk yang boleh dijual di kasir (KSR-02, KSR-03; keputusan N38). `kode` adalah kode varian master (`P06-V1`)
 * dan dipakai sebagai `kodeProduk` saat transaksi. Hanya varian dengan satu harga rata (tanpa rentang jumlah) yang
 * muncul, agar total di HP selalu sama dengan hitungan server.
 */
export const skemaProdukKasir = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1),
    varian: z.string().min(1),
    kategori: z.string().min(1),
    satuan: z.string().min(1),
    hargaRp: skemaRupiah,
    moq: z.int().min(1),
    /** Kelipatan jumlah sesudah MOQ; `null` berarti bebas. */
    kelipatan: z.int().min(1).nullable(),
    /** Tidak bisa dibayar sebelum catatan baris terisi (TASK-115, keputusan N41). */
    wajibCatatan: z.boolean(),
    /** Pesanan berisi produk ini masuk antrean dikerjakan → diperiksa → siap diambil (TASK-116, N42). */
    perluDikerjakan: z.boolean(),
  })
  .strict();

export const skemaResponsProdukKasir = z.object({ produk: z.array(skemaProdukKasir) }).strict();
export type ProdukKasir = z.infer<typeof skemaProdukKasir>;

// ---------------------------------------------------------------------------------------------------------------
// Antrean pesanan kasir (TASK-116; keputusan N39, N42; `docs/workflow-tim.md` 4.1)

/**
 * Tahap antrean, diturunkan server dari status pesanan PRD 5.2:
 * `MENUNGGU_PELUNASAN` → `MENUNGGU_VERIFIKASI`; `PRODUKSI` → `ANTRE` atau `DIKERJAKAN`; `QC` → `DIPERIKSA`;
 * `PERBAIKAN`; `SIAP_DISERAHKAN` → `SIAP_DIAMBIL`; `SELESAI` → `DISERAHKAN`.
 */
export const skemaTahapAntrean = z.enum([
  "MENUNGGU_VERIFIKASI",
  "ANTRE",
  "DIKERJAKAN",
  "DIPERIKSA",
  "PERBAIKAN",
  "SIAP_DIAMBIL",
  "DISERAHKAN",
]);
export const skemaAksiAntrean = z.enum([
  "MULAI",
  "SELESAI_DIKERJAKAN",
  "LULUS_PERIKSA",
  "PERLU_PERBAIKAN",
  "SELESAI_DIPERBAIKI",
  "SERAHKAN",
]);
export type TahapAntrean = z.infer<typeof skemaTahapAntrean>;
export type AksiAntrean = z.infer<typeof skemaAksiAntrean>;

/**
 * Aksi yang sah per tahap. Pesanan QRIS atau transfer yang belum terverifikasi tidak punya aksi: tidak boleh
 * dikerjakan (N42 c) dan tidak boleh diserahkan (N39).
 */
export const AKSI_PER_TAHAP: Readonly<Record<TahapAntrean, readonly AksiAntrean[]>> = {
  MENUNGGU_VERIFIKASI: [],
  ANTRE: ["MULAI"],
  DIKERJAKAN: ["SELESAI_DIKERJAKAN"],
  DIPERIKSA: ["LULUS_PERIKSA", "PERLU_PERBAIKAN"],
  PERBAIKAN: ["SELESAI_DIPERBAIKI"],
  SIAP_DIAMBIL: ["SERAHKAN"],
  DISERAHKAN: [],
};

/** Tahap sesudah aksi. `LULUS_PERIKSA` selalu ke siap diambil karena pesanan baru dikerjakan setelah lunas. */
export const TAHAP_SESUDAH: Readonly<Record<AksiAntrean, TahapAntrean>> = {
  MULAI: "DIKERJAKAN",
  SELESAI_DIKERJAKAN: "DIPERIKSA",
  LULUS_PERIKSA: "SIAP_DIAMBIL",
  PERLU_PERBAIKAN: "PERBAIKAN",
  SELESAI_DIPERBAIKI: "DIPERIKSA",
  SERAHKAN: "DISERAHKAN",
};

const skemaAlasanPerbaikan = z.string().trim().min(1, "Tulis apa yang perlu diperbaiki.").max(500);

export const skemaRiwayatAntrean = z
  .object({ aksi: skemaAksiAntrean, oleh: skemaOrang, pada: skemaWaktu, alasan: skemaAlasanPerbaikan.nullable() })
  .strict()
  .refine((r) => (r.aksi === "PERLU_PERBAIKAN") === (r.alasan !== null), {
    error: "Alasan hanya dan wajib untuk perbaikan.",
    path: ["alasan"],
  });

export const skemaPesananAntrean = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    nomorAmbil: skemaNomorAmbil,
    /** Penguncian optimis: dikirim balik saat mengubah tahap. */
    versi: z.int().min(1),
    tahap: skemaTahapAntrean,
    perluDikerjakan: z.boolean(),
    metode: skemaMetodeBayar,
    /**
     * Salinan pelanggan; `null` = "Pelanggan umum". `whatsapp` hanya untuk peran yang berhak melihat data pelanggan
     * (PLG LIHAT), untuk pesan "siap diambil" satu ketuk; peran lain mendapat `null`.
     */
    pelanggan: z
      .object({ nama: z.string().min(1).max(100), whatsapp: z.string().regex(/^628\d{8,13}$/).nullable() })
      .strict()
      .nullable(),
    dibuatPada: skemaWaktu,
    baris: z
      .array(
        z
          .object({
            nama: z.string().min(1),
            varian: z.string().min(1),
            jumlah: z.int().min(1),
            satuan: z.string().min(1),
            catatan: skemaCatatanBaris.nullable(),
          })
          .strict(),
      )
      .min(1),
    /** Alasan perbaikan terakhir; hanya saat tahap `PERBAIKAN`. */
    alasanPerbaikan: skemaAlasanPerbaikan.nullable(),
    /** Siapa dan kapan setiap tahap ditandai, urut waktu. Serah terima tercatat di sini. */
    riwayat: z.array(skemaRiwayatAntrean),
    /** Aksi yang boleh dilakukan sekarang, sama dengan `AKSI_PER_TAHAP[tahap]`. */
    aksi: z.array(skemaAksiAntrean),
  })
  .strict()
  .refine((p) => (p.tahap === "MENUNGGU_VERIFIKASI" ? p.metode !== "TUNAI" : true), {
    error: "Hanya pesanan QRIS atau transfer yang menunggu verifikasi.",
    path: ["tahap"],
  })
  .refine((p) => (["ANTRE", "DIKERJAKAN", "DIPERIKSA", "PERBAIKAN"].includes(p.tahap) ? p.perluDikerjakan : true), {
    error: "Hanya pesanan yang perlu dikerjakan yang melewati tahap kerja.",
    path: ["tahap"],
  })
  .refine((p) => (p.tahap === "PERBAIKAN") === (p.alasanPerbaikan !== null), {
    error: "Alasan perbaikan hanya ada saat tahap perbaikan.",
    path: ["alasanPerbaikan"],
  })
  .refine((p) => p.aksi.join() === AKSI_PER_TAHAP[p.tahap].join(), {
    error: "Aksi harus sesuai tahap.",
    path: ["aksi"],
  });

export const skemaKueriAntrean = z
  .object({
    /**
     * Angka saja = nomor ambil persis (nol di depan diabaikan); selain itu nomor pesanan atau nama pelanggan yang
     * mengandung kata ini.
     */
    cari: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const skemaPermintaanTahapAntrean = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versi: z.int().min(1),
    aksi: skemaAksiAntrean,
    /** Wajib untuk `PERLU_PERBAIKAN`; `null` untuk aksi lain. */
    alasan: skemaAlasanPerbaikan.nullable(),
  })
  .strict()
  .refine((t) => (t.aksi === "PERLU_PERBAIKAN") === (t.alasan !== null), {
    error: "Tulis apa yang perlu diperbaiki.",
    path: ["alasan"],
  });

export const skemaResponsAntrean = z.object({ pesanan: z.array(skemaPesananAntrean) }).strict();
export const skemaResponsTahapAntrean = z.object({ pesanan: skemaPesananAntrean }).strict();
export type PesananAntrean = z.infer<typeof skemaPesananAntrean>;
export type PermintaanTahapAntrean = z.infer<typeof skemaPermintaanTahapAntrean>;

export const skemaResponsSesiAktif = z.object({ sesi: skemaSesiKasir.nullable() }).strict();
export const skemaResponsSesi = z.object({ sesi: skemaSesiKasir }).strict();
export const skemaResponsTransaksi = z.object({ transaksi: skemaTransaksiKasir }).strict();
export const skemaResponsIndikator = z.object({ indikator: skemaIndikatorKasir }).strict();

export type SesiKasir = z.infer<typeof skemaSesiKasir>;
export type TransaksiKasir = z.infer<typeof skemaTransaksiKasir>;
export type PermintaanTransaksiKasir = z.infer<typeof skemaPermintaanTransaksiKasir>;
export type PermintaanTutupKasir = z.infer<typeof skemaPermintaanTutupKasir>;
export type IndikatorKasir = z.infer<typeof skemaIndikatorKasir>;

const contohAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

/** GET /api/v1/kasir/sesi-aktif — sesi kasir yang sedang dibuka pengguna ini, atau `null`. */
export const endpointSesiAktif = {
  id: "sesiKasirAktif",
  metode: "GET",
  jalur: "/api/v1/kasir/sesi-aktif",
  ringkasan: "Sesi kasir yang sedang dibuka",
  respons: { status: 200, deskripsi: "Sesi aktif atau null", skema: skemaResponsSesiAktif },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "buka", jenis: "berhasil", berkas: "sesi-aktif-buka.json", data: contohSesiAktifBuka },
    { nama: "kosong", jenis: "berhasil", berkas: "sesi-aktif-kosong.json", data: contohSesiAktifKosong },
    contohAkses,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesiAktif>;

/** POST /api/v1/kasir/sesi — buka kasir dengan saldo awal hasil hitung (KSR-01). */
export const endpointBukaKasir = {
  id: "bukaKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi",
  ringkasan: "Buka kasir dengan saldo awal",
  permintaan: skemaPermintaanBukaKasir,
  respons: { status: 201, deskripsi: "Sesi kasir dibuka", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "KASIR_SUDAH_DIBUKA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buka-permintaan.json", data: contohBukaPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buka-berhasil.json", data: contohBukaBerhasil },
    { nama: "sudah-dibuka", jenis: "galat", berkas: "buka-sudah-dibuka.json", data: contohBukaSudahDibuka },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** POST /api/v1/kasir/transaksi — pesanan cepat lunas di depan (KSR-02, KSR-03; keputusan E3). */
export const endpointTransaksiKasir = {
  id: "buatTransaksiKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/transaksi",
  ringkasan: "Catat transaksi kasir",
  permintaan: skemaPermintaanTransaksiKasir,
  respons: { status: 201, deskripsi: "Transaksi tercatat dengan salinan harga", skema: skemaResponsTransaksi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "KASIR_BELUM_DIBUKA", "SESI_KASIR_SUDAH_DITUTUP"],
  contoh: [
    {
      nama: "permintaan-tunai",
      jenis: "permintaan",
      berkas: "transaksi-permintaan-tunai.json",
      data: contohTransaksiPermintaanTunai,
    },
    { nama: "tunai", jenis: "berhasil", berkas: "transaksi-berhasil-tunai.json", data: contohTransaksiBerhasilTunai },
    {
      nama: "permintaan-qris",
      jenis: "permintaan",
      berkas: "transaksi-permintaan-qris.json",
      data: contohTransaksiPermintaanQris,
    },
    { nama: "qris", jenis: "berhasil", berkas: "transaksi-berhasil-qris.json", data: contohTransaksiBerhasilQris },
    { nama: "uang-kurang", jenis: "galat", berkas: "transaksi-uang-kurang.json", data: contohTransaksiUangKurang },
    {
      nama: "kasir-belum-dibuka",
      jenis: "galat",
      berkas: "transaksi-kasir-belum-dibuka.json",
      data: contohTransaksiKasirBelumDibuka,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTransaksi>;

/** POST /api/v1/kasir/sesi/{id}/tutup — tutup kasir dengan hasil hitung per pecahan (KSR-06). */
export const endpointTutupKasir = {
  id: "tutupKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi/{id}/tutup",
  ringkasan: "Tutup kasir dengan hasil hitung uang",
  permintaan: skemaPermintaanTutupKasir,
  respons: { status: 200, deskripsi: "Sesi ditutup, menunggu verifikasi Manager", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SESI_KASIR_SUDAH_DITUTUP"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tutup-permintaan.json", data: contohTutupPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tutup-berhasil.json", data: contohTutupBerhasil },
    { nama: "tanpa-alasan", jenis: "galat", berkas: "tutup-tanpa-alasan.json", data: contohTutupTanpaAlasan },
    { nama: "sudah-ditutup", jenis: "galat", berkas: "tutup-sudah-ditutup.json", data: contohTutupSudahDitutup },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** POST /api/v1/kasir/sesi/{id}/verifikasi — Manager memverifikasi tutup kasir; bukan pencatatnya. */
export const endpointVerifikasiTutupKasir = {
  id: "verifikasiTutupKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi/{id}/verifikasi",
  ringkasan: "Verifikasi tutup kasir",
  permintaan: skemaPermintaanVerifikasiTutupKasir,
  respons: { status: 200, deskripsi: "Sesi terverifikasi", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TIDAK_BOLEH_MENYETUJUI_SENDIRI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "verifikasi-permintaan.json", data: contohVerifikasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "verifikasi-berhasil.json", data: contohVerifikasiBerhasil },
    {
      nama: "diri-sendiri",
      jenis: "galat",
      berkas: "verifikasi-diri-sendiri.json",
      data: contohVerifikasiDiriSendiri,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** GET /api/v1/kasir/produk — produk boleh kasir dengan harga resmi yang berlaku hari ini (KSR-02, KSR-03). */
export const endpointProdukKasir = {
  id: "daftarProdukKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/produk",
  ringkasan: "Daftar produk kasir",
  respons: { status: 200, deskripsi: "Produk aktif boleh kasir dengan harga berlaku", skema: skemaResponsProdukKasir },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "produk-berhasil.json", data: contohProdukBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "produk-kosong.json", data: contohProdukKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKasir>;

/** GET /api/v1/kasir/indikator — indikator dasar layar kasir (KSR-05). */
export const endpointIndikatorKasir = {
  id: "indikatorKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/indikator",
  ringkasan: "Indikator layar kasir",
  respons: { status: 200, deskripsi: "Jumlah pesanan siap diambil dan jatuh tempo", skema: skemaResponsIndikator },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "indikator-berhasil.json", data: contohIndikatorBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsIndikator>;

/**
 * GET /api/v1/kasir/antrean — pesanan kasir yang belum diserahkan (TASK-116). Urut: siap diambil, perbaikan,
 * diperiksa, dikerjakan, antre, lalu menunggu verifikasi; di dalamnya yang paling lama lebih dulu.
 */
export const endpointAntreanKasir = {
  id: "antreanKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/antrean",
  ringkasan: "Antrean pesanan kasir",
  kueri: skemaKueriAntrean,
  respons: { status: 200, deskripsi: "Pesanan kasir yang belum diserahkan", skema: skemaResponsAntrean },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "antrean-berhasil.json", data: contohAntreanBerhasil },
    { nama: "cari", jenis: "berhasil", berkas: "antrean-cari.json", data: contohAntreanCari },
    { nama: "kosong", jenis: "berhasil", berkas: "antrean-kosong.json", data: contohAntreanKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsAntrean>;

/** POST /api/v1/kasir/antrean/{nomor}/tahap — tandai tahap berikutnya, termasuk serah terima (TASK-116). */
export const endpointTahapAntreanKasir = {
  id: "ubahTahapAntreanKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/antrean/{nomor}/tahap",
  ringkasan: "Ubah tahap pesanan kasir",
  permintaan: skemaPermintaanTahapAntrean,
  respons: { status: 200, deskripsi: "Tahap tercatat dengan waktu dan petugas", skema: skemaResponsTahapAntrean },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PESANAN_SUDAH_BERUBAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tahap-permintaan.json", data: contohTahapPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tahap-berhasil.json", data: contohTahapBerhasil },
    {
      nama: "permintaan-serahkan",
      jenis: "permintaan",
      berkas: "tahap-serahkan-permintaan.json",
      data: contohTahapSerahkanPermintaan,
    },
    { nama: "serahkan", jenis: "berhasil", berkas: "tahap-serahkan-berhasil.json", data: contohTahapSerahkanBerhasil },
    { nama: "berubah", jenis: "galat", berkas: "tahap-berubah.json", data: contohTahapBerubah },
    {
      nama: "perbaikan-tanpa-alasan",
      jenis: "galat",
      berkas: "tahap-perbaikan-tanpa-alasan.json",
      data: contohTahapPerbaikanTanpaAlasan,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTahapAntrean>;

export const kontrakKasir: KontrakModul = {
  modul: "kasir",
  endpoint: [
    endpointSesiAktif,
    endpointBukaKasir,
    endpointTransaksiKasir,
    endpointTutupKasir,
    endpointVerifikasiTutupKasir,
    endpointIndikatorKasir,
    endpointProdukKasir,
    endpointAntreanKasir,
    endpointTahapAntreanKasir,
  ],
};
