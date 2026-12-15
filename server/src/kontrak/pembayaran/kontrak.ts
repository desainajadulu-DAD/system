import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import type { ContohEndpoint, KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaTanggal } from "@/kontrak/pengaturan/kontrak";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBalikBerhasil from "./contoh/balik-berhasil.json";
import contohBalikPermintaan from "./contoh/balik-permintaan.json";
import contohCatatBerhasil from "./contoh/catat-berhasil.json";
import contohCatatMetodeTidakTersedia from "./contoh/catat-metode-tidak-tersedia.json";
import contohCatatPermintaan from "./contoh/catat-permintaan.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDaftarKosong from "./contoh/daftar-kosong.json";
import contohDaftarPermintaan from "./contoh/daftar-permintaan.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohDetailPencatatSendiri from "./contoh/detail-pencatat-sendiri.json";
import contohDetailTerverifikasi from "./contoh/detail-terverifikasi.json";
import contohDetailTidakDitemukan from "./contoh/detail-tidak-ditemukan.json";
import contohKeuanganBerhasil from "./contoh/keuangan-berhasil.json";
import contohKeuanganBelumDiatur from "./contoh/keuangan-belum-diatur.json";
import contohRefundAjukanBerhasil from "./contoh/refund-ajukan-berhasil.json";
import contohRefundAjukanMelebihi from "./contoh/refund-ajukan-melebihi.json";
import contohRefundAjukanPermintaan from "./contoh/refund-ajukan-permintaan.json";
import contohRefundBelumDisetujui from "./contoh/refund-belum-disetujui.json";
import contohRefundBuktiBerhasil from "./contoh/refund-bukti-berhasil.json";
import contohRefundDetailBerhasil from "./contoh/refund-detail-berhasil.json";
import contohRefundTransferBerhasil from "./contoh/refund-transfer-berhasil.json";
import contohRefundTransferPermintaan from "./contoh/refund-transfer-permintaan.json";
import contohUnggahBerhasil from "./contoh/unggah-berhasil.json";
import contohUnggahTerlaluBesar from "./contoh/unggah-terlalu-besar.json";
import contohVerifikasiBerhasil from "./contoh/verifikasi-berhasil.json";
import contohVerifikasiPencatatSendiri from "./contoh/verifikasi-pencatat-sendiri.json";
import contohVerifikasiPermintaan from "./contoh/verifikasi-permintaan.json";
import contohVerifikasiSudahDiputuskan from "./contoh/verifikasi-sudah-diputuskan.json";
import contohTolakPermintaan from "./contoh/tolak-permintaan.json";

/**
 * Kontrak pembayaran pesanan untuk staf (F-036, F-037; BYR-03 sampai BYR-11; TASK-041 frontend, dipenuhi server di
 * TASK-036, TASK-037, dan TASK-038).
 *
 * Aturan yang dikunci kontrak ini:
 * - Metode hanya **transfer, QRIS, dan tunai** (BYR-03). Tidak ada kartu kredit, dompet digital lain, COD, atau payment
 *   gateway. Server menentukan metode mana yang tersedia dan menyebut alasannya; rekening tujuan hanya rekening resmi
 *   dari pengaturan, dan bila belum diatur layar menampilkan "Belum diatur".
 * - Pembayaran baru berstatus `MENUNGGU_VERIFIKASI`. **Bukti foto bukan bukti dana**: hanya verifikasi orang lain dari
 *   mutasi rekening atau tutup kasir yang menjadikannya `TERVERIFIKASI` (BYR-04, BYR-05).
 * - Pencatat tidak boleh memverifikasi pembayaran yang sama (R07); pembayaran yang dicatat Manager diverifikasi Owner.
 *   Daftar `tindakan` sudah memperhitungkan aturan ini; server tetap menolak bila dipanggil langsung.
 * - Pembayaran tidak pernah diubah atau dihapus. Koreksi lewat **pembalik** yang beralasan (BYR-09); catatan asal
 *   tetap terlihat dengan tanda dibalik.
 * - Refund diajukan dengan alasan, nominalnya diputuskan Owner lewat antrean persetujuan, lalu transfer dicatat dengan
 *   bukti. Refund tunai dari laci tidak ada (BYR-10). Nominal refund tidak boleh melebihi dana terverifikasi bersih.
 * - Foto bukti dikirim terpisah sebagai berkas biner sesudah pembayaran tercatat, agar pencatatan tidak gagal karena
 *   sinyal. Berkas yang sama (hash SHA-256 sama) tidak menambah bukti baru, sehingga kirim ulang otomatis aman.
 * - Semua angka uang bilangan bulat rupiah dan dihitung server (BYR-11).
 */

