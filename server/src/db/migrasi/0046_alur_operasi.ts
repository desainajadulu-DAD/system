import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE pelanggan ADD COLUMN segmen_pos text NOT NULL DEFAULT 'Retail' CHECK(segmen_pos IN ('Retail','Reseller','Grosir'))`.execute(
    db,
  );
  await sql`ALTER TABLE bahan ADD COLUMN minimum_mili bigint CHECK(minimum_mili>=0), ADD COLUMN target_mili bigint,
 ADD CHECK ((minimum_mili IS NULL AND target_mili IS NULL) OR (minimum_mili IS NOT NULL AND target_mili IS NOT NULL AND target_mili>minimum_mili))`.execute(
    db,
  );
  await sql`CREATE TABLE pesanan_pembelian (
 id uuid PRIMARY KEY, nomor text UNIQUE NOT NULL, bahan_id uuid NOT NULL REFERENCES bahan(id),
 pemasok_id uuid NOT NULL REFERENCES referensi_master(id), jumlah_mili bigint NOT NULL CHECK(jumlah_mili>0),
 harga_rp bigint NOT NULL CHECK(harga_rp>0), persetujuan_id uuid UNIQUE REFERENCES persetujuan(id),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp())`.execute(
    db,
  );
  await sql`CREATE TABLE detail_mutasi (
 mutasi_id uuid PRIMARY KEY REFERENCES mutasi_bahan(id), spk_id uuid REFERENCES spk(id), po_id uuid REFERENCES pesanan_pembelian(id),
 harga_rp bigint NOT NULL CHECK(harga_rp>0), CHECK(num_nonnulls(spk_id,po_id)=1))`.execute(db);
  await sql`CREATE TABLE biaya_pesanan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pesanan_id uuid NOT NULL REFERENCES pesanan(id),
 tenaga_rp bigint NOT NULL CHECK(tenaga_rp>=0), lainnya_rp bigint NOT NULL CHECK(lainnya_rp>=0),
 dibuat_oleh uuid NOT NULL REFERENCES pengguna(id), dibuat_pada timestamptz NOT NULL DEFAULT clock_timestamp())`.execute(
    db,
  );
  await sql`CREATE INDEX biaya_urut ON biaya_pesanan(pesanan_id,dibuat_pada DESC)`.execute(db);
  for (const [t, ...cols] of [
    ["pesanan_pembelian", "bahan_id", "pemasok_id", "dibuat_oleh"],
    ["detail_mutasi", "spk_id", "po_id"],
    ["biaya_pesanan", "dibuat_oleh"],
  ]) {
    for (const c of cols) await sql`CREATE INDEX ON ${sql.id(t)}(${sql.id(c)})`.execute(db);
    await sql`CREATE TRIGGER kunci BEFORE UPDATE OR DELETE ON ${sql.id(t)} FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(
      db,
    );
  }
}
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE detail_mutasi, biaya_pesanan, pesanan_pembelian`.execute(db);
  await sql`ALTER TABLE bahan DROP COLUMN minimum_mili, DROP COLUMN target_mili`.execute(db);
  await sql`ALTER TABLE pelanggan DROP COLUMN segmen_pos`.execute(db);
}
