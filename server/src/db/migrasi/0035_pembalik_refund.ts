import { sql, type Kysely } from "kysely";

/**
 * Pembalik pembayaran beralasan, refund, dan nota kredit (TASK-038; F-037; BYR-01, BYR-09, BYR-10; R02; keputusan N62).
 *
 * - `pembayaran.alasan_pembalik`: alasan wajib di baris `DIBALIK` dari endpoint pembalik; baris pembalik void kasir
 *   lama menyimpan alasannya di pengajuan void, jadi kolom ini boleh kosong untuk mereka. Ikut terkunci pemicu
 *   `jaga_pembayaran` seperti kolom nilai lain.
 * - `refund`: satu pengajuan refund per baris, terhubung ke satu permintaan persetujuan `PEMBATALAN_REFUND`. Status
 *   refund dibaca dari persetujuannya (menunggu, disetujui, ditolak) dan dari data transfer (ditransfer); nominal yang
 *   disetujui Owner adalah nominal usulan. Data pengajuan tidak bisa diubah, transfer hanya dicatat sekali dan hanya
 *   bila persetujuannya sudah disetujui, dan baris tidak bisa dihapus.
 * - Nota kredit `NKR-tahun-urut` terbit bersama pencatatan transfer, merujuk invoice asal pesanan bila ada.
 */

const NILAI_PEMBAYARAN = [
  "pesanan_id",
  "sesi_kasir_id",
  "jenis",
  "merujuk_id",
  "metode",
  "nominal_rp",
  "diterima_rp",
  "kembalian_rp",
  "dicatat_oleh",
  "dicatat_pada",
  "tanggal_bayar",
  "rekening_tujuan_kode",
  "rekening_tujuan_label",
  "nama_pengirim",
  "catatan",
  "jumlah_bukti_direncanakan",
  "dana_id",
];

