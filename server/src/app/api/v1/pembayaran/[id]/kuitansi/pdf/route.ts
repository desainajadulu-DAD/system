import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatPdfKuitansi, namaBerkasKuitansi } from "@/modul/dokumen/kuitansi-pdf";
import { bacaKop } from "@/modul/dokumen/penawaran-pdf";
import { bacaKuitansi } from "@/modul/keuangan/pembayaran/kuitansi";

/**
 * GET /api/v1/pembayaran/{id}/kuitansi/pdf: PDF kuitansi pembayaran terverifikasi (TASK-037; BYR-01). BYR LIHAT.
 * Respons biner `application/pdf`, di luar kontrak JSON (N50).
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, params }) => {
  const kuitansi = await bacaKuitansi(db, params.id);
  const isi = await buatPdfKuitansi(kuitansi, await bacaKop(db, new Date()));
  return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
    headers: {
      ...TANPA_CACHE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${namaBerkasKuitansi(kuitansi)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
