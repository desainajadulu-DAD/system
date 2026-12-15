import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE referensi_master (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      jenis text NOT NULL CHECK (jenis IN ('KATEGORI','MESIN','FINISHING','PEMASOK','GUDANG','RAK','AREA')),
      jalur text NOT NULL CHECK (jalur IN ('CETAK','PROYEK','BERSAMA')),
      nama text NOT NULL CHECK (char_length(trim(nama)) BETWEEN 1 AND 120),
      induk text NOT NULL DEFAULT '',
      aktif boolean NOT NULL DEFAULT true,
      CHECK ((jenis = 'KATEGORI') = (jalur <> 'BERSAMA'))
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX referensi_nama ON referensi_master(jenis,jalur,lower(induk),lower(nama))`.execute(db);
  await sql`INSERT INTO referensi_master(jenis,jalur,nama)
    SELECT DISTINCT 'KATEGORI',jalur,kategori FROM produk ON CONFLICT DO NOTHING`.execute(db);
  await sql`INSERT INTO referensi_master(jenis,jalur,induk,nama)
    SELECT DISTINCT 'KATEGORI',jalur,kategori,subkategori FROM produk WHERE subkategori IS NOT NULL ON CONFLICT DO NOTHING`.execute(
    db,
  );
  await sql`
    CREATE TABLE versi_bom (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_id uuid NOT NULL REFERENCES produk(id),
      nomor_versi integer NOT NULL CHECK(nomor_versi > 0),
      isi jsonb NOT NULL,
      dibuat_oleh uuid NOT NULL REFERENCES pengguna(id),
      dibuat_pada timestamptz NOT NULL DEFAULT now(),
      disetujui_oleh uuid REFERENCES pengguna(id),
      disetujui_pada timestamptz,
      UNIQUE(produk_id, nomor_versi)
    )
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE versi_bom`.execute(db);
  await sql`DROP TABLE referensi_master`.execute(db);
}
