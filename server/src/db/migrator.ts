import type { Kysely } from "kysely";
import { Migrator, NO_MIGRATIONS, type MigrationResultSet } from "kysely/migration";
import { daftarMigrasi } from "./migrasi";

function buatMigrator<DB>(db: Kysely<DB>): Migrator {
  return new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(daftarMigrasi) },
  });
}

/** Lempar galat berbahasa Indonesia bila ada migrasi yang gagal; kembalikan nama migrasi yang berhasil. */
function periksaHasil(arah: "maju" | "mundur", hasil: MigrationResultSet): string[] {
  if (hasil.error !== undefined) {
    const gagal = hasil.results?.find((r) => r.status === "Error")?.migrationName ?? "(tidak diketahui)";
    const alasan = hasil.error instanceof Error ? hasil.error.message : "galat tidak dikenal";
    throw new Error(`Migrasi ${arah} gagal di "${gagal}": ${alasan}`, { cause: hasil.error });
  }
  return (hasil.results ?? []).filter((r) => r.status === "Success").map((r) => r.migrationName);
}

/** Jalankan semua migrasi yang belum berjalan. */
export async function jalankanMigrasiSampaiTerbaru<DB>(db: Kysely<DB>): Promise<string[]> {
  return periksaHasil("maju", await buatMigrator(db).migrateToLatest());
}

/** Mundurkan satu migrasi terakhir. */
export async function mundurkanSatuMigrasi<DB>(db: Kysely<DB>): Promise<string[]> {
  return periksaHasil("mundur", await buatMigrator(db).migrateDown());
}

/** Mundurkan semua migrasi (hanya untuk basis data pengembangan dan tes). */
export async function mundurkanSemuaMigrasi<DB>(db: Kysely<DB>): Promise<string[]> {
  return periksaHasil("mundur", await buatMigrator(db).migrateTo(NO_MIGRATIONS));
}
