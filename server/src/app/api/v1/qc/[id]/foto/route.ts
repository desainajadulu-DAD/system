import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaIsiTerbatas } from "@/modul/berkas/layanan";
import { unggahFotoQc } from "@/modul/qc/simpan";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";

/**
 * POST /api/v1/qc/{id}/foto (kontrak `qc.fotoQc`; TASK-053, QC-04). Isi permintaan satu foto biner, dikirim langsung
 * (bukan antrean unggah, N66 d). Batas 20 MB sama dengan foto progres SPK.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "QC", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) => {
  const isi = await bacaIsiTerbatas(permintaan, "Foto bukti QC", BATAS_TEKNIS_BYTE);
  return Response.json(await unggahFotoQc(db, sesi.respons.pengguna, params.id, isi, { perangkat: permintaan.headers.get("user-agent") }), {
    headers: TANPA_CACHE,
  });
});
