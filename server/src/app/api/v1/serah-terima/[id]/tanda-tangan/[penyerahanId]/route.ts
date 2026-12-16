import { endpoint } from "@/modul/akses/izin";
import { responsIsiBerkas } from "@/modul/berkas/layanan";
import { berkasTandaTangan } from "@/modul/serah-terima/simpan";
import { buatGalat } from "@/umum/galat";

/** GET /api/v1/serah-terima/{id}/tanda-tangan/{penyerahanId}: gambar tanda tangan pelanggan (TASK-054, N74). Biner (N50). */
export const GET = endpoint<{ id: string; penyerahanId: string }>({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, params }) => {
  const b = await berkasTandaTangan(db, sesi.respons.pengguna, params.id, params.penyerahanId);
  if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Tanda tangan tidak ditemukan.");
  return responsIsiBerkas(b);
});
