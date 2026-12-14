import { sql, type Kysely } from "kysely";

/**
 * Invoice per termin penawaran (TASK-035; F-035; BYR-01, BYR-02, BYR-03, BYR-12; PRD 5.3; keputusan N58).
 *
 * - `invoice`: satu baris untuk satu termin versi penawaran yang disetujui. Salinan pelanggan, termin, nominal,
 *   ringkasan (total pekerjaan dan termin sebelumnya), dan ketentuan pembatalan (invoice DP) disimpan saat dibuat.
 *   Status `DRAF → TERBIT → SEBAGIAN_DIBAYAR → LUNAS`, atau `VOID` dari `DRAF`/`TERBIT`.
 * - Nomor `INV-TTTT-NNNN` diambil dari `penghitung_dokumen` hanya saat terbit, di transaksi yang sama, sehingga draf
 *   tidak memakai nomor dan nomor tidak pernah terlompat. Rekening resmi disalin saat terbit (BYR-03).
 * - Invoice terbit terkunci (pemicu `jaga_invoice`): yang masih boleh berubah hanya status pembayaran dan data void.
 *   Invoice yang di-void tetap menyimpan nomornya. Void lewat persetujuan wajib merujuk permintaan `VOID` yang sudah
 *   disetujui untuk invoice yang sama; pemicu memeriksanya sehingga void tanpa persetujuan ditolak basis data.
 * - `item_invoice`: rincian tagihan (salinan) yang jumlahnya wajib sama dengan nominal saat terbit; hanya bisa
 *   ditulis selama invoice masih draf.
 * - Invoice dan rinciannya tidak pernah dihapus.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE invoice (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT CONSTRAINT invoice_nomor_format CHECK (nomor ~ '^INV-[0-9]{4}-[0-9]{4,}$'),
      jenis TEXT NOT NULL CONSTRAINT invoice_jenis_valid CHECK (jenis IN ('DP', 'TERMIN', 'PELUNASAN')),
      status TEXT NOT NULL DEFAULT 'DRAF'
        CONSTRAINT invoice_status_valid CHECK (status IN ('DRAF', 'TERBIT', 'SEBAGIAN_DIBAYAR', 'LUNAS', 'VOID')),
      penawaran_id UUID NOT NULL REFERENCES penawaran (id) ON DELETE RESTRICT,
      versi_penawaran_id UUID NOT NULL REFERENCES versi_penawaran (id) ON DELETE RESTRICT,
      termin_penawaran_id UUID NOT NULL REFERENCES termin_penawaran (id) ON DELETE RESTRICT,
      pelanggan_id UUID NOT NULL REFERENCES pelanggan (id) ON DELETE RESTRICT,
      nama_pelanggan TEXT NOT NULL CONSTRAINT invoice_nama_pelanggan_valid CHECK (char_length(nama_pelanggan) BETWEEN 1 AND 200),
      whatsapp_pelanggan TEXT CONSTRAINT invoice_whatsapp_valid CHECK (char_length(whatsapp_pelanggan) BETWEEN 1 AND 30),
      termin_urutan INTEGER NOT NULL CONSTRAINT invoice_termin_urutan_valid CHECK (termin_urutan BETWEEN 1 AND 10),
      termin_nama TEXT NOT NULL CONSTRAINT invoice_termin_nama_valid CHECK (char_length(termin_nama) BETWEEN 1 AND 60),
      termin_persen_bp INTEGER NOT NULL CONSTRAINT invoice_termin_persen_valid CHECK (termin_persen_bp BETWEEN 1 AND 10000),
      nominal_rp BIGINT NOT NULL CONSTRAINT invoice_nominal_valid CHECK (nominal_rp >= 1),
      total_pekerjaan_rp BIGINT NOT NULL CONSTRAINT invoice_total_valid CHECK (total_pekerjaan_rp >= 1),
      termin_sebelumnya_rp BIGINT NOT NULL CONSTRAINT invoice_sebelumnya_valid CHECK (termin_sebelumnya_rp >= 0),
      ketentuan_pembatalan TEXT CONSTRAINT invoice_ketentuan_valid CHECK (char_length(ketentuan_pembatalan) BETWEEN 1 AND 500),
      jatuh_tempo DATE,
      catatan TEXT CONSTRAINT invoice_catatan_valid CHECK (catatan = btrim(catatan) AND char_length(catatan) BETWEEN 1 AND 500),
      rekening_resmi TEXT CONSTRAINT invoice_rekening_valid CHECK (char_length(rekening_resmi) BETWEEN 1 AND 1000),
      terbit_pada TIMESTAMPTZ,
      terbit_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      void_alasan TEXT CONSTRAINT invoice_void_alasan_valid CHECK (void_alasan = btrim(void_alasan) AND char_length(void_alasan) BETWEEN 5 AND 500),
      void_persetujuan_id UUID REFERENCES persetujuan (id) ON DELETE RESTRICT,
      void_dasar TEXT CONSTRAINT invoice_void_dasar_valid CHECK (void_dasar IN ('DRAF', 'OWNER', 'PERSETUJUAN')),
      void_pada TIMESTAMPTZ,
      void_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT invoice_versi_positif CHECK (versi >= 1),
      CONSTRAINT invoice_nomor_unik UNIQUE (nomor),
      CONSTRAINT invoice_dp_termin_pertama CHECK ((jenis = 'DP') = (termin_urutan = 1)),
      CONSTRAINT invoice_ketentuan_hanya_dp CHECK (jenis = 'DP' OR ketentuan_pembatalan IS NULL),
      CONSTRAINT invoice_ringkasan_sesuai CHECK (termin_sebelumnya_rp + nominal_rp <= total_pekerjaan_rp),
      CONSTRAINT invoice_terbit_lengkap CHECK (
        (nomor IS NULL) = (terbit_pada IS NULL) AND (nomor IS NULL) = (rekening_resmi IS NULL)
        AND (terbit_oleh IS NULL OR terbit_pada IS NOT NULL)
      ),
      CONSTRAINT invoice_nomor_sesuai_status CHECK (
        (status = 'DRAF' AND nomor IS NULL)
        OR (status IN ('TERBIT', 'SEBAGIAN_DIBAYAR', 'LUNAS') AND nomor IS NOT NULL)
        OR status = 'VOID'
      ),
      CONSTRAINT invoice_void_lengkap CHECK (
        (status = 'VOID') = (void_pada IS NOT NULL)
        AND (void_pada IS NULL) = (void_dasar IS NULL)
        AND (void_pada IS NULL OR void_alasan IS NOT NULL)
        AND (void_oleh IS NULL OR void_pada IS NOT NULL)
        AND (void_persetujuan_id IS NULL OR void_alasan IS NOT NULL)
      ),
      CONSTRAINT invoice_void_dasar_sesuai CHECK (
        void_dasar IS NULL
        OR (void_dasar = 'DRAF' AND nomor IS NULL)
        OR (void_dasar = 'OWNER' AND nomor IS NOT NULL)
        OR (void_dasar = 'PERSETUJUAN' AND nomor IS NOT NULL AND void_persetujuan_id IS NOT NULL)
      )
    )
  `.execute(db);
  // Satu invoice aktif per termin; setelah void, termin yang sama boleh dibuatkan invoice baru.
  await sql`CREATE UNIQUE INDEX invoice_satu_per_termin ON invoice (termin_penawaran_id) WHERE status <> 'VOID'`.execute(db);
  await sql`CREATE INDEX invoice_termin_idx ON invoice (termin_penawaran_id)`.execute(db);
  await sql`CREATE INDEX invoice_penawaran_idx ON invoice (penawaran_id, termin_urutan)`.execute(db);
  await sql`CREATE INDEX invoice_versi_penawaran_idx ON invoice (versi_penawaran_id)`.execute(db);
  await sql`CREATE INDEX invoice_pelanggan_idx ON invoice (pelanggan_id, dibuat_pada DESC)`.execute(db);
  await sql`CREATE INDEX invoice_jatuh_tempo_idx ON invoice (jatuh_tempo) WHERE status IN ('TERBIT', 'SEBAGIAN_DIBAYAR')`.execute(db);
  await sql`CREATE INDEX invoice_void_persetujuan_idx ON invoice (void_persetujuan_id)`.execute(db);
  await sql`CREATE INDEX invoice_terbit_oleh_idx ON invoice (terbit_oleh)`.execute(db);
  await sql`CREATE INDEX invoice_void_oleh_idx ON invoice (void_oleh)`.execute(db);
  await sql`CREATE INDEX invoice_dibuat_oleh_idx ON invoice (dibuat_oleh)`.execute(db);
  await sql`CREATE INDEX invoice_diubah_oleh_idx ON invoice (diubah_oleh)`.execute(db);

  await sql`
    CREATE TABLE item_invoice (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id UUID NOT NULL REFERENCES invoice (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT item_invoice_urutan_valid CHECK (urutan BETWEEN 1 AND 50),
      deskripsi TEXT NOT NULL
        CONSTRAINT item_invoice_deskripsi_valid CHECK (deskripsi = btrim(deskripsi) AND char_length(deskripsi) BETWEEN 2 AND 300),
      nominal_rp BIGINT NOT NULL CONSTRAINT item_invoice_nominal_valid CHECK (nominal_rp >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT item_invoice_urutan_unik UNIQUE (invoice_id, urutan)
    )
  `.execute(db);
  await sql`CREATE INDEX item_invoice_dibuat_oleh_idx ON item_invoice (dibuat_oleh)`.execute(db);

  // BYR-02: invoice terbit tidak bisa diedit; transisi status dijaga; void lewat persetujuan wajib disetujui.
  await sql`
    CREATE FUNCTION jaga_invoice() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      bebas TEXT[] := ARRAY['status', 'void_alasan', 'void_persetujuan_id', 'void_dasar', 'void_pada', 'void_oleh',
                            'diubah_pada', 'diubah_oleh', 'versi'];
      jumlah_item BIGINT;
      banyak_item INTEGER;
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Invoice tidak boleh dihapus. Batalkan lewat void.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'DRAF' THEN
          RAISE EXCEPTION 'Invoice baru selalu dimulai sebagai draf.' USING ERRCODE = 'check_violation';
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM versi_penawaran v JOIN termin_penawaran t ON t.versi_penawaran_id = v.id
          WHERE v.id = NEW.versi_penawaran_id AND v.penawaran_id = NEW.penawaran_id AND v.status = 'DISETUJUI'
            AND t.id = NEW.termin_penawaran_id AND t.urutan = NEW.termin_urutan
        ) THEN
          RAISE EXCEPTION 'Invoice hanya untuk termin dari versi penawaran yang disetujui.' USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
      END IF;
      IF OLD.status = 'VOID' THEN
        RAISE EXCEPTION 'Invoice % sudah dibatalkan (void) dan tidak bisa diubah.', coalesce(OLD.nomor, 'draf')
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'DRAF' THEN
        bebas := bebas || ARRAY['jatuh_tempo', 'catatan'];
        IF NEW.status = 'TERBIT' THEN
          bebas := bebas || ARRAY['nomor', 'rekening_resmi', 'terbit_pada', 'terbit_oleh'];
        END IF;
      END IF;
      IF (to_jsonb(OLD) - bebas) IS DISTINCT FROM (to_jsonb(NEW) - bebas) THEN
        IF OLD.status = 'DRAF' THEN
          RAISE EXCEPTION 'Rujukan, salinan, dan nominal invoice tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
        END IF;
        RAISE EXCEPTION 'Invoice % sudah terbit dan tidak boleh diubah. Koreksi lewat void.', OLD.nomor
          USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status IS DISTINCT FROM NEW.status AND NOT (
        (OLD.status = 'DRAF' AND NEW.status IN ('TERBIT', 'VOID'))
        OR (OLD.status = 'TERBIT' AND NEW.status IN ('SEBAGIAN_DIBAYAR', 'LUNAS', 'VOID'))
        OR (OLD.status IN ('SEBAGIAN_DIBAYAR', 'LUNAS') AND NEW.status IN ('TERBIT', 'SEBAGIAN_DIBAYAR', 'LUNAS'))
      ) THEN
        RAISE EXCEPTION 'Status invoice tidak bisa berubah dari % ke %.', OLD.status, NEW.status USING ERRCODE = 'check_violation';
      END IF;
      IF OLD.status = 'DRAF' AND NEW.status = 'TERBIT' THEN
        SELECT count(*), coalesce(sum(nominal_rp), 0) INTO banyak_item, jumlah_item FROM item_invoice WHERE invoice_id = NEW.id;
        IF banyak_item = 0 OR jumlah_item <> NEW.nominal_rp THEN
          RAISE EXCEPTION 'Rincian invoice harus ada dan jumlahnya sama dengan nominal.' USING ERRCODE = 'check_violation';
        END IF;
      END IF;
      IF NEW.status = 'VOID' AND NEW.void_dasar = 'PERSETUJUAN' AND NOT EXISTS (
        SELECT 1 FROM persetujuan
        WHERE id = NEW.void_persetujuan_id AND jenis = 'VOID' AND status = 'DISETUJUI'
          AND rujukan_jenis = 'INVOICE' AND rujukan_id = NEW.id
      ) THEN
        RAISE EXCEPTION 'Void invoice % belum disetujui.', NEW.nomor USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER invoice_jaga BEFORE INSERT OR UPDATE OR DELETE ON invoice
    FOR EACH ROW EXECUTE FUNCTION jaga_invoice()
  `.execute(db);

  await sql`
    CREATE FUNCTION jaga_item_invoice() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      inv_id UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Rincian invoice tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF TG_OP = 'UPDATE' AND OLD.invoice_id IS DISTINCT FROM NEW.invoice_id THEN
        RAISE EXCEPTION 'Rincian invoice tidak boleh dipindah ke invoice lain.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM invoice WHERE id = inv_id AND status = 'DRAF') THEN
        RAISE EXCEPTION 'Rincian invoice yang sudah terbit tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER item_invoice_jaga BEFORE INSERT OR UPDATE OR DELETE ON item_invoice
    FOR EACH ROW EXECUTE FUNCTION jaga_item_invoice()
  `.execute(db);

  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON invoice, item_invoice FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

/** Mundur hanya untuk pengembangan dan CI. Invoice yang sudah terbit tidak boleh dibuang diam-diam. */
export async function down(db: Kysely<unknown>): Promise<void> {
  const { rows } = await sql<{ ada: boolean }>`SELECT EXISTS (SELECT 1 FROM invoice WHERE nomor IS NOT NULL) AS ada`.execute(db);
  if (rows[0]?.ada === true) {
    throw new Error("Migrasi 0032 tidak bisa dimundurkan: sudah ada invoice bernomor. Koreksi dengan migrasi maju baru.");
  }
  await sql`DROP TABLE item_invoice`.execute(db);
  await sql`DROP TABLE invoice`.execute(db);
  await sql`DROP FUNCTION jaga_item_invoice()`.execute(db);
  await sql`DROP FUNCTION jaga_invoice()`.execute(db);
}
