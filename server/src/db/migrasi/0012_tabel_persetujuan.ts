import { sql, type Kysely } from "kysely";

/**
 * Antrean persetujuan (TASK-016; F-016; APV-01, APV-02, R09, R02, R05).
 *
 * - `persetujuan`: satu permintaan beserta salinan saat diajukan (ringkasan, nominal, rujukan objek, nama dan
 *   peran pemohon, rincian, lampiran). Salinan tidak bisa diubah (pemicu); status hanya bisa berpindah sekali dari
 *   `MENUNGGU` ke `DISETUJUI` atau `DITOLAK`. Satu objek hanya punya satu permintaan `MENUNGGU` per jenis.
 * - `langkah_persetujuan`: langkah berurutan (misalnya Manager memeriksa lalu Owner menyetujui, workflow-tim
 *   bagian 6). Setiap langkah membawa salinan `pemohon_id` yang diikat ke permintaannya lewat foreign key komposit,
 *   sehingga `CHECK` bisa menolak langkah yang diputuskan pemohonnya sendiri (R09, dad-postgres bagian 4).
 *   Langkah yang sudah diputuskan tidak bisa diubah.
 * - Permintaan dan langkah tidak pernah dihapus (`DELETE` dan `TRUNCATE` ditolak), karena keputusan adalah
 *   catatan kontrol yang dirujuk transaksi lain.
 *
 * Selisih dari PRD R09 ("CHECK di persetujuan"): pemutus dicatat per langkah, jadi `CHECK` ada di
 * `langkah_persetujuan` dengan `pemohon_id` salinan dari `persetujuan`.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE persetujuan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT persetujuan_nomor_format CHECK (nomor ~ '^APV-[0-9]{4}-[0-9]{4,}$'),
      jenis TEXT NOT NULL CONSTRAINT persetujuan_jenis_valid CHECK (jenis IN (
        'DISKON', 'PERUBAHAN_HARGA', 'PERUBAHAN_ORDER', 'QC_TOLAK', 'PEMBATALAN_REFUND', 'VOID', 'PO',
        'PENYESUAIAN_STOK', 'BOM', 'PERUBAHAN_PEMBAYARAN', 'DATA_PEMASOK', 'WRITE_OFF'
      )),
      ringkasan TEXT NOT NULL
        CONSTRAINT persetujuan_ringkasan_valid CHECK (ringkasan = btrim(ringkasan) AND char_length(ringkasan) BETWEEN 1 AND 200),
      nominal_rp BIGINT CONSTRAINT persetujuan_nominal_tidak_negatif CHECK (nominal_rp >= 0),
      rujukan_jenis TEXT CONSTRAINT persetujuan_rujukan_jenis_format CHECK (rujukan_jenis ~ '^[A-Z][A-Z0-9_]{0,39}$'),
      rujukan_id UUID,
      rujukan_nomor TEXT
        CONSTRAINT persetujuan_rujukan_nomor_valid CHECK (rujukan_nomor = btrim(rujukan_nomor) AND char_length(rujukan_nomor) BETWEEN 1 AND 100),
      pemohon_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pemohon_nama TEXT NOT NULL CONSTRAINT persetujuan_pemohon_nama_valid CHECK (char_length(pemohon_nama) BETWEEN 1 AND 100),
      pemohon_peran TEXT NOT NULL CONSTRAINT persetujuan_pemohon_peran_valid CHECK (pemohon_peran IN (
        'OWNER', 'MANAGER', 'ADMIN', 'DESAINER', 'PERIKLANAN', 'KEPALA_PRODUKSI', 'PRODUKSI'
      )),
      status TEXT NOT NULL DEFAULT 'MENUNGGU'
        CONSTRAINT persetujuan_status_valid CHECK (status IN ('MENUNGGU', 'DISETUJUI', 'DITOLAK')),
      diputuskan_pada TIMESTAMPTZ,
      rincian JSONB NOT NULL DEFAULT '[]'::jsonb CONSTRAINT persetujuan_rincian_larik CHECK (jsonb_typeof(rincian) = 'array'),
      lampiran JSONB NOT NULL DEFAULT '[]'::jsonb CONSTRAINT persetujuan_lampiran_larik CHECK (jsonb_typeof(lampiran) = 'array'),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT persetujuan_versi_positif CHECK (versi >= 1),
      CONSTRAINT persetujuan_nomor_unik UNIQUE (nomor),
      CONSTRAINT persetujuan_id_pemohon_unik UNIQUE (id, pemohon_id),
      CONSTRAINT persetujuan_rujukan_lengkap CHECK (
        (rujukan_jenis IS NULL) = (rujukan_id IS NULL) AND (rujukan_id IS NULL) = (rujukan_nomor IS NULL)
      ),
      CONSTRAINT persetujuan_waktu_keputusan CHECK ((status = 'MENUNGGU') = (diputuskan_pada IS NULL))
    )
  `.execute(db);
  // Antrean Owner dan Manager: terbaru di atas. Admin: hanya permintaannya sendiri.
  await sql`CREATE INDEX persetujuan_diajukan_idx ON persetujuan (dibuat_pada DESC, nomor DESC)`.execute(db);
  await sql`CREATE INDEX persetujuan_pemohon_idx ON persetujuan (pemohon_id, dibuat_pada DESC)`.execute(db);
  // Pemanggil mencari persetujuan untuk objeknya (misalnya penawaran) sebelum lanjut.
  await sql`CREATE INDEX persetujuan_rujukan_idx ON persetujuan (rujukan_jenis, rujukan_id) WHERE rujukan_id IS NOT NULL`.execute(db);
  await sql`
    CREATE UNIQUE INDEX persetujuan_satu_menunggu_per_objek ON persetujuan (jenis, rujukan_jenis, rujukan_id)
    WHERE status = 'MENUNGGU' AND rujukan_id IS NOT NULL
  `.execute(db);
  await sql`CREATE INDEX persetujuan_dibuat_oleh_idx ON persetujuan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX persetujuan_diubah_oleh_idx ON persetujuan (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE langkah_persetujuan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      persetujuan_id UUID NOT NULL,
      pemohon_id UUID NOT NULL,
      urutan INTEGER NOT NULL CONSTRAINT langkah_persetujuan_urutan_valid CHECK (urutan BETWEEN 1 AND 10),
      peran_penyetuju TEXT NOT NULL
        CONSTRAINT langkah_persetujuan_peran_valid CHECK (peran_penyetuju IN ('MANAGER', 'OWNER')),
      tindakan TEXT NOT NULL CONSTRAINT langkah_persetujuan_tindakan_valid CHECK (tindakan IN ('PERIKSA', 'SETUJUI')),
      status TEXT NOT NULL DEFAULT 'MENUNGGU'
        CONSTRAINT langkah_persetujuan_status_valid CHECK (status IN ('MENUNGGU', 'SETUJU', 'TOLAK', 'DILEWATI')),
      diputuskan_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diputuskan_nama TEXT CONSTRAINT langkah_persetujuan_nama_valid CHECK (char_length(diputuskan_nama) BETWEEN 1 AND 100),
      diputuskan_pada TIMESTAMPTZ,
      alasan TEXT CONSTRAINT langkah_persetujuan_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 1 AND 500),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT langkah_persetujuan_versi_positif CHECK (versi >= 1),
      CONSTRAINT langkah_persetujuan_urutan_unik UNIQUE (persetujuan_id, urutan),
      CONSTRAINT langkah_persetujuan_persetujuan_fk FOREIGN KEY (persetujuan_id, pemohon_id)
        REFERENCES persetujuan (id, pemohon_id) ON DELETE RESTRICT,
      -- R09: pemohon tidak pernah memutuskan permintaannya sendiri, di langkah mana pun.
      CONSTRAINT langkah_persetujuan_pemohon_bukan_penyetuju CHECK (diputuskan_oleh IS NULL OR diputuskan_oleh <> pemohon_id),
      CONSTRAINT langkah_persetujuan_pemutus_lengkap CHECK (
        (status IN ('SETUJU', 'TOLAK')) = (diputuskan_oleh IS NOT NULL)
        AND (diputuskan_oleh IS NULL) = (diputuskan_nama IS NULL)
        AND (diputuskan_oleh IS NULL) = (diputuskan_pada IS NULL)
      ),
      CONSTRAINT langkah_persetujuan_tolak_beralasan CHECK (status <> 'TOLAK' OR alasan IS NOT NULL),
      CONSTRAINT langkah_persetujuan_alasan_hanya_diputuskan CHECK (alasan IS NULL OR status IN ('SETUJU', 'TOLAK'))
    )
  `.execute(db);
  await sql`CREATE INDEX langkah_persetujuan_persetujuan_pemohon_idx ON langkah_persetujuan (persetujuan_id, pemohon_id)`.execute(db);
  await sql`CREATE INDEX langkah_persetujuan_diputuskan_oleh_idx ON langkah_persetujuan (diputuskan_oleh)`.execute(db);
  await sql`CREATE INDEX langkah_persetujuan_dibuat_oleh_idx ON langkah_persetujuan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX langkah_persetujuan_diubah_oleh_idx ON langkah_persetujuan (diubah_oleh)`.execute(db);

  await sql`
    CREATE FUNCTION jaga_ubah_persetujuan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.status <> 'MENUNGGU' THEN
        RAISE EXCEPTION 'Permintaan persetujuan % sudah diputuskan dan tidak boleh diubah.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF ROW(NEW.id, NEW.nomor, NEW.jenis, NEW.ringkasan, NEW.nominal_rp, NEW.rujukan_jenis, NEW.rujukan_id,
             NEW.rujukan_nomor, NEW.pemohon_id, NEW.pemohon_nama, NEW.pemohon_peran, NEW.rincian, NEW.lampiran,
             NEW.dibuat_pada, NEW.dibuat_oleh)
         IS DISTINCT FROM
         ROW(OLD.id, OLD.nomor, OLD.jenis, OLD.ringkasan, OLD.nominal_rp, OLD.rujukan_jenis, OLD.rujukan_id,
             OLD.rujukan_nomor, OLD.pemohon_id, OLD.pemohon_nama, OLD.pemohon_peran, OLD.rincian, OLD.lampiran,
             OLD.dibuat_pada, OLD.dibuat_oleh) THEN
        RAISE EXCEPTION 'Salinan permintaan persetujuan % tidak boleh diubah. Ajukan permintaan baru.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER persetujuan_jaga_ubah
    BEFORE UPDATE ON persetujuan
    FOR EACH ROW EXECUTE FUNCTION jaga_ubah_persetujuan()
  `.execute(db);

  await sql`
    CREATE FUNCTION jaga_ubah_langkah_persetujuan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.status <> 'MENUNGGU' THEN
        RAISE EXCEPTION 'Langkah persetujuan yang sudah diputuskan atau dilewati tidak boleh diubah.'
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF ROW(NEW.id, NEW.persetujuan_id, NEW.pemohon_id, NEW.urutan, NEW.peran_penyetuju, NEW.tindakan,
             NEW.dibuat_pada, NEW.dibuat_oleh)
         IS DISTINCT FROM
         ROW(OLD.id, OLD.persetujuan_id, OLD.pemohon_id, OLD.urutan, OLD.peran_penyetuju, OLD.tindakan,
             OLD.dibuat_pada, OLD.dibuat_oleh) THEN
        RAISE EXCEPTION 'Susunan langkah persetujuan tidak boleh diubah.'
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER langkah_persetujuan_jaga_ubah
    BEFORE UPDATE ON langkah_persetujuan
    FOR EACH ROW EXECUTE FUNCTION jaga_ubah_langkah_persetujuan()
  `.execute(db);

  for (const tabel of ["persetujuan", "langkah_persetujuan"]) {
    await sql`
      CREATE TRIGGER ${sql.id(`${tabel}_tolak_hapus`)}
      BEFORE DELETE ON ${sql.table(tabel)}
      FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
    `.execute(db);
    await sql`
      CREATE TRIGGER ${sql.id(`${tabel}_tolak_kosongkan`)}
      BEFORE TRUNCATE ON ${sql.table(tabel)}
      FOR EACH STATEMENT EXECUTE FUNCTION tolak_ubah_hapus()
    `.execute(db);
  }
}

/** Untuk pengembangan dan CI saja. Di produksi persetujuan tidak pernah dibuang; koreksi lewat migrasi maju. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE langkah_persetujuan`.execute(db);
  await sql`DROP TABLE persetujuan`.execute(db);
  await sql`DROP FUNCTION jaga_ubah_langkah_persetujuan()`.execute(db);
  await sql`DROP FUNCTION jaga_ubah_persetujuan()`.execute(db);
}
