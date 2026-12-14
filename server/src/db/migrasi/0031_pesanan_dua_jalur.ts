import { sql, type Kysely } from "kysely";

/**
 * Pesanan dua jalur dan mesin status (TASK-034; F-034; PSN-01 sampai PSN-05, PSN-09).
 *
 * - `pesanan` mendapat sumber `PENAWARAN`: rujukan penawaran dan versi yang disetujui (satu pesanan per penawaran),
 *   jalur, judul, tenggat, penanggung jawab, catatan internal, serta salinan biaya tambahan, diskon, dan syarat DP
 *   (nominal termin pertama versi yang disetujui, keputusan T16 dan N53). Rujukan dan salinan uang tidak bisa diubah.
 * - `pekerjaan`: satu baris per jalur (Cetak, Proyek). Status pesanan adalah ringkasan status pekerjaannya, dihitung
 *   server (PSN-03). Perpindahan status pekerjaan hanya lewat pasangan di `transisi_status_pesanan` (PSN-02), dijaga
 *   trigger sebagai pengaman terakhir di bawah pemeriksaan server.
 * - `transisi_status_pesanan`: 18 panah diagram PRD 5.2, append-only.
 * - `riwayat_status_pesanan`: garis waktu perpindahan status, append-only.
 * - `item_pesanan` menyimpan salinan baris versi penawaran (deskripsi, spesifikasi, ukuran, harga) dan pekerjaannya.
 *   Baris dari penawaran boleh tanpa produk katalog (harga `MANUAL`, keputusan N47d).
 */

const STATUS_PEKERJAAN = sql.raw(
  "'MENUNGGU_DP', 'PROSES_DESAIN', 'MENUNGGU_PERSETUJUAN_DESAIN', 'PRODUKSI', 'QC', 'PERBAIKAN', " +
    "'MENUNGGU_PELUNASAN', 'SIAP_DISERAHKAN', 'SELESAI', 'DIBATALKAN'",
);

/** Panah diagram PRD 5.2 (keputusan A1, A2). */
export const TRANSISI_PRD_5_2: readonly (readonly [string, string])[] = [
  ["INQUIRY", "PENAWARAN_TERKIRIM"],
  ["PENAWARAN_TERKIRIM", "MENUNGGU_DP"],
  ["PENAWARAN_TERKIRIM", "DIBATALKAN"],
  ["MENUNGGU_DP", "PROSES_DESAIN"],
  ["MENUNGGU_DP", "PRODUKSI"],
  ["PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN"],
  ["MENUNGGU_PERSETUJUAN_DESAIN", "PROSES_DESAIN"],
  ["MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI"],
  ["PRODUKSI", "QC"],
  ["QC", "PERBAIKAN"],
  ["PERBAIKAN", "QC"],
  ["QC", "MENUNGGU_PELUNASAN"],
  ["QC", "SIAP_DISERAHKAN"],
  ["MENUNGGU_PELUNASAN", "SIAP_DISERAHKAN"],
  ["SIAP_DISERAHKAN", "SELESAI"],
  ["MENUNGGU_DP", "DIBATALKAN"],
  ["PROSES_DESAIN", "DIBATALKAN"],
  ["PRODUKSI", "DIBATALKAN"],
];

