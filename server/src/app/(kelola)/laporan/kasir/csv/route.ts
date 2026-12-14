import { wajibPelaku } from "../../../_umum/pelaku";
import { repositoriLaporanKasir } from "../../_data/repositori-laporan-kasir";

/**
 * Unduh laporan harian kasir sebagai CSV dari web manajemen (TASK-119). Hak akses diperiksa di repositori (Owner dan
 * Manager), bukan hanya disembunyikan di layar; sel teks dijaga dari injeksi rumus spreadsheet.
 */
export async function GET(permintaan: Request): Promise<Response> {
  const [pelaku, url] = [await wajibPelaku(), new URL(permintaan.url)];
  const repo = repositoriLaporanKasir();
  const tanggal = url.searchParams.get("tanggal") ?? repo.tanggalBawaan();
  const hasil = await repo.csv(pelaku, tanggal);
  if (!hasil.ok) {
    return Response.json({ galat: hasil.galat }, { status: hasil.status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(hasil.data, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-kasir-${tanggal}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
