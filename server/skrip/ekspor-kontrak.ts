/**
 * Tulis ulang berkas turunan kontrak API: `docs/api/openapi.json` dan `android/core/data/contoh/`.
 * Jalankan setelah mengubah kontrak atau data contoh: `npm run kontrak:ekspor`.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { berkasEkspor, FOLDER_CONTOH_ANDROID, FOLDER_REPO } from "@/kontrak/ekspor";

const berkas = berkasEkspor();

// Folder contoh Android seluruhnya hasil ekspor; dikosongkan dulu agar contoh yang dihapus ikut hilang.
rmSync(FOLDER_CONTOH_ANDROID, { recursive: true, force: true });

for (const { jalur, isi } of berkas) {
  const tujuan = path.join(FOLDER_REPO, jalur);
  mkdirSync(path.dirname(tujuan), { recursive: true });
  writeFileSync(tujuan, isi, "utf8");
  console.warn(`[kontrak] ditulis: ${jalur}`);
}
console.warn(`[kontrak] selesai, ${String(berkas.length)} berkas.`);
