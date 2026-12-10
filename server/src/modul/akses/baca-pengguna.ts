import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import {
  skemaDetailPengguna,
  skemaRingkasanPengguna,
  type DetailPengguna,
  type RingkasanPengguna,
} from "@/kontrak/pengguna/kontrak";
import { waktuWib } from "@/umum/waktu";

/**
 * Membaca akun dari basis data dalam bentuk kontrak `pengguna` (TASK-010).
 * Setiap hasil diperiksa skema kontrak, jadi perbedaan skema dan kontrak langsung ketahuan sebagai galat.
 * Hak akses (hanya Owner, keputusan N16) diperiksa pemanggil di endpoint (TASK-013).
 */

const POLA_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sesi dihitung aktif bila belum diakhiri dan belum kedaluwarsa. */
const sesiMasihAktif = sql<boolean>`s.diakhiri_pada IS NULL AND s.kedaluwarsa_pada > now()`;

function kueriRingkasan(db: Kysely<Basisdata>) {
  return db
    .selectFrom("pengguna as p")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select((eb) => [
      "p.id",
      "p.nama",
      "p.nomor_hp",
      "r.kode as peran",
      "p.status",
      "p.alasan_status",
      "p.terakhir_aktif_pada",
      "p.dibuat_pada",
      eb
        .selectFrom("sesi as s")
        .select(sql<number>`count(*)::int`.as("n"))
        .whereRef("s.pengguna_id", "=", "p.id")
        .where(sesiMasihAktif)
        .as("sesi_aktif"),
    ]);
}

type BarisRingkasan = Awaited<
  ReturnType<ReturnType<typeof kueriRingkasan>["executeTakeFirstOrThrow"]>
>;

function keRingkasan(baris: BarisRingkasan): RingkasanPengguna {
  return skemaRingkasanPengguna.parse({
    id: baris.id,
    nama: baris.nama,
    nomorHp: baris.nomor_hp,
    peran: baris.peran,
    status: baris.status,
    sesiAktif: baris.sesi_aktif ?? 0,
    terakhirAktif:
      baris.terakhir_aktif_pada === null
        ? null
        : waktuWib(baris.terakhir_aktif_pada),
  });
}

/** Semua akun internal, termasuk yang diblokir dan nonaktif, urut nama. */
export async function ambilDaftarPengguna(
  db: Kysely<Basisdata>,
): Promise<RingkasanPengguna[]> {
  const baris = await kueriRingkasan(db)
    .orderBy("p.nama")
    .orderBy("p.id")
    .execute();
  return baris.map(keRingkasan);
}

/** Rincian satu akun beserta perangkat yang masih masuk; `null` bila tidak ditemukan. */
export async function ambilDetailPengguna(
  db: Kysely<Basisdata>,
  id: string,
): Promise<DetailPengguna | null> {
  if (!POLA_UUID.test(id)) return null;
  const baris = await kueriRingkasan(db)
    .where("p.id", "=", id)
    .executeTakeFirst();
  if (!baris) return null;

  const sesi = await db
    .selectFrom("sesi as s")
    .innerJoin("perangkat as d", (j) =>
      j
        .onRef("d.id", "=", "s.perangkat_id")
        .onRef("d.pengguna_id", "=", "s.pengguna_id"),
    )
    .select(["s.id", "d.nama", "s.dibuat_pada", "s.terakhir_dipakai_pada"])
    .where("s.pengguna_id", "=", id)
    .where(sesiMasihAktif)
    .orderBy("s.terakhir_dipakai_pada", "desc")
    .execute();

  return skemaDetailPengguna.parse({
    ...keRingkasan(baris),
    // Dihitung dari daftar yang sama agar tidak selisih bila sesi kedaluwarsa di antara dua kueri.
    sesiAktif: sesi.length,
    dibuat: waktuWib(baris.dibuat_pada),
    alasanStatus: baris.alasan_status,
    sesi: sesi.map((s) => ({
      id: s.id,
      namaPerangkat: s.nama,
      dibuat: waktuWib(s.dibuat_pada),
      terakhirDipakai: waktuWib(s.terakhir_dipakai_pada),
    })),
  });
}
