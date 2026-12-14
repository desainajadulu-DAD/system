import { sql, type Kysely } from "kysely";

/**
 * Inquiry (brief pelanggan) dan survei lokasi (TASK-030; F-030; PSN-10, PNW-01).
 *
 * - `inquiry`: brief sebelum penawaran. Nomor `INQ-2026-0001` dari `penghitung_dokumen` (bukan SEQUENCE).
 *   Jalur disimpan sebagai dua kolom boolean agar tidak ada jalur ganda dan minimal satu jalur. Inquiry tidak
 *   dihapus; yang tidak jadi dibatalkan (`DIBATALKAN`). Kolom penawaran ditambahkan TASK-031 bersama tabelnya.
 * - `item_inquiry`: butir kebutuhan. Produk katalog menyimpan salinan kode produk dan varian (snapshot) selain
 *   rujukan ke varian. Selama inquiry belum ditawarkan, item diganti seluruhnya saat diubah.
 * - `survei_lokasi`: paling banyak satu per inquiry, hanya untuk Jalur Proyek (diperiksa server). Status
 *   `TERJADWAL` (belum ada petugas), `DITUGASKAN`, `SELESAI` (hasil ukur tercatat). Foto survei menyusul
 *   penyimpanan berkas TASK-050. Titik lokasi hanya ada bila tautan Google Maps memuatnya.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE inquiry (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT inquiry_nomor_format CHECK (nomor ~ '^INQ-[0-9]{4}-[0-9]{4,}$'),
      pelanggan_id UUID NOT NULL REFERENCES pelanggan (id) ON DELETE RESTRICT,
      kanal TEXT NOT NULL CONSTRAINT inquiry_kanal_valid CHECK (
        kanal IN ('DATANG_LANGSUNG', 'WA', 'GMAPS', 'IG', 'TT', 'FB', 'YT', 'SITUS', 'TOKOPEDIA', 'REKOMENDASI', 'LAINNYA')
      ),
      jalur_cetak BOOLEAN NOT NULL,
      jalur_proyek BOOLEAN NOT NULL,
      kebutuhan TEXT NOT NULL
        CONSTRAINT inquiry_kebutuhan_valid CHECK (kebutuhan = btrim(kebutuhan) AND char_length(kebutuhan) BETWEEN 10 AND 2000),
      tenggat DATE,
      status TEXT NOT NULL DEFAULT 'INQUIRY' CONSTRAINT inquiry_status_valid CHECK (status IN ('INQUIRY', 'DITAWARKAN', 'DIBATALKAN')),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT inquiry_versi_positif CHECK (versi >= 1),
      CONSTRAINT inquiry_nomor_unik UNIQUE (nomor),
      CONSTRAINT inquiry_jalur_ada CHECK (jalur_cetak OR jalur_proyek)
    )
  `.execute(db);
  await sql`CREATE INDEX inquiry_pelanggan_idx ON inquiry (pelanggan_id, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX inquiry_status_idx ON inquiry (status, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX inquiry_dibuat_oleh_idx ON inquiry (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX inquiry_diubah_oleh_idx ON inquiry (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE item_inquiry (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES inquiry (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT item_inquiry_urutan_valid CHECK (urutan BETWEEN 1 AND 50),
      jalur TEXT NOT NULL CONSTRAINT item_inquiry_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      varian_produk_id UUID REFERENCES varian_produk (id) ON DELETE RESTRICT,
      kode_produk TEXT CONSTRAINT item_inquiry_kode_produk_format CHECK (kode_produk ~ '^[PW][0-9]{2}$'),
      kode_varian TEXT CONSTRAINT item_inquiry_kode_varian_format CHECK (kode_varian ~ '^[PW][0-9]{2}-V[1-9][0-9]*$'),
      deskripsi TEXT NOT NULL
        CONSTRAINT item_inquiry_deskripsi_valid CHECK (deskripsi = btrim(deskripsi) AND char_length(deskripsi) BETWEEN 2 AND 300),
      lebar_cm INTEGER CONSTRAINT item_inquiry_lebar_valid CHECK (lebar_cm BETWEEN 1 AND 100000),
      tinggi_cm INTEGER CONSTRAINT item_inquiry_tinggi_valid CHECK (tinggi_cm BETWEEN 1 AND 100000),
      jumlah INTEGER NOT NULL CONSTRAINT item_inquiry_jumlah_valid CHECK (jumlah BETWEEN 1 AND 100000),
      satuan TEXT NOT NULL CONSTRAINT item_inquiry_satuan_valid CHECK (satuan = btrim(satuan) AND char_length(satuan) BETWEEN 1 AND 30),
      catatan TEXT CONSTRAINT item_inquiry_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT item_inquiry_urutan_unik UNIQUE (inquiry_id, urutan),
      CONSTRAINT item_inquiry_katalog_lengkap CHECK (
        (varian_produk_id IS NULL AND kode_produk IS NULL AND kode_varian IS NULL)
        OR (varian_produk_id IS NOT NULL AND kode_produk IS NOT NULL AND kode_varian IS NOT NULL)
      ),
      CONSTRAINT item_inquiry_ukuran_lengkap CHECK ((lebar_cm IS NULL) = (tinggi_cm IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX item_inquiry_varian_idx ON item_inquiry (varian_produk_id)`.execute(db);
  await sql`CREATE INDEX item_inquiry_dibuat_oleh_idx ON item_inquiry (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE survei_lokasi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES inquiry (id) ON DELETE RESTRICT,
      alamat TEXT NOT NULL CONSTRAINT survei_lokasi_alamat_valid CHECK (alamat = btrim(alamat) AND char_length(alamat) BETWEEN 5 AND 300),
      tautan_maps TEXT CONSTRAINT survei_lokasi_tautan_valid CHECK (char_length(tautan_maps) BETWEEN 1 AND 500),
      lintang NUMERIC(8, 6) CONSTRAINT survei_lokasi_lintang_valid CHECK (lintang BETWEEN -90 AND 90),
      bujur NUMERIC(9, 6) CONSTRAINT survei_lokasi_bujur_valid CHECK (bujur BETWEEN -180 AND 180),
      jadwal TIMESTAMPTZ NOT NULL,
      catatan TEXT CONSTRAINT survei_lokasi_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      status TEXT NOT NULL DEFAULT 'TERJADWAL'
        CONSTRAINT survei_lokasi_status_valid CHECK (status IN ('TERJADWAL', 'DITUGASKAN', 'SELESAI')),
      petugas_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ditugaskan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ditugaskan_pada TIMESTAMPTZ,
      hasil_ukur TEXT CONSTRAINT survei_lokasi_hasil_valid CHECK (hasil_ukur = btrim(hasil_ukur) AND char_length(hasil_ukur) BETWEEN 1 AND 2000),
      selesai_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT survei_lokasi_versi_positif CHECK (versi >= 1),
      CONSTRAINT survei_lokasi_satu_per_inquiry UNIQUE (inquiry_id),
      CONSTRAINT survei_lokasi_titik_lengkap CHECK ((lintang IS NULL) = (bujur IS NULL)),
      CONSTRAINT survei_lokasi_titik_bertautan CHECK (lintang IS NULL OR tautan_maps IS NOT NULL),
      CONSTRAINT survei_lokasi_penugasan_lengkap CHECK (
        (petugas_id IS NULL AND ditugaskan_oleh IS NULL AND ditugaskan_pada IS NULL)
        OR (petugas_id IS NOT NULL AND ditugaskan_oleh IS NOT NULL AND ditugaskan_pada IS NOT NULL)
      ),
      CONSTRAINT survei_lokasi_status_sesuai CHECK ((status = 'TERJADWAL') = (petugas_id IS NULL)),
      CONSTRAINT survei_lokasi_selesai_lengkap CHECK (
        (status = 'SELESAI') = (selesai_pada IS NOT NULL) AND (selesai_pada IS NULL OR hasil_ukur IS NOT NULL)
      )
    )
  `.execute(db);
  await sql`CREATE INDEX survei_lokasi_petugas_idx ON survei_lokasi (petugas_id, jadwal) WHERE petugas_id IS NOT NULL`.execute(db);
  await sql`CREATE INDEX survei_lokasi_ditugaskan_oleh_idx ON survei_lokasi (ditugaskan_oleh)`.execute(db);
  await sql`CREATE INDEX survei_lokasi_dibuat_oleh_idx ON survei_lokasi (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX survei_lokasi_diubah_oleh_idx ON survei_lokasi (diubah_oleh)`.execute(db);

  // Inquiry tidak pernah dihapus (dibatalkan saja); role aplikasi tidak diberi hak DELETE. Item dan survei boleh
  // diganti selama inquiry belum ditawarkan, jadi keduanya tetap bisa dihapus oleh server.
  await sql`
    CREATE FUNCTION tolak_hapus_inquiry() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Inquiry tidak boleh dihapus. Batalkan inquiry bila tidak jadi.' USING ERRCODE = 'restrict_violation';
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER inquiry_tolak_hapus BEFORE DELETE ON inquiry FOR EACH ROW EXECUTE FUNCTION tolak_hapus_inquiry()`.execute(db);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON inquiry FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE survei_lokasi`.execute(db);
  await sql`DROP TABLE item_inquiry`.execute(db);
  await sql`DROP TABLE inquiry`.execute(db);
  await sql`DROP FUNCTION tolak_hapus_inquiry()`.execute(db);
}