const skemaKunciIdempotensi = z.uuid();
const skemaId = z.string().min(1);
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();
const skemaAlasan = z.string().trim().min(5, "Tulis alasan minimal 5 huruf.").max(300, "Alasan paling banyak 300 huruf.");

export const DAFTAR_METODE_BAYAR = ["TRANSFER", "QRIS", "TUNAI"] as const;
const skemaMetode = z.enum(DAFTAR_METODE_BAYAR);
export const DAFTAR_STATUS_PEMBAYARAN = ["MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITOLAK"] as const;
const skemaStatusPembayaran = z.enum(DAFTAR_STATUS_PEMBAYARAN);
/** Jenis dihitung server dari urutan dana pesanan: pembayaran pertama DP, yang melunasi PELUNASAN, selebihnya TERMIN. */
const skemaJenisBayar = z.enum(["DP", "TERMIN", "PELUNASAN"]);
/** Tipe foto bukti yang diterima; batas ukuran dari pengaturan unggahan. */
export const TIPE_BERKAS_BUKTI = ["image/jpeg", "image/png", "image/webp"] as const;

const skemaRingkasPesanan = z
  .object({
    id: skemaId,
    nomor: z.string().min(1),
    judul: z.string().min(1).max(200),
    pelanggan: skemaOrang,
    status: z.enum(DAFTAR_STATUS_PESANAN),
  })
  .strict();

const skemaBukti = z
  .object({
    id: skemaId,
    tipe: z.enum(TIPE_BERKAS_BUKTI),
    ukuranByte: z.int().min(1),
    /** Alamat gambar di server; hanya bisa dibuka dengan sesi staf yang berhak. */
    url: z.string().startsWith("/api/v1/"),
    diunggahPada: skemaWaktu,
  })
  .strict();

const skemaRekeningTujuan = z
  .object({
    id: skemaId,
    /** Label rekening resmi dari pengaturan, misalnya nama bank dan empat digit terakhir. */
    label: z.string().min(1).max(100),
  })
  .strict();

/** Satu tindakan pada pembayaran atau refund; yang terhalang tetap tampil nonaktif dengan alasannya. */
function skemaTindakan<const T extends readonly [string, ...string[]]>(kode: T) {
  return z
    .object({
      kode: z.enum(kode),
      label: z.string().min(1),
      butuhAlasan: z.boolean(),
      boleh: z.boolean(),
      alasanTidakBoleh: z.string().min(1).nullable(),
    })
    .strict()
    .refine((t) => t.boleh === (t.alasanTidakBoleh === null), { error: "Alasan wajib ada bila dan hanya bila tindakan belum boleh." });
}

// ---------------------------------------------------------------------------------------------
// Pembayaran
// ---------------------------------------------------------------------------------------------

export const skemaRingkasPembayaran = z
  .object({
    id: skemaId,
    /** `true` untuk data contoh; layar wajib memberi label DEMO. */
    demo: z.boolean(),
    pesanan: skemaRingkasPesanan,
    jenis: skemaJenisBayar,
    metode: skemaMetode,
    nominalRp: z.int().min(1),
    tanggalBayar: skemaTanggal,
    status: skemaStatusPembayaran,
    /** `true` bila pembayaran terverifikasi ini sudah dibalik; nominalnya tidak lagi dihitung. */
    dibalik: z.boolean(),
    jumlahBukti: z.int().min(0),
    dicatatOleh: skemaOrang,
    dicatatPada: skemaWaktu,
    /** Boleh diverifikasi pelaku sekarang (bukan pencatatnya, punya hak, masih menunggu). */
    bolehVerifikasi: z.boolean(),
    alasanTidakBolehVerifikasi: z.string().min(1).nullable(),
  })
  .strict()
  .refine((p) => !p.dibalik || p.status === "TERVERIFIKASI", { error: "Hanya pembayaran terverifikasi yang bisa dibalik." })
  .refine((p) => !p.bolehVerifikasi || p.status === "MENUNGGU_VERIFIKASI", { error: "Hanya pembayaran menunggu yang bisa diverifikasi." })
  .refine((p) => p.bolehVerifikasi === (p.alasanTidakBolehVerifikasi === null) || p.status !== "MENUNGGU_VERIFIKASI", {
    error: "Alasan wajib ada bila pembayaran menunggu belum boleh diverifikasi pelaku.",
  });

