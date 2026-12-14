import { csvLaporanKasir } from "@/modul/kasir/laporan";
import { tanggalWib } from "@/umum/waktu";
import { wajibPelaku } from "../../_umum/pelaku";
import { repositoriLaporanKasir } from "../_data/repositori-laporan-kasir";

/**
 * Ekspor CSV laporan harian kasir (TASK-119, LAP-06). Hak akses diperiksa di repositori (Owner dan Manager), bukan
 * hanya disembunyikan di layar; isi sel dijaga dari injeksi rumus spreadsheet.
 */
export async function GET(permintaan: Request): Promise<Response> {
  const [pelaku, url] = [await wajibPelaku(), new URL(permintaan.url)];
  const diminta = url.searchParams.get("tanggal");
  const tanggal = diminta !== null && /^\d{4}-\d{2}-\d{2}$/.test(diminta) ? diminta : tanggalWib(new Date());
  const hasil = await repositoriLaporanKasir().harian(pelaku, tanggal);
  if (!hasil.ok) {
    return Response.json({ galat: hasil.galat }, { status: hasil.status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(csvLaporanKasir(hasil.data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-kasir-${tanggal}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
