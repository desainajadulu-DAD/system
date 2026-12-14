import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKop, buatPdfPenawaran, namaBerkasPenawaran } from "@/modul/dokumen/penawaran-pdf";
import { bacaPenawaranPelanggan, klienDariHeader } from "@/modul/tautan/penawaran";

/**
 * GET /api/v1/tautan/{kode}/penawaran/pdf: PDF berkop versi yang dilihat pelanggan (TASK-033).
 * Respons biner di luar kontrak JSON, sama dengan PDF staf (N50).
 */
export const GET = endpoint<{ kode: string }>(
  { jenis: "publik", alasan: "Pelanggan mengunduh PDF penawaran lewat tautan berkode acak (TTS-01)." },
  async ({ db, permintaan, params }) => {
    const sekarang = new Date();
    const { staf } = await bacaPenawaranPelanggan(db, params.kode, { ...klienDariHeader(permintaan.headers), sekarang });
    const isi = await buatPdfPenawaran(staf, await bacaKop(db, sekarang));
    return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
      headers: {
        ...TANPA_CACHE,
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${namaBerkasPenawaran(staf)}"`,
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
    });
  },
);
