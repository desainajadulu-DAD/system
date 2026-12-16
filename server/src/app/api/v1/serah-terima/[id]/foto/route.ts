import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaIsiTerbatas } from "@/modul/berkas/layanan";
import { bacaJenisFoto, unggahFotoSerahTerima } from "@/modul/serah-terima/simpan";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";

/**
 * POST /api/v1/serah-terima/{id}/foto (kontrak `serah-terima.fotoSerahTerima`; TASK-054, SRT-02, SRT-03). Isi satu foto
 * biner, jenis di kepala `X-Jenis-Foto`. Dikirim langsung (N66 d); batas 20 MB sama dengan foto QC.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "SRT", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) => {
  const jenis = bacaJenisFoto(permintaan.headers.get("x-jenis-foto"));
  const isi = await bacaIsiTerbatas(permintaan, "Foto serah terima", BATAS_TEKNIS_BYTE);
  return Response.json(await unggahFotoSerahTerima(db, sesi.respons.pengguna, params.id, jenis, isi, { perangkat: permintaan.headers.get("user-agent") }), {
    headers: TANPA_CACHE,
  });
});
