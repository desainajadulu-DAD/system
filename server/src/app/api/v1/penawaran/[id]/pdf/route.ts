import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKop, buatPdfPenawaran, namaBerkasPenawaran } from "@/modul/dokumen/penawaran-pdf";
import { bacaPenawaran } from "@/modul/penjualan/penawaran/baca";

/**
 * GET /api/v1/penawaran/{id}/pdf: PDF berkop penawaran (TASK-032). Owner, Manager, Admin (PNW LIHAT).
 * Respons biner `application/pdf`, di luar kontrak JSON (N50).
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "PNW", tindakan: "LIHAT" }, async ({ db, params }) => {
  const sekarang = new Date();
  const { penawaran } = await bacaPenawaran(db, params.id, sekarang);
  const isi = await buatPdfPenawaran(penawaran, await bacaKop(db, sekarang));
  return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
    headers: {
      ...TANPA_CACHE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${namaBerkasPenawaran(penawaran)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
