import { sql, type Kysely } from "kysely";

/**
 * Tabel pengaturan sistem dan riwayatnya (TASK-015; F-015; PGT-01, PGT-02, PGT-03, R18).
 *
 * - `pengaturan`: satu baris per kunci (definisi, jenis nilai, dan nilai awal dari keputusan Owner beserta
 *   tanggal berlakunya). Nilai awal, kunci, dan jenis tidak bisa diubah langsung (pemicu), agar nilai yang
 *   berlaku untuk transaksi lama tidak pernah berubah (PGT-02). Nilai kosong berarti belum diisi Owner (PGT-03).
 * - `riwayat_pengaturan` (append-only, skill dad-postgres bagian 2): setiap perubahan Owner menjadi satu baris
 *   berisi nilai lama, nilai baru, pengubah (`dibuat_oleh`), waktu, tanggal berlaku, dan alasan. Nilai yang
 *   berlaku pada suatu waktu dihitung dari baris ini, sehingga riwayat adalah satu sumber kebenaran.
 * - Perubahan untuk tanggal mendatang yang menggantikan jadwal sebelumnya tidak menghapus jadwal itu, tetapi
 *   menunjuknya lewat `membatalkan_id` (pola transaksi pembalik, bagian 3). Satu jadwal hanya bisa dibatalkan
 *   sekali, dan hanya oleh perubahan pada pengaturan yang sama (foreign key komposit).
 * - Nilai bertipe: angka di `*_angka` (BIGINT: basis poin, rupiah, hari, kali, meter) dan teks di `*_teks`.
 *   Fungsi `nilai_pengaturan_sah` memeriksa nilai terhadap jenisnya di kedua tabel; jenis riwayat diikat ke
 *   jenis pengaturannya lewat foreign key komposit `(pengaturan_id, jenis)`.
 * - Selisih dari kolom standar (dad-postgres bagian 1, kalah oleh bagian 2): `riwayat_pengaturan` tidak punya
 *   `diubah_pada`, `diubah_oleh`, dan `versi` karena barisnya tidak pernah berubah. `urutan` memberi urutan
 *   tulis yang pasti untuk perubahan pada tanggal berlaku yang sama.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE FUNCTION nilai_pengaturan_sah(jenis TEXT, angka BIGINT, teks TEXT) RETURNS BOOLEAN
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
      SELECT coalesce(
        CASE jenis
          WHEN 'teks' THEN angka IS NULL AND teks = btrim(teks) AND char_length(teks) BETWEEN 1 AND 1000
          WHEN 'persen_bp' THEN teks IS NULL AND angka BETWEEN 0 AND 10000
          WHEN 'meter' THEN teks IS NULL AND angka >= 1
          WHEN 'rupiah' THEN teks IS NULL AND angka >= 0
          WHEN 'hari' THEN teks IS NULL AND angka >= 0
          WHEN 'kali' THEN teks IS NULL AND angka >= 0
        END,
        false)
    $$
  `.execute(db);

  await sql`
    CREATE TABLE pengaturan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kunci TEXT NOT NULL CONSTRAINT pengaturan_kunci_format CHECK (kunci ~ '^[a-z][a-z0-9_]{0,63}$'),
      jenis TEXT NOT NULL
        CONSTRAINT pengaturan_jenis_valid CHECK (jenis IN ('persen_bp', 'rupiah', 'hari', 'kali', 'meter', 'teks')),
      label TEXT NOT NULL CONSTRAINT pengaturan_label_valid CHECK (label = btrim(label) AND char_length(label) BETWEEN 1 AND 100),
      kelompok TEXT NOT NULL
        CONSTRAINT pengaturan_kelompok_valid CHECK (kelompok IN ('Pembayaran', 'Persetujuan', 'Penawaran dan desain', 'Absensi')),
      keterangan TEXT NOT NULL
        CONSTRAINT pengaturan_keterangan_valid CHECK (keterangan = btrim(keterangan) AND char_length(keterangan) BETWEEN 1 AND 500),
      sumber TEXT NOT NULL
        CONSTRAINT pengaturan_sumber_valid CHECK (sumber = btrim(sumber) AND char_length(sumber) BETWEEN 1 AND 200),
      urutan INTEGER NOT NULL CONSTRAINT pengaturan_urutan_positif CHECK (urutan >= 1),
      nilai_awal_angka BIGINT,
      nilai_awal_teks TEXT,
      berlaku_sejak DATE,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pengaturan_versi_positif CHECK (versi >= 1),
      CONSTRAINT pengaturan_kunci_unik UNIQUE (kunci),
      CONSTRAINT pengaturan_urutan_unik UNIQUE (urutan),
      CONSTRAINT pengaturan_id_jenis_unik UNIQUE (id, jenis),
      CONSTRAINT pengaturan_nilai_awal_sesuai_jenis CHECK (
        (nilai_awal_angka IS NULL AND nilai_awal_teks IS NULL)
        OR nilai_pengaturan_sah(jenis, nilai_awal_angka, nilai_awal_teks)
      ),
      CONSTRAINT pengaturan_nilai_awal_bertanggal CHECK (
        (nilai_awal_angka IS NULL AND nilai_awal_teks IS NULL) = (berlaku_sejak IS NULL)
      )
    )
  `.execute(db);
  await sql`CREATE INDEX pengaturan_dibuat_oleh_idx ON pengaturan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pengaturan_diubah_oleh_idx ON pengaturan (diubah_oleh)`.execute(db);

  await sql`
    CREATE FUNCTION tolak_ubah_nilai_awal_pengaturan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.kunci IS DISTINCT FROM OLD.kunci
        OR NEW.jenis IS DISTINCT FROM OLD.jenis
        OR NEW.nilai_awal_angka IS DISTINCT FROM OLD.nilai_awal_angka
        OR NEW.nilai_awal_teks IS DISTINCT FROM OLD.nilai_awal_teks
        OR NEW.berlaku_sejak IS DISTINCT FROM OLD.berlaku_sejak THEN
        RAISE EXCEPTION 'Kunci, jenis, dan nilai awal pengaturan % tidak boleh diubah. Ubah nilai lewat riwayat pengaturan.', OLD.kunci
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pengaturan_tolak_ubah_nilai_awal
    BEFORE UPDATE ON pengaturan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_nilai_awal_pengaturan()
  `.execute(db);

  await sql`
    CREATE TABLE riwayat_pengaturan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      urutan BIGINT GENERATED ALWAYS AS IDENTITY,
      pengaturan_id UUID NOT NULL,
      jenis TEXT NOT NULL,
      nilai_lama_angka BIGINT,
      nilai_lama_teks TEXT,
      nilai_baru_angka BIGINT,
      nilai_baru_teks TEXT,
      berlaku_mulai DATE NOT NULL,
      alasan TEXT NOT NULL
        CONSTRAINT riwayat_pengaturan_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 1 AND 500),
      membatalkan_id UUID,
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT riwayat_pengaturan_urutan_unik UNIQUE (urutan),
      CONSTRAINT riwayat_pengaturan_id_pengaturan_unik UNIQUE (id, pengaturan_id),
      CONSTRAINT riwayat_pengaturan_pengaturan_fk FOREIGN KEY (pengaturan_id, jenis)
        REFERENCES pengaturan (id, jenis) ON DELETE RESTRICT,
      CONSTRAINT riwayat_pengaturan_membatalkan_fk FOREIGN KEY (membatalkan_id, pengaturan_id)
        REFERENCES riwayat_pengaturan (id, pengaturan_id) ON DELETE RESTRICT,
      CONSTRAINT riwayat_pengaturan_nilai_baru_sah CHECK (nilai_pengaturan_sah(jenis, nilai_baru_angka, nilai_baru_teks)),
      CONSTRAINT riwayat_pengaturan_nilai_lama_sah CHECK (
        (nilai_lama_angka IS NULL AND nilai_lama_teks IS NULL)
        OR nilai_pengaturan_sah(jenis, nilai_lama_angka, nilai_lama_teks)
      ),
      CONSTRAINT riwayat_pengaturan_tidak_berlaku_surut
        CHECK (berlaku_mulai >= (dibuat_pada AT TIME ZONE 'Asia/Jakarta')::date),
      CONSTRAINT riwayat_pengaturan_tidak_membatalkan_diri CHECK (membatalkan_id <> id)
    )
  `.execute(db);
  // Jalur baca utama: nilai yang berlaku per pengaturan pada suatu tanggal (PGT-02).
  await sql`CREATE INDEX riwayat_pengaturan_berlaku_idx ON riwayat_pengaturan (pengaturan_id, berlaku_mulai, urutan)`.execute(db);
  await sql`CREATE INDEX riwayat_pengaturan_dibuat_oleh_idx ON riwayat_pengaturan (dibuat_oleh)`.execute(db);
  // Satu jadwal hanya bisa dibatalkan sekali; indeks ini juga melayani foreign key `membatalkan_id`.
  await sql`
    CREATE UNIQUE INDEX riwayat_pengaturan_membatalkan_unik ON riwayat_pengaturan (membatalkan_id, pengaturan_id)
    WHERE membatalkan_id IS NOT NULL
  `.execute(db);

  await sql`
    CREATE TRIGGER riwayat_pengaturan_tolak_ubah_hapus
    BEFORE UPDATE OR DELETE ON riwayat_pengaturan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
  await sql`
    CREATE TRIGGER riwayat_pengaturan_tolak_kosongkan
    BEFORE TRUNCATE ON riwayat_pengaturan
    FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

/** Untuk pengembangan dan CI saja. Di produksi riwayat tidak pernah dibuang; koreksi lewat migrasi maju. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE riwayat_pengaturan`.execute(db);
  await sql`DROP TABLE pengaturan`.execute(db);
  await sql`DROP FUNCTION tolak_ubah_nilai_awal_pengaturan()`.execute(db);
  await sql`DROP FUNCTION nilai_pengaturan_sah(TEXT, BIGINT, TEXT)`.execute(db);
}
