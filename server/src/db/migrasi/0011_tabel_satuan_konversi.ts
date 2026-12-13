import { sql, type Kysely } from "kysely";

/**
 * Master satuan, bahan, dan konversi satuan (TASK-019; F-017; MST-01, MST-04).
 *
 * - `satuan`: daftar satuan resmi. Kode unik dan tidak bisa diubah (pemicu), karena kode tersimpan di
 *   salinan transaksi. Satuan yang pernah dipakai tidak dihapus, tetapi dinonaktifkan (`status`).
 * - `bahan`: induk minimal untuk bahan baku, cukup agar konversi bisa terikat ke bahan tertentu. Kolom stok,
 *   pemasok, dan harga beli ditambahkan di modul stok (STK). Tidak ada data awal: isi kemasan dan satuan
 *   bahan diisi dari label pemasok atau hasil pengukuran (`02-master-satuan.md` bagian 5).
 * - `konversi_satuan`: 1 satuan asal = pembilang/penyebut satuan tujuan, sebagai pecahan bilangan bulat
 *   (MST-04), tidak pernah desimal. Konversi wajib terikat ke satu acuan (`konversi_satuan_terikat_acuan`);
 *   saat ini acuannya bahan, dan TASK-020 menambah kemasan produk (varian) ke batasan yang sama.
 *   Nilai konversi tidak bisa diubah (pemicu): koreksi dengan menonaktifkan baris lama dan membuat baris baru,
 *   agar perhitungan stok yang sudah memakai konversi lama tetap bisa ditelusuri.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE satuan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode TEXT NOT NULL CONSTRAINT satuan_kode_format CHECK (kode ~ '^[A-Z][A-Z0-9]{0,9}$'),
      simbol TEXT NOT NULL CONSTRAINT satuan_simbol_valid CHECK (simbol = btrim(simbol) AND char_length(simbol) BETWEEN 1 AND 20),
      nama TEXT NOT NULL CONSTRAINT satuan_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      penggunaan TEXT NOT NULL
        CONSTRAINT satuan_penggunaan_valid CHECK (penggunaan = btrim(penggunaan) AND char_length(penggunaan) BETWEEN 1 AND 300),
      catatan TEXT CONSTRAINT satuan_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      urutan INTEGER NOT NULL CONSTRAINT satuan_urutan_positif CHECK (urutan >= 1),
      status TEXT NOT NULL DEFAULT 'AKTIF' CONSTRAINT satuan_status_valid CHECK (status IN ('AKTIF', 'NONAKTIF')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT satuan_versi_positif CHECK (versi >= 1),
      CONSTRAINT satuan_kode_unik UNIQUE (kode),
      CONSTRAINT satuan_urutan_unik UNIQUE (urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX satuan_dibuat_oleh_idx ON satuan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX satuan_diubah_oleh_idx ON satuan (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION tolak_ubah_kode_satuan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.kode IS DISTINCT FROM OLD.kode THEN
        RAISE EXCEPTION 'Kode satuan % tidak boleh diubah. Nonaktifkan lalu buat satuan baru.', OLD.kode
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER satuan_tolak_ubah_kode
    BEFORE UPDATE ON satuan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_kode_satuan()
  `.execute(db);

  await sql`
    CREATE TABLE bahan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode TEXT NOT NULL CONSTRAINT bahan_kode_format CHECK (kode ~ '^[A-Z][A-Z0-9-]{1,29}$'),
      nama TEXT NOT NULL CONSTRAINT bahan_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 150),
      satuan_pakai_id UUID NOT NULL REFERENCES satuan (id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'AKTIF' CONSTRAINT bahan_status_valid CHECK (status IN ('AKTIF', 'NONAKTIF')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT bahan_versi_positif CHECK (versi >= 1),
      CONSTRAINT bahan_kode_unik UNIQUE (kode)
    )
  `.execute(db);
  await sql`CREATE INDEX bahan_satuan_pakai_idx ON bahan (satuan_pakai_id)`.execute(db);
  await sql`CREATE INDEX bahan_dibuat_oleh_idx ON bahan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX bahan_diubah_oleh_idx ON bahan (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE konversi_satuan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bahan_id UUID REFERENCES bahan (id) ON DELETE RESTRICT,
      satuan_asal_id UUID NOT NULL REFERENCES satuan (id) ON DELETE RESTRICT,
      satuan_tujuan_id UUID NOT NULL REFERENCES satuan (id) ON DELETE RESTRICT,
      pembilang BIGINT NOT NULL CONSTRAINT konversi_satuan_pembilang_positif CHECK (pembilang >= 1),
      penyebut BIGINT NOT NULL CONSTRAINT konversi_satuan_penyebut_positif CHECK (penyebut >= 1),
      sumber TEXT NOT NULL
        CONSTRAINT konversi_satuan_sumber_valid CHECK (sumber = btrim(sumber) AND char_length(sumber) BETWEEN 1 AND 300),
      status TEXT NOT NULL DEFAULT 'AKTIF' CONSTRAINT konversi_satuan_status_valid CHECK (status IN ('AKTIF', 'NONAKTIF')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT konversi_satuan_versi_positif CHECK (versi >= 1),
      CONSTRAINT konversi_satuan_terikat_acuan CHECK (num_nonnulls(bahan_id) = 1),
      CONSTRAINT konversi_satuan_asal_beda_tujuan CHECK (satuan_asal_id <> satuan_tujuan_id)
    )
  `.execute(db);
  await sql`
    CREATE UNIQUE INDEX konversi_satuan_bahan_aktif_unik ON konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id)
    WHERE status = 'AKTIF' AND bahan_id IS NOT NULL
  `.execute(db);
  await sql`CREATE INDEX konversi_satuan_bahan_idx ON konversi_satuan (bahan_id)`.execute(db);
  await sql`CREATE INDEX konversi_satuan_asal_idx ON konversi_satuan (satuan_asal_id)`.execute(db);
  await sql`CREATE INDEX konversi_satuan_tujuan_idx ON konversi_satuan (satuan_tujuan_id)`.execute(db);
  await sql`CREATE INDEX konversi_satuan_dibuat_oleh_idx ON konversi_satuan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX konversi_satuan_diubah_oleh_idx ON konversi_satuan (diubah_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION tolak_ubah_nilai_konversi() RETURNS trigger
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
  await sql`
    CREATE TRIGGER konversi_satuan_tolak_ubah_nilai
    BEFORE UPDATE ON konversi_satuan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_nilai_konversi()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Di produksi koreksi lewat migrasi maju. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE konversi_satuan`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_nilai_konversi()`.execute(db);
  await sql`DROP TABLE bahan`.execute(db);
  await sql`DROP TABLE satuan`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_kode_satuan()`.execute(db);
}
