import { sql, type Kysely } from "kysely";

/**
 * QC (quality control, pemeriksaan mutu) di server (TASK-053; F-053; QC-01 sampai QC-05; keputusan N72).
 *
 * - `templat_qc` dan `butir_templat_qc`: checklist per jalur, opsional per produk (QC-01). Data awal dua templat bawaan
 *   dengan kelompok SOP bagian 10; namanya label saja, tanpa angka toleransi (menunggu Owner bila perlu).
 * - `pemeriksaan_qc`: satu per pekerjaan, dibuat saat pekerjaan masuk QC. `putaran` naik setiap kali pekerjaan kembali
 *   dari perbaikan. Status `MENUNGGU`, `PERBAIKAN`, `MENUNGGU_KEPUTUSAN` (hasil tolak menunggu Manager), `LULUS`.
 * - `butir_qc`: salinan butir templat dan acuannya saat pemeriksaan dibuat (tidak berubah walau templat berubah).
 * - `hasil_qc`: satu baris per putaran yang diputuskan, append-only.
 * - `foto_qc`: foto bukti per putaran (isinya di `berkas`, jenis baru `FOTO_QC`), append-only.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK', 'DRAF_DESAIN', 'FOTO_QC'))
  `.execute(db);

  await sql`
    CREATE TABLE templat_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nama TEXT NOT NULL CONSTRAINT templat_qc_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      jalur TEXT NOT NULL CONSTRAINT templat_qc_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      -- Kosong berarti templat bawaan jalur; terisi berarti khusus satu produk katalog.
      produk_id UUID REFERENCES produk (id) ON DELETE RESTRICT,
      aktif BOOLEAN NOT NULL DEFAULT TRUE,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT templat_qc_versi_positif CHECK (versi >= 1)
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX templat_qc_satu_bawaan_aktif ON templat_qc (jalur) WHERE produk_id IS NULL AND aktif`.execute(db);
  await sql`CREATE UNIQUE INDEX templat_qc_satu_produk_aktif ON templat_qc (produk_id) WHERE produk_id IS NOT NULL AND aktif`.execute(db);

  await sql`
    CREATE TABLE butir_templat_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      templat_id UUID NOT NULL REFERENCES templat_qc (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT butir_templat_qc_urutan_valid CHECK (urutan BETWEEN 1 AND 100),
      kelompok TEXT NOT NULL CONSTRAINT butir_templat_qc_kelompok_valid
        CHECK (kelompok IN ('UKURAN', 'BAHAN', 'WARNA', 'FINISHING', 'KONSTRUKSI', 'FUNGSI', 'JUMLAH', 'KEBERSIHAN_KEMASAN')),
      nama TEXT NOT NULL CONSTRAINT butir_templat_qc_nama_valid CHECK (nama = btrim(nama) AND char_length(nama) BETWEEN 1 AND 100),
      -- Acuan tetap bila tidak ada di spesifikasi SPK; kosong berarti acuan diambil dari salinan spesifikasi SPK.
      acuan TEXT CONSTRAINT butir_templat_qc_acuan_valid CHECK (acuan = btrim(acuan) AND char_length(acuan) BETWEEN 1 AND 300),
      CONSTRAINT butir_templat_qc_urutan_unik UNIQUE (templat_id, urutan)
    )
  `.execute(db);

  await isiDataAwalTemplatQc(db);

  await sql`
    CREATE TABLE pemeriksaan_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      pekerjaan_id UUID NOT NULL REFERENCES pekerjaan (id) ON DELETE RESTRICT CONSTRAINT pemeriksaan_qc_satu_per_pekerjaan UNIQUE,
      spk_id UUID NOT NULL REFERENCES spk (id) ON DELETE RESTRICT,
      templat_id UUID NOT NULL REFERENCES templat_qc (id) ON DELETE RESTRICT,
      jalur TEXT NOT NULL CONSTRAINT pemeriksaan_qc_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      status TEXT NOT NULL DEFAULT 'MENUNGGU' CONSTRAINT pemeriksaan_qc_status_valid
        CHECK (status IN ('MENUNGGU', 'PERBAIKAN', 'MENUNGGU_KEPUTUSAN', 'LULUS')),
      putaran INTEGER NOT NULL DEFAULT 1 CONSTRAINT pemeriksaan_qc_putaran_valid CHECK (putaran >= 1),
      foto_wajib BOOLEAN NOT NULL,
      pemeriksa_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pemeriksaan_qc_versi_positif CHECK (versi >= 1),
      CONSTRAINT pemeriksaan_qc_foto_proyek CHECK (jalur = 'CETAK' OR foto_wajib)
    )
  `.execute(db);
  await sql`CREATE INDEX pemeriksaan_qc_pesanan_idx ON pemeriksaan_qc (pesanan_id)`.execute(db);
  await sql`CREATE INDEX pemeriksaan_qc_spk_idx ON pemeriksaan_qc (spk_id)`.execute(db);
  await sql`CREATE INDEX pemeriksaan_qc_templat_idx ON pemeriksaan_qc (templat_id)`.execute(db);
  await sql`CREATE INDEX pemeriksaan_qc_pemeriksa_idx ON pemeriksaan_qc (pemeriksa_id)`.execute(db);
  await sql`CREATE INDEX pemeriksaan_qc_antrean_idx ON pemeriksaan_qc (status, jalur) WHERE status <> 'LULUS'`.execute(db);
  await sql`
    CREATE FUNCTION pemeriksaan_qc_jaga() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pemeriksaan QC tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.pesanan_id IS DISTINCT FROM OLD.pesanan_id OR NEW.pekerjaan_id IS DISTINCT FROM OLD.pekerjaan_id
         OR NEW.spk_id IS DISTINCT FROM OLD.spk_id OR NEW.templat_id IS DISTINCT FROM OLD.templat_id
         OR NEW.jalur IS DISTINCT FROM OLD.jalur OR NEW.foto_wajib IS DISTINCT FROM OLD.foto_wajib THEN
        RAISE EXCEPTION 'Rujukan pemeriksaan QC tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.putaran < OLD.putaran THEN
        RAISE EXCEPTION 'Putaran QC tidak boleh mundur.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'LULUS' THEN
        RAISE EXCEPTION 'QC yang sudah lulus tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pemeriksaan_qc_jaga BEFORE UPDATE OR DELETE ON pemeriksaan_qc
    FOR EACH ROW EXECUTE FUNCTION pemeriksaan_qc_jaga()
  `.execute(db);

  await sql`
    CREATE TABLE butir_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      qc_id UUID NOT NULL REFERENCES pemeriksaan_qc (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT butir_qc_urutan_valid CHECK (urutan BETWEEN 1 AND 100),
      kelompok TEXT NOT NULL CONSTRAINT butir_qc_kelompok_valid
        CHECK (kelompok IN ('UKURAN', 'BAHAN', 'WARNA', 'FINISHING', 'KONSTRUKSI', 'FUNGSI', 'JUMLAH', 'KEBERSIHAN_KEMASAN')),
      nama TEXT NOT NULL CONSTRAINT butir_qc_nama_valid CHECK (char_length(nama) BETWEEN 1 AND 100),
      acuan TEXT NOT NULL CONSTRAINT butir_qc_acuan_valid CHECK (char_length(acuan) BETWEEN 1 AND 300),
      CONSTRAINT butir_qc_urutan_unik UNIQUE (qc_id, urutan)
    )
  `.execute(db);
  await sql`CREATE TRIGGER butir_qc_kunci BEFORE UPDATE OR DELETE ON butir_qc FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);

  await sql`
    CREATE TABLE hasil_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      qc_id UUID NOT NULL REFERENCES pemeriksaan_qc (id) ON DELETE RESTRICT,
      putaran INTEGER NOT NULL CONSTRAINT hasil_qc_putaran_valid CHECK (putaran >= 1),
      hasil TEXT NOT NULL CONSTRAINT hasil_qc_hasil_valid CHECK (hasil IN ('LULUS', 'PERBAIKAN', 'TOLAK')),
      alasan TEXT CONSTRAINT hasil_qc_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 5 AND 500),
      penanggung_jawab_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      -- Butir tidak sesuai: [{ "butirId": uuid, "catatan": teks }].
      butir_tidak_sesuai JSONB NOT NULL CONSTRAINT hasil_qc_butir_daftar CHECK (jsonb_typeof(butir_tidak_sesuai) = 'array'),
      -- Permintaan keputusan Manager untuk hasil tolak (QC-03); kosong bila diputuskan Owner sendiri.
      persetujuan_id UUID REFERENCES persetujuan (id) ON DELETE RESTRICT,
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT hasil_qc_putaran_unik UNIQUE (qc_id, putaran),
      CONSTRAINT hasil_qc_alasan_sesuai CHECK ((hasil = 'LULUS') = (alasan IS NULL)),
      CONSTRAINT hasil_qc_pj_sesuai CHECK ((hasil = 'PERBAIKAN') = (penanggung_jawab_id IS NOT NULL)),
      CONSTRAINT hasil_qc_lulus_bersih CHECK (hasil <> 'LULUS' OR jsonb_array_length(butir_tidak_sesuai) = 0),
      CONSTRAINT hasil_qc_gagal_bercatatan CHECK (hasil = 'LULUS' OR jsonb_array_length(butir_tidak_sesuai) >= 1),
      CONSTRAINT hasil_qc_persetujuan_tolak CHECK (persetujuan_id IS NULL OR hasil = 'TOLAK')
    )
  `.execute(db);
  await sql`CREATE INDEX hasil_qc_pj_idx ON hasil_qc (penanggung_jawab_id)`.execute(db);
  await sql`CREATE INDEX hasil_qc_persetujuan_idx ON hasil_qc (persetujuan_id)`.execute(db);
  await sql`CREATE INDEX hasil_qc_oleh_idx ON hasil_qc (oleh)`.execute(db);
  await sql`CREATE TRIGGER hasil_qc_kunci BEFORE UPDATE OR DELETE ON hasil_qc FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);

  await sql`
    CREATE TABLE foto_qc (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      qc_id UUID NOT NULL REFERENCES pemeriksaan_qc (id) ON DELETE RESTRICT,
      berkas_id UUID NOT NULL REFERENCES berkas (id) ON DELETE RESTRICT CONSTRAINT foto_qc_berkas_unik UNIQUE,
      putaran INTEGER NOT NULL CONSTRAINT foto_qc_putaran_valid CHECK (putaran >= 1),
      oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX foto_qc_qc_idx ON foto_qc (qc_id, putaran)`.execute(db);
  await sql`CREATE INDEX foto_qc_oleh_idx ON foto_qc (oleh)`.execute(db);
  await sql`CREATE TRIGGER foto_qc_kunci BEFORE UPDATE OR DELETE ON foto_qc FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);
}

/** Data awal dua templat bawaan; dipanggil migrasi dan tes yang mengosongkan master. */
export async function isiDataAwalTemplatQc(db: Kysely<unknown>): Promise<void> {
  // Data awal: kelompok SOP bagian 10 (docs/bisnis/03-sop-operasional.md). Label saja, tanpa angka toleransi.
  const awal: Record<"CETAK" | "PROYEK", [string, string][]> = {
    CETAK: [
      ["UKURAN", "Ukuran sesuai pesanan"],
      ["BAHAN", "Bahan sesuai pesanan"],
      ["WARNA", "Warna dan hasil cetak sesuai file final"],
      ["FINISHING", "Finishing sesuai pesanan"],
      ["JUMLAH", "Jumlah dan kelengkapan sesuai pesanan"],
      ["KEBERSIHAN_KEMASAN", "Bersih dan terkemas rapi"],
    ],
    PROYEK: [
      ["UKURAN", "Ukuran dan dimensi sesuai gambar kerja"],
      ["BAHAN", "Bahan dan ketebalan sesuai pesanan"],
      ["WARNA", "Warna dan hasil cetak sesuai file final"],
      ["FINISHING", "Finishing rapi dan sesuai pesanan"],
      ["KONSTRUKSI", "Konstruksi kuat dan sambungan rapi"],
      ["FUNGSI", "Komponen berfungsi (lampu, pintu, kunci, roda bila ada)"],
      ["JUMLAH", "Jumlah dan kelengkapan sesuai pesanan"],
      ["KEBERSIHAN_KEMASAN", "Bersih dan siap dikirim atau dipasang"],
    ],
  };
  for (const jalur of ["CETAK", "PROYEK"] as const) {
    const nama = jalur === "CETAK" ? "Bawaan Jalur Cetak" : "Bawaan Jalur Proyek";
    const { rows } = await sql<{ id: string }>`INSERT INTO templat_qc (nama, jalur) VALUES (${nama}, ${jalur}) RETURNING id`.execute(db);
    let urutan = 0;
    for (const [kelompok, label] of awal[jalur]) {
      urutan += 1;
      await sql`INSERT INTO butir_templat_qc (templat_id, urutan, kelompok, nama) VALUES (${rows[0].id}, ${urutan}, ${kelompok}, ${label})`.execute(db);
    }
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE foto_qc`.execute(db);
  await sql`DROP TABLE hasil_qc`.execute(db);
  await sql`DROP TABLE butir_qc`.execute(db);
  await sql`DROP TABLE pemeriksaan_qc`.execute(db);
  await sql`DROP FUNCTION pemeriksaan_qc_jaga()`.execute(db);
  await sql`DROP TABLE butir_templat_qc`.execute(db);
  await sql`DROP TABLE templat_qc`.execute(db);
  // Foto QC sudah tidak punya pemilik; untuk mundur di pengembangan dan CI pemicunya dimatikan sebentar.
  await sql`ALTER TABLE berkas DISABLE TRIGGER berkas_kunci`.execute(db);
  await sql`DELETE FROM berkas WHERE jenis = 'FOTO_QC'`.execute(db);
  await sql`ALTER TABLE berkas ENABLE TRIGGER berkas_kunci`.execute(db);
  await sql`ALTER TABLE berkas DROP CONSTRAINT berkas_jenis_valid`.execute(db);
  await sql`
    ALTER TABLE berkas ADD CONSTRAINT berkas_jenis_valid CHECK (jenis IN ('FILE_PELANGGAN', 'FOTO_PROGRES_SPK', 'DRAF_DESAIN'))
  `.execute(db);
}
