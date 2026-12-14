import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaKop } from "@/modul/dokumen/penawaran-pdf";
import { buatPdfInvoice, namaBerkasInvoice } from "@/modul/dokumen/invoice-pdf";
import { bacaInvoice } from "@/modul/keuangan/invoice/baca";

/**
 * GET /api/v1/invoice/{id}/pdf: PDF berkop invoice (TASK-035, templat TASK-032). BYR LIHAT.
 * Respons biner `application/pdf`, di luar kontrak JSON (N50). Hanya rekening resmi salinan saat terbit yang dicetak.
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, params }) => {
  const sekarang = new Date();
  const { invoice } = await bacaInvoice(db, params.id, sekarang);
  const isi = await buatPdfInvoice(invoice, await bacaKop(db, sekarang));
  return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
    headers: {
      ...TANPA_CACHE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${namaBerkasInvoice(invoice)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
