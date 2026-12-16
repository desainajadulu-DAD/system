import { sql, type Kysely } from "kysely";

/**
 * Serah terima, pengiriman, dan instalasi di server (TASK-054; F-054; SRT-01 sampai SRT-05; keputusan N66 dan N74).
 *
 * - `serah_terima`: satu per pekerjaan, dibuat saat pekerjaan lulus QC (menunggu pelunasan atau siap diserahkan).
 *   Status `MENUNGGU`, `SEBAGIAN`, `SELESAI` mengikuti jumlah yang sudah diserahkan (SRT-04).
 * - `penyerahan`: satu baris setiap kali barang diserahkan (cara, resi, kondisi, penerima, tanda tangan); append-only.
 * - `item_serah_terima`: jumlah per item pesanan pada satu penyerahan; append-only, total tidak boleh melebihi jumlah
 *   pesanan (dijaga pemicu, selain diperiksa server).
 * - `foto_serah_terima`: foto barang, sebelum, dan sesudah instalasi (isinya di `berkas`, jenis `FOTO_SERAH_TERIMA`).
 *   Hanya kolom `penyerahan_id` yang boleh diisi sekali saat foto dipakai penyerahan.
 * - `log_instalasi`: salinan lokasi dan jadwal saat instalasi Jalur Proyek dicatat (SRT-03); append-only.
 * - `garansi`: mulai hari serah terima bila penawaran mencantumkan garansi; teks ketentuan disalin dari penawaran.
 *   Tanggal berakhir kosong selama lama garansi per produk belum diatur Owner; append-only.
 * - Tanda tangan pelanggan disimpan sebagai gambar PNG di `berkas` jenis `TANDA_TANGAN`.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid
      CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK', 'DRAF_DESAIN', 'FOTO_QC', 'FOTO_SERAH_TERIMA', 'TANDA_TANGAN'))
  `.execute(db);

  await sql`
    CREATE TABLE serah_terima (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      pekerjaan_id UUID NOT NULL REFERENCES pekerjaan (id) ON DELETE RESTRICT CONSTRAINT serah_terima_satu_per_pekerjaan UNIQUE,
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      jalur TEXT NOT NULL CONSTRAINT serah_terima_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      status TEXT NOT NULL DEFAULT 'MENUNGGU' CONSTRAINT serah_terima_status_valid CHECK (status IN ('MENUNGGU', 'SEBAGIAN', 'SELESAI')),
      penanggung_jawab_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      jadwal_instalasi TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT serah_terima_versi_positif CHECK (versi >= 1),
      CONSTRAINT serah_terima_jadwal_proyek CHECK (jalur = 'PROYEK' OR jadwal_instalasi IS NULL)
    )
  `.execute(db);
  await sql`CREATE INDEX serah_terima_pesanan_idx ON serah_terima (pesanan_id)`.execute(db);
  await sql`CREATE INDEX serah_terima_spk_idx ON serah_terima (spk_id)`.execute(db);
  await sql`CREATE INDEX serah_terima_pj_idx ON serah_terima (penanggung_jawab_id)`.execute(db);
  await sql`CREATE INDEX serah_terima_dibuat_oleh_idx ON serah_terima (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX serah_terima_diubah_oleh_idx ON serah_terima (diubah_oleh)`.execute(db);
  await sql`CREATE INDEX serah_terima_antrean_idx ON serah_terima (jalur, status) WHERE status <> 'SELESAI'`.execute(db);
  await sql`
    CREATE FUNCTION serah_terima_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Serah terima tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.pesanan_id IS DISTINCT FROM OLD.pesanan_id OR NEW.pekerjaan_id IS DISTINCT FROM OLD.pekerjaan_id
         OR NEW.spk_id IS DISTINCT FROM OLD.spk_id OR NEW.jalur IS DISTINCT FROM OLD.jalur THEN
        RAISE EXCEPTION 'Rujukan serah terima tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'SELESAI' THEN
        RAISE EXCEPTION 'Serah terima yang sudah selesai tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'SEBAGIAN' AND NEW.status = 'MENUNGGU' THEN
        RAISE EXCEPTION 'Status serah terima tidak boleh mundur.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER serah_terima_jaga BEFORE UPDATE OR DELETE ON serah_terima
    FOR EACH ROW EXECUTE FUNCTION serah_terima_jaga()
  `.execute(db);

  await sql`
    CREATE TABLE penyerahan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      serah_terima_id UUID NOT NULL REFERENCES serah_terima (id) ON DELETE RESTRICT,
      cara TEXT NOT NULL CONSTRAINT penyerahan_cara_valid CHECK (cara IN ('AMBIL_DI_TOKO', 'EKSPEDISI', 'INSTALASI')),
      nomor_resi TEXT CONSTRAINT penyerahan_resi_valid CHECK (nomor_resi = btrim(nomor_resi) AND char_length(nomor_resi) BETWEEN 3 AND 60),
      kurir TEXT CONSTRAINT penyerahan_kurir_valid CHECK (kurir = btrim(kurir) AND char_length(kurir) BETWEEN 2 AND 60),
      kondisi TEXT NOT NULL CONSTRAINT penyerahan_kondisi_valid CHECK (kondisi IN ('BAIK', 'ADA_CATATAN')),
      catatan_kondisi TEXT
        CONSTRAINT penyerahan_catatan_valid CHECK (catatan_kondisi = btrim(catatan_kondisi) AND char_length(catatan_kondisi) BETWEEN 5 AND 500),
      nama_penerima TEXT NOT NULL
        CONSTRAINT penyerahan_penerima_valid CHECK (nama_penerima = btrim(nama_penerima) AND char_length(nama_penerima) BETWEEN 2 AND 100),
      tanda_tangan_berkas_id UUID NOT NULL REFERENCES berkas (id) ON DELETE RESTRICT CONSTRAINT penyerahan_tanda_tangan_unik UNIQUE,
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT penyerahan_resi_ekspedisi CHECK ((cara = 'EKSPEDISI') = (nomor_resi IS NOT NULL)),
      CONSTRAINT penyerahan_kurir_ekspedisi CHECK (cara = 'EKSPEDISI' OR kurir IS NULL),
      CONSTRAINT penyerahan_catatan_sesuai CHECK ((kondisi = 'ADA_CATATAN') = (catatan_kondisi IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX penyerahan_serah_terima_idx ON penyerahan (serah_terima_id, pada)`.execute(db);
  await sql`CREATE INDEX penyerahan_oleh_idx ON penyerahan (oleh)`.execute(db);
  await sql`CREATE TRIGGER penyerahan_kunci BEFORE UPDATE OR DELETE ON penyerahan FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);

  await sql`
    CREATE TABLE item_serah_terima (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      penyerahan_id UUID NOT NULL REFERENCES penyerahan (id) ON DELETE RESTRICT,
      item_pesanan_id UUID NOT NULL REFERENCES item_pesanan (id) ON DELETE RESTRICT,
      jumlah INTEGER NOT NULL CONSTRAINT item_serah_terima_jumlah_positif CHECK (jumlah >= 1),
      CONSTRAINT item_serah_terima_unik UNIQUE (penyerahan_id, item_pesanan_id)
    )
  `.execute(db);
  await sql`CREATE INDEX item_serah_terima_item_idx ON item_serah_terima (item_pesanan_id)`.execute(db);
  await sql`CREATE TRIGGER item_serah_terima_kunci BEFORE UPDATE OR DELETE ON item_serah_terima FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);
  // Total yang diserahkan per item tidak boleh melebihi jumlah pesanan, walau server lupa memeriksa.
  await sql`
    CREATE FUNCTION item_serah_terima_batas() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE
      dipesan INTEGER;
      sudah INTEGER;
    BEGIN
      SELECT jumlah INTO dipesan FROM item_pesanan WHERE id = NEW.item_pesanan_id FOR SHARE;
      SELECT coalesce(sum(jumlah), 0) INTO sudah FROM item_serah_terima WHERE item_pesanan_id = NEW.item_pesanan_id;
      IF sudah + NEW.jumlah > dipesan THEN
        RAISE EXCEPTION 'Jumlah diserahkan melebihi jumlah pesanan.' USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER item_serah_terima_batas BEFORE INSERT ON item_serah_terima
    FOR EACH ROW EXECUTE FUNCTION item_serah_terima_batas()
  `.execute(db);

  await sql`
    CREATE TABLE foto_serah_terima (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      serah_terima_id UUID NOT NULL REFERENCES serah_terima (id) ON DELETE RESTRICT,
      berkas_id UUID NOT NULL REFERENCES berkas (id) ON DELETE RESTRICT CONSTRAINT foto_serah_terima_berkas_unik UNIQUE,
      jenis TEXT NOT NULL CONSTRAINT foto_serah_terima_jenis_valid CHECK (jenis IN ('BARANG', 'SEBELUM', 'SESUDAH')),
      penyerahan_id UUID REFERENCES penyerahan (id) ON DELETE RESTRICT,
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX foto_serah_terima_st_idx ON foto_serah_terima (serah_terima_id, pada)`.execute(db);
  await sql`CREATE INDEX foto_serah_terima_penyerahan_idx ON foto_serah_terima (penyerahan_id)`.execute(db);
  await sql`CREATE INDEX foto_serah_terima_oleh_idx ON foto_serah_terima (oleh)`.execute(db);
  await sql`
    CREATE FUNCTION foto_serah_terima_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Foto serah terima tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.penyerahan_id IS NOT NULL OR NEW.penyerahan_id IS NULL
         OR (to_jsonb(NEW) - 'penyerahan_id') IS DISTINCT FROM (to_jsonb(OLD) - 'penyerahan_id') THEN
        RAISE EXCEPTION 'Foto serah terima hanya boleh dikaitkan sekali ke penyerahan.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER foto_serah_terima_jaga BEFORE UPDATE OR DELETE ON foto_serah_terima
    FOR EACH ROW EXECUTE FUNCTION foto_serah_terima_jaga()
  `.execute(db);

  await sql`
    CREATE TABLE log_instalasi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      penyerahan_id UUID NOT NULL REFERENCES penyerahan (id) ON DELETE RESTRICT CONSTRAINT log_instalasi_satu_per_penyerahan UNIQUE,
      alamat TEXT CONSTRAINT log_instalasi_alamat_valid CHECK (char_length(alamat) BETWEEN 1 AND 500),
      lintang NUMERIC(9, 6) CONSTRAINT log_instalasi_lintang_valid CHECK (lintang BETWEEN -90 AND 90),
      bujur NUMERIC(9, 6) CONSTRAINT log_instalasi_bujur_valid CHECK (bujur BETWEEN -180 AND 180),
      jadwal TIMESTAMPTZ,
      jumlah_foto_sebelum INTEGER NOT NULL CONSTRAINT log_instalasi_foto_sebelum_valid CHECK (jumlah_foto_sebelum >= 0),
      jumlah_foto_sesudah INTEGER NOT NULL CONSTRAINT log_instalasi_foto_sesudah_wajib CHECK (jumlah_foto_sesudah >= 1),
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT log_instalasi_titik_lengkap CHECK ((lintang IS NULL) = (bujur IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX log_instalasi_oleh_idx ON log_instalasi (oleh)`.execute(db);
  await sql`CREATE TRIGGER log_instalasi_kunci BEFORE UPDATE OR DELETE ON log_instalasi FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);

  await sql`
    CREATE TABLE garansi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      penyerahan_id UUID NOT NULL REFERENCES penyerahan (id) ON DELETE RESTRICT CONSTRAINT garansi_satu_per_penyerahan UNIQUE,
      -- Salinan teks garansi penawaran saat serah terima; tidak berubah walau penawaran berubah.
      ketentuan TEXT NOT NULL CONSTRAINT garansi_ketentuan_valid CHECK (char_length(ketentuan) BETWEEN 1 AND 500),
      mulai DATE NOT NULL,
      -- Kosong selama lama garansi per produk belum diatur Owner (N74); tidak dihitung dari angka karangan.
      berakhir DATE,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT garansi_rentang_valid CHECK (berakhir IS NULL OR berakhir >= mulai)
    )
  `.execute(db);
  await sql`CREATE INDEX garansi_pesanan_idx ON garansi (pesanan_id)`.execute(db);
  await sql`CREATE TRIGGER garansi_kunci BEFORE UPDATE OR DELETE ON garansi FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);

  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON serah_terima, penyerahan, item_serah_terima, foto_serah_terima, log_instalasi, garansi FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);

  // Pekerjaan yang sudah lulus QC sebelum migrasi ini tetap mendapat serah terima. Penanggung jawab mengikuti SRT-05:
  // akun Admin aktif tertua untuk Jalur Cetak, Kepala produksi untuk Jalur Proyek, selain itu pembuat SPK.
  await sql`
    INSERT INTO serah_terima (pesanan_id, pekerjaan_id, spk_id, jalur, penanggung_jawab_id, dibuat_oleh)
    SELECT k.pesanan_id, k.id, s.id, k.jalur,
      coalesce((
        SELECT g.id FROM pengguna g
        JOIN peran_pengguna pp ON pp.pengguna_id = g.id
        JOIN peran r ON r.id = pp.peran_id
        WHERE r.kode = CASE k.jalur WHEN 'CETAK' THEN 'ADMIN' ELSE 'KEPALA_PRODUKSI' END AND g.status = 'AKTIF'
        ORDER BY g.dibuat_pada LIMIT 1
      ), s.dibuat_oleh),
      s.dibuat_oleh
    FROM pekerjaan k
    JOIN spk s ON s.pekerjaan_id = k.id
    WHERE k.status IN ('MENUNGGU_PELUNASAN', 'SIAP_DISERAHKAN')
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE garansi`.execute(db);
  await sql`DROP TABLE log_instalasi`.execute(db);
  await sql`DROP TABLE foto_serah_terima`.execute(db);
  await sql`DROP FUNCTION foto_serah_terima_jaga()`.execute(db);
  await sql`DROP TABLE item_serah_terima`.execute(db);
  await sql`DROP FUNCTION item_serah_terima_batas()`.execute(db);
  await sql`DROP TABLE penyerahan`.execute(db);
  await sql`DROP TABLE serah_terima`.execute(db);
  await sql`DROP FUNCTION serah_terima_jaga()`.execute(db);
  // Foto dan tanda tangan sudah tidak punya pemilik; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE berkas DISABLE TRIGGER berkas_kunci`.execute(db);
  await sql`DELETE FROM berkas WHERE jenis IN ('FOTO_SERAH_TERIMA', 'TANDA_TANGAN')`.execute(db);
  await sql`ALTER TABLE berkas ENABLE TRIGGER berkas_kunci`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK', 'DRAF_DESAIN', 'FOTO_QC'))
  `.execute(db);
}
