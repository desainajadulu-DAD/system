import { sql, type Kysely } from "kysely";

/**
 * Tabel jejak audit append-only (TASK-014; F-014; APV-03, APV-04, APV-05, R02, R10).
 *
 * - Satu baris = satu tindakan sensitif: pelaku, tindakan, jenis dan id objek, data sebelum dan sesudah
 *   (JSONB), alasan, nama perangkat, dan waktu. Ditulis lewat `catatAudit()` di transaksi tindakan.
 * - Append-only: pemicu `tolak_ubah_hapus()` (migrasi 0001) menolak `UPDATE` dan `DELETE` per baris, dan
 *   pemicu tingkat pernyataan menolak `TRUNCATE`. Berlaku untuk semua role, termasuk role migrasi (APV-04).
 * - Selisih dari kolom standar (skill dad-postgres bagian 1, kalah oleh bagian 2): tidak ada `diubah_pada`,
 *   `diubah_oleh`, dan `versi` karena baris tidak pernah berubah; `pelaku_id` berperan sebagai `dibuat_oleh`.
 * - `urutan` (identitas) memberi urutan tulis yang pasti di dalam satu transaksi (beberapa baris berbagi
 *   `dibuat_pada = now()`) dan menjadi kursor halaman. Celah nomor wajar; ini bukan nomor dokumen.
 * - `objek_id` tanpa foreign key karena objeknya beragam (pengguna, pesanan, pembayaran, ...).
 * - `nama_perangkat` adalah salinan nama saat tindakan, sama batasnya dengan `perangkat.nama`.
 *   Alamat IP belum disimpan (keputusan terbuka N26).
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE jejak_audit (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      urutan BIGINT GENERATED ALWAYS AS IDENTITY,
      pelaku_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      tindakan TEXT NOT NULL CONSTRAINT jejak_audit_tindakan_format CHECK (tindakan ~ '^[A-Z][A-Z0-9_]{0,99}$'),
      jenis_objek TEXT NOT NULL CONSTRAINT jejak_audit_jenis_objek_format CHECK (jenis_objek ~ '^[a-z][a-z0-9_]{0,99}$'),
      objek_id UUID NOT NULL,
      data_sebelum JSONB CONSTRAINT jejak_audit_data_sebelum_objek
        CHECK (data_sebelum IS NULL OR jsonb_typeof(data_sebelum) = 'object'),
      data_sesudah JSONB CONSTRAINT jejak_audit_data_sesudah_objek
        CHECK (data_sesudah IS NULL OR jsonb_typeof(data_sesudah) = 'object'),
      alasan TEXT CONSTRAINT jejak_audit_alasan_valid
        CHECK (alasan IS NULL OR (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 1 AND 500)),
      nama_perangkat TEXT CONSTRAINT jejak_audit_nama_perangkat_valid
        CHECK (nama_perangkat IS NULL OR (nama_perangkat = btrim(nama_perangkat) AND char_length(nama_perangkat) BETWEEN 1 AND 100)),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT jejak_audit_urutan_unik UNIQUE (urutan)
    )
  `.execute(db);

  // Jalur pencarian APV-05: per orang, per objek, dan rentang tanggal; semuanya diurutkan terbaru dulu.
  await sql`CREATE INDEX jejak_audit_pelaku_waktu_idx ON jejak_audit (pelaku_id, dibuat_pada, urutan)`.execute(db);
  await sql`CREATE INDEX jejak_audit_objek_waktu_idx ON jejak_audit (jenis_objek, objek_id, dibuat_pada, urutan)`.execute(db);
  await sql`CREATE INDEX jejak_audit_waktu_idx ON jejak_audit (dibuat_pada, urutan)`.execute(db);

  await sql`
    CREATE TRIGGER jejak_audit_tolak_ubah_hapus
    BEFORE UPDATE OR DELETE ON jejak_audit
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER jejak_audit_tolak_kosongkan
    BEFORE TRUNCATE ON jejak_audit
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Di produksi jejak audit tidak pernah dibuang; koreksi lewat migrasi maju. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE jejak_audit`.execute(db);
}