const KODE_TINDAKAN_PEMBAYARAN = ["VERIFIKASI", "TOLAK", "BALIK"] as const;
export type KodeTindakanPembayaran = (typeof KODE_TINDAKAN_PEMBAYARAN)[number];

export const skemaDetailPembayaran = z
  .object({
    id: skemaId,
    demo: z.boolean(),
    /** Penanda penguncian optimis; naik setiap kali status pembayaran berubah. */
    versiData: z.int().min(1),
    pesanan: skemaRingkasPesanan,
    jenis: skemaJenisBayar,
    metode: skemaMetode,
    nominalRp: z.int().min(1),
    tanggalBayar: skemaTanggal,
    /** Wajib untuk transfer dan QRIS: rekening atau akun resmi yang menerima dana. `null` untuk tunai. */
    rekeningTujuan: skemaRekeningTujuan.nullable(),
    /** Nama pengirim di mutasi bila berbeda dari pelanggan (kasus 8 alur pembayaran). */
    namaPengirim: z.string().min(1).max(100).nullable(),
    catatan: z.string().min(1).max(300).nullable(),
    bukti: z.array(skemaBukti),
    status: skemaStatusPembayaran,
    dicatatOleh: skemaOrang,
    dicatatPada: skemaWaktu,
    verifikasi: z
      .object({
        oleh: skemaOrang,
        pada: skemaWaktu,
        /** Sumber pencocokan; hanya untuk yang terverifikasi. */
        sumber: z.enum(["MUTASI_REKENING", "TUTUP_KASIR"]).nullable(),
        alasanTolak: z.string().min(1).nullable(),
      })
      .strict()
      .nullable(),
    pembalik: z.object({ id: skemaId, alasan: z.string().min(1), oleh: skemaOrang, pada: skemaWaktu }).strict().nullable(),
    tindakan: z.array(skemaTindakan(KODE_TINDAKAN_PEMBAYARAN)),
  })
  .strict()
  .refine((p) => (p.metode === "TUNAI") === (p.rekeningTujuan === null), { error: "Rekening tujuan wajib untuk transfer dan QRIS saja." })
  .refine((p) => (p.status === "MENUNGGU_VERIFIKASI") === (p.verifikasi === null), { error: "Data verifikasi ada bila dan hanya bila sudah diputuskan." })
  .refine((p) => p.verifikasi === null || (p.status === "DITOLAK") === (p.verifikasi.alasanTolak !== null), {
    error: "Alasan tolak wajib ada bila dan hanya bila pembayaran ditolak.",
  })
  .refine((p) => p.verifikasi === null || (p.status === "TERVERIFIKASI") === (p.verifikasi.sumber !== null), {
    error: "Sumber pencocokan wajib ada bila dan hanya bila pembayaran terverifikasi.",
  })
  .refine((p) => p.verifikasi === null || p.verifikasi.oleh.id !== p.dicatatOleh.id, { error: "Pencatat tidak boleh memverifikasi pembayaran yang sama (R07)." })
  .refine((p) => p.pembalik === null || p.status === "TERVERIFIKASI", { error: "Hanya pembayaran terverifikasi yang bisa dibalik." })
  .refine(
    (p) =>
      p.tindakan.every((t) =>
        t.kode === "BALIK" ? p.status === "TERVERIFIKASI" && p.pembalik === null : p.status === "MENUNGGU_VERIFIKASI",
      ),
    { error: "Verifikasi dan tolak hanya untuk pembayaran menunggu; balik hanya untuk yang terverifikasi dan belum dibalik." },
  )
  .refine((p) => p.tindakan.every((t) => t.butuhAlasan === (t.kode !== "VERIFIKASI")), { error: "Tolak dan balik wajib beralasan." });

export const skemaResponsPembayaran = z.object({ pembayaran: skemaDetailPembayaran }).strict();

