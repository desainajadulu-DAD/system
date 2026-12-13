import { createHash } from "node:crypto";
import { sql, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";

/**
 * Kunci idempotensi (skill dad-postgres bagian 7): permintaan yang dikirim ulang dengan kunci yang sama tidak
 * dijalankan dua kali, tetapi mendapat respons yang tersimpan. Wajib dipanggil di dalam transaksi tindakan.
 *
 * Kunci diklaim dulu dengan `INSERT ... ON CONFLICT DO NOTHING`; permintaan kembar yang datang bersamaan
 * menunggu transaksi pertama selesai, lalu membaca respons tersimpannya.
 */

export interface PermintaanIdempoten {
  kunci: string;
  penggunaId: string;
  /** Nama endpoint beserta objeknya, misalnya `ubahProdukMaster P01`, agar kunci tidak bisa dipakai di objek lain. */
  endpoint: string;
  /** Isi permintaan yang sudah divalidasi; dibandingkan lewat hash. */
  isi: unknown;
}

/** JSON dengan kunci objek berurutan, agar urutan bidang dari klien tidak mengubah hash. */
function jsonKanonik(nilai: unknown): string {
  if (Array.isArray(nilai)) return `[${nilai.map(jsonKanonik).join(",")}]`;
  if (nilai !== null && typeof nilai === "object") {
    const isi = Object.entries(nilai)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${jsonKanonik(v)}`);
    return `{${isi.join(",")}}`;
  }
  return JSON.stringify(nilai);
}

export function hashPermintaan(isi: unknown): string {
  return createHash("sha256").update(jsonKanonik(isi)).digest("hex");
}

export async function denganIdempotensi<Hasil>(
  trx: Transaction<Basisdata>,
  permintaan: PermintaanIdempoten,
  kerja: () => Promise<Hasil>,
): Promise<Hasil> {
  const hash = hashPermintaan(permintaan.isi);
  const klaim = await trx
    .insertInto("kunci_idempotensi")
    .values({ kunci: permintaan.kunci, pengguna_id: permintaan.penggunaId, endpoint: permintaan.endpoint, hash_permintaan: hash })
    .onConflict((oc) => oc.column("kunci").doNothing())
    .returning("kunci")
    .executeTakeFirst();

  if (klaim === undefined) {
    const lama = await trx
      .selectFrom("kunci_idempotensi")
      .select(["pengguna_id", "endpoint", "hash_permintaan", "respons"])
      .where("kunci", "=", permintaan.kunci)
      .executeTakeFirstOrThrow();
    if (lama.pengguna_id !== permintaan.penggunaId || lama.endpoint !== permintaan.endpoint || lama.hash_permintaan !== hash) {
      throw buatGalat(
        "VALIDASI_GAGAL",
        "Kunci permintaan ini sudah dipakai untuk perubahan lain. Muat ulang halaman lalu ulangi perubahan.",
      );
    }
    return lama.respons as Hasil;
  }

  const hasil = await kerja();
  await trx
    .updateTable("kunci_idempotensi")
    .set({ respons: sql`${JSON.stringify(hasil)}::jsonb` })
    .where("kunci", "=", permintaan.kunci)
    .execute();
  return hasil;
}