async function ubahPesanan(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE pesanan DROP CONSTRAINT pesanan_sumber_valid`.execute(db);
  await sql`ALTER TABLE pesanan ADD CONSTRAINT pesanan_sumber_valid CHECK (sumber IN ('KASIR', 'PENAWARAN'))`.execute(db);
  await sql`
    ALTER TABLE pesanan
      ADD COLUMN jalur TEXT NOT NULL DEFAULT 'CETAK' CONSTRAINT pesanan_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK', 'GABUNGAN')),
      ADD COLUMN judul TEXT CONSTRAINT pesanan_judul_valid CHECK (judul = btrim(judul) AND char_length(judul) BETWEEN 2 AND 200),
      ADD COLUMN penawaran_id UUID REFERENCES penawaran (id) ON DELETE RESTRICT,
      ADD COLUMN versi_penawaran_id UUID REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      ADD COLUMN tenggat DATE,
      ADD COLUMN penanggung_jawab_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ADD COLUMN catatan TEXT CONSTRAINT pesanan_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      ADD COLUMN biaya_tambahan_rp BIGINT NOT NULL DEFAULT 0 CONSTRAINT pesanan_biaya_tambahan_valid CHECK (biaya_tambahan_rp >= 0),
      ADD COLUMN diskon_rp BIGINT NOT NULL DEFAULT 0 CONSTRAINT pesanan_diskon_valid CHECK (diskon_rp >= 0),
      ADD COLUMN dp_syarat_rp BIGINT CONSTRAINT pesanan_dp_syarat_valid CHECK (dp_syarat_rp >= 0),
      ADD CONSTRAINT pesanan_penawaran_lengkap CHECK (
        (sumber = 'PENAWARAN') = (penawaran_id IS NOT NULL AND versi_penawaran_id IS NOT NULL AND judul IS NOT NULL AND dp_syarat_rp IS NOT NULL)
      ),
      ADD CONSTRAINT pesanan_dp_tidak_melebihi_total CHECK (dp_syarat_rp <= total_rp),
      ADD CONSTRAINT pesanan_satu_per_penawaran UNIQUE (penawaran_id),
      ADD CONSTRAINT pesanan_satu_per_versi_penawaran UNIQUE (versi_penawaran_id)
  `.execute(db);
  await sql`CREATE INDEX pesanan_penanggung_jawab_idx ON pesanan (penanggung_jawab_id)`.execute(db);
  await sql`CREATE INDEX pesanan_tenggat_idx ON pesanan (tenggat) WHERE tenggat IS NOT NULL`.execute(db);
  await sql`CREATE INDEX pesanan_penawaran_diubah_idx ON pesanan (diubah_pada DESC, id DESC) WHERE sumber = 'PENAWARAN'`.execute(db);

  // Rujukan penawaran, jalur, dan salinan uang terkunci sejak pesanan dibuat; `jaga_pesanan` (0019-0023) tetap berlaku.
  await sql`
    CREATE FUNCTION jaga_pesanan_penawaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF (NEW.jalur, NEW.penawaran_id, NEW.versi_penawaran_id, NEW.biaya_tambahan_rp, NEW.diskon_rp, NEW.dp_syarat_rp)
        IS DISTINCT FROM (OLD.jalur, OLD.penawaran_id, OLD.versi_penawaran_id, OLD.biaya_tambahan_rp, OLD.diskon_rp, OLD.dp_syarat_rp) THEN
        RAISE EXCEPTION 'Jalur, rujukan penawaran, dan salinan uang pesanan % tidak boleh diubah.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pesanan_jaga_penawaran BEFORE UPDATE ON pesanan
    FOR EACH ROW EXECUTE FUNCTION jaga_pesanan_penawaran()
  `.execute(db);
}

async function buatTransisi(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE transisi_status_pesanan (
      dari_status TEXT NOT NULL,
      ke_status TEXT NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT transisi_status_pesanan_pkey PRIMARY KEY (dari_status, ke_status),
      CONSTRAINT transisi_status_pesanan_beda CHECK (dari_status <> ke_status)
    )
  `.execute(db);
  await sql`
    INSERT INTO transisi_status_pesanan (dari_status, ke_status)
    VALUES ${sql.join(TRANSISI_PRD_5_2.map(([dari, ke]) => sql`(${dari}, ${ke})`))}
  `.execute(db);
  await sql`
    CREATE TRIGGER transisi_status_pesanan_kunci BEFORE UPDATE OR DELETE ON transisi_status_pesanan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

async function buatPekerjaan(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE pekerjaan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      jalur TEXT NOT NULL CONSTRAINT pekerjaan_jalur_valid CHECK (jalur IN ('CETAK', 'PROYEK')),
      status TEXT NOT NULL CONSTRAINT pekerjaan_status_valid CHECK (status IN (${STATUS_PEKERJAAN})),
      penanggung_jawab_id UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pekerjaan_versi_positif CHECK (versi >= 1),
      CONSTRAINT pekerjaan_satu_per_jalur UNIQUE (pesanan_id, jalur)
    )
  `.execute(db);
  await sql`CREATE INDEX pekerjaan_status_idx ON pekerjaan (status)`.execute(db);
  await sql`CREATE INDEX pekerjaan_penanggung_jawab_idx ON pekerjaan (penanggung_jawab_id)`.execute(db);
  await sql`CREATE INDEX pekerjaan_dibuat_oleh_idx ON pekerjaan (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX pekerjaan_diubah_oleh_idx ON pekerjaan (diubah_oleh)`.execute(db);
  // Pekerjaan tidak dihapus dan tidak pindah pesanan atau jalur; status hanya berpindah lewat transisi sah.
  await sql`
    CREATE FUNCTION jaga_pekerjaan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pekerjaan tidak boleh dihapus. Batalkan pesanannya dengan alasan.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.pesanan_id, NEW.jalur) IS DISTINCT FROM (OLD.pesanan_id, OLD.jalur) THEN
        RAISE EXCEPTION 'Pesanan dan jalur pekerjaan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NEW.status <> OLD.status AND NOT EXISTS (
        SELECT 1 FROM transisi_status_pesanan WHERE dari_status = OLD.status AND ke_status = NEW.status
      ) THEN
        RAISE EXCEPTION 'Perpindahan status % ke % tidak sah (PRD 5.2).', OLD.status, NEW.status
          USING ERRCODE = 'check_violation', CONSTRAINT = 'pekerjaan_transisi_sah';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER pekerjaan_jaga BEFORE UPDATE OR DELETE ON pekerjaan FOR EACH ROW EXECUTE FUNCTION jaga_pekerjaan()`.execute(db);
}