export const skemaKueriDaftarPembayaran = z
  .object({
    /** Tanpa status: `MENUNGGU_VERIFIKASI` (antrean verifikasi). */
    status: skemaStatusPembayaran.optional(),
    metode: skemaMetode.optional(),
    /** Cari nomor pesanan atau nama pelanggan (TASK-042b); tanpa beda huruf besar dan kecil. */
    cari: z.string().trim().min(1).max(100).optional(),
    kursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export const skemaResponsDaftarPembayaran = z
  .object({
    pembayaran: z.array(skemaRingkasPembayaran),
    kursorBerikutnya: z.string().min(1).nullable(),
    /** Ringkasan seluruh hasil saringan (bukan hanya halaman ini). */
    ringkasan: z.object({ jumlah: z.int().min(0), totalRp: skemaRupiah }).strict(),
  })
  .strict()
  .refine((d) => d.pembayaran.length <= d.ringkasan.jumlah, { error: "Ringkasan harus mencakup semua baris halaman." });

export const skemaPermintaanCatatPembayaran = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    metode: skemaMetode,
    nominalRp: z.int("Nominal harus bilangan bulat rupiah.").min(1, "Nominal minimal Rp1."),
    /** Tanggal dana dikirim pelanggan; server menolak tanggal di masa depan. */
    tanggalBayar: skemaTanggal,
    rekeningTujuanId: skemaId.nullable(),
    namaPengirim: z.string().trim().min(2, "Nama pengirim minimal 2 huruf.").max(100).nullable(),
    catatan: z.string().trim().min(1).max(300, "Catatan paling banyak 300 huruf.").nullable(),
    /** Jumlah foto yang akan dikirim sesudahnya; dipakai layar verifikasi untuk menandai bukti yang belum sampai. */
    jumlahBuktiDirencanakan: z.int().min(0).max(5),
  })
  .strict()
  .refine((p) => (p.metode === "TUNAI") === (p.rekeningTujuanId === null), {
    error: "Pilih rekening tujuan untuk transfer dan QRIS.",
    path: ["rekeningTujuanId"],
  });

export const skemaPermintaanVerifikasi = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    hasil: z.enum(["TERVERIFIKASI", "DITOLAK"]),
    sumber: z.enum(["MUTASI_REKENING", "TUTUP_KASIR"]).nullable(),
    alasan: skemaAlasan.nullable(),
  })
  .strict()
  .refine((p) => (p.hasil === "TERVERIFIKASI") === (p.sumber !== null), { error: "Sebut sumber pencocokan dana.", path: ["sumber"] })
  .refine((p) => (p.hasil === "DITOLAK") === (p.alasan !== null), { error: "Tulis alasan penolakan.", path: ["alasan"] });

export const skemaPermintaanBalik = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, versiData: z.int().min(1), alasan: skemaAlasan })
  .strict();

// ---------------------------------------------------------------------------------------------
// Keuangan pesanan dan refund
// ---------------------------------------------------------------------------------------------

const DAFTAR_STATUS_REFUND = ["MENUNGGU_PERSETUJUAN", "DISETUJUI", "DITOLAK", "DITRANSFER"] as const;
const skemaStatusRefund = z.enum(DAFTAR_STATUS_REFUND);

export const skemaRingkasRefund = z
  .object({
    id: skemaId,
    demo: z.boolean(),
    nominalUsulanRp: z.int().min(1),
    /** Nominal yang diputuskan Owner; `null` sebelum diputuskan atau bila ditolak. */
    nominalDisetujuiRp: z.int().min(1).nullable(),
    alasan: z.string().min(1),
    status: skemaStatusRefund,
    diajukanOleh: skemaOrang,
    diajukanPada: skemaWaktu,
  })
  .strict()
  .refine((r) => (r.nominalDisetujuiRp !== null) === (r.status === "DISETUJUI" || r.status === "DITRANSFER"), {
    error: "Nominal disetujui ada bila dan hanya bila refund disetujui atau sudah ditransfer.",
  });

const skemaMetodeTersedia = z
  .object({ kode: skemaMetode, tersedia: z.boolean(), alasanTidakTersedia: z.string().min(1).nullable() })
  .strict()
  .refine((m) => m.tersedia === (m.alasanTidakTersedia === null), { error: "Alasan wajib ada bila dan hanya bila metode belum tersedia." });

