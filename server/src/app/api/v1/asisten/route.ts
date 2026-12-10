import { connection } from "next/server";
import { bacaKonfigurasiAsisten } from "@/modul/asisten/konfigurasi";
import { alirkanJawaban, pemanggilGateway } from "@/modul/asisten/layanan";
import { pencariWebGateway } from "@/modul/asisten/pencari-web";
import { skemaPermintaanAsisten } from "@/modul/asisten/permintaan";
import { buatGalat, responsGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";

/**
 * POST /api/v1/asisten — satu giliran obrolan asisten AI (OpenUI, keputusan N22).
 * Isi: `{ pesan: [{ peran: "pengguna" | "asisten", isi }] }`.
 * Jawaban: aliran NDJSON `{ jenis: "teks", isi }` berisi OpenUI Lang, `{ jenis: "status", isi }` selama alat
 * berjalan (ambil data kasir, pesanan, pencarian web), atau `{ jenis: "galat", pesan }`.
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
    const { pesan, klien } = skemaPermintaanAsisten.parse(isi);
    const hariIni = tanggalWib(new Date());
    const aliran = alirkanJawaban(
      pesan,
      pemanggilGateway(konfigurasi),
      { cariWeb: pencariWebGateway(konfigurasi), hariIni },
      permintaan.signal,
      klien,
    );
    return new Response(aliran, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (galat) {
    return responsGalat(galat);
  }
}
