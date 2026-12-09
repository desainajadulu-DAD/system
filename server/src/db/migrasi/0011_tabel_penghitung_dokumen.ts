import { sql, type Kysely } from "kysely";

/**
 * Penghitung nomor dokumen per jenis per tahun (TASK-016; R13; skill dad-postgres bagian 5).
 *
 * Nomor diambil di transaksi yang sama dengan pembuatan dokumen lewat `UPDATE ... RETURNING` pada baris
 * `(jenis, tahun)`, sehingga baris terkunci sampai transaksi selesai: pengambilan bersamaan berjalan bergantian
 * dan nomor tidak pernah ganda. Bila transaksi batal, kenaikan nomor ikut batal, jadi nomor tidak melompat
 * (alasan tidak memakai `SEQUENCE`). Dipakai pertama oleh antrean persetujuan (`APV`); invoice, kuitansi,
 * penawaran, dan SPK memakai tabel yang sama di task masing-masing.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE penghitung_dokumen (
      jenis TEXT NOT NULL CONSTRAINT penghitung_dokumen_jenis_format CHECK (jenis ~ '^[A-Z]{2,10}$'),
      tahun INTEGER NOT NULL CONSTRAINT penghitung_dokumen_tahun_wajar CHECK (tahun BETWEEN 2026 AND 9999),
      nomor_terakhir INTEGER NOT NULL DEFAULT 0 CONSTRAINT penghitung_dokumen_nomor_positif CHECK (nomor_terakhir >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (jenis, tahun)
    )
  `.execute(db);

  // Nomor tidak pernah mundur: dokumen yang sudah terbit tidak boleh mendapat kembaran nomor.
  await sql`
    CREATE FUNCTION tolak_nomor_dokumen_mundur() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.jenis IS DISTINCT FROM OLD.jenis OR NEW.tahun IS DISTINCT FROM OLD.tahun
        OR NEW.nomor_terakhir < OLD.nomor_terakhir THEN
        RAISE EXCEPTION 'Penghitung nomor dokumen % tahun % tidak boleh diubah mundur.', OLD.jenis, OLD.tahun
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER penghitung_dokumen_tolak_mundur
    BEFORE UPDATE ON penghitung_dokumen
    FOR EACH ROW EXECUTE FUNCTION tolak_nomor_dokumen_mundur()
  `.execute(db);
  await sql`
    CREATE TRIGGER penghitung_dokumen_tolak_hapus
    BEFORE DELETE ON penghitung_dokumen
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER penghitung_dokumen_tolak_kosongkan
    BEFORE TRUNCATE ON penghitung_dokumen
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Di produksi penghitung tidak pernah dibuang. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE penghitung_dokumen`.execute(db);
  await sql`DROP FUNCTION tolak_nomor_dokumen_mundur()`.execute(db);
}
