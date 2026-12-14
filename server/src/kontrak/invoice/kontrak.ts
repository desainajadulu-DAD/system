import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import { skemaRupiah } from "@/kontrak/kasir/kontrak";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBuatBerhasil from "./contoh/buat-berhasil.json";
import contohBuatPermintaan from "./contoh/buat-permintaan.json";
import contohBuatSudahAda from "./contoh/buat-sudah-ada.json";
import contohDaftarBerhasil from "./contoh/daftar-berhasil.json";
import contohDetailBerhasil from "./contoh/detail-berhasil.json";
import contohTerbitBerhasil from "./contoh/terbit-berhasil.json";
import contohTerbitPermintaan from "./contoh/terbit-permintaan.json";
import contohTerbitRekeningKosong from "./contoh/terbit-rekening-kosong.json";
import contohTidakDitemukan from "./contoh/tidak-ditemukan.json";
import contohVoidBelumDisetujui from "./contoh/void-belum-disetujui.json";
import contohVoidBerhasil from "./contoh/void-berhasil.json";
import contohVoidMenunggu from "./contoh/void-menunggu.json";
import contohVoidPermintaan from "./contoh/void-permintaan.json";

/**
 * Kontrak invoice (TASK-035; F-035; BYR-01, BYR-02, BYR-03, BYR-12; PRD 5.3; keputusan N58).
 *
 * Aturan yang dikunci kontrak ini:
 * - Satu invoice untuk satu termin dari versi penawaran yang disetujui. Nominal, rincian, dan ringkasan disalin dari
 *   penawaran saat invoice dibuat; staf tidak mengetik nominal. Termin pertama berjenis `DP`, termin terakhir
 *   `PELUNASAN`, di antaranya `TERMIN`.
 * - Status `DRAF → TERBIT → SEBAGIAN_DIBAYAR → LUNAS`, atau `VOID`. Nomor `INV-TTTT-NNNN` berurutan baru diambil saat
 *   terbit, sehingga draf tidak memakai nomor. Invoice terbit tidak bisa diubah; nomor invoice yang di-void tetap
 *   tercatat dan tidak dipakai ulang.
 * - Invoice hanya terbit bila rekening resmi sudah diatur di pengaturan (BYR-03, G1); rekening disalin saat terbit.
 * - Void draf langsung oleh staf; void invoice terbit hanya oleh Owner atau setelah permintaan persetujuan `VOID`
 *   disetujui (BYR-02). Invoice yang sudah ada pembayarannya dikoreksi lewat refund atau nota kredit (TASK-038).
 * - Pajak belum dicantumkan sampai Owner memutuskan (G4).
 */

const skemaId = z.string().min(1);
const skemaKunciIdempotensi = z.uuid();
const skemaTanggal = z.iso.date();
const skemaOrang = z.object({ id: skemaId, nama: z.string().min(1) }).strict();
const skemaAlasan = z.string().trim().min(5, "Alasan minimal 5 huruf.").max(500, "Alasan maksimal 500 huruf.");
const skemaCatatan = z.string().trim().min(1).max(500).nullable();

export const POLA_NOMOR_INVOICE = /^INV-[0-9]{4}-[0-9]{4,}$/;

export const skemaJenisInvoice = z.enum(["DP", "TERMIN", "PELUNASAN"]);
export const skemaStatusInvoice = z.enum(["DRAF", "TERBIT", "SEBAGIAN_DIBAYAR", "LUNAS", "VOID"]);
/** Dasar pembatalan: draf (tanpa nomor), langsung oleh Owner, atau permintaan persetujuan yang disetujui. */
export const skemaDasarVoid = z.enum(["DRAF", "OWNER", "PERSETUJUAN"]);
const skemaStatusPersetujuan = z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]);

const STATUS_TERBIT = new Set(["TERBIT", "SEBAGIAN_DIBAYAR", "LUNAS"]);

