import { sql, type Kysely } from "kysely";

/**
 * Jejak audit append-only (TASK-014; F-014; APV-03, APV-04; R02, R10).
 *
 * - Satu baris per tindakan sensitif: pelaku, tindakan, jenis dan id objek, data sebelum dan sesudah, alasan,
 *   perangkat, dan waktu. Ditulis hanya lewat `catatAudit()` di transaksi yang sama dengan tindakannya.
 * - Tidak bisa diubah atau dihapus siapa pun, termasuk Owner: trigger `tolak_ubah_hapus()` menolak `UPDATE`
 *   dan `DELETE` untuk semua role, dan role aplikasi tidak diberi hak `UPDATE`, `DELETE`, atau `TRUNCATE`.
 * - Kolom standar `diubah_*` dan `versi` sengaja tidak ada karena baris tidak pernah diubah.
 * - `pelaku_id` kosong untuk percobaan tanpa akun (misalnya login dengan nomor yang tidak terdaftar).
 * - `objek_id` berupa teks agar bisa menunjuk objek apa pun (UUID, nomor dokumen).
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE jejak_audit (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pelaku_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      tindakan TEXT NOT NULL CONSTRAINT jejak_audit_tindakan_valid CHECK (tindakan ~ '^[A-Z][A-Z0-9_]*$' AND char_length(tindakan) <= 60),
      jenis_objek TEXT NOT NULL
        CONSTRAINT jejak_audit_jenis_objek_valid CHECK (jenis_objek ~ '^[A-Z][A-Z0-9_]*$' AND char_length(jenis_objek) <= 60),
      objek_id TEXT CONSTRAINT jejak_audit_objek_id_valid CHECK (char_length(objek_id) BETWEEN 1 AND 100),
      data_sebelum JSONB CONSTRAINT jejak_audit_data_sebelum_objek CHECK (jsonb_typeof(data_sebelum) = 'object'),
      data_sesudah JSONB CONSTRAINT jejak_audit_data_sesudah_objek CHECK (jsonb_typeof(data_sesudah) = 'object'),
      alasan TEXT CONSTRAINT jejak_audit_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 1 AND 500),
      perangkat TEXT CONSTRAINT jejak_audit_perangkat_valid CHECK (char_length(perangkat) BETWEEN 1 AND 200),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);
  // Pencarian APV-05: per orang, per objek, dan per rentang tanggal; urutan terbaru dulu.
  await sql`CREATE INDEX jejak_audit_waktu_idx ON jejak_audit (dibuat_pada DESC, id DESC)`.execute(db);
  await sql`CREATE INDEX jejak_audit_pelaku_idx ON jejak_audit (pelaku_id, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX jejak_audit_objek_idx ON jejak_audit (jenis_objek, objek_id, dibuat_pada DESC)`.execute(db);
  await sql`
    CREATE TRIGGER jejak_audit_kunci
    BEFORE UPDATE OR DELETE ON jejak_audit
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  // Lapisan kedua: role aplikasi hanya boleh membaca dan menambah. Dilewati bila role-nya tidak ada.
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE UPDATE, DELETE, TRUNCATE ON jejak_audit FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE jejak_audit`.execute(db);
}
