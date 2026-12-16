import { sql, type Kysely } from "kysely";

/**
 * Penyimpanan berkas dan tautan unggah file pelanggan (TASK-050; F-050; DSN-01; keputusan N69).
 *
 * - `berkas`: satu baris per berkas yang tersimpan di penyimpanan berkas (disk lokal sekarang, bisa diganti
 *   penyimpanan S3-compatible). Basis data menyimpan metadata: pemilik objek, jenis, nama asli, tipe hasil deteksi isi,
 *   ukuran, hash SHA-256, dan kunci simpan buatan server (tidak pernah dari nama berkas pelanggan). Barisnya
 *   append-only: berkas yang salah tidak dihapus atau diubah; penonaktifan menyusul bersama task pemakainya.
 * - Jenis pertama `FILE_PELANGGAN` (file asli pelanggan untuk pesanan). Jenis lain (draf desain, foto kerja, bukti
 *   bayar) ditambahkan task pemakainya dengan pemilik objek masing-masing.
 * - Pengunggah selalu jelas: staf (`dibuat_oleh`) atau tautan pelanggan (`tautan_id`, beserta IP dan perangkat).
 * - `tautan_pelanggan` mendapat jenis `UNGGAH_BERKAS` yang menunjuk pesanan; satu tautan aktif per pesanan.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE tautan_pelanggan ADD COLUMN pesanan_id UUID REFERENCES pesanan (id) ON DELETE RESTRICT`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN', 'UNGGAH_BERKAS'))
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK (
      (jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL) AND (jenis = 'UNGGAH_BERKAS') = (pesanan_id IS NOT NULL)
    )
  `.execute(db);
  await sql`
    CREATE UNIQUE INDEX tautan_pelanggan_satu_aktif_pesanan ON tautan_pelanggan (pesanan_id)
    WHERE dicabut_pada IS NULL AND jenis = 'UNGGAH_BERKAS'
  `.execute(db);
  await sql`CREATE INDEX tautan_pelanggan_pesanan_idx ON tautan_pelanggan (pesanan_id)`.execute(db);

  await sql`
    CREATE TABLE berkas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      jenis TEXT NOT NULL CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN')),
      pesanan_id UUID REFERENCES pesanan (id) ON DELETE RESTRICT,
      nama_asli TEXT NOT NULL
        CONSTRAINT berkas_nama_asli_valid CHECK (nama_asli = btrim(nama_asli) AND char_length(nama_asli) BETWEEN 1 AND 200),
      tipe TEXT NOT NULL
        CONSTRAINT berkas_tipe_valid CHECK (tipe IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
      ukuran_byte BIGINT NOT NULL CONSTRAINT berkas_ukuran_positif CHECK (ukuran_byte > 0),
      hash_sha256 BYTEA NOT NULL CONSTRAINT berkas_hash_panjang CHECK (octet_length(hash_sha256) = 32),
      kunci_simpan TEXT NOT NULL
        CONSTRAINT berkas_kunci_simpan_format CHECK (kunci_simpan ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}$')
        CONSTRAINT berkas_kunci_simpan_unik UNIQUE,
      tautan_id UUID REFERENCES tautan_pelanggan (id) ON DELETE RESTRICT,
      alamat_ip TEXT CONSTRAINT berkas_ip_valid CHECK (char_length(alamat_ip) BETWEEN 1 AND 64),
      perangkat TEXT CONSTRAINT berkas_perangkat_valid CHECK (char_length(perangkat) <= 300),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT berkas_versi_positif CHECK (versi >= 1),
      CONSTRAINT berkas_pemilik_sesuai CHECK ((jenis = 'FILE_PELANGGAN') = (pesanan_id IS NOT NULL)),
      CONSTRAINT berkas_pengunggah_jelas CHECK ((dibuat_oleh IS NULL) <> (tautan_id IS NULL)),
      CONSTRAINT berkas_klien_tautan CHECK ((tautan_id IS NULL) = (alamat_ip IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX berkas_pesanan_idx ON berkas (pesanan_id, dibuat_pada)`.execute(db);
  await sql`CREATE INDEX berkas_tautan_idx ON berkas (tautan_id)`.execute(db);
  await sql`CREATE INDEX berkas_dibuat_oleh_idx ON berkas (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX berkas_diubah_oleh_idx ON berkas (diubah_oleh)`.execute(db);
  await sql`
    CREATE TRIGGER berkas_kunci BEFORE UPDATE OR DELETE ON berkas
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`REVOKE UPDATE, DELETE, TRUNCATE ON berkas FROM PUBLIC`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE berkas`.execute(db);
  // Tautan tidak bisa dihapus lewat aplikasi; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE tautan_pelanggan DISABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`DELETE FROM tautan_pelanggan WHERE jenis = 'UNGGAH_BERKAS'`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan ENABLE TRIGGER tautan_pelanggan_jaga`.execute(db);
  await sql`DROP INDEX tautan_pelanggan_pesanan_idx`.execute(db);
  await sql`DROP INDEX tautan_pelanggan_satu_aktif_pesanan`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_objek_sesuai`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP CONSTRAINT tautan_pelanggan_jenis_valid`.execute(db);
  await sql`ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_jenis_valid CHECK (jenis IN ('PENAWARAN'))`.execute(db);
  await sql`
    ALTER TABLE tautan_pelanggan ADD CONSTRAINT tautan_pelanggan_objek_sesuai CHECK ((jenis = 'PENAWARAN') = (penawaran_id IS NOT NULL))
  `.execute(db);
  await sql`ALTER TABLE tautan_pelanggan DROP COLUMN pesanan_id`.execute(db);
}
