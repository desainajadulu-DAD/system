import { readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { deklarasiAksesDari, type DeklarasiAkses } from "@/modul/akses/izin";

/**
 * Pemindai endpoint API (TASK-013; AKS-05, R11).
 * Mencari semua `route.ts` di `src/app/api`, memuat modulnya, dan membaca deklarasi hak akses
 * setiap handler metode HTTP yang diekspor. Endpoint baru otomatis ikut diperiksa tanpa didaftarkan manual.
 */

/** Nama ekspor yang dianggap Next.js sebagai handler metode HTTP. */
export const METODE_HTTP = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const;

export type HandlerRute = (permintaan: Request, konteks: { params: Promise<Record<string, string>> }) => Promise<Response>;

export interface EndpointApi {
  /** Contoh: `POST /api/v1/pengguna/[id]/blokir`. */
  nama: string;
  berkas: string;
  metode: (typeof METODE_HTTP)[number];
  handler: HandlerRute;
  /** `undefined` berarti endpoint dibuat tanpa pembungkus hak akses. */
  deklarasi: DeklarasiAkses | undefined;
}

const AKAR_APP = path.resolve(import.meta.dirname, "../src/app");
const AKAR_API = path.join(AKAR_APP, "api");

async function cariBerkasRute(folder: string): Promise<string[]> {
  const isi = await readdir(folder, { withFileTypes: true });
  const hasil = await Promise.all(
    isi.map((entri) => {
      const lokasi = path.join(folder, entri.name);
      if (entri.isDirectory()) return cariBerkasRute(lokasi);
      return Promise.resolve(/^route\.(ts|tsx|js|mjs)$/.test(entri.name) ? [lokasi] : []);
    }),
  );
  return hasil.flat().sort();
}

/** Semua endpoint di `src/app/api` beserta deklarasi hak aksesnya. */
export async function daftarEndpointApi(): Promise<EndpointApi[]> {
  const berkas = await cariBerkasRute(AKAR_API);
  const daftar: EndpointApi[] = [];
  for (const lokasi of berkas) {
    const modul = (await import(pathToFileURL(lokasi).href)) as Record<string, unknown>;
    const jalur = "/" + path.relative(AKAR_APP, path.dirname(lokasi)).split(path.sep).join("/");
    for (const metode of METODE_HTTP) {
      const handler = modul[metode];
      if (typeof handler !== "function") continue;
      daftar.push({
        nama: `${metode} ${jalur}`,
        berkas: path.relative(path.resolve(AKAR_APP, "../.."), lokasi).split(path.sep).join("/"),
        metode,
        handler: handler as HandlerRute,
        deklarasi: deklarasiAksesDari(handler),
      });
    }
  }
  return daftar;
}
