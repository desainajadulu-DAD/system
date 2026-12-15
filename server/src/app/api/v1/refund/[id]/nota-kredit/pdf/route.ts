import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { buatPdfNotaKredit, namaBerkasNotaKredit } from "@/modul/dokumen/nota-kredit-pdf";
import { bacaKop } from "@/modul/dokumen/penawaran-pdf";
import { bacaNotaKredit } from "@/modul/keuangan/koreksi/nota-kredit";

/**
 * GET /api/v1/refund/{id}/nota-kredit/pdf: PDF nota kredit refund yang sudah ditransfer (TASK-038; BYR-10). BYR LIHAT.
 * Respons biner `application/pdf`, di luar kontrak JSON (N50).
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "BYR", tindakan: "LIHAT" }, async ({ db, params }) => {
  const nota = await bacaNotaKredit(db, params.id);
  const isi = await buatPdfNotaKredit(nota, await bacaKop(db, new Date()));
  return new Response(new Blob([isi as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
    headers: {
      ...TANPA_CACHE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${namaBerkasNotaKredit(nota)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
