import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaIsiTerbatas, namaDariKepala } from "@/modul/berkas/layanan";
import { unggahBerkasDesain } from "@/modul/desain/simpan";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";

/**
 * POST /api/v1/desain/{id}/versi/{nomor}/berkas (kontrak `desain.unggahBerkasDesain`; TASK-051, DSN-02). Satu berkas
 * draf biner, nama di kepala `X-Nama-Berkas`. Batas 20 MB sama dengan berkas toko (N63 e).
 */
export const POST = endpoint<{ id: string; nomor: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) => {
  const nama = namaDariKepala(permintaan.headers);
  const isi = await bacaIsiTerbatas(permintaan, nama, BATAS_TEKNIS_BYTE);
  const hasil = await unggahBerkasDesain(db, sesi.respons.pengguna, params.id, params.nomor, { nama, isi }, { perangkat: permintaan.headers.get("user-agent") });
  return Response.json(hasil, { headers: TANPA_CACHE });
});
