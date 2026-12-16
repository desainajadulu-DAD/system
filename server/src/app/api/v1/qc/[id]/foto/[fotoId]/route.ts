import { endpoint } from "@/modul/akses/izin";
import { responsIsiBerkas } from "@/modul/berkas/layanan";
import { berkasFotoQc } from "@/modul/qc/simpan";
import { buatGalat } from "@/umum/galat";

/** GET /api/v1/qc/{id}/foto/{fotoId}: isi foto bukti QC (TASK-053). Respons biner di luar kontrak JSON (N50). */
export const GET = endpoint<{ id: string; fotoId: string }>({ jenis: "modul", modul: "QC", tindakan: "LIHAT" }, async ({ db, sesi, params }) => {
  const b = await berkasFotoQc(db, sesi.respons.pengguna, params.id, params.fotoId);
  if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Foto tidak ditemukan.");
  return responsIsiBerkas(b);
});
