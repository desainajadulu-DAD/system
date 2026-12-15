import { sql, type Kysely } from "kysely";

/**
 * Pencatatan pembayaran, alokasi ke invoice, dan dana belum teridentifikasi (TASK-036; F-036; BYR-04, BYR-06, BYR-08;
 * R16; keputusan N59).
 *
 * - `pembayaran` mendapat salinan isian formulir catat: tanggal bayar, rekening atau QRIS resmi tujuan (kode dan label
 *   saat dicatat), nama pengirim, catatan, jumlah foto bukti yang direncanakan, dan dana asal bila pembayaran dibuat dari
 *   dana belum teridentifikasi. Pembayaran non-tunai di luar kasir wajib membawa rekening tujuan dan tanggal bayar.
 *   Semua kolom baru ikut dikunci pemicu `jaga_pembayaran`.
 * - `dana_belum_teridentifikasi`: uang masuk tanpa keterangan pesanan (kasus 7). Nilainya tidak bisa diubah atau
 *   dihapus; yang berubah hanya penanda versi saat dicocokkan. Pembayaran yang dibuat dari dana ini dijaga pemicu:
 *   total pembayaran yang masih memakai dana (bukan ditolak, bukan dibalik) tidak boleh melebihi nominal dana (R16).
 * - `alokasi_pembayaran`: bagian pembayaran yang menutup satu invoice (kasus 6). Hanya bisa ditambah. Pemicu memastikan
 *   invoice milik pesanan yang sama dan sudah terbit, total alokasi satu pembayaran tidak melebihi nominalnya (R16),
 *   dan total alokasi yang berlaku pada satu invoice tidak melebihi nominal invoice.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE dana_belum_teridentifikasi (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      metode TEXT NOT NULL CONSTRAINT dana_metode_valid CHECK (metode IN ('TRANSFER', 'QRIS')),
      nominal_rp BIGINT NOT NULL CONSTRAINT dana_nominal_positif CHECK (nominal_rp > 0),
      tanggal_dana DATE NOT NULL,
      rekening_tujuan_kode TEXT NOT NULL CONSTRAINT dana_rekening_sesuai_metode CHECK (rekening_tujuan_kode = metode),
      rekening_tujuan_label TEXT NOT NULL CONSTRAINT dana_rekening_label_valid CHECK (char_length(rekening_tujuan_label) BETWEEN 1 AND 100),
      nama_pengirim TEXT CONSTRAINT dana_nama_pengirim_valid CHECK (char_length(nama_pengirim) BETWEEN 1 AND 100),
      catatan TEXT CONSTRAINT dana_catatan_valid CHECK (char_length(catatan) BETWEEN 1 AND 300),
      dicatat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dicatat_pada TIMESTAMPTZ NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT dana_versi_positif CHECK (versi >= 1)
    )
  `.execute(db);
  await sql`CREATE INDEX dana_dicatat_oleh_idx ON dana_belum_teridentifikasi (dicatat_oleh)`.execute(db);
  await sql`CREATE INDEX dana_tanggal_idx ON dana_belum_teridentifikasi (tanggal_dana, dicatat_pada)`.execute(db);
  await sql`
    CREATE FUNCTION jaga_dana_belum_teridentifikasi() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Dana belum teridentifikasi tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.metode, NEW.nominal_rp, NEW.tanggal_dana, NEW.rekening_tujuan_kode, NEW.rekening_tujuan_label, NEW.nama_pengirim,
          NEW.catatan, NEW.dicatat_oleh, NEW.dicatat_pada, NEW.dibuat_pada)
         IS DISTINCT FROM (OLD.metode, OLD.nominal_rp, OLD.tanggal_dana, OLD.rekening_tujuan_kode, OLD.rekening_tujuan_label,
          OLD.nama_pengirim, OLD.catatan, OLD.dicatat_oleh, OLD.dicatat_pada, OLD.dibuat_pada) THEN
        RAISE EXCEPTION 'Nilai dana belum teridentifikasi tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER dana_belum_teridentifikasi_jaga BEFORE UPDATE OR DELETE ON dana_belum_teridentifikasi
    FOR EACH ROW EXECUTE FUNCTION jaga_dana_belum_teridentifikasi()
  `.execute(db);

  await sql`
    ALTER TABLE pembayaran
      ADD COLUMN tanggal_bayar DATE,
      ADD COLUMN rekening_tujuan_kode TEXT,
      ADD COLUMN rekening_tujuan_label TEXT,
      ADD COLUMN nama_pengirim TEXT CONSTRAINT pembayaran_nama_pengirim_valid CHECK (char_length(nama_pengirim) BETWEEN 1 AND 100),
      ADD COLUMN catatan TEXT CONSTRAINT pembayaran_catatan_valid CHECK (char_length(catatan) BETWEEN 1 AND 300),
      ADD COLUMN jumlah_bukti_direncanakan INTEGER NOT NULL DEFAULT 0
        CONSTRAINT pembayaran_bukti_direncanakan_valid CHECK (jumlah_bukti_direncanakan BETWEEN 0 AND 5),
      ADD COLUMN dana_id UUID REFERENCES dana_belum_teridentifikasi (id) ON DELETE RESTRICT,
      ADD CONSTRAINT pembayaran_rekening_lengkap CHECK (
        (rekening_tujuan_kode IS NULL) = (rekening_tujuan_label IS NULL)
        AND (rekening_tujuan_kode IS NULL OR (rekening_tujuan_kode = metode AND char_length(rekening_tujuan_label) BETWEEN 1 AND 100))
      ),
      -- Tunai tanpa sesi kasir sudah ditolak pembayaran_tunai_bersesi. Non-tunai di luar kasir wajib menyebut rekening resmi tujuan dan tanggal bayar (BYR-04).
      ADD CONSTRAINT pembayaran_non_kasir_lengkap CHECK (
        jenis <> 'PEMBAYARAN' OR sesi_kasir_id IS NOT NULL OR metode = 'TUNAI'
        OR (rekening_tujuan_kode IS NOT NULL AND tanggal_bayar IS NOT NULL)
      ),
      ADD CONSTRAINT pembayaran_dana_non_kasir CHECK (dana_id IS NULL OR (sesi_kasir_id IS NULL AND jenis = 'PEMBAYARAN'))
  `.execute(db);
  await sql`CREATE INDEX pembayaran_dana_idx ON pembayaran (dana_id) WHERE dana_id IS NOT NULL`.execute(db);

  // Kolom baru ikut dikunci: hanya status, data verifikasi, dan penanda perubahan yang boleh berubah.
  await sql`
    CREATE OR REPLACE FUNCTION jaga_pembayaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Data pembayaran tidak boleh dihapus. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.pesanan_id, NEW.sesi_kasir_id, NEW.jenis, NEW.merujuk_id, NEW.metode, NEW.nominal_rp, NEW.diterima_rp, NEW.kembalian_rp,
          NEW.dicatat_oleh, NEW.dicatat_pada, NEW.tanggal_bayar, NEW.rekening_tujuan_kode, NEW.rekening_tujuan_label,
          NEW.nama_pengirim, NEW.catatan, NEW.jumlah_bukti_direncanakan, NEW.dana_id)
         IS DISTINCT FROM (OLD.pesanan_id, OLD.sesi_kasir_id, OLD.jenis, OLD.merujuk_id, OLD.metode, OLD.nominal_rp, OLD.diterima_rp,
          OLD.kembalian_rp, OLD.dicatat_oleh, OLD.dicatat_pada, OLD.tanggal_bayar, OLD.rekening_tujuan_kode,
          OLD.rekening_tujuan_label, OLD.nama_pengirim, OLD.catatan, OLD.jumlah_bukti_direncanakan, OLD.dana_id) THEN
        RAISE EXCEPTION 'Nilai pembayaran tidak boleh diubah. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'MENUNGGU_VERIFIKASI' AND (NEW.status, NEW.diverifikasi_oleh, NEW.diverifikasi_pada)
         IS DISTINCT FROM (OLD.status, OLD.diverifikasi_oleh, OLD.diverifikasi_pada) THEN
        RAISE EXCEPTION 'Pembayaran yang sudah diputuskan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);

  // R16 untuk dana: dikunci baris dananya agar dua pencocokan bersamaan tidak melewati nominal.
  await sql`
    CREATE FUNCTION jaga_pembayaran_dana() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      dana RECORD;
      terpakai BIGINT;
    BEGIN
      SELECT metode, nominal_rp INTO dana FROM dana_belum_teridentifikasi WHERE id = NEW.dana_id FOR UPDATE;
      IF dana.metode IS DISTINCT FROM NEW.metode THEN
        RAISE EXCEPTION 'Metode pembayaran harus sama dengan metode dana asal.' USING ERRCODE = 'check_violation';
      END IF;
      SELECT COALESCE(sum(b.nominal_rp), 0) INTO terpakai
      FROM pembayaran b
      WHERE b.dana_id = NEW.dana_id AND b.status <> 'DITOLAK'
        AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK');
      IF terpakai + NEW.nominal_rp > dana.nominal_rp THEN
        RAISE EXCEPTION 'Total pencocokan melebihi nominal dana (R16).' USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER pembayaran_dana_jaga BEFORE INSERT ON pembayaran
    FOR EACH ROW WHEN (NEW.dana_id IS NOT NULL) EXECUTE FUNCTION jaga_pembayaran_dana()
  `.execute(db);

  await sql`
    CREATE TABLE alokasi_pembayaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pembayaran_id UUID NOT NULL REFERENCES pembayaran (id) ON DELETE RESTRICT,
      invoice_id UUID NOT NULL REFERENCES invoice (id) ON DELETE RESTRICT,
      nominal_rp BIGINT NOT NULL CONSTRAINT alokasi_nominal_positif CHECK (nominal_rp > 0),
      -- NULL bila dialokasikan sistem (misalnya saat invoice DP otomatis terbit).
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db);
  // Pasangan pembayaran-invoice boleh muncul lebih dari sekali: invoice yang terbuka lagi (pembayaran lain ditolak)
  // ditutup dengan baris baru karena alokasi tidak pernah diubah.
  await sql`CREATE INDEX alokasi_pembayaran_idx ON alokasi_pembayaran (pembayaran_id)`.execute(db);
  await sql`CREATE INDEX alokasi_invoice_idx ON alokasi_pembayaran (invoice_id)`.execute(db);
  await sql`CREATE INDEX alokasi_dibuat_oleh_idx ON alokasi_pembayaran (dibuat_oleh)`.execute(db);
  await sql`
    CREATE FUNCTION jaga_alokasi_pembayaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    DECLARE
      bayar RECORD;
      inv RECORD;
      total BIGINT;
    BEGIN
      IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Alokasi pembayaran tidak boleh diubah atau dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      -- Urutan kunci tetap: pembayaran dulu, lalu invoice, sama dengan urutan di server.
      SELECT b.jenis, b.status, b.nominal_rp, p.penawaran_id INTO bayar
      FROM pembayaran b JOIN pesanan p ON p.id = b.pesanan_id
      WHERE b.id = NEW.pembayaran_id FOR UPDATE OF b;
      IF bayar.jenis <> 'PEMBAYARAN' OR bayar.status = 'DITOLAK'
         OR EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = NEW.pembayaran_id AND r.jenis = 'DIBALIK') THEN
        RAISE EXCEPTION 'Hanya pembayaran yang berlaku yang bisa dialokasikan.' USING ERRCODE = 'check_violation';
      END IF;
      SELECT status, nominal_rp, penawaran_id INTO inv FROM invoice WHERE id = NEW.invoice_id FOR UPDATE;
      IF inv.penawaran_id IS DISTINCT FROM bayar.penawaran_id THEN
        RAISE EXCEPTION 'Invoice bukan milik pesanan pembayaran ini.' USING ERRCODE = 'check_violation';
      END IF;
      IF inv.status NOT IN ('TERBIT', 'SEBAGIAN_DIBAYAR') THEN
        RAISE EXCEPTION 'Pembayaran hanya bisa dialokasikan ke invoice terbit yang belum lunas.' USING ERRCODE = 'check_violation';
      END IF;
      SELECT COALESCE(sum(nominal_rp), 0) INTO total FROM alokasi_pembayaran WHERE pembayaran_id = NEW.pembayaran_id;
      IF total + NEW.nominal_rp > bayar.nominal_rp THEN
        RAISE EXCEPTION 'Total alokasi melebihi nominal pembayaran (R16).' USING ERRCODE = 'check_violation';
      END IF;
      SELECT COALESCE(sum(a.nominal_rp), 0) INTO total
      FROM alokasi_pembayaran a JOIN pembayaran b ON b.id = a.pembayaran_id
      WHERE a.invoice_id = NEW.invoice_id AND b.status <> 'DITOLAK'
        AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK');
      IF total + NEW.nominal_rp > inv.nominal_rp THEN
        RAISE EXCEPTION 'Total alokasi melebihi nominal invoice.' USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER alokasi_pembayaran_jaga BEFORE INSERT OR UPDATE OR DELETE ON alokasi_pembayaran
    FOR EACH ROW EXECUTE FUNCTION jaga_alokasi_pembayaran()
  `.execute(db);

  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON dana_belum_teridentifikasi, alokasi_pembayaran FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

/** Mundur hanya untuk pengembangan dan CI. Pembayaran yang sudah memakai kolom baru tidak boleh dibuang diam-diam. */
export async function down(db: Kysely<unknown>): Promise<void> {
  const { rows } = await sql<{ ada: boolean }>`
    SELECT EXISTS (SELECT 1 FROM pembayaran WHERE tanggal_bayar IS NOT NULL OR dana_id IS NOT NULL)
      OR EXISTS (SELECT 1 FROM dana_belum_teridentifikasi) AS ada`.execute(db);
  if (rows[0]?.ada) {
    throw new Error("Migrasi 0033 tidak bisa dimundurkan: sudah ada pembayaran atau dana yang dicatat. Koreksi dengan migrasi maju baru.");
  }
  await sql`DROP TABLE alokasi_pembayaran`.execute(db);
  await sql`DROP FUNCTION jaga_alokasi_pembayaran()`.execute(db);
  await sql`DROP TRIGGER pembayaran_dana_jaga ON pembayaran`.execute(db);
  await sql`DROP FUNCTION jaga_pembayaran_dana()`.execute(db);
  await sql`
    CREATE OR REPLACE FUNCTION jaga_pembayaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Data pembayaran tidak boleh dihapus. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.pesanan_id, NEW.sesi_kasir_id, NEW.jenis, NEW.merujuk_id, NEW.metode, NEW.nominal_rp, NEW.diterima_rp, NEW.kembalian_rp,
          NEW.dicatat_oleh, NEW.dicatat_pada)
         IS DISTINCT FROM (OLD.pesanan_id, OLD.sesi_kasir_id, OLD.jenis, OLD.merujuk_id, OLD.metode, OLD.nominal_rp, OLD.diterima_rp,
          OLD.kembalian_rp, OLD.dicatat_oleh, OLD.dicatat_pada) THEN
        RAISE EXCEPTION 'Nilai pembayaran tidak boleh diubah. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'MENUNGGU_VERIFIKASI' AND (NEW.status, NEW.diverifikasi_oleh, NEW.diverifikasi_pada)
         IS DISTINCT FROM (OLD.status, OLD.diverifikasi_oleh, OLD.diverifikasi_pada) THEN
        RAISE EXCEPTION 'Pembayaran yang sudah diputuskan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    ALTER TABLE pembayaran
      DROP CONSTRAINT pembayaran_dana_non_kasir,
      DROP CONSTRAINT pembayaran_non_kasir_lengkap,
      DROP CONSTRAINT pembayaran_rekening_lengkap,
      DROP COLUMN dana_id,
      DROP COLUMN jumlah_bukti_direncanakan,
      DROP COLUMN catatan,
      DROP COLUMN nama_pengirim,
      DROP COLUMN rekening_tujuan_label,
      DROP COLUMN rekening_tujuan_kode,
      DROP COLUMN tanggal_bayar
  `.execute(db);
  await sql`DROP TABLE dana_belum_teridentifikasi`.execute(db);
  await sql`DROP FUNCTION jaga_dana_belum_teridentifikasi()`.execute(db);
}
