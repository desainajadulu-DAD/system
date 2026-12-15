import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { bacaIsiTerbatas } from "@/modul/berkas/layanan";
import { unggahFotoSpk } from "@/modul/produksi/simpan";
import { BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";

/**
 * POST /api/v1/spk/{id}/foto (kontrak `spk.fotoSpk`; TASK-052, SPK-04). Isi permintaan berupa satu foto biner dari
 * antrean unggah HP, tahap aktif di kepala `X-Tahap-Id`. Batas 20 MB sama dengan berkas toko (N64 f).
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "SPK", tindakan: "LIHAT" }, async ({ db, sesi, permintaan, params }) => {
  const isi = await bacaIsiTerbatas(permintaan, "Foto progres", BATAS_TEKNIS_BYTE);
  const hasil = await unggahFotoSpk(
    db,
    sesi.respons.pengguna,
    params.id,
    { isi, tahapId: permintaan.headers.get("x-tahap-id") },
    { perangkat: permintaan.headers.get("user-agent") },
  );
  return Response.json(hasil, { headers: TANPA_CACHE });
});
