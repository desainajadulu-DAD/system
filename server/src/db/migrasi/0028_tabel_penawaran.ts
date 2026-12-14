import { sql, type Kysely } from "kysely";

/**
 * Penawaran berversi, diskon, dan termin (TASK-031; F-031; PNW-01 sampai PNW-05).
 *
 * - `penawaran`: kepala dokumen, satu per inquiry, nomor `PNW-2026-0001` dari `penghitung_dokumen`. Tidak dihapus.
 * - `versi_penawaran`: setiap versi punya id sendiri (id di API). `nomor_versi` naik setiap versi baru; kolom
 *   standar `versi` dipakai penguncian optimis (`versiData` di API). Paling banyak satu versi `DRAF` per penawaran.
 *   Status yang disimpan: `DRAF`, `TERKIRIM`, `DISETUJUI`, `DITOLAK`, `KEDALUWARSA`. Status API
 *   `MENUNGGU_PERSETUJUAN_INTERNAL` dibaca dari permintaan persetujuan diskon yang masih menunggu (keputusan N49),
 *   sehingga tidak bisa tertinggal saat Owner memutuskan di antrean persetujuan.
 * - Versi selain `DRAF` terkunci (PNW-04): pemicu menolak perubahan isi, uang, item, biaya, dan termin. Yang masih
 *   boleh berubah hanya status, pengingat tindak lanjut, dan kolom standar.
 * - `item_penawaran` menyimpan salinan deskripsi, spesifikasi, ukuran, dan harga (CLAUDE.md bagian 6).
 * - `termin_penawaran`: total persen wajib 10.000 bp dan total nominal sama dengan total penawaran, diperiksa
 *   pemicu tertunda (`DEFERRABLE`) saat transaksi selesai (PNW-05).
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT penawaran_nomor_format CHECK (nomor ~ '^PNW-[0-9]{4}-[0-9]{4,}$'),
      inquiry_id UUID NOT NULL REFERENCES inquiry (id) ON DELETE RESTRICT,
      pelanggan_id UUID NOT NULL REFERENCES pelanggan (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT penawaran_versi_positif CHECK (versi >= 1),
      CONSTRAINT penawaran_nomor_unik UNIQUE (nomor),
      CONSTRAINT penawaran_satu_per_inquiry UNIQUE (inquiry_id)
    )
  `.execute(db);
  await sql`CREATE INDEX penawaran_pelanggan_idx ON penawaran (pelanggan_id, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX penawaran_dibuat_oleh_idx ON penawaran (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX penawaran_diubah_oleh_idx ON penawaran (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE versi_penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      penawaran_id UUID NOT NULL REFERENCES penawaran (id) ON DELETE RESTRICT,
      nomor_versi INTEGER NOT NULL CONSTRAINT versi_penawaran_nomor_valid CHECK (nomor_versi BETWEEN 1 AND 999),
      status TEXT NOT NULL DEFAULT 'DRAF'
        CONSTRAINT versi_penawaran_status_valid CHECK (status IN ('DRAF', 'TERKIRIM', 'DISETUJUI', 'DITOLAK', 'KEDALUWARSA')),
      subtotal_rp BIGINT NOT NULL CONSTRAINT versi_penawaran_subtotal_valid CHECK (subtotal_rp >= 0),
      diskon_jenis TEXT CONSTRAINT versi_penawaran_diskon_jenis_valid CHECK (diskon_jenis IN ('NOMINAL', 'PERSEN')),
      diskon_bp INTEGER CONSTRAINT versi_penawaran_diskon_bp_valid CHECK (diskon_bp BETWEEN 1 AND 10000),
      diskon_rp BIGINT CONSTRAINT versi_penawaran_diskon_rp_valid CHECK (diskon_rp >= 1),
      diskon_alasan TEXT
        CONSTRAINT versi_penawaran_diskon_alasan_valid CHECK (diskon_alasan = btrim(diskon_alasan) AND char_length(diskon_alasan) BETWEEN 3 AND 300),
      total_rp BIGINT NOT NULL CONSTRAINT versi_penawaran_total_valid CHECK (total_rp >= 0),
      berlaku_sampai DATE,
      estimasi_pengerjaan TEXT CONSTRAINT versi_penawaran_estimasi_valid CHECK (char_length(estimasi_pengerjaan) BETWEEN 1 AND 500),
      jatah_revisi INTEGER CONSTRAINT versi_penawaran_revisi_valid CHECK (jatah_revisi BETWEEN 0 AND 20),
      pengecualian TEXT CONSTRAINT versi_penawaran_pengecualian_valid CHECK (char_length(pengecualian) BETWEEN 1 AND 500),
      garansi TEXT CONSTRAINT versi_penawaran_garansi_valid CHECK (char_length(garansi) BETWEEN 1 AND 500),
      ketentuan_pembatalan TEXT CONSTRAINT versi_penawaran_pembatalan_valid CHECK (char_length(ketentuan_pembatalan) BETWEEN 1 AND 500),
      catatan TEXT CONSTRAINT versi_penawaran_catatan_valid CHECK (char_length(catatan) BETWEEN 1 AND 500),
      persetujuan_diskon_id UUID REFERENCES persetujuan (id) ON DELETE RESTRICT,
      kode_tautan TEXT CONSTRAINT versi_penawaran_kode_tautan_format CHECK (kode_tautan ~ '^[A-Za-z0-9_-]{16,64}$'),
      terkirim_pada TIMESTAMPTZ,
      terkirim_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diingatkan_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT versi_penawaran_versi_positif CHECK (versi >= 1),
      CONSTRAINT versi_penawaran_nomor_unik UNIQUE (penawaran_id, nomor_versi),
      CONSTRAINT versi_penawaran_kode_tautan_unik UNIQUE (kode_tautan),
      CONSTRAINT versi_penawaran_diskon_lengkap CHECK (
        (diskon_jenis IS NULL AND diskon_rp IS NULL AND diskon_alasan IS NULL AND diskon_bp IS NULL)
        OR (diskon_jenis IS NOT NULL AND diskon_rp IS NOT NULL AND diskon_alasan IS NOT NULL
            AND (diskon_jenis = 'PERSEN') = (diskon_bp IS NOT NULL))
      ),
      CONSTRAINT versi_penawaran_total_sesuai CHECK (total_rp = subtotal_rp - COALESCE(diskon_rp, 0)),
      CONSTRAINT versi_penawaran_terkirim_lengkap CHECK (
        (status = 'DRAF' AND kode_tautan IS NULL AND terkirim_pada IS NULL AND terkirim_oleh IS NULL)
        OR (status <> 'DRAF' AND kode_tautan IS NOT NULL AND terkirim_pada IS NOT NULL AND terkirim_oleh IS NOT NULL
            AND berlaku_sampai IS NOT NULL)
      )
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX versi_penawaran_satu_draf ON versi_penawaran (penawaran_id) WHERE status = 'DRAF'`.execute(db);
  await sql`CREATE INDEX versi_penawaran_terkirim_idx ON versi_penawaran (status, terkirim_pada) WHERE status = 'TERKIRIM'`.execute(db);
  await sql`CREATE INDEX versi_penawaran_persetujuan_idx ON versi_penawaran (persetujuan_diskon_id)`.execute(db);
  await sql`CREATE INDEX versi_penawaran_terkirim_oleh_idx ON versi_penawaran (terkirim_oleh)`.execute(db);
  await sql`CREATE INDEX versi_penawaran_dibuat_oleh_idx ON versi_penawaran (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX versi_penawaran_diubah_oleh_idx ON versi_penawaran (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE item_penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      versi_penawaran_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT item_penawaran_urutan_valid CHECK (urutan BETWEEN 1 AND 50),
      item_inquiry_id UUID REFERENCES item_inquiry (id) ON DELETE RESTRICT,
      jalur TEXT NOT NULL CONSTRAINT item_penawaran_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      varian_produk_id UUID REFERENCES varian_produk (id) ON DELETE RESTRICT,
      kode_produk TEXT CONSTRAINT item_penawaran_kode_produk_format CHECK (kode_produk ~ '^[PW][0-9]{2}$'),
      kode_varian TEXT CONSTRAINT item_penawaran_kode_varian_format CHECK (kode_varian ~ '^[PW][0-9]{2}-V[1-9][0-9]*$'),
      deskripsi TEXT NOT NULL
        CONSTRAINT item_penawaran_deskripsi_valid CHECK (deskripsi = btrim(deskripsi) AND char_length(deskripsi) BETWEEN 2 AND 300),
      spesifikasi TEXT CONSTRAINT item_penawaran_spesifikasi_valid CHECK (char_length(spesifikasi) BETWEEN 1 AND 500),
      lebar_cm INTEGER CONSTRAINT item_penawaran_lebar_valid CHECK (lebar_cm BETWEEN 1 AND 100000),
      tinggi_cm INTEGER CONSTRAINT item_penawaran_tinggi_valid CHECK (tinggi_cm BETWEEN 1 AND 100000),
      jumlah INTEGER NOT NULL CONSTRAINT item_penawaran_jumlah_valid CHECK (jumlah BETWEEN 1 AND 100000),
      satuan TEXT NOT NULL CONSTRAINT item_penawaran_satuan_valid CHECK (satuan = btrim(satuan) AND char_length(satuan) BETWEEN 1 AND 30),
      harga_satuan_rp BIGINT NOT NULL CONSTRAINT item_penawaran_harga_valid CHECK (harga_satuan_rp >= 1),
      subtotal_rp BIGINT NOT NULL,
      sumber_harga TEXT NOT NULL CONSTRAINT item_penawaran_sumber_harga_valid CHECK (sumber_harga IN ('KATALOG', 'MANUAL')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT item_penawaran_urutan_unik UNIQUE (versi_penawaran_id, urutan),
      CONSTRAINT item_penawaran_subtotal_sesuai CHECK (subtotal_rp = harga_satuan_rp * jumlah),
      CONSTRAINT item_penawaran_katalog_lengkap CHECK (
        (varian_produk_id IS NULL AND kode_produk IS NULL AND kode_varian IS NULL)
        OR (varian_produk_id IS NOT NULL AND kode_produk IS NOT NULL AND kode_varian IS NOT NULL)
      ),
      CONSTRAINT item_penawaran_ukuran_lengkap CHECK ((lebar_cm IS NULL) = (tinggi_cm IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX item_penawaran_item_inquiry_idx ON item_penawaran (item_inquiry_id)`.execute(db);
  await sql`CREATE INDEX item_penawaran_varian_idx ON item_penawaran (varian_produk_id)`.execute(db);
  await sql`CREATE INDEX item_penawaran_dibuat_oleh_idx ON item_penawaran (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE biaya_penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      versi_penawaran_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT biaya_penawaran_urutan_valid CHECK (urutan BETWEEN 1 AND 10),
      deskripsi TEXT NOT NULL
        CONSTRAINT biaya_penawaran_deskripsi_valid CHECK (deskripsi = btrim(deskripsi) AND char_length(deskripsi) BETWEEN 2 AND 150),
      nominal_rp BIGINT NOT NULL CONSTRAINT biaya_penawaran_nominal_valid CHECK (nominal_rp >= 1),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT biaya_penawaran_urutan_unik UNIQUE (versi_penawaran_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX biaya_penawaran_dibuat_oleh_idx ON biaya_penawaran (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE termin_penawaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      versi_penawaran_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT termin_penawaran_urutan_valid CHECK (urutan BETWEEN 1 AND 10),
      nama TEXT NOT NULL CONSTRAINT termin_penawaran_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 2 AND 60),
      persen_bp INTEGER NOT NULL CONSTRAINT termin_penawaran_persen_valid CHECK (persen_bp BETWEEN 1 AND 10000),
      nominal_rp BIGINT NOT NULL CONSTRAINT termin_penawaran_nominal_valid CHECK (nominal_rp >= 0),
      syarat TEXT CONSTRAINT termin_penawaran_syarat_valid CHECK (char_length(syarat) BETWEEN 1 AND 500),
      wajib_foto_bukti BOOLEAN NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT termin_penawaran_urutan_unik UNIQUE (versi_penawaran_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX termin_penawaran_dibuat_oleh_idx ON termin_penawaran (dibuat_oleh)`.execute(db);

  // PNW-04: versi yang sudah dikirim tidak bisa diubah isinya; perubahan lewat versi baru.
  await sql`
    CREATE FUNCTION jaga_versi_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Versi penawaran tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'DRAF' AND (
        (to_jsonb(OLD) - ARRAY['status', 'diingatkan_pada', 'diubah_pada', 'diubah_oleh', 'versi'])
        IS DISTINCT FROM (to_jsonb(NEW) - ARRAY['status', 'diingatkan_pada', 'diubah_pada', 'diubah_oleh', 'versi'])
      ) THEN
        RAISE EXCEPTION 'Penawaran yang sudah terkirim tidak boleh diubah. Buat versi baru.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER versi_penawaran_jaga BEFORE UPDATE OR DELETE ON versi_penawaran
    FOR EACH ROW EXECUTE FUNCTION jaga_versi_penawaran()
  `.execute(db);

  // Baris anak (item, biaya, termin) hanya boleh berubah selama versinya masih DRAF.
  await sql`
    CREATE FUNCTION jaga_anak_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      versi_id UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.versi_penawaran_id ELSE NEW.versi_penawaran_id END;
    BEGIN
      IF TG_OP = 'UPDATE' AND OLD.versi_penawaran_id IS DISTINCT FROM NEW.versi_penawaran_id THEN
        RAISE EXCEPTION 'Baris % tidak boleh dipindah ke versi lain.', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
      END IF;
      IF EXISTS (SELECT 1 FROM versi_penawaran WHERE id = versi_id AND status <> 'DRAF') THEN
        RAISE EXCEPTION 'Penawaran yang sudah terkirim tidak boleh diubah. Buat versi baru.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END $$
  `.execute(db);
  for (const tabel of ["item_penawaran", "biaya_penawaran", "termin_penawaran"]) {
    await sql`
      CREATE TRIGGER ${sql.raw(`${tabel}_jaga`)} BEFORE INSERT OR UPDATE OR DELETE ON ${sql.table(tabel)}
      FOR EACH ROW EXECUTE FUNCTION jaga_anak_penawaran()
    `.execute(db);
  }

  // PNW-05: total termin 100% dan nominalnya sama dengan total, diperiksa saat transaksi selesai.
  await sql`
    CREATE FUNCTION periksa_termin_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      versi_id UUID;
      jumlah_bp BIGINT;
      jumlah_rp BIGINT;
      total BIGINT;
    BEGIN
      IF TG_TABLE_NAME = 'versi_penawaran' THEN
        versi_id := NEW.id;
      ELSIF TG_OP = 'DELETE' THEN
        versi_id := OLD.versi_penawaran_id;
      ELSE
        versi_id := NEW.versi_penawaran_id;
      END IF;
      SELECT COALESCE(sum(persen_bp), 0), COALESCE(sum(nominal_rp), 0) INTO jumlah_bp, jumlah_rp
      FROM termin_penawaran WHERE versi_penawaran_id = versi_id;
      SELECT total_rp INTO total FROM versi_penawaran WHERE id = versi_id;
      IF jumlah_bp <> 10000 OR jumlah_rp <> total THEN
        RAISE EXCEPTION 'Total termin harus 100%% dan sama dengan total penawaran.' USING ERRCODE = 'check_violation';
      END IF;
      RETURN NULL;
    END $$
  `.execute(db);
  await sql`
    CREATE CONSTRAINT TRIGGER termin_penawaran_total AFTER INSERT OR UPDATE OR DELETE ON termin_penawaran
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION periksa_termin_penawaran()
  `.execute(db);
  await sql`
    CREATE CONSTRAINT TRIGGER versi_penawaran_total_termin AFTER INSERT OR UPDATE OF total_rp ON versi_penawaran
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION periksa_termin_penawaran()
  `.execute(db);

  await sql`
    CREATE FUNCTION tolak_hapus_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Penawaran tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER penawaran_tolak_hapus BEFORE DELETE ON penawaran FOR EACH ROW EXECUTE FUNCTION tolak_hapus_penawaran()`.execute(db);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON penawaran, versi_penawaran FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE termin_penawaran`.execute(db);
  await sql`DROP TABLE biaya_penawaran`.execute(db);
  await sql`DROP TABLE item_penawaran`.execute(db);
  await sql`DROP TABLE versi_penawaran`.execute(db);
  await sql`DROP TABLE penawaran`.execute(db);
  await sql`DROP FUNCTION periksa_termin_penawaran()`.execute(db);
  await sql`DROP FUNCTION jaga_anak_penawaran()`.execute(db);
  await sql`DROP FUNCTION jaga_versi_penawaran()`.execute(db);
  await sql`DROP FUNCTION tolak_hapus_penawaran()`.execute(db);
}
