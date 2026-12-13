import { sql, type Kysely } from "kysely";

/**
 * Master produk dua jalur (TASK-020; F-018; MST-02, MST-03).
 *
 * - `produk`: kode unik (P01–P12 Jalur Cetak, W01–W06 Jalur Proyek), satuan jual, produksi, dan pembelian
 *   menunjuk master satuan, estimasi pengerjaan, penanda boleh kasir, dan status. Kategori disimpan sebagai teks
 *   (sama dengan kontrak dan layar TASK-023); tabel kategori dibuat bila ada layar pengelolaan kategori.
 *   Produk yang pernah dipakai transaksi tidak dihapus, tetapi dinonaktifkan (foreign key `RESTRICT`).
 * - `varian_produk`: MOQ dan kelipatan order terpisah (MST-02). Varian tidak dihapus, hanya dinonaktifkan.
 * - `konfirmasi_produk`: butir checklist aktivasi yang diperiksa tangan oleh Owner (konversi, BOM, HPP, uji
 *   dokumen; keputusan N30). Mencabut konfirmasi menghapus barisnya; siapa dan kapan tercatat di jejak audit.
 * - `konversi_satuan` sekarang bisa terikat ke kemasan produk (varian), misalnya 1 blok nota = 50 lembar.
 *
 * Batasan basis data menjadi pengaman terakhir: produk aktif wajib punya satuan jual. Aturan lengkap checklist
 * bagian 9 diperiksa server di `src/modul/master/katalog.ts`.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE produk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode TEXT NOT NULL CONSTRAINT produk_kode_format CHECK (kode ~ '^[PW][0-9]{2}$'),
      nama TEXT NOT NULL CONSTRAINT produk_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 120),
      kategori TEXT NOT NULL
        CONSTRAINT produk_kategori_valid CHECK (kategori = btrim(kategori) AND char_length(kategori) BETWEEN 1 AND 120),
      subkategori TEXT
        CONSTRAINT produk_subkategori_valid CHECK (subkategori = btrim(subkategori) AND char_length(subkategori) BETWEEN 1 AND 120),
      jalur TEXT NOT NULL CONSTRAINT produk_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      satuan_jual_id UUID REFERENCES satuan (id) ON DELETE RESTRICT,
      satuan_produksi_id UUID REFERENCES satuan (id) ON DELETE RESTRICT,
      satuan_pembelian_id UUID REFERENCES satuan (id) ON DELETE RESTRICT,
      estimasi_min INTEGER,
      estimasi_maks INTEGER,
      estimasi_satuan TEXT,
      boleh_kasir BOOLEAN NOT NULL DEFAULT false,
      status TEXT NOT NULL DEFAULT 'DRAF'
        CONSTRAINT produk_status_valid CHECK (status IN ('DRAF', 'PERLU_VERIFIKASI', 'AKTIF', 'NONAKTIF')),
      catatan_sumber TEXT CONSTRAINT produk_catatan_sumber_valid CHECK (char_length(catatan_sumber) BETWEEN 1 AND 1000),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT produk_versi_positif CHECK (versi >= 1),
      CONSTRAINT produk_kode_unik UNIQUE (kode),
      CONSTRAINT produk_jalur_sesuai_kode CHECK ((jalur = 'CETAK') = (kode LIKE 'P%')),
      CONSTRAINT produk_estimasi_lengkap CHECK (
        (estimasi_min IS NULL AND estimasi_maks IS NULL AND estimasi_satuan IS NULL)
        OR (estimasi_min >= 1 AND estimasi_maks >= estimasi_min AND estimasi_satuan IN ('HARI_KERJA', 'MINGGU'))
      ),
      CONSTRAINT produk_aktif_bersatuan_jual CHECK (status <> 'AKTIF' OR satuan_jual_id IS NOT NULL)
    )
  `.execute(db);
  await sql`CREATE INDEX produk_satuan_jual_idx ON produk (satuan_jual_id)`.execute(db);
  await sql`CREATE INDEX produk_satuan_produksi_idx ON produk (satuan_produksi_id)`.execute(db);
  await sql`CREATE INDEX produk_satuan_pembelian_idx ON produk (satuan_pembelian_id)`.execute(db);
  await sql`CREATE INDEX produk_dibuat_oleh_idx ON produk (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX produk_diubah_oleh_idx ON produk (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION tolak_ubah_kode_produk() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.kode IS DISTINCT FROM OLD.kode OR NEW.jalur IS DISTINCT FROM OLD.jalur THEN
        RAISE EXCEPTION 'Kode dan jalur produk % tidak boleh diubah.', OLD.kode USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER produk_tolak_ubah_kode
    BEFORE UPDATE ON produk
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_kode_produk()
  `.execute(db);

  await sql`
    CREATE TABLE varian_produk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_id UUID NOT NULL REFERENCES produk (id) ON DELETE RESTRICT,
      kode TEXT NOT NULL CONSTRAINT varian_produk_kode_format CHECK (kode ~ '^[PW][0-9]{2}-V[1-9][0-9]*$'),
      urutan INTEGER NOT NULL CONSTRAINT varian_produk_urutan_positif CHECK (urutan >= 1),
      nama TEXT NOT NULL CONSTRAINT varian_produk_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 120),
      spesifikasi TEXT
        CONSTRAINT varian_produk_spesifikasi_valid CHECK (spesifikasi = btrim(spesifikasi) AND char_length(spesifikasi) BETWEEN 1 AND 300),
      moq INTEGER CONSTRAINT varian_produk_moq_positif CHECK (moq >= 1),
      kelipatan INTEGER CONSTRAINT varian_produk_kelipatan_positif CHECK (kelipatan >= 1),
      aktif BOOLEAN NOT NULL DEFAULT true,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT varian_produk_versi_positif CHECK (versi >= 1),
      CONSTRAINT varian_produk_kode_unik UNIQUE (kode),
      CONSTRAINT varian_produk_urutan_unik UNIQUE (produk_id, urutan)
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX varian_produk_nama_unik ON varian_produk (produk_id, lower(nama))`.execute(db);
  await sql`CREATE INDEX varian_produk_dibuat_oleh_idx ON varian_produk (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX varian_produk_diubah_oleh_idx ON varian_produk (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION tolak_ubah_kode_varian() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.kode IS DISTINCT FROM OLD.kode OR NEW.produk_id IS DISTINCT FROM OLD.produk_id THEN
        RAISE EXCEPTION 'Kode dan produk varian % tidak boleh diubah.', OLD.kode USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER varian_produk_tolak_ubah_kode
    BEFORE UPDATE ON varian_produk
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_kode_varian()
  `.execute(db);

  await sql`
    CREATE TABLE konfirmasi_produk (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_id UUID NOT NULL REFERENCES produk (id) ON DELETE RESTRICT,
      butir TEXT NOT NULL CONSTRAINT konfirmasi_produk_butir_valid CHECK (butir IN ('KONVERSI', 'BOM', 'HPP', 'UJI_DOKUMEN')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT konfirmasi_produk_versi_positif CHECK (versi >= 1),
      CONSTRAINT konfirmasi_produk_butir_unik UNIQUE (produk_id, butir)
    )
  `.execute(db);
  await sql`CREATE INDEX konfirmasi_produk_dibuat_oleh_idx ON konfirmasi_produk (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX konfirmasi_produk_diubah_oleh_idx ON konfirmasi_produk (diubah_oleh)`.execute(db);

  await sql`ALTER TABLE konversi_satuan ADD COLUMN varian_produk_id UUID REFERENCES varian_produk (id) ON DELETE RESTRICT`.execute(db);
  await sql`CREATE INDEX konversi_satuan_varian_idx ON konversi_satuan (varian_produk_id)`.execute(db);
  await sql`
    CREATE UNIQUE INDEX konversi_satuan_varian_aktif_unik ON konversi_satuan (varian_produk_id, satuan_asal_id, satuan_tujuan_id)
    WHERE status = 'AKTIF' AND varian_produk_id IS NOT NULL
  `.execute(db);
  await sql`ALTER TABLE konversi_satuan DROP CONSTRAINT konversi_satuan_terikat_acuan`.execute(db);
  await sql`
    ALTER TABLE konversi_satuan ADD CONSTRAINT konversi_satuan_terikat_acuan CHECK (num_nonnulls(bahan_id, varian_produk_id) = 1)
  `.execute(db);
  await sql`
    CREATE OR REPLACE FUNCTION tolak_ubah_nilai_konversi() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.bahan_id IS DISTINCT FROM OLD.bahan_id
        OR NEW.varian_produk_id IS DISTINCT FROM OLD.varian_produk_id
        OR NEW.satuan_asal_id IS DISTINCT FROM OLD.satuan_asal_id
        OR NEW.satuan_tujuan_id IS DISTINCT FROM OLD.satuan_tujuan_id
        OR NEW.pembilang IS DISTINCT FROM OLD.pembilang
        OR NEW.penyebut IS DISTINCT FROM OLD.penyebut THEN
        RAISE EXCEPTION 'Nilai konversi satuan tidak boleh diubah. Nonaktifkan lalu buat konversi baru.'
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Ditolak bila sudah ada konversi kemasan produk (tidak ada penghapusan diam-diam). */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE OR REPLACE FUNCTION tolak_ubah_nilai_konversi() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.bahan_id IS DISTINCT FROM OLD.bahan_id
        OR NEW.satuan_asal_id IS DISTINCT FROM OLD.satuan_asal_id
        OR NEW.satuan_tujuan_id IS DISTINCT FROM OLD.satuan_tujuan_id
        OR NEW.pembilang IS DISTINCT FROM OLD.pembilang
        OR NEW.penyebut IS DISTINCT FROM OLD.penyebut THEN
        RAISE EXCEPTION 'Nilai konversi satuan tidak boleh diubah. Nonaktifkan lalu buat konversi baru.'
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`ALTER TABLE konversi_satuan DROP CONSTRAINT konversi_satuan_terikat_acuan`.execute(db);
  await sql`ALTER TABLE konversi_satuan ADD CONSTRAINT konversi_satuan_terikat_acuan CHECK (num_nonnulls(bahan_id) = 1)`.execute(db);
  await sql`DROP INDEX konversi_satuan_varian_aktif_unik`.execute(db);
  await sql`ALTER TABLE konversi_satuan DROP COLUMN varian_produk_id`.execute(db);
  await sql`DROP TABLE konfirmasi_produk`.execute(db);
  await sql`DROP TABLE varian_produk`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_kode_varian()`.execute(db);
  await sql`DROP TABLE produk`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_kode_produk()`.execute(db);
}