export const skemaKeuanganPesanan = z
  .object({
    demo: z.boolean(),
    pesanan: skemaRingkasPesanan,
    totalRp: skemaRupiah,
    /** Dana terverifikasi yang belum dibalik. */
    terverifikasiRp: skemaRupiah,
    menungguVerifikasiRp: skemaRupiah,
    /** Refund yang sudah ditransfer. */
    direfundRp: skemaRupiah,
    /** Total dikurangi dana bersih (terverifikasi - direfund), paling kecil 0. */
    sisaRp: skemaRupiah,
    /** Dana bersih di atas total (bayar lebih, kasus 4); menjadi saldo pelanggan atau refund. */
    kelebihanRp: skemaRupiah,
    dpSyaratRp: skemaRupiah,
    dpTerverifikasi: z.boolean(),
    pembayaran: z.array(skemaRingkasPembayaran),
    refund: z.array(skemaRingkasRefund),
    /** Ketiga metode selalu tercantum, urut transfer, QRIS, tunai. */
    metode: z.array(skemaMetodeTersedia).length(3),
    /** Rekening dan akun resmi dari pengaturan; kosong berarti belum diatur Owner. */
    rekeningTujuan: z.array(skemaRekeningTujuan),
    bolehCatat: z.boolean(),
    alasanTidakBolehCatat: z.string().min(1).nullable(),
    bolehAjukanRefund: z.boolean(),
    alasanTidakBolehRefund: z.string().min(1).nullable(),
    /** Batas nominal refund baru: dana bersih dikurangi refund yang masih menunggu atau sudah disetujui. */
    batasRefundRp: skemaRupiah,
  })
  .strict()
  .refine((k) => k.metode.map((m) => m.kode).join() === DAFTAR_METODE_BAYAR.join(), { error: "Metode harus urut transfer, QRIS, tunai." })
  .refine((k) => k.bolehCatat === (k.alasanTidakBolehCatat === null), { error: "Alasan tidak boleh mencatat wajib ada bila dan hanya bila terhalang." })
  .refine((k) => k.bolehAjukanRefund === (k.alasanTidakBolehRefund === null), { error: "Alasan tidak boleh refund wajib ada bila dan hanya bila terhalang." })
  .refine((k) => !k.bolehAjukanRefund || k.batasRefundRp > 0, { error: "Refund hanya bisa diajukan bila ada dana yang bisa dikembalikan." })
  .refine(
    (k) =>
      k.terverifikasiRp ===
      k.pembayaran.filter((p) => p.status === "TERVERIFIKASI" && !p.dibalik).reduce((t, p) => t + p.nominalRp, 0),
    { error: "Dana terverifikasi harus jumlah pembayaran terverifikasi yang belum dibalik." },
  )
  .refine(
    (k) => k.menungguVerifikasiRp === k.pembayaran.filter((p) => p.status === "MENUNGGU_VERIFIKASI").reduce((t, p) => t + p.nominalRp, 0),
    { error: "Dana menunggu harus jumlah pembayaran yang menunggu verifikasi." },
  )
  .refine(
    (k) => k.direfundRp === k.refund.filter((r) => r.status === "DITRANSFER").reduce((t, r) => t + (r.nominalDisetujuiRp ?? 0), 0),
    { error: "Dana direfund harus jumlah refund yang sudah ditransfer." },
  )
  .refine((k) => k.sisaRp === Math.max(0, k.totalRp - (k.terverifikasiRp - k.direfundRp)), { error: "Sisa harus total dikurangi dana bersih." })
  .refine((k) => k.kelebihanRp === Math.max(0, k.terverifikasiRp - k.direfundRp - k.totalRp), { error: "Kelebihan harus dana bersih di atas total." })
  .refine((k) => k.dpTerverifikasi === (k.terverifikasiRp - k.direfundRp >= k.dpSyaratRp), { error: "Tanda DP harus sesuai dana bersih." })
  .refine(
    (k) =>
      k.batasRefundRp ===
      Math.max(
        0,
        k.terverifikasiRp -
          k.direfundRp -
          k.refund
            .filter((r) => r.status === "MENUNGGU_PERSETUJUAN" || r.status === "DISETUJUI")
            .reduce((t, r) => t + (r.nominalDisetujuiRp ?? r.nominalUsulanRp), 0),
      ),
    { error: "Batas refund harus dana bersih dikurangi refund yang masih berjalan." },
  );

export const skemaResponsKeuanganPesanan = z.object({ keuangan: skemaKeuanganPesanan }).strict();

