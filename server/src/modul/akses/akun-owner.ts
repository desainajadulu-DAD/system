import { sql, type Kysely } from "kysely";
import { z } from "zod";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import { skemaNomorHp } from "@/kontrak/akses/kontrak";
import { hashKataSandi } from "./kata-sandi";

/**
 * Akun Owner pertama (TASK-010 langkah 3). Dipanggil sekali oleh `npm run akun:owner`
 * dengan data dari variabel lingkungan `OWNER_NAMA`, `OWNER_NOMOR_HP`, dan `OWNER_KATA_SANDI`.
 * Akun berikutnya dibuat Owner lewat layar Pengguna (F-012).
 */

export class GalatAkunOwner extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = "GalatAkunOwner";
  }
}

/** Panjang minimal sama dengan kata sandi sementara di kontrak `pengguna` (12 karakter). */
const skemaMasukan = z.object({
  nama: z
    .string({ error: "OWNER_NAMA wajib diisi" })
    .trim()
    .min(1, "OWNER_NAMA wajib diisi")
    .max(100, "OWNER_NAMA maksimal 100 karakter"),
  nomorHp: z
    .string({ error: "OWNER_NOMOR_HP wajib diisi" })
    .pipe(skemaNomorHp.describe("OWNER_NOMOR_HP")),
  kataSandi: z
    .string({ error: "OWNER_KATA_SANDI wajib diisi" })
    .min(12, "OWNER_KATA_SANDI minimal 12 karakter")
    .max(200, "OWNER_KATA_SANDI maksimal 200 karakter"),
});

/** Kunci advisory agar dua skrip yang berjalan bersamaan tidak sama-sama membuat Owner. */
const KUNCI_AKUN_OWNER = 10_010;

function uraikanMasukan(masukan: unknown): z.output<typeof skemaMasukan> {
  const hasil = skemaMasukan.safeParse(masukan);
  if (hasil.success) return hasil.data;
  // Hanya nama variabel dan alasannya; nilai (bisa berisi kata sandi) tidak pernah ditampilkan.
  const rincian = hasil.error.issues.map((isu) =>
    isu.path[0] === "nomorHp" ? `OWNER_NOMOR_HP: ${isu.message}` : isu.message,
  );
  throw new GalatAkunOwner(
    `Data akun Owner tidak valid: ${rincian.join("; ")}.`,
  );
}

function adalahNomorGanda(galat: unknown): boolean {
  return (
    typeof galat === "object" &&
    galat !== null &&
    (galat as { code?: unknown }).code === "23505" &&
    (galat as { constraint?: unknown }).constraint === "pengguna_nomor_hp_unik"
  );
}

export async function buatAkunOwnerAwal(
  db: Kysely<Basisdata>,
  masukan: unknown,
): Promise<{ id: string }> {
  const data = uraikanMasukan(masukan);
  const kataSandiHash = await hashKataSandi(data.kataSandi);

  try {
    return await denganTransaksi(db, async (trx) => {
      await sql`SELECT pg_advisory_xact_lock(${KUNCI_AKUN_OWNER})`.execute(trx);

      const owner = await trx
        .selectFrom("peran_pengguna as pp")
        .innerJoin("peran as r", "r.id", "pp.peran_id")
        .select("pp.id")
        .where("r.kode", "=", "OWNER")
        .executeTakeFirst();
      if (owner)
        throw new GalatAkunOwner(
          "Akun Owner sudah ada. Skrip ini hanya untuk akun Owner pertama.",
        );

      const peranOwner = await trx
        .selectFrom("peran")
        .select("id")
        .where("kode", "=", "OWNER")
        .executeTakeFirst();
      if (!peranOwner)
        throw new GalatAkunOwner(
          "Peran OWNER belum ada. Jalankan `npm run db:migrasi` dulu.",
        );

      const { id } = await trx
        .insertInto("pengguna")
        .values({
          nama: data.nama,
          nomor_hp: data.nomorHp,
          kata_sandi_hash: kataSandiHash,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await trx
        .insertInto("peran_pengguna")
        .values({ pengguna_id: id, peran_id: peranOwner.id, dibuat_oleh: id })
        .execute();
      // Jejak audit (TASK-014) belum ada; pembuatan akun Owner pertama dicatat begitu tabelnya tersedia.
      return { id };
    });
  } catch (galat) {
    if (adalahNomorGanda(galat))
      throw new GalatAkunOwner("Nomor HP sudah dipakai akun lain.");
    throw galat;
  }
}
