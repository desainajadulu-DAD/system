import { endpoint } from "@/modul/akses/izin";
import { bacaBerkas, responsIsiBerkas } from "@/modul/berkas/layanan";
import { POLA_UUID } from "@/modul/penjualan/penawaran/baca";
import { buatGalat } from "@/umum/galat";

/**
 * GET /api/v1/berkas/{id}: isi berkas untuk staf (TASK-050). Respons biner di luar kontrak JSON, sama dengan PDF (N50).
 * File asli pelanggan hanya untuk peran dengan hak lihat desain (DSN LIHAT).
 */
export const GET = endpoint<{ id: string }>({ jenis: "modul", modul: "DSN", tindakan: "LIHAT" }, async ({ db, params }) => {
  const b = POLA_UUID.test(params.id) ? await bacaBerkas(db, params.id) : undefined;
  if (b === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Berkas tidak ditemukan.");
  return responsIsiBerkas(b);
});
