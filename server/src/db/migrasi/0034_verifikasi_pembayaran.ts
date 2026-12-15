import { sql, type Kysely } from "kysely";

/**
 * Verifikasi pembayaran dua orang dan kuitansi (TASK-037; F-036; BYR-01, BYR-05; R07; keputusan N61).
 *
 * - `pembayaran.sumber_verifikasi`: dari mana dana dicocokkan (`MUTASI_REKENING` atau `TUTUP_KASIR`); hanya untuk yang
 *   terverifikasi. `alasan_tolak`: wajib diisi server saat menolak; hanya untuk yang ditolak. Data lama diisi dari
 *   sumbernya (tunai kasir dari tutup kasir, selebihnya mutasi rekening) dan alasan tolak lama ditandai tidak tercatat.
 * - `nomor_kuitansi`: nomor `KWT-tahun-urut` dari `penghitung_dokumen`, terbit sekali saat pembayaran pesanan proyek
 *   terverifikasi. Unik dan hanya untuk yang terverifikasi.
 * - Pemicu `jaga_pembayaran` ikut mengunci sumber dan alasan setelah diputuskan; nomor kuitansi hanya boleh diisi
 *   sekali dari kosong.
 * - Pemisahan tugas pencatat dan pemverifikasi sudah dijaga `pencatat_bukan_pemverifikasi` (migrasi 0019).
 */

function fungsiJaga(versi: "baru" | "lama"): string {
  const terkunciSesudahPutus =
    versi === "baru"
      ? "(NEW.status, NEW.diverifikasi_oleh, NEW.diverifikasi_pada, NEW.sumber_verifikasi, NEW.alasan_tolak) IS DISTINCT FROM (OLD.status, OLD.diverifikasi_oleh, OLD.diverifikasi_pada, OLD.sumber_verifikasi, OLD.alasan_tolak)"
      : "(NEW.status, NEW.diverifikasi_oleh, NEW.diverifikasi_pada) IS DISTINCT FROM (OLD.status, OLD.diverifikasi_oleh, OLD.diverifikasi_pada)";
  const kuitansi =
    versi === "baru"
      ? `IF OLD.nomor_kuitansi IS NOT NULL AND NEW.nomor_kuitansi IS DISTINCT FROM OLD.nomor_kuitansi THEN
        RAISE EXCEPTION 'Nomor kuitansi tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;`
      : "";
  return `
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
      IF OLD.status <> 'MENUNGGU_VERIFIKASI' AND ${terkunciSesudahPutus} THEN
        RAISE EXCEPTION 'Pembayaran yang sudah diputuskan tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      ${kuitansi}
      RETURN NEW;
    END $$
  `;
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE pembayaran
      ADD COLUMN sumber_verifikasi TEXT CONSTRAINT pembayaran_sumber_verifikasi_valid CHECK (sumber_verifikasi IN ('MUTASI_REKENING', 'TUTUP_KASIR')),
      ADD COLUMN alasan_tolak TEXT CONSTRAINT pembayaran_alasan_tolak_valid CHECK (char_length(alasan_tolak) BETWEEN 1 AND 300),
      ADD COLUMN nomor_kuitansi TEXT CONSTRAINT pembayaran_nomor_kuitansi_format CHECK (nomor_kuitansi ~ '^KWT-[0-9]{4}-[0-9]{4,}$')
  `.execute(db);
  // Pemicu lama tidak mengenal kolom baru, jadi data lama bisa diisi sebelum pemicu diganti.
  await sql`
    UPDATE pembayaran SET sumber_verifikasi = CASE WHEN sesi_kasir_id IS NOT NULL AND metode = 'TUNAI' THEN 'TUTUP_KASIR' ELSE 'MUTASI_REKENING' END
    WHERE status = 'TERVERIFIKASI'
  `.execute(db);
  await sql`UPDATE pembayaran SET alasan_tolak = 'Alasan penolakan tidak tercatat.' WHERE status = 'DITOLAK'`.execute(db);
  await sql`
    ALTER TABLE pembayaran
      ADD CONSTRAINT pembayaran_sumber_hanya_terverifikasi CHECK (sumber_verifikasi IS NULL OR status = 'TERVERIFIKASI'),
      ADD CONSTRAINT pembayaran_alasan_hanya_ditolak CHECK (alasan_tolak IS NULL OR status = 'DITOLAK'),
      ADD CONSTRAINT pembayaran_kuitansi_hanya_terverifikasi CHECK (nomor_kuitansi IS NULL OR (status = 'TERVERIFIKASI' AND jenis = 'PEMBAYARAN'))
  `.execute(db);
  await sql`CREATE UNIQUE INDEX pembayaran_nomor_kuitansi_unik ON pembayaran (nomor_kuitansi) WHERE nomor_kuitansi IS NOT NULL`.execute(db);
  await sql.raw(fungsiJaga("baru")).execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql.raw(fungsiJaga("lama")).execute(db);
  await sql`DROP INDEX pembayaran_nomor_kuitansi_unik`.execute(db);
  await sql`
    ALTER TABLE pembayaran
      DROP CONSTRAINT pembayaran_kuitansi_hanya_terverifikasi,
      DROP CONSTRAINT pembayaran_alasan_hanya_ditolak,
      DROP CONSTRAINT pembayaran_sumber_hanya_terverifikasi,
      DROP COLUMN nomor_kuitansi,
      DROP COLUMN alasan_tolak,
      DROP COLUMN sumber_verifikasi
  `.execute(db);
}
