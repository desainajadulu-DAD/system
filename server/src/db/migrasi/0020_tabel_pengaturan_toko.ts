import { sql, type Kysely } from "kysely";

/**
 * Pengaturan toko online dan isi produk toko (TASK-134; `docs/toko-online.md` bagian 3 dan 4; keputusan N31).
 *
 * - `pengaturan_toko`: satu baris per bagian (identitas dan kontak, pengambilan, unggahan, pembayaran, checkout).
 *   Nilai berbentuk objek JSONB yang diperiksa server dengan skema kontrak `toko-pengaturan`; bagian yang belum
 *   pernah diubah tidak punya baris dan memakai keadaan awal "Belum diatur" dari server. Tidak ada uang di sini;
 *   rekening dan QRIS hanya data resmi yang diisi Owner, tanpa PIN, OTP, atau kredensial merchant.
 * - `riwayat_pengaturan_toko` (append-only, dad-postgres bagian 2): nilai sebelum dan sesudah, ringkasan tanpa
 *   nomor rekening utuh, alasan, pengubah, dan waktu. `nomor` memberi id riwayat `RPT-n` yang urut.
 * - `produk_toko`: isi produk di toko per produk katalog (satu banding satu, `RESTRICT`), cara jual, dan aturan
 *   bayar. Produk tanpa baris = belum diatur (tidak tampil, dijual lewat penawaran). DP dalam basis poin.
 * - `foto_produk_toko`, `opsi_produk_toko`, `pilihan_opsi_produk_toko`: isi yang diganti utuh setiap kali disimpan;
 *   perubahan tercatat di jejak audit (data sebelum dan sesudah). Harga tambahan pilihan rupiah bulat (`BIGINT`),
 *   `NULL` = belum diatur Owner. Pesanan nanti menyimpan salinan (snapshot), tidak merujuk baris ini.
 * - Selisih dari kolom standar: `riwayat_pengaturan_toko` tidak punya `diubah_*` dan `versi` karena tidak pernah
 *   berubah. Tabel isi yang diganti utuh tidak punya `diubah_*` dan `versi` karena barisnya tidak pernah diubah,
 *   hanya diganti bersama `produk_toko` yang versinya naik.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE pengaturan_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bagian TEXT NOT NULL
        CONSTRAINT pengaturan_toko_bagian_valid
        CHECK (bagian IN ('IDENTITAS_KONTAK', 'PENGAMBILAN', 'UNGGAHAN', 'PEMBAYARAN', 'CHECKOUT')),
      nilai JSONB NOT NULL CONSTRAINT pengaturan_toko_nilai_objek CHECK (jsonb_typeof(nilai) = 'object'),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pengaturan_toko_versi_positif CHECK (versi >= 1),
      CONSTRAINT pengaturan_toko_bagian_unik UNIQUE (bagian),
      CONSTRAINT pengaturan_toko_checkout_valid CHECK (
        bagian <> 'CHECKOUT'
        OR (nilai ->> 'mode' IN ('DEMO', 'PRODUKSI') AND jsonb_typeof(nilai -> 'dibuka') = 'boolean')
      )
    )
  `.execute(db);
  await sql`CREATE INDEX pengaturan_toko_dibuat_oleh_idx ON pengaturan_toko (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pengaturan_toko_diubah_oleh_idx ON pengaturan_toko (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE riwayat_pengaturan_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor BIGINT GENERATED ALWAYS AS IDENTITY,
      bagian TEXT NOT NULL
        CONSTRAINT riwayat_pengaturan_toko_bagian_valid
        CHECK (bagian IN ('IDENTITAS_KONTAK', 'PENGAMBILAN', 'UNGGAHAN', 'PEMBAYARAN', 'CHECKOUT')),
      nilai_sebelum JSONB CONSTRAINT riwayat_pengaturan_toko_sebelum_objek CHECK (jsonb_typeof(nilai_sebelum) = 'object'),
      nilai_sesudah JSONB NOT NULL CONSTRAINT riwayat_pengaturan_toko_sesudah_objek CHECK (jsonb_typeof(nilai_sesudah) = 'object'),
      ringkasan TEXT NOT NULL CONSTRAINT riwayat_pengaturan_toko_ringkasan_valid CHECK (char_length(ringkasan) BETWEEN 1 AND 1000),
      alasan TEXT NOT NULL
        CONSTRAINT riwayat_pengaturan_toko_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 3 AND 500),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT riwayat_pengaturan_toko_nomor_unik UNIQUE (nomor)
    )
  `.execute(db);
  await sql`CREATE INDEX riwayat_pengaturan_toko_dibuat_oleh_idx ON riwayat_pengaturan_toko (dibuat_oleh)`.execute(db);
  await sql`
    CREATE TRIGGER riwayat_pengaturan_toko_kunci
    BEFORE UPDATE OR DELETE ON riwayat_pengaturan_toko
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER riwayat_pengaturan_toko_tolak_kosongkan
    BEFORE TRUNCATE ON riwayat_pengaturan_toko
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);

  await sql`
    CREATE TABLE produk_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_id UUID NOT NULL REFERENCES produk (id) ON DELETE RESTRICT,
      tampil_di_toko BOOLEAN NOT NULL DEFAULT false,
      ringkasan TEXT CONSTRAINT produk_toko_ringkasan_valid CHECK (ringkasan = btrim(ringkasan) AND char_length(ringkasan) BETWEEN 1 AND 200),
      deskripsi TEXT CONSTRAINT produk_toko_deskripsi_valid CHECK (deskripsi = btrim(deskripsi) AND char_length(deskripsi) BETWEEN 1 AND 3000),
      kebutuhan_berkas TEXT
        CONSTRAINT produk_toko_kebutuhan_berkas_valid CHECK (kebutuhan_berkas = btrim(kebutuhan_berkas) AND char_length(kebutuhan_berkas) BETWEEN 1 AND 500),
      jenis_jual TEXT NOT NULL DEFAULT 'PENAWARAN' CONSTRAINT produk_toko_jenis_jual_valid CHECK (jenis_jual IN ('SIAP_BELI', 'PENAWARAN')),
      aturan_bayar TEXT CONSTRAINT produk_toko_aturan_bayar_valid CHECK (aturan_bayar IN ('PENUH', 'DP')),
      dp_bp INTEGER CONSTRAINT produk_toko_dp_bp_valid CHECK (dp_bp BETWEEN 1 AND 10000),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT produk_toko_versi_positif CHECK (versi >= 1),
      CONSTRAINT produk_toko_produk_unik UNIQUE (produk_id),
      CONSTRAINT produk_toko_dp_lengkap CHECK ((dp_bp IS NULL OR aturan_bayar = 'DP') AND (aturan_bayar IS DISTINCT FROM 'DP' OR dp_bp IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX produk_toko_dibuat_oleh_idx ON produk_toko (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX produk_toko_diubah_oleh_idx ON produk_toko (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE foto_produk_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_toko_id UUID NOT NULL REFERENCES produk_toko (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT foto_produk_toko_urutan_valid CHECK (urutan BETWEEN 1 AND 8),
      url TEXT NOT NULL CONSTRAINT foto_produk_toko_url_valid CHECK (url = btrim(url) AND char_length(url) BETWEEN 1 AND 500),
      alt TEXT NOT NULL CONSTRAINT foto_produk_toko_alt_valid CHECK (alt = btrim(alt) AND char_length(alt) BETWEEN 1 AND 150),
      izin TEXT NOT NULL CONSTRAINT foto_produk_toko_izin_valid CHECK (izin = btrim(izin) AND char_length(izin) BETWEEN 1 AND 300),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT foto_produk_toko_urutan_unik UNIQUE (produk_toko_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX foto_produk_toko_dibuat_oleh_idx ON foto_produk_toko (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE opsi_produk_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      produk_toko_id UUID NOT NULL REFERENCES produk_toko (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT opsi_produk_toko_urutan_valid CHECK (urutan BETWEEN 1 AND 10),
      kode TEXT NOT NULL CONSTRAINT opsi_produk_toko_kode_format CHECK (kode ~ '^[A-Z][A-Z0-9_]{0,29}$'),
      nama TEXT NOT NULL CONSTRAINT opsi_produk_toko_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 80),
      wajib BOOLEAN NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT opsi_produk_toko_kode_unik UNIQUE (produk_toko_id, kode),
      CONSTRAINT opsi_produk_toko_urutan_unik UNIQUE (produk_toko_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX opsi_produk_toko_dibuat_oleh_idx ON opsi_produk_toko (dibuat_oleh)`.execute(db);

  await sql`
    CREATE TABLE pilihan_opsi_produk_toko (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      opsi_id UUID NOT NULL REFERENCES opsi_produk_toko (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT pilihan_opsi_produk_toko_urutan_valid CHECK (urutan BETWEEN 1 AND 30),
      kode TEXT NOT NULL CONSTRAINT pilihan_opsi_produk_toko_kode_format CHECK (kode ~ '^[A-Z][A-Z0-9_]{0,29}$'),
      nama TEXT NOT NULL CONSTRAINT pilihan_opsi_produk_toko_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 80),
      tambahan_rp BIGINT CONSTRAINT pilihan_opsi_produk_toko_tambahan_valid CHECK (tambahan_rp >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT pilihan_opsi_produk_toko_kode_unik UNIQUE (opsi_id, kode),
      CONSTRAINT pilihan_opsi_produk_toko_urutan_unik UNIQUE (opsi_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX pilihan_opsi_produk_toko_dibuat_oleh_idx ON pilihan_opsi_produk_toko (dibuat_oleh)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE pilihan_opsi_produk_toko`.execute(db);
  await sql`DROP TABLE opsi_produk_toko`.execute(db);
  await sql`DROP TABLE foto_produk_toko`.execute(db);
  await sql`DROP TABLE produk_toko`.execute(db);
  await sql`DROP TABLE riwayat_pengaturan_toko`.execute(db);
  await sql`DROP TABLE pengaturan_toko`.execute(db);
}
