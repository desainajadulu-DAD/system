import { sql, type Kysely } from "kysely";

/**
 * Kotak keluar kejadian untuk notifikasi internal (TASK-016 langkah 3; disiapkan untuk NTF-04).
 *
 * Modul yang memicu kejadian (misalnya "Persetujuan dibutuhkan" ke Owner, `docs/workflow-tim.md` bagian 7)
 * menulis satu baris di transaksi tindakannya, sehingga kejadian tercatat bila dan hanya bila tindakannya
 * tersimpan. Modul notifikasi (task NTF) kelak membaca baris yang belum diproses, mengirimnya ke peran tujuan,
 * lalu mengisi `diproses_pada` sekali. Isi kejadian tidak bisa diubah, dan baris tidak dihapus.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE kejadian (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      urutan BIGINT GENERATED ALWAYS AS IDENTITY,
      jenis TEXT NOT NULL CONSTRAINT kejadian_jenis_format CHECK (jenis ~ '^[A-Z][A-Z0-9_]{0,63}$'),
      peran_tujuan TEXT NOT NULL CONSTRAINT kejadian_peran_tujuan_valid CHECK (peran_tujuan IN (
        'OWNER', 'MANAGER', 'ADMIN', 'DESAINER', 'PERIKLANAN', 'KEPALA_PRODUKSI', 'PRODUKSI'
      )),
      jenis_objek TEXT NOT NULL CONSTRAINT kejadian_jenis_objek_format CHECK (jenis_objek ~ '^[a-z][a-z0-9_]{0,99}$'),
      objek_id UUID NOT NULL,
      data JSONB NOT NULL DEFAULT '{}'::jsonb CONSTRAINT kejadian_data_objek CHECK (jsonb_typeof(data) = 'object'),
      pelaku_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diproses_pada TIMESTAMPTZ,
      CONSTRAINT kejadian_urutan_unik UNIQUE (urutan),
      CONSTRAINT kejadian_diproses_setelah_dibuat CHECK (diproses_pada IS NULL OR diproses_pada >= dibuat_pada)
    )
  `.execute(db);
  // Jalur baca pengirim notifikasi: kejadian yang belum diproses, urut sesuai waktu tulis.
  await sql`CREATE INDEX kejadian_belum_diproses_idx ON kejadian (urutan) WHERE diproses_pada IS NULL`.execute(db);
  await sql`CREATE INDEX kejadian_objek_idx ON kejadian (jenis_objek, objek_id)`.execute(db);
  await sql`CREATE INDEX kejadian_pelaku_idx ON kejadian (pelaku_id)`.execute(db);

  await sql`
    CREATE FUNCTION jaga_ubah_kejadian() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.diproses_pada IS NOT NULL OR NEW.diproses_pada IS NULL
        OR ROW(NEW.id, NEW.urutan, NEW.jenis, NEW.peran_tujuan, NEW.jenis_objek, NEW.objek_id, NEW.data,
               NEW.pelaku_id, NEW.dibuat_pada)
           IS DISTINCT FROM
           ROW(OLD.id, OLD.urutan, OLD.jenis, OLD.peran_tujuan, OLD.jenis_objek, OLD.objek_id, OLD.data,
               OLD.pelaku_id, OLD.dibuat_pada) THEN
        RAISE EXCEPTION 'Kejadian tidak boleh diubah; hanya boleh ditandai sudah diproses satu kali.'
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER kejadian_jaga_ubah
    BEFORE UPDATE ON kejadian
    FOR EACH ROW EXECUTE FUNCTION jaga_ubah_kejadian()
  `.execute(db);
  await sql`
    CREATE TRIGGER kejadian_tolak_hapus
    BEFORE DELETE ON kejadian
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER kejadian_tolak_kosongkan
    BEFORE TRUNCATE ON kejadian
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE kejadian`.execute(db);
  await sql`DROP FUNCTION jaga_ubah_kejadian()`.execute(db);
}
