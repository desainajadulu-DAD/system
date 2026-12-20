import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TABLE opname_bahan(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bahan_id uuid NOT NULL REFERENCES bahan(id),
 awal_mili bigint NOT NULL CHECK(awal_mili>=0), fisik_mili bigint NOT NULL CHECK(fisik_mili>=0),
 alasan text NOT NULL CHECK(length(trim(alasan))>0), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp(),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id))`.execute(db);
  await sql`CREATE INDEX opname_urut ON opname_bahan(bahan_id,dibuat_pada DESC)`.execute(db);
  await sql`CREATE TABLE catatan_pemasok(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), po_id uuid NOT NULL REFERENCES pesanan_pembelian(id),
 tempo date, nominal_rp bigint, referensi text NOT NULL CHECK(length(trim(referensi))>0),
 balik_id uuid UNIQUE REFERENCES catatan_pemasok(id), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp(),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id),
 CHECK((tempo IS NOT NULL AND nominal_rp IS NULL AND balik_id IS NULL)
 OR (tempo IS NULL AND nominal_rp IS NOT NULL AND ((nominal_rp>0 AND balik_id IS NULL) OR (nominal_rp<0 AND balik_id IS NOT NULL)))))`.execute(
    db,
  );
  await sql`CREATE INDEX catatan_urut ON catatan_pemasok(po_id,dibuat_pada DESC)`.execute(db);
  for (const t of ["opname_bahan", "catatan_pemasok"]) {
    await sql`CREATE INDEX ON ${sql.id(t)}(dibuat_oleh)`.execute(db);
    await sql`CREATE TRIGGER kunci BEFORE UPDATE OR DELETE ON ${sql.id(t)} FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(
      db,
    );
  }
}
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE catatan_pemasok,opname_bahan`.execute(db);
}
