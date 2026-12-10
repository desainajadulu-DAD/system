import { connection } from "next/server";
import { bacaKonfigurasiAsisten } from "@/modul/asisten/konfigurasi";
import { alirkanJawaban, pemanggilGateway } from "@/modul/asisten/layanan";
import { skemaPermintaanAsisten } from "@/modul/asisten/permintaan";
import { buatGalat, responsGalat } from "@/umum/galat";

/**
 * POST /api/v1/asisten — satu giliran obrolan asisten AI (OpenUI, keputusan N22).
 * Isi: `{ pesan: [{ peran: "pengguna" | "asisten", isi }] }`.
 * Jawaban: aliran NDJSON `{ jenis: "teks", isi }` berisi OpenUI Lang, atau `{ jenis: "galat", pesan }`.
 * 503 `ASISTEN_TIDAK_AKTIF` bila pengaturan asisten belum diisi (bawaannya mati sampai TASK-011).
 */
export async function POST(permintaan: Request): Promise<Response> {
  await connection();
  try {
    const konfigurasi = bacaKonfigurasiAsisten();
    let isi: unknown;
    try {
      isi = await permintaan.json();
    } catch (galat) {
      throw buatGalat("VALIDASI_GAGAL", "Isi permintaan harus JSON.", { cause: galat });
    }
    const { pesan } = skemaPermintaanAsisten.parse(isi);
    const aliran = alirkanJawaban(pesan, pemanggilGateway(konfigurasi), permintaan.signal);
    return new Response(aliran, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (galat) {
    return responsGalat(galat);
  }
}