async function buatRiwayat(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE riwayat_status_pesanan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      pekerjaan_id UUID REFERENCES pekerjaan (id) ON DELETE RESTRICT,
      dari_status TEXT,
      ke_status TEXT NOT NULL,
      tindakan TEXT NOT NULL CONSTRAINT riwayat_status_pesanan_tindakan_format CHECK (tindakan ~ '^[A-Z][A-Z_]{2,39}$'),
      catatan TEXT CONSTRAINT riwayat_status_pesanan_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT riwayat_status_pesanan_berubah CHECK (dari_status IS DISTINCT FROM ke_status)
    )
  `.execute(db);
  await sql`CREATE INDEX riwayat_status_pesanan_pesanan_idx ON riwayat_status_pesanan (pesanan_id, pada)`.execute(db);
  await sql`CREATE INDEX riwayat_status_pesanan_pekerjaan_idx ON riwayat_status_pesanan (pekerjaan_id)`.execute(db);
  await sql`CREATE INDEX riwayat_status_pesanan_oleh_idx ON riwayat_status_pesanan (oleh)`.execute(db);
  await sql`
    CREATE TRIGGER riwayat_status_pesanan_kunci BEFORE UPDATE OR DELETE ON riwayat_status_pesanan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);
}

async function ubahItemPesanan(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE item_pesanan
      ADD COLUMN pekerjaan_id UUID REFERENCES pekerjaan (id) ON DELETE RESTRICT,
      ADD COLUMN item_penawaran_id UUID REFERENCES item_penawaran (id) ON DELETE RESTRICT,
      ADD COLUMN spesifikasi TEXT CONSTRAINT item_pesanan_spesifikasi_valid CHECK (char_length(spesifikasi) BETWEEN 1 AND 500),
      ADD COLUMN lebar_cm INTEGER CONSTRAINT item_pesanan_lebar_valid CHECK (lebar_cm BETWEEN 1 AND 100000),
      ADD COLUMN tinggi_cm INTEGER CONSTRAINT item_pesanan_tinggi_valid CHECK (tinggi_cm BETWEEN 1 AND 100000),
      ALTER COLUMN produk_id DROP NOT NULL,
      ALTER COLUMN varian_produk_id DROP NOT NULL,
      ALTER COLUMN kode_varian DROP NOT NULL,
      ALTER COLUMN nama_varian DROP NOT NULL,
      DROP CONSTRAINT item_pesanan_nama_valid,
      ADD CONSTRAINT item_pesanan_nama_valid CHECK (char_length(nama_produk) BETWEEN 1 AND 300),
      ADD CONSTRAINT item_pesanan_ukuran_lengkap CHECK ((lebar_cm IS NULL) = (tinggi_cm IS NULL)),
      ADD CONSTRAINT item_pesanan_asal_lengkap CHECK (
        (pekerjaan_id IS NULL AND item_penawaran_id IS NULL AND produk_id IS NOT NULL AND varian_produk_id IS NOT NULL
          AND kode_varian IS NOT NULL AND nama_varian IS NOT NULL)
        OR (pekerjaan_id IS NOT NULL AND item_penawaran_id IS NOT NULL
          AND (produk_id IS NULL) = (varian_produk_id IS NULL) AND (varian_produk_id IS NULL) = (kode_varian IS NULL))
      )
  `.execute(db);
  await sql`CREATE INDEX item_pesanan_pekerjaan_idx ON item_pesanan (pekerjaan_id)`.execute(db);
  await sql`CREATE INDEX item_pesanan_item_penawaran_idx ON item_pesanan (item_penawaran_id)`.execute(db);
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await ubahPesanan(db);
  await buatTransisi(db);
  await buatPekerjaan(db);
  await buatRiwayat(db);
  await ubahItemPesanan(db);
  // Role aplikasi tidak diberi hak menghapus atau mengosongkan tabel baru. Dilewati bila role-nya tidak ada.
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON pekerjaan, riwayat_status_pesanan FROM dad_aplikasi;
        REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON transisi_status_pesanan FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Mundur hanya untuk pengembangan dan CI. Pesanan dari penawaran tidak bisa dibuang diam-diam.
  const { rows } = await sql<{ ada: boolean }>`SELECT EXISTS (SELECT 1 FROM pesanan WHERE sumber = 'PENAWARAN') AS ada`.execute(db);
  if (rows[0]?.ada ?? false) {
    throw new Error("Migrasi 0031 tidak bisa dimundurkan: sudah ada pesanan dari penawaran. Koreksi dengan migrasi maju baru.");
  }
  await sql`DROP INDEX item_pesanan_item_penawaran_idx`.execute(db);
  await sql`DROP INDEX item_pesanan_pekerjaan_idx`.execute(db);
  await sql`
    ALTER TABLE item_pesanan
      DROP CONSTRAINT item_pesanan_asal_lengkap,
      DROP CONSTRAINT item_pesanan_ukuran_lengkap,
      DROP CONSTRAINT item_pesanan_nama_valid,
      ADD CONSTRAINT item_pesanan_nama_valid CHECK (char_length(nama_produk) BETWEEN 1 AND 120),
      ALTER COLUMN produk_id SET NOT NULL,
      ALTER COLUMN varian_produk_id SET NOT NULL,
      ALTER COLUMN kode_varian SET NOT NULL,
      ALTER COLUMN nama_varian SET NOT NULL,
      DROP COLUMN tinggi_cm,
      DROP COLUMN lebar_cm,
      DROP COLUMN spesifikasi,
      DROP COLUMN item_penawaran_id,
      DROP COLUMN pekerjaan_id
  `.execute(db);
  await sql`DROP TABLE riwayat_status_pesanan`.execute(db);
  await sql`DROP TABLE pekerjaan`.execute(db);
  await sql`DROP FUNCTION jaga_pekerjaan()`.execute(db);
  await sql`DROP TABLE transisi_status_pesanan`.execute(db);
  await sql`DROP TRIGGER pesanan_jaga_penawaran ON pesanan`.execute(db);
  await sql`DROP FUNCTION jaga_pesanan_penawaran()`.execute(db);
  await sql`DROP INDEX pesanan_penawaran_diubah_idx`.execute(db);
  await sql`DROP INDEX pesanan_tenggat_idx`.execute(db);
  await sql`DROP INDEX pesanan_penanggung_jawab_idx`.execute(db);
  await sql`
    ALTER TABLE pesanan
      DROP CONSTRAINT pesanan_satu_per_versi_penawaran,
      DROP CONSTRAINT pesanan_satu_per_penawaran,
      DROP CONSTRAINT pesanan_dp_tidak_melebihi_total,
      DROP CONSTRAINT pesanan_penawaran_lengkap,
      DROP COLUMN dp_syarat_rp,
      DROP COLUMN diskon_rp,
      DROP COLUMN biaya_tambahan_rp,
      DROP COLUMN catatan,
      DROP COLUMN penanggung_jawab_id,
      DROP COLUMN tenggat,
      DROP COLUMN versi_penawaran_id,
      DROP COLUMN penawaran_id,
      DROP COLUMN judul,
      DROP COLUMN jalur,
      DROP CONSTRAINT pesanan_sumber_valid,
      ADD CONSTRAINT pesanan_sumber_valid CHECK (sumber = 'KASIR')
  `.execute(db);
}