export const skemaDetailRefund = z
  .object({
    refund: skemaRingkasRefund,
    versiData: z.int().min(1),
    pesanan: skemaRingkasPesanan,
    /** Permintaan di antrean persetujuan (jenis PEMBATALAN_REFUND). */
    persetujuanId: skemaId,
    /** Alasan Owner bila menolak. */
    alasanDitolak: z.string().min(1).nullable(),
    transfer: z
      .object({ oleh: skemaOrang, pada: skemaWaktu, tanggalTransfer: skemaTanggal, catatan: z.string().min(1).nullable() })
      .strict()
      .nullable(),
    bukti: z.array(skemaBukti),
    tindakan: z.array(skemaTindakan(["CATAT_TRANSFER"] as const)),
  })
  .strict()
  .refine((d) => (d.transfer !== null) === (d.refund.status === "DITRANSFER"), { error: "Data transfer ada bila dan hanya bila refund sudah ditransfer." })
  .refine((d) => (d.alasanDitolak !== null) === (d.refund.status === "DITOLAK"), { error: "Alasan ditolak ada bila dan hanya bila refund ditolak." })
  .refine((d) => d.tindakan.every(() => d.refund.status === "DISETUJUI"), { error: "Transfer hanya dicatat untuk refund yang disetujui." })
  .refine((d) => d.bukti.length === 0 || d.refund.status === "DITRANSFER", { error: "Bukti transfer hanya untuk refund yang sudah ditransfer." });

export const skemaResponsRefund = z.object({ refund: skemaDetailRefund }).strict();

export const skemaPermintaanAjukanRefund = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    nominalUsulanRp: z.int("Nominal harus bilangan bulat rupiah.").min(1, "Nominal minimal Rp1."),
    alasan: skemaAlasan,
  })
  .strict();

export const skemaPermintaanCatatTransferRefund = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    tanggalTransfer: skemaTanggal,
    catatan: z.string().trim().min(1).max(300, "Catatan paling banyak 300 huruf.").nullable(),
    jumlahBuktiDirencanakan: z.int().min(1, "Lampirkan minimal satu foto bukti transfer.").max(5),
  })
  .strict();

export type RingkasPembayaran = z.infer<typeof skemaRingkasPembayaran>;
export type DetailPembayaran = z.infer<typeof skemaDetailPembayaran>;
export type KeuanganPesanan = z.infer<typeof skemaKeuanganPesanan>;
export type DetailRefund = z.infer<typeof skemaDetailRefund>;
export type PermintaanCatatPembayaran = z.infer<typeof skemaPermintaanCatatPembayaran>;
export type PermintaanVerifikasi = z.infer<typeof skemaPermintaanVerifikasi>;
export type PermintaanBalik = z.infer<typeof skemaPermintaanBalik>;
export type PermintaanAjukanRefund = z.infer<typeof skemaPermintaanAjukanRefund>;
export type PermintaanCatatTransferRefund = z.infer<typeof skemaPermintaanCatatTransferRefund>;

// ---------------------------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------------------------

const contohAksesDitolakEndpoint: ContohEndpoint = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak };
const berkasBukti = (untuk: string) => ({
  tipe: TIPE_BERKAS_BUKTI,
  keterangan: `Satu foto ${untuk}, isi permintaan berupa berkas biner. Berkas yang sama (hash sama) tidak menambah bukti baru.`,
});

/** GET /api/v1/pesanan/{id}/pembayaran — ringkasan dana, riwayat pembayaran dan refund, serta pilihan formulir. */
export const endpointKeuanganPesanan = {
  id: "keuanganPesanan",
  metode: "GET",
  jalur: "/api/v1/pesanan/{id}/pembayaran",
  ringkasan: "Pembayaran dan refund satu pesanan",
  respons: { status: 200, deskripsi: "Ringkasan dana pesanan", skema: skemaResponsKeuanganPesanan },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "keuangan-berhasil.json", data: contohKeuanganBerhasil },
    { nama: "belum-diatur", jenis: "berhasil", berkas: "keuangan-belum-diatur.json", data: contohKeuanganBelumDiatur },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsKeuanganPesanan>;

