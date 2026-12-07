import { jalankanMigrasiSampaiTerbaru } from "@/db/migrator";
import { buatDbAplikasiTes, buatDbMigrasiTes } from "./bantuan";

/** Dijalankan sekali sebelum semua tes: pastikan basis data tes sudah di migrasi terbaru. */
export default async function persiapanGlobal(): Promise<void> {
  // Panggil keduanya agar pengaman nama `_tes` memeriksa kedua URL.
  const dbAplikasi = buatDbAplikasiTes();
  await dbAplikasi.destroy();

  const db = buatDbMigrasiTes();
  try {
    await jalankanMigrasiSampaiTerbaru(db);
  } finally {
    await db.destroy();
  }
}
