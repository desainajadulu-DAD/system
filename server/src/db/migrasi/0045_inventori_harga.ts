import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE referensi_master ADD COLUMN nomor_wa text CHECK(nomor_wa IS NULL OR jenis='PEMASOK')`.execute(
    db,
  );
  await sql`CREATE TABLE mutasi_bahan(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bahan_id uuid NOT NULL REFERENCES bahan(id),
 pemasok_id uuid REFERENCES referensi_master(id), jumlah_mili bigint NOT NULL CHECK(jumlah_mili<>0),
 harga_rp bigint CHECK(harga_rp>0), referensi text NOT NULL CHECK(length(trim(referensi))>0),
 balik_id uuid UNIQUE REFERENCES mutasi_bahan(id), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp(),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id),
 CHECK((balik_id IS NULL AND jumlah_mili>0 AND harga_rp IS NOT NULL AND pemasok_id IS NOT NULL)
 OR ((balik_id IS NOT NULL OR jumlah_mili<0) AND harga_rp IS NULL AND pemasok_id IS NULL)))`.execute(db);
  await sql`CREATE INDEX mutasi_bahan_urut ON mutasi_bahan(bahan_id,dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX mutasi_pemasok ON mutasi_bahan(pemasok_id)`.execute(db);
  await sql`CREATE TABLE tarif_segmen(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), varian_id uuid NOT NULL REFERENCES varian_produk(id),
 segmen text NOT NULL CHECK(segmen IN ('Reseller','Grosir')), minimum integer NOT NULL CHECK(minimum>0),
 harga_rp bigint CHECK(harga_rp>0), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp(),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id))`.execute(db);
  await sql`CREATE INDEX tarif_segmen_urut ON tarif_segmen(varian_id,segmen,minimum,dibuat_pada DESC)`.execute(db);
  for (const t of ["mutasi_bahan", "tarif_segmen"]) {
    await sql`CREATE INDEX ${sql.id(t + "_pembuat")} ON ${sql.id(t)}(dibuat_oleh)`.execute(db);
    await sql`CREATE TRIGGER kunci BEFORE UPDATE OR DELETE ON ${sql.id(t)} FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(
      db,
    );
  }
}
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE tarif_segmen,mutasi_bahan`.execute(db);
  await sql`ALTER TABLE referensi_master DROP COLUMN nomor_wa`.execute(db);
}
