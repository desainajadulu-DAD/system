import { readFileSync } from "node:fs";
import path from "node:path";

/** Lokasi sumber tunggal token sistem desain (TASK-005). */
export const LOKASI_TOKEN_DAD = path.resolve(import.meta.dirname, "../../docs/desain/token-dad.json");

/** Membaca `docs/desain/token-dad.json` sebagai peta kunci → nilai, tanpa kunci keterangan (`$...`). */
export function muatTokenDad(): Map<string, string> {
  const isi = JSON.parse(readFileSync(LOKASI_TOKEN_DAD, "utf8")) as Record<string, string>;
  return new Map(Object.entries(isi).filter(([kunci]) => !kunci.startsWith("$")));
}

/** Mengambil semua token berawalan tertentu, dengan awalan dibuang dari kunci. */
export function tokenBerawalan(token: Map<string, string>, awalan: string): Map<string, string> {
  return new Map(
    [...token].filter(([kunci]) => kunci.startsWith(awalan)).map(([kunci, nilai]) => [kunci.slice(awalan.length), nilai]),
  );
}
