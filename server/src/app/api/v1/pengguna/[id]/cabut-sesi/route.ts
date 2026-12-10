import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { cabutSesiPengguna } from "@/modul/akses/sesi";

/** POST /api/v1/pengguna/{id}/cabut-sesi — keluarkan akun dari semua perangkat; akun tetap aktif. Kelola akun hanya Owner (N16, matriks AKS). */
export const POST = endpoint<{ id: string }>(
  { jenis: "modul", modul: "AKS", tindakan: "KELOLA" },
  async ({ db, sesi, params }) => {
    const pengguna = await cabutSesiPengguna(db, sesi.penggunaId, params.id);
    return Response.json({ pengguna }, { headers: TANPA_CACHE });
  },
);
