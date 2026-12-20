import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TABLE lokasi_bahan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bahan_id uuid NOT NULL REFERENCES bahan(id),
 gudang_id uuid NOT NULL REFERENCES referensi_master(id), rak_id uuid NOT NULL REFERENCES referensi_master(id),
 catatan text NOT NULL CHECK(length(trim(catatan))>0), dibuat_oleh uuid NOT NULL REFERENCES pengguna(id),
 dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp())`.execute(db);
  await sql`CREATE INDEX lokasi_bahan_urut ON lokasi_bahan(bahan_id,dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX ON lokasi_bahan(gudang_id)`.execute(db);
  await sql`CREATE INDEX ON lokasi_bahan(rak_id)`.execute(db);
  await sql`CREATE TABLE beban_operasional (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nominal_rp bigint NOT NULL, tanggal date NOT NULL,
 catatan text NOT NULL CHECK(length(trim(catatan))>0), dibuat_oleh uuid NOT NULL REFERENCES pengguna(id),
 dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp(), balik_id uuid UNIQUE REFERENCES beban_operasional(id),
 CHECK ((nominal_rp>0 AND balik_id IS NULL) OR (nominal_rp<0 AND balik_id IS NOT NULL)))`.execute(db);
  await sql`CREATE INDEX ON beban_operasional(tanggal)`.execute(db);
  for (const t of ["lokasi_bahan", "beban_operasional"]) {
    await sql`CREATE INDEX ON ${sql.id(t)}(dibuat_oleh)`.execute(db);
    await sql`CREATE TRIGGER kunci BEFORE UPDATE OR DELETE ON ${sql.id(t)} FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(
      db,
    );
  }
}
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE lokasi_bahan,beban_operasional`.execute(db);
}
