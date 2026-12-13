import { sql, type Kysely } from "kysely";

/**
 * Daftar harga dengan persetujuan dan riwayat (TASK-021; F-019; MST-05; keputusan N30).
 *
 * - `daftar_harga`: satu baris per usulan harga satu produk (kode `HRG-P01-1`, nomor urut per produk).
 *   Usulan Manager berstatus `MENUNGGU_PERSETUJUAN` sampai Owner memutuskan; harga yang diisi Owner sendiri
 *   langsung `DISETUJUI` (`langsung_owner`, N30 butir d). Selain itu pemohon tidak boleh memutuskan usulannya
 *   sendiri (APV-02). Hanya satu usulan menunggu per produk. Baris tidak pernah dihapus: harga lama tetap
 *   tersimpan, dan harga yang berlaku dihitung dari usulan disetujui dengan tanggal berlaku terbaru.
 *   Setelah diputuskan, baris tidak bisa diubah lagi (pemicu).
 * - `item_daftar_harga` (append-only): rentang jumlah per varian dan harga rupiah bulat per satuan jual.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE daftar_harga (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode TEXT NOT NULL CONSTRAINT daftar_harga_kode_format CHECK (kode ~ '^HRG-[PW][0-9]{2}-[1-9][0-9]*$'),
      produk_id UUID NOT NULL REFERENCES produk (id) ON DELETE RESTRICT,
      nomor INTEGER NOT NULL CONSTRAINT daftar_harga_nomor_positif CHECK (nomor >= 1),
      status TEXT NOT NULL
        CONSTRAINT daftar_harga_status_valid CHECK (status IN ('MENUNGGU_PERSETUJUAN', 'DISETUJUI', 'DITOLAK')),
      berlaku_mulai DATE NOT NULL,
      alasan TEXT NOT NULL CONSTRAINT daftar_harga_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 1 AND 500),
      diajukan_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diajukan_pada TIMESTAMPTZ NOT NULL,
      langsung_owner BOOLEAN NOT NULL DEFAULT false,
      diputuskan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diputuskan_pada TIMESTAMPTZ,
      catatan_keputusan TEXT CONSTRAINT daftar_harga_catatan_valid CHECK (char_length(catatan_keputusan) <= 500),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT daftar_harga_versi_positif CHECK (versi >= 1),
      CONSTRAINT daftar_harga_kode_unik UNIQUE (kode),
      CONSTRAINT daftar_harga_nomor_unik UNIQUE (produk_id, nomor),
      CONSTRAINT daftar_harga_keputusan_lengkap CHECK (
        (status = 'MENUNGGU_PERSETUJUAN') = (diputuskan_oleh IS NULL AND diputuskan_pada IS NULL)
      ),
      CONSTRAINT daftar_harga_pemohon_bukan_penyetuju CHECK (
        diputuskan_oleh IS NULL OR diputuskan_oleh <> diajukan_oleh OR langsung_owner
      ),
      CONSTRAINT daftar_harga_langsung_owner_valid CHECK (
        NOT langsung_owner OR (status = 'DISETUJUI' AND diputuskan_oleh = diajukan_oleh)
      ),
      CONSTRAINT daftar_harga_ditolak_beralasan CHECK (status <> 'DITOLAK' OR char_length(btrim(catatan_keputusan)) >= 3)
    )
  `.execute(db);
  await sql`
    CREATE UNIQUE INDEX daftar_harga_satu_menunggu ON daftar_harga (produk_id) WHERE status = 'MENUNGGU_PERSETUJUAN'
  `.execute(db);
  await sql`CREATE INDEX daftar_harga_diajukan_oleh_idx ON daftar_harga (diajukan_oleh)`.execute(db);
  await sql`CREATE INDEX daftar_harga_diputuskan_oleh_idx ON daftar_harga (diputuskan_oleh)`.execute(db);
  await sql`CREATE INDEX daftar_harga_dibuat_oleh_idx ON daftar_harga (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX daftar_harga_diubah_oleh_idx ON daftar_harga (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION jaga_daftar_harga() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Daftar harga % tidak boleh dihapus; harga lama tetap tersimpan.', OLD.kode
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'MENUNGGU_PERSETUJUAN'
        OR NEW.kode IS DISTINCT FROM OLD.kode
        OR NEW.produk_id IS DISTINCT FROM OLD.produk_id
        OR NEW.nomor IS DISTINCT FROM OLD.nomor
        OR NEW.berlaku_mulai IS DISTINCT FROM OLD.berlaku_mulai
        OR NEW.alasan IS DISTINCT FROM OLD.alasan
        OR NEW.diajukan_oleh IS DISTINCT FROM OLD.diajukan_oleh
        OR NEW.diajukan_pada IS DISTINCT FROM OLD.diajukan_pada
        OR NEW.langsung_owner IS DISTINCT FROM OLD.langsung_owner THEN
        RAISE EXCEPTION 'Daftar harga % sudah diputuskan atau isinya tidak boleh diubah. Ajukan harga baru.', OLD.kode
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER daftar_harga_jaga
    BEFORE UPDATE OR DELETE ON daftar_harga
    FOR EACH ROW EXECUTE FUNCTION jaga_daftar_harga()
  `.execute(db);
  await sql`
    CREATE TRIGGER daftar_harga_tolak_kosongkan
    BEFORE TRUNCATE ON daftar_harga
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);

  await sql`
    CREATE TABLE item_daftar_harga (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      daftar_harga_id UUID NOT NULL REFERENCES daftar_harga (id) ON DELETE RESTRICT,
      varian_produk_id UUID NOT NULL REFERENCES varian_produk (id) ON DELETE RESTRICT,
      jumlah_min INTEGER NOT NULL CONSTRAINT item_daftar_harga_jumlah_min_positif CHECK (jumlah_min >= 1),
      jumlah_maks INTEGER,
      harga_rp BIGINT NOT NULL CONSTRAINT item_daftar_harga_harga_positif CHECK (harga_rp >= 1),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT item_daftar_harga_rentang_valid CHECK (jumlah_maks IS NULL OR jumlah_maks >= jumlah_min),
      CONSTRAINT item_daftar_harga_rentang_unik UNIQUE (daftar_harga_id, varian_produk_id, jumlah_min)
    )
  `.execute(db);
  await sql`CREATE INDEX item_daftar_harga_varian_idx ON item_daftar_harga (varian_produk_id)`.execute(db);
  await sql`CREATE INDEX item_daftar_harga_dibuat_oleh_idx ON item_daftar_harga (dibuat_oleh)`.execute(db);
  await sql`
    CREATE TRIGGER item_daftar_harga_kunci
    BEFORE UPDATE OR DELETE ON item_daftar_harga
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER item_daftar_harga_tolak_kosongkan
    BEFORE TRUNCATE ON item_daftar_harga
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Di produksi riwayat harga tidak pernah dibuang. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE item_daftar_harga`.execute(db);
  await sql`DROP TABLE daftar_harga`.execute(db);
  await sql`DROP FUNCTION jaga_daftar_harga()`.execute(db);
}
