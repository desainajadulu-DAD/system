import { sql, type Kysely } from "kysely";

/**
 * Data pelanggan (TASK-024; F-021; PLG-01, PLG-03, PLG-04, PLG-05).
 *
 * - `pelanggan`: nama, nama usaha, nomor WhatsApp unik dalam bentuk `628…`, jenis, dan sumber (kode kanal,
 *   keputusan N32). Pelanggan tidak dihapus; permintaan hapus data dianonimkan (PLG-05): nama diganti, nama usaha
 *   dan nomor dikosongkan, alamat dihapus, sedangkan baris dan id-nya tetap ada agar transaksi tetap utuh.
 * - `alamat_pelanggan`: paling banyak 5 alamat (urutan 1–5), titik lokasi hanya bila ada tautan Google Maps.
 *   Titik memakai `NUMERIC(9,6)` agar tepat sampai 6 desimal, sama dengan pembaca tautan di server.
 * - `izin_pelanggan`: izin promosi WhatsApp dan portofolio terpisah (PLG-03). Baris dibuat saat izin pertama kali
 *   diubah; tanpa baris berarti belum ditanyakan. Siapa yang mengubah tercatat di jejak audit.
 * - `saldo_pelanggan`: ringkasan kelebihan bayar (PLG-04). Diperbarui di transaksi pembayaran (TASK-036);
 *   saat ini selalu dibuat bernilai 0 bersama pelanggannya.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE pelanggan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nama TEXT NOT NULL CONSTRAINT pelanggan_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      nama_usaha TEXT
        CONSTRAINT pelanggan_nama_usaha_valid CHECK (nama_usaha = btrim(nama_usaha) AND char_length(nama_usaha) BETWEEN 1 AND 100),
      whatsapp TEXT CONSTRAINT pelanggan_whatsapp_format CHECK (whatsapp ~ '^628[0-9]{8,13}$'),
      jenis TEXT NOT NULL CONSTRAINT pelanggan_jenis_valid CHECK (jenis IN ('PERORANGAN', 'UMKM', 'KORPORAT')),
      sumber TEXT NOT NULL CONSTRAINT pelanggan_sumber_valid CHECK (
        sumber IN ('DATANG_LANGSUNG', 'WA', 'GMAPS', 'IG', 'TT', 'FB', 'YT', 'SITUS', 'TOKOPEDIA', 'REKOMENDASI', 'LAINNYA')
      ),
      dianonimkan_pada TIMESTAMPTZ,
      dianonimkan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pelanggan_versi_positif CHECK (versi >= 1),
      CONSTRAINT pelanggan_anonim_lengkap CHECK (
        (dianonimkan_pada IS NULL AND dianonimkan_oleh IS NULL AND whatsapp IS NOT NULL)
        OR (dianonimkan_pada IS NOT NULL AND dianonimkan_oleh IS NOT NULL AND whatsapp IS NULL AND nama_usaha IS NULL)
      )
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX pelanggan_whatsapp_unik ON pelanggan (whatsapp) WHERE whatsapp IS NOT NULL`.execute(db);
  await sql`CREATE INDEX pelanggan_nama_idx ON pelanggan (lower(nama)) WHERE dianonimkan_pada IS NULL`.execute(db);
  await sql`CREATE INDEX pelanggan_dianonimkan_oleh_idx ON pelanggan (dianonimkan_oleh)`.execute(db);
  await sql`CREATE INDEX pelanggan_dibuat_oleh_idx ON pelanggan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pelanggan_diubah_oleh_idx ON pelanggan (diubah_oleh)`.execute(db);
  // Anonimisasi tidak bisa dibatalkan: data pribadi yang sudah dihapus tidak boleh diisi lagi.
  await sql`
    CREATE FUNCTION tolak_ubah_pelanggan_anonim() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.dianonimkan_pada IS NOT NULL THEN
        RAISE EXCEPTION 'Data pelanggan yang sudah dianonimkan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pelanggan_tolak_ubah_anonim
    BEFORE UPDATE ON pelanggan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_pelanggan_anonim()
  `.execute(db);

  await sql`
    CREATE TABLE alamat_pelanggan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pelanggan_id UUID NOT NULL REFERENCES pelanggan (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT alamat_pelanggan_urutan_valid CHECK (urutan BETWEEN 1 AND 5),
      label TEXT NOT NULL CONSTRAINT alamat_pelanggan_label_valid CHECK (label IN ('KIRIM', 'PASANG')),
      alamat TEXT NOT NULL CONSTRAINT alamat_pelanggan_alamat_valid CHECK (alamat = btrim(alamat) AND char_length(alamat) BETWEEN 1 AND 300),
      tautan_maps TEXT CONSTRAINT alamat_pelanggan_tautan_valid CHECK (char_length(tautan_maps) BETWEEN 1 AND 2000),
      lintang NUMERIC(8, 6) CONSTRAINT alamat_pelanggan_lintang_valid CHECK (lintang BETWEEN -90 AND 90),
      bujur NUMERIC(9, 6) CONSTRAINT alamat_pelanggan_bujur_valid CHECK (bujur BETWEEN -180 AND 180),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT alamat_pelanggan_urutan_unik UNIQUE (pelanggan_id, urutan),
      CONSTRAINT alamat_pelanggan_titik_lengkap CHECK ((lintang IS NULL) = (bujur IS NULL)),
      CONSTRAINT alamat_pelanggan_titik_bertautan CHECK (lintang IS NULL OR tautan_maps IS NOT NULL)
    )
  `.execute(db);
  await sql`CREATE INDEX alamat_pelanggan_dibuat_oleh_idx ON alamat_pelanggan (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE izin_pelanggan (
      pelanggan_id UUID NOT NULL REFERENCES pelanggan (id) ON DELETE RESTRICT,
      jenis TEXT NOT NULL CONSTRAINT izin_pelanggan_jenis_valid CHECK (jenis IN ('PROMOSI_WHATSAPP', 'PORTOFOLIO')),
      aktif BOOLEAN NOT NULL,
      sumber TEXT NOT NULL CONSTRAINT izin_pelanggan_sumber_valid CHECK (sumber IN ('CHECKOUT', 'PERMINTAAN_PENAWARAN', 'AKUN', 'STAF')),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      PRIMARY KEY (pelanggan_id, jenis)
    )
  `.execute(db);
  await sql`CREATE INDEX izin_pelanggan_diubah_oleh_idx ON izin_pelanggan (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE saldo_pelanggan (
      pelanggan_id UUID PRIMARY KEY REFERENCES pelanggan (id) ON DELETE RESTRICT,
      saldo_rp BIGINT NOT NULL DEFAULT 0 CONSTRAINT saldo_pelanggan_tidak_negatif CHECK (saldo_rp >= 0),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);

  // Pelanggan dan saldonya tidak pernah dihapus (CLAUDE.md bagian 6): trigger menolak DELETE, dan role aplikasi
  // tidak diberi hak DELETE. Dilewati bila role-nya tidak ada.
  await sql`
    CREATE FUNCTION tolak_hapus_pelanggan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Data % tidak boleh dihapus. Permintaan hapus data pelanggan dianonimkan.', TG_TABLE_NAME
        USING ERRCODE = 'restrict_violation';
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER pelanggan_tolak_hapus BEFORE DELETE ON pelanggan FOR EACH ROW EXECUTE FUNCTION tolak_hapus_pelanggan()`.execute(db);
  await sql`
    CREATE TRIGGER saldo_pelanggan_tolak_hapus BEFORE DELETE ON saldo_pelanggan
    FOR EACH ROW EXECUTE FUNCTION tolak_hapus_pelanggan()
  `.execute(db);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON pelanggan, saldo_pelanggan FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE saldo_pelanggan`.execute(db);
  await sql`DROP TABLE izin_pelanggan`.execute(db);
  await sql`DROP TABLE alamat_pelanggan`.execute(db);
  await sql`DROP TABLE pelanggan`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_pelanggan_anonim()`.execute(db);
  await sql`DROP FUNCTION tolak_hapus_pelanggan()`.execute(db);
}
