import { csvRekonsiliasi } from "@/modul/toko/staf";
import { tanggalWib } from "@/umum/waktu";
import { bacaPelakuContoh } from "../../../_umum/peran-contoh";
import { repositoriTokoOnline } from "../../_data/repositori-toko-online";

/**
 * Ekspor CSV rekonsiliasi harian. Hak akses diperiksa di repositori (Owner dan Manager), bukan hanya
 * disembunyikan di layar; isi sel sudah dijaga dari injeksi rumus spreadsheet.
 */
export async function GET(permintaan: Request): Promise<Response> {
  const [pelaku, url] = [await bacaPelakuContoh(), new URL(permintaan.url)];
  const diminta = url.searchParams.get("tanggal");
  const tanggal = diminta !== null && /^\d{4}-\d{2}-\d{2}$/.test(diminta) ? diminta : tanggalWib(new Date());
  const hasil = await repositoriTokoOnline().rekonsiliasi(pelaku, tanggal);
  if (!hasil.ok) {
    return Response.json({ galat: hasil.galat }, { status: hasil.status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(csvRekonsiliasi(hasil.data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekonsiliasi-toko-online-${tanggal}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
