import { endpoint } from "@/modul/akses/izin";
import { responsIsiBerkas } from "@/modul/berkas/layanan";
import { berkasUntukSpk } from "@/modul/produksi/simpan";
import { buatGalat } from "@/umum/galat";

/**
 * GET /api/v1/spk/{id}/berkas/{berkasId}: isi file final pesanan dari SPK (TASK-052). Respons biner di luar kontrak JSON
 * (N50). Cukup SPK LIHAT dan jalur SPK terlihat peran, agar pelaksana tanpa hak desain tetap bisa membuka file kerjanya.
 */
export const GET = endpoint<{ id: string; berkasId: string }>({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, params }) => {
  const b = await berkasUntukSpk(db, sesi.respons.pengguna, params.id, "berkas", params.berkasId);
  if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Berkas tidak ditemukan.");
  return responsIsiBerkas(b);
});