export const skemaInvoice = z
  .object({
    id: skemaId,
    /** Kosong selama draf (dan untuk draf yang dibatalkan): nomor baru diambil saat terbit. */
    nomor: z.string().regex(POLA_NOMOR_INVOICE).nullable(),
    jenis: skemaJenisInvoice,
    status: skemaStatusInvoice,
    penawaran: z.object({ id: skemaId, nomor: z.string().min(1), versi: z.int().min(1) }).strict(),
    /** Pesanan dari penawaran yang sama; kosong bila staf belum membuat pesanannya. */
    pesanan: z.object({ id: skemaId, nomor: z.string().min(1) }).strict().nullable(),
    pelanggan: z.object({ nama: z.string().min(1), whatsapp: z.string().min(1).nullable() }).strict(),
    termin: z
      .object({ urutan: z.int().min(1).max(10), nama: z.string().min(1), persenBp: z.int().min(1).max(10_000) })
      .strict(),
    rincian: z
      .array(z.object({ urutan: z.int().min(1), deskripsi: z.string().min(1), nominalRp: skemaRupiah }).strict())
      .min(1),
    nominalRp: z.int().min(1),
    ringkasan: z
      .object({ totalPekerjaanRp: skemaRupiah, terminSebelumnyaRp: skemaRupiah, sisaSetelahIniRp: skemaRupiah })
      .strict(),
    jatuhTempo: skemaTanggal.nullable(),
    catatan: skemaCatatan,
    /** Ketentuan pembatalan dari penawaran, dicetak di invoice DP (BYR-12). */
    ketentuanPembatalan: z.string().min(1).nullable(),
    /** Salinan rekening resmi saat terbit; kosong selama draf. */
    rekeningResmi: z.string().min(1).nullable(),
    /** `oleh` kosong bila diterbitkan otomatis oleh sistem saat pelanggan menyetujui penawaran. */
    terbit: z.object({ pada: skemaWaktu, oleh: skemaOrang.nullable() }).strict().nullable(),
    void: z
      .object({
        alasan: skemaAlasan,
        /** Kosong selama permintaan persetujuan belum disetujui. */
        pada: skemaWaktu.nullable(),
        oleh: skemaOrang.nullable(),
        dasar: skemaDasarVoid.nullable(),
        persetujuan: z.object({ id: skemaId, nomor: z.string().min(1), status: skemaStatusPersetujuan }).strict().nullable(),
      })
      .strict()
      .nullable(),
    /** Alasan invoice draf belum bisa terbit, siap tampil; kosong bila bisa terbit atau bukan draf. */
    alasanTidakBisaTerbit: z.string().min(1).nullable(),
    bolehTerbit: z.boolean(),
    bolehVoid: z.boolean(),
    dibuatPada: skemaWaktu,
    diubahPada: skemaWaktu,
    versiData: z.int().min(1),
  })
  .strict()
  .superRefine((inv, ctx) => {
    const masalah = (pesan: string, jalur: string) => {
      ctx.addIssue({ code: "custom", message: pesan, path: [jalur] });
    };
    const terbit = STATUS_TERBIT.has(inv.status);
    const voidTerbit = inv.status === "VOID" && inv.void?.dasar !== "DRAF";
    if ((inv.nomor !== null) !== (terbit || voidTerbit)) masalah("Nomor hanya ada setelah invoice terbit.", "nomor");
    if ((inv.terbit !== null) !== (inv.nomor !== null)) masalah("Data terbit harus sejalan dengan nomor.", "terbit");
    if ((inv.rekeningResmi !== null) !== (inv.nomor !== null)) masalah("Rekening resmi disalin saat terbit.", "rekeningResmi");
    if (inv.rincian.reduce((t, r) => t + r.nominalRp, 0) !== inv.nominalRp) masalah("Jumlah rincian harus sama dengan nominal.", "rincian");
    const r = inv.ringkasan;
    if (r.sisaSetelahIniRp !== r.totalPekerjaanRp - r.terminSebelumnyaRp - inv.nominalRp) masalah("Sisa tagihan tidak sesuai.", "ringkasan");
    if ((inv.jenis === "DP") !== (inv.termin.urutan === 1)) masalah("Invoice DP adalah termin pertama.", "jenis");
    if (inv.jenis !== "DP" && inv.ketentuanPembatalan !== null) masalah("Ketentuan pembatalan hanya di invoice DP.", "ketentuanPembatalan");
    if (inv.status === "VOID") {
      if (inv.void === null || inv.void.pada === null || inv.void.dasar === null) masalah("Invoice void wajib mencatat waktu dan dasarnya.", "void");
      else if ((inv.void.dasar === "PERSETUJUAN") !== (inv.void.persetujuan?.status === "DISETUJUI")) {
        masalah("Void lewat persetujuan wajib merujuk persetujuan yang disetujui.", "void");
      }
    } else if (inv.void !== null && (inv.void.pada !== null || inv.void.dasar !== null || inv.void.persetujuan === null)) {
      masalah("Invoice yang belum void hanya boleh membawa permintaan persetujuan void.", "void");
    }
    if (inv.bolehTerbit && (inv.status !== "DRAF" || inv.alasanTidakBisaTerbit !== null)) masalah("Hanya draf tanpa kendala yang boleh terbit.", "bolehTerbit");
    if (inv.status !== "DRAF" && inv.alasanTidakBisaTerbit !== null) masalah("Alasan tidak bisa terbit hanya untuk draf.", "alasanTidakBisaTerbit");
    if (inv.bolehVoid && inv.status !== "DRAF" && inv.status !== "TERBIT") masalah("Hanya draf atau invoice terbit yang boleh di-void.", "bolehVoid");
  });