/** POST /api/v1/pesanan/{id}/pembayaran — catat pembayaran; status `MENUNGGU_VERIFIKASI` (BYR-04). */
export const endpointCatatPembayaran = {
  id: "catatPembayaran",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/pembayaran",
  ringkasan: "Catat pembayaran pesanan",
  permintaan: skemaPermintaanCatatPembayaran,
  respons: { status: 201, deskripsi: "Pembayaran tercatat, menunggu verifikasi", skema: skemaResponsPembayaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "METODE_TIDAK_TERSEDIA", "PESANAN_TIDAK_MENERIMA_PEMBAYARAN"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "catat-permintaan.json", data: contohCatatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "catat-berhasil.json", data: contohCatatBerhasil },
    { nama: "metode-tidak-tersedia", jenis: "galat", berkas: "catat-metode-tidak-tersedia.json", data: contohCatatMetodeTidakTersedia },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembayaran>;

/** POST /api/v1/pembayaran/{id}/bukti — kirim satu foto bukti; dipanggil antrean unggah sampai berhasil. */
export const endpointUnggahBuktiPembayaran = {
  id: "unggahBuktiPembayaran",
  metode: "POST",
  jalur: "/api/v1/pembayaran/{id}/bukti",
  ringkasan: "Unggah foto bukti pembayaran",
  permintaanBerkas: berkasBukti("bukti pembayaran"),
  respons: { status: 200, deskripsi: "Pembayaran dengan daftar bukti terbaru", skema: skemaResponsPembayaran },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PEMBAYARAN_SUDAH_DIPUTUSKAN", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "unggah-berhasil.json", data: contohUnggahBerhasil },
    { nama: "terlalu-besar", jenis: "galat", berkas: "unggah-terlalu-besar.json", data: contohUnggahTerlaluBesar },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembayaran>;

/** GET /api/v1/pembayaran — antrean verifikasi (bawaan) dan riwayat per status. */
export const endpointDaftarPembayaran = {
  id: "daftarPembayaran",
  metode: "GET",
  jalur: "/api/v1/pembayaran",
  ringkasan: "Antrean verifikasi dan riwayat pembayaran",
  kueri: skemaKueriDaftarPembayaran,
  respons: { status: 200, deskripsi: "Pembayaran sesuai saringan, terlama lebih dulu", skema: skemaResponsDaftarPembayaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "daftar-permintaan.json", data: contohDaftarPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "daftar-kosong.json", data: contohDaftarKosong },
    contohAksesDitolakEndpoint,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarPembayaran>;

/** GET /api/v1/pembayaran/{id} — rincian pembayaran dengan bukti dan tindakan sesuai peran. */
export const endpointDetailPembayaran = {
  id: "detailPembayaran",
  metode: "GET",
  jalur: "/api/v1/pembayaran/{id}",
  ringkasan: "Rincian pembayaran",
  respons: { status: 200, deskripsi: "Rincian pembayaran", skema: skemaResponsPembayaran },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil },
    { nama: "pencatat-sendiri", jenis: "berhasil", berkas: "detail-pencatat-sendiri.json", data: contohDetailPencatatSendiri },
    { nama: "terverifikasi", jenis: "berhasil", berkas: "detail-terverifikasi.json", data: contohDetailTerverifikasi },
    { nama: "tidak-ditemukan", jenis: "galat", berkas: "detail-tidak-ditemukan.json", data: contohDetailTidakDitemukan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembayaran>;

/** POST /api/v1/pembayaran/{id}/verifikasi — verifikasi dari mutasi atau tutup kasir, atau tolak beralasan (BYR-05). */
export const endpointVerifikasiPembayaran = {
  id: "verifikasiPembayaran",
  metode: "POST",
  jalur: "/api/v1/pembayaran/{id}/verifikasi",
  ringkasan: "Verifikasi atau tolak pembayaran",
  permintaan: skemaPermintaanVerifikasi,
  respons: { status: 200, deskripsi: "Pembayaran sesudah diputuskan", skema: skemaResponsPembayaran },
  galat: [
    "VALIDASI_GAGAL",
    "AKSES_DITOLAK",
    "TIDAK_DITEMUKAN",
    "PEMBAYARAN_SUDAH_DIUBAH",
    "PEMBAYARAN_SUDAH_DIPUTUSKAN",
    "PENCATAT_TIDAK_BOLEH_VERIFIKASI",
    "VERIFIKASI_PERLU_OWNER",
  ],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "verifikasi-permintaan.json", data: contohVerifikasiPermintaan },
    { nama: "tolak", jenis: "permintaan", berkas: "tolak-permintaan.json", data: contohTolakPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "verifikasi-berhasil.json", data: contohVerifikasiBerhasil },
    { nama: "pencatat-sendiri", jenis: "galat", berkas: "verifikasi-pencatat-sendiri.json", data: contohVerifikasiPencatatSendiri },
    { nama: "sudah-diputuskan", jenis: "galat", berkas: "verifikasi-sudah-diputuskan.json", data: contohVerifikasiSudahDiputuskan },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembayaran>;

/** POST /api/v1/pembayaran/{id}/pembalik — balik pembayaran terverifikasi yang salah catat (BYR-09). */
export const endpointBalikPembayaran = {
  id: "balikPembayaran",
  metode: "POST",
  jalur: "/api/v1/pembayaran/{id}/pembalik",
  ringkasan: "Balik pembayaran terverifikasi",
  permintaan: skemaPermintaanBalik,
  respons: { status: 200, deskripsi: "Pembayaran asal dengan data pembalik", skema: skemaResponsPembayaran },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PEMBAYARAN_SUDAH_DIUBAH", "TRANSISI_TIDAK_SAH"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "balik-permintaan.json", data: contohBalikPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "balik-berhasil.json", data: contohBalikBerhasil },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsPembayaran>;

/** POST /api/v1/pesanan/{id}/refund — ajukan refund; masuk antrean persetujuan Owner (BYR-10). */
export const endpointAjukanRefund = {
  id: "ajukanRefund",
  metode: "POST",
  jalur: "/api/v1/pesanan/{id}/refund",
  ringkasan: "Ajukan refund pesanan",
  permintaan: skemaPermintaanAjukanRefund,
  respons: { status: 201, deskripsi: "Refund menunggu persetujuan Owner", skema: skemaResponsRefund },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "REFUND_MELEBIHI_DANA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "refund-ajukan-permintaan.json", data: contohRefundAjukanPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "refund-ajukan-berhasil.json", data: contohRefundAjukanBerhasil },
    { nama: "melebihi", jenis: "galat", berkas: "refund-ajukan-melebihi.json", data: contohRefundAjukanMelebihi },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsRefund>;

/** GET /api/v1/refund/{id} — rincian refund, keputusan Owner, dan transfernya. */
export const endpointDetailRefund = {
  id: "detailRefund",
  metode: "GET",
  jalur: "/api/v1/refund/{id}",
  ringkasan: "Rincian refund",
  respons: { status: 200, deskripsi: "Rincian refund", skema: skemaResponsRefund },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "refund-detail-berhasil.json", data: contohRefundDetailBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsRefund>;

/** POST /api/v1/refund/{id}/transfer — catat transfer refund ke rekening atas nama pelanggan; tidak ada refund tunai. */
export const endpointCatatTransferRefund = {
  id: "catatTransferRefund",
  metode: "POST",
  jalur: "/api/v1/refund/{id}/transfer",
  ringkasan: "Catat transfer refund",
  permintaan: skemaPermintaanCatatTransferRefund,
  respons: { status: 200, deskripsi: "Refund sudah ditransfer", skema: skemaResponsRefund },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PEMBAYARAN_SUDAH_DIUBAH", "REFUND_BELUM_DISETUJUI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "refund-transfer-permintaan.json", data: contohRefundTransferPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "refund-transfer-berhasil.json", data: contohRefundTransferBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "refund-belum-disetujui.json", data: contohRefundBelumDisetujui },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsRefund>;

/** POST /api/v1/refund/{id}/bukti — kirim satu foto bukti transfer refund. */
export const endpointUnggahBuktiRefund = {
  id: "unggahBuktiRefund",
  metode: "POST",
  jalur: "/api/v1/refund/{id}/bukti",
  ringkasan: "Unggah foto bukti transfer refund",
  permintaanBerkas: berkasBukti("bukti transfer refund"),
  respons: { status: 200, deskripsi: "Refund dengan daftar bukti terbaru", skema: skemaResponsRefund },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN", "REFUND_BELUM_DISETUJUI", "BERKAS_TIDAK_DIDUKUNG", "BERKAS_TERLALU_BESAR"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "refund-bukti-berhasil.json", data: contohRefundBuktiBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsRefund>;

export const kontrakPembayaran: KontrakModul = {
  modul: "pembayaran",
  endpoint: [
    endpointKeuanganPesanan,
    endpointCatatPembayaran,
    endpointUnggahBuktiPembayaran,
    endpointDaftarPembayaran,
    endpointDetailPembayaran,
    endpointVerifikasiPembayaran,
    endpointBalikPembayaran,
    endpointAjukanRefund,
    endpointDetailRefund,
    endpointCatatTransferRefund,
    endpointUnggahBuktiRefund,
  ],
};