function fungsiJagaPembayaran(denganAlasanPembalik: boolean): string {
  const kolom = denganAlasanPembalik ? [...NILAI_PEMBAYARAN, "alasan_pembalik"] : NILAI_PEMBAYARAN;
  const baru = kolom.map((k) => `NEW.${k}`).join(", ");
  const lama = kolom.map((k) => `OLD.${k}`).join(", ");
  return `
    CREATE OR REPLACE FUNCTION jaga_pembayaran() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Data pembayaran tidak boleh dihapus. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (${baru}) IS DISTINCT FROM (${lama}) THEN
        RAISE EXCEPTION 'Nilai pembayaran tidak boleh diubah. Gunakan transaksi pembalik.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status <> 'MENUNGGU_VERIFIKASI'
         AND (NEW.status, NEW.diverifikasi_oleh, NEW.diverifikasi_pada, NEW.sumber_verifikasi, NEW.alasan_tolak)
           IS DISTINCT FROM (OLD.status, OLD.diverifikasi_oleh, OLD.diverifikasi_pada, OLD.sumber_verifikasi, OLD.alasan_tolak) THEN
        RAISE EXCEPTION 'Pembayaran yang sudah diputuskan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.nomor_kuitansi IS NOT NULL AND NEW.nomor_kuitansi IS DISTINCT FROM OLD.nomor_kuitansi THEN
        RAISE EXCEPTION 'Nomor kuitansi tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `;
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE pembayaran
      ADD COLUMN alasan_pembalik TEXT
        CONSTRAINT pembayaran_alasan_pembalik_valid CHECK (alasan_pembalik = btrim(alasan_pembalik) AND char_length(alasan_pembalik) BETWEEN 5 AND 300),
      ADD CONSTRAINT pembayaran_alasan_hanya_pembalik CHECK (alasan_pembalik IS NULL OR jenis = 'DIBALIK')
  `.execute(db);
  await sql.raw(fungsiJagaPembayaran(true)).execute(db);

  await sql`
    CREATE TABLE refund (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      persetujuan_id UUID NOT NULL REFERENCES persetujuan (id) ON DELETE RESTRICT,
      nominal_usulan_rp BIGINT NOT NULL CONSTRAINT refund_nominal_positif CHECK (nominal_usulan_rp > 0),
      alasan TEXT NOT NULL CONSTRAINT refund_alasan_valid CHECK (alasan = btrim(alasan) AND char_length(alasan) BETWEEN 5 AND 300),
      diajukan_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      diajukan_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      ditransfer_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ditransfer_pada TIMESTAMPTZ,
      tanggal_transfer DATE,
      catatan_transfer TEXT CONSTRAINT refund_catatan_valid CHECK (catatan_transfer = btrim(catatan_transfer) AND char_length(catatan_transfer) BETWEEN 1 AND 300),
      jumlah_bukti_direncanakan INTEGER NOT NULL DEFAULT 0 CONSTRAINT refund_bukti_valid CHECK (jumlah_bukti_direncanakan BETWEEN 0 AND 5),
      nomor_nota_kredit TEXT CONSTRAINT refund_nota_kredit_format CHECK (nomor_nota_kredit ~ '^NKR-[0-9]{4}-[0-9]{4,}$'),
      invoice_rujukan_id UUID REFERENCES invoice (id) ON DELETE RESTRICT,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT refund_versi_positif CHECK (versi >= 1),
      CONSTRAINT refund_persetujuan_unik UNIQUE (persetujuan_id),
      CONSTRAINT refund_nota_kredit_unik UNIQUE (nomor_nota_kredit),
      -- Transfer dicatat lengkap sekaligus: pelaku, waktu, tanggal, nota kredit, dan minimal satu foto bukti.
      CONSTRAINT refund_transfer_lengkap CHECK (
        (ditransfer_oleh IS NULL AND ditransfer_pada IS NULL AND tanggal_transfer IS NULL AND nomor_nota_kredit IS NULL
          AND catatan_transfer IS NULL AND jumlah_bukti_direncanakan = 0)
        OR (ditransfer_oleh IS NOT NULL AND ditransfer_pada IS NOT NULL AND tanggal_transfer IS NOT NULL AND nomor_nota_kredit IS NOT NULL
          AND jumlah_bukti_direncanakan >= 1)
      )
    )
  `.execute(db);
  await sql`CREATE INDEX refund_pesanan_idx ON refund (pesanan_id)`.execute(db);
  await sql`CREATE INDEX refund_diajukan_oleh_idx ON refund (diajukan_oleh)`.execute(db);
  await sql`CREATE INDEX refund_ditransfer_oleh_idx ON refund (ditransfer_oleh) WHERE ditransfer_oleh IS NOT NULL`.execute(db);
  await sql`CREATE INDEX refund_invoice_rujukan_idx ON refund (invoice_rujukan_id) WHERE invoice_rujukan_id IS NOT NULL`.execute(db);

  await sql`
    CREATE FUNCTION jaga_refund() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Data refund tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF TG_OP = 'INSERT' THEN
        IF NEW.ditransfer_oleh IS NOT NULL THEN
          RAISE EXCEPTION 'Refund baru belum boleh berisi data transfer.' USING ERRCODE = 'restrict_violation';
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM persetujuan a
          WHERE a.id = NEW.persetujuan_id AND a.jenis = 'PEMBATALAN_REFUND' AND a.rujukan_jenis = 'REFUND' AND a.rujukan_id = NEW.id
        ) THEN
          RAISE EXCEPTION 'Refund wajib punya permintaan persetujuan refund untuk dirinya sendiri.' USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END IF;
      IF (NEW.id, NEW.pesanan_id, NEW.persetujuan_id, NEW.nominal_usulan_rp, NEW.alasan, NEW.diajukan_oleh, NEW.diajukan_pada, NEW.dibuat_pada)
         IS DISTINCT FROM (OLD.id, OLD.pesanan_id, OLD.persetujuan_id, OLD.nominal_usulan_rp, OLD.alasan, OLD.diajukan_oleh, OLD.diajukan_pada, OLD.dibuat_pada) THEN
        RAISE EXCEPTION 'Data pengajuan refund tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.ditransfer_oleh IS NOT NULL
         AND (NEW.ditransfer_oleh, NEW.ditransfer_pada, NEW.tanggal_transfer, NEW.catatan_transfer, NEW.jumlah_bukti_direncanakan,
              NEW.nomor_nota_kredit, NEW.invoice_rujukan_id)
           IS DISTINCT FROM (OLD.ditransfer_oleh, OLD.ditransfer_pada, OLD.tanggal_transfer, OLD.catatan_transfer, OLD.jumlah_bukti_direncanakan,
              OLD.nomor_nota_kredit, OLD.invoice_rujukan_id) THEN
        RAISE EXCEPTION 'Transfer refund yang sudah dicatat tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.ditransfer_oleh IS NULL AND NEW.ditransfer_oleh IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM persetujuan a WHERE a.id = NEW.persetujuan_id AND a.status = 'DISETUJUI') THEN
        RAISE EXCEPTION 'Transfer refund hanya boleh dicatat setelah Owner menyetujui.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER refund_jaga BEFORE INSERT OR UPDATE OR DELETE ON refund
    FOR EACH ROW EXECUTE FUNCTION jaga_refund()
  `.execute(db);
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON refund FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

/** Mundur hanya untuk pengembangan dan CI. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE refund`.execute(db);
  await sql`DROP FUNCTION jaga_refund()`.execute(db);
  await sql.raw(fungsiJagaPembayaran(false)).execute(db);
  await sql`
    ALTER TABLE pembayaran
      DROP CONSTRAINT pembayaran_alasan_hanya_pembalik,
      DROP COLUMN alasan_pembalik
  `.execute(db);
}