export const skemaPermintaanBuatInvoice = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    terminUrutan: z.int().min(1).max(10),
    jatuhTempo: skemaTanggal.nullable(),
    catatan: skemaCatatan,
  })
  .strict();

export const skemaPermintaanTerbitInvoice = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    versiData: z.int().min(1),
    /** Bila dikirim, batas waktu bayar draf diganti sebelum terbit; bila tidak, nilai draf dipakai. */
    jatuhTempo: skemaTanggal.nullable().optional(),
  })
  .strict();

export const skemaPermintaanVoidInvoice = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, versiData: z.int().min(1), alasan: skemaAlasan })
  .strict();

export const skemaResponsInvoice = z.object({ invoice: skemaInvoice }).strict();
export const skemaResponsDaftarInvoice = z.object({ invoice: z.array(skemaInvoice) }).strict();

export type Invoice = z.infer<typeof skemaInvoice>;
export type JenisInvoice = z.infer<typeof skemaJenisInvoice>;
export type StatusInvoice = z.infer<typeof skemaStatusInvoice>;

const contohAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;
const contohTidakAda = { nama: "tidak-ditemukan", jenis: "galat", berkas: "tidak-ditemukan.json", data: contohTidakDitemukan } as const;

/** GET /api/v1/penawaran/{id}/invoice — semua invoice satu penawaran, urut termin lalu waktu dibuat. BYR LIHAT. */
export const endpointDaftarInvoicePenawaran = {
  id: "daftarInvoicePenawaran",
  metode: "GET",
  jalur: "/api/v1/penawaran/{id}/invoice",
  ringkasan: "Daftar invoice satu penawaran",
  respons: { status: 200, deskripsi: "Invoice penawaran", skema: skemaResponsDaftarInvoice },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "daftar-berhasil.json", data: contohDaftarBerhasil }, contohAkses],
} as const satisfies KontrakEndpoint<typeof skemaResponsDaftarInvoice>;

