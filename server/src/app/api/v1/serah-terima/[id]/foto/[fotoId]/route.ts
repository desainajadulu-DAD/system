import { endpoint } from "@/modul/akses/izin";
import { responsIsiBerkas } from "@/modul/berkas/layanan";
import { berkasFotoSerahTerima } from "@/modul/serah-terima/simpan";
import { buatGalat } from "@/umum/galat";

/** GET /api/v1/serah-terima/{id}/foto/{fotoId}: isi foto serah terima (TASK-054). Respons biner di luar kontrak JSON (N50). */
export const GET = endpoint<{ id: string; fotoId: string }>({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, params }) => {
  const b = await berkasFotoSerahTerima(db, sesi.respons.pengguna, params.id, params.fotoId);
  if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Foto tidak ditemukan.");
  return responsIsiBerkas(b);
});
