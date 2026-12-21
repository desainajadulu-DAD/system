import { buatGalat } from "@/umum/galat";
import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint, punyaHak } from "@/modul/akses/izin";
import { csvMaster, rekapMaster } from "@/modul/master/rekap";

/** Data biaya internal tidak boleh ikut dalam katalog publik atau pesan pelanggan. */
export const GET = endpoint({ jenis: "peran", peran: ["OWNER"] }, async ({ db, permintaan, sesi }) => {
  if (!(await punyaHak(db, sesi.respons.pengguna.peran, "MST", "LIHAT"))) throw buatGalat("AKSES_DITOLAK");
  const bahan = new URL(permintaan.url).searchParams.get("jenis") === "bahan";
  const data = await rekapMaster(db, new Date());
  const nama = "dad-" + (bahan ? "stok" : "harga-hpp") + "-" + data.tanggal + ".csv";
  return new Response(csvMaster(data, bahan), { headers: {
    ...TANPA_CACHE,
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="' + nama + '"',
    "X-Content-Type-Options": "nosniff",
  } });
});