/** GET /api/v1/invoice/{id} — detail invoice. BYR LIHAT. */
export const endpointDetailInvoice = {
  id: "detailInvoice",
  metode: "GET",
  jalur: "/api/v1/invoice/{id}",
  ringkasan: "Detail invoice",
  respons: { status: 200, deskripsi: "Invoice", skema: skemaResponsInvoice },
  galat: ["AKSES_DITOLAK", "TIDAK_DITEMUKAN"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "detail-berhasil.json", data: contohDetailBerhasil }, contohTidakAda],
} as const satisfies KontrakEndpoint<typeof skemaResponsInvoice>;

/** POST /api/v1/penawaran/{id}/invoice — buat draf invoice untuk satu termin versi yang disetujui. BYR KELOLA. */
export const endpointBuatInvoice = {
  id: "buatInvoice",
  metode: "POST",
  jalur: "/api/v1/penawaran/{id}/invoice",
  ringkasan: "Buat draf invoice termin",
  permintaan: skemaPermintaanBuatInvoice,
  respons: { status: 201, deskripsi: "Draf invoice dibuat", skema: skemaResponsInvoice },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "PENAWARAN_BELUM_DISETUJUI", "INVOICE_SUDAH_ADA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buat-permintaan.json", data: contohBuatPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buat-berhasil.json", data: contohBuatBerhasil },
    { nama: "sudah-ada", jenis: "galat", berkas: "buat-sudah-ada.json", data: contohBuatSudahAda },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInvoice>;

/** POST /api/v1/invoice/{id}/terbit — ambil nomor berurutan dan salin rekening resmi. BYR KELOLA. */
export const endpointTerbitInvoice = {
  id: "terbitkanInvoice",
  metode: "POST",
  jalur: "/api/v1/invoice/{id}/terbit",
  ringkasan: "Terbitkan invoice",
  permintaan: skemaPermintaanTerbitInvoice,
  respons: { status: 200, deskripsi: "Invoice terbit dengan nomor dan rekening resmi", skema: skemaResponsInvoice },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "INVOICE_SUDAH_DIUBAH", "INVOICE_TERKUNCI", "INVOICE_TIDAK_BISA_TERBIT"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "terbit-permintaan.json", data: contohTerbitPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "terbit-berhasil.json", data: contohTerbitBerhasil },
    { nama: "rekening-kosong", jenis: "galat", berkas: "terbit-rekening-kosong.json", data: contohTerbitRekeningKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInvoice>;

/**
 * POST /api/v1/invoice/{id}/void — batalkan invoice. Draf: langsung. Terbit: Owner langsung; peran lain mengajukan
 * permintaan persetujuan `VOID` (respons membawa permintaannya), lalu memanggil lagi setelah disetujui. BYR KELOLA.
 */
export const endpointVoidInvoice = {
  id: "voidInvoice",
  metode: "POST",
  jalur: "/api/v1/invoice/{id}/void",
  ringkasan: "Batalkan (void) invoice",
  permintaan: skemaPermintaanVoidInvoice,
  respons: { status: 200, deskripsi: "Invoice dibatalkan, atau permintaan persetujuan void diajukan", skema: skemaResponsInvoice },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "INVOICE_SUDAH_DIUBAH", "INVOICE_TERKUNCI", "PERSETUJUAN_BELUM_DISETUJUI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "void-permintaan.json", data: contohVoidPermintaan },
    { nama: "menunggu", jenis: "berhasil", berkas: "void-menunggu.json", data: contohVoidMenunggu },
    { nama: "berhasil", jenis: "berhasil", berkas: "void-berhasil.json", data: contohVoidBerhasil },
    { nama: "belum-disetujui", jenis: "galat", berkas: "void-belum-disetujui.json", data: contohVoidBelumDisetujui },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsInvoice>;

export const kontrakInvoice: KontrakModul = {
  modul: "invoice",
  endpoint: [endpointDaftarInvoicePenawaran, endpointDetailInvoice, endpointBuatInvoice, endpointTerbitInvoice, endpointVoidInvoice],
};
