import { bacaJson, TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";
import { tindakanPerubahanOrder } from "@/modul/pesanan/perubahan";

/**
 * POST /api/v1/pesanan/{id}/perubahan/tindakan (kontrak `perubahan-order.tindakanPerubahanOrder`; TASK-043b).
 * PSN LIHAT di gerbang; hak per tindakan (penilai Desainer atau tim produksi, kelola Owner/Manager/Admin) diperiksa
 * layanan.
 */
export const POST = endpoint<{ id: string }>({ jenis: "modul", modul: "PSN", tindakan: "LIHAT" }, async ({ db, sesi, params, permintaan }) =>
  Response.json(
    await tindakanPerubahanOrder(db, sesi.respons.pengguna, params.id, await bacaJson(permintaan), {
      perangkat: permintaan.headers.get("user-agent"),
    }),
    { headers: TANPA_CACHE },
  ),
);
