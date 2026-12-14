import { sql, type Kysely } from "kysely";

/**
 * Kasir, pesanan cepat, dan pembayaran (TASK-070; F-070; KSR-01, KSR-02, KSR-06; keputusan E3 dan N38).
 *
 * Tabel pesanan, item pesanan, pembayaran, dan penghitung dokumen dibuat umum agar dipakai ulang oleh pesanan
 * dari penawaran (TASK-034), penomoran dan invoice (TASK-035), serta pencatatan pembayaran (TASK-036); task itu
 * menambah kolom dan nilai status lewat migrasi baru, tidak memindah data.
 *
 * - `penghitung_dokumen`: nomor berurutan per jenis per tahun (skill dad-postgres bagian 5), tidak memakai SEQUENCE.
 * - `sesi_kasir`: status PRD 5.3 `DIBUKA → DITUTUP → TERVERIFIKASI`. Hanya satu sesi dibuka sekaligus karena toko
 *   punya satu laci (N38). Penutupan menyimpan rincian pecahan, uang fisik, jumlah seharusnya, dan selisih; selisih
 *   tidak nol wajib beralasan, dan setelah ditutup isinya terkunci. Pemverifikasi bukan kasir dan bukan penutup.
 * - `pesanan`: sumber `KASIR` untuk pesanan cepat (PSN-01); status mengikuti PRD 5.2.
 * - `item_pesanan` (append-only): salinan (snapshot) kode varian, nama, satuan, dan harga saat transaksi.
 * - `pembayaran`: nilai terkunci, status PRD 5.3 `MENUNGGU_VERIFIKASI → TERVERIFIKASI` atau `DITOLAK`; koreksi
 *   berupa baris `DIBALIK` yang merujuk baris asal. Tunai hanya bisa dicatat di sesi kasir (KSR-01), dan
 *   pencatat tidak boleh memverifikasi pembayarannya sendiri.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE penghitung_dokumen (
      jenis TEXT NOT NULL CONSTRAINT penghitung_dokumen_jenis_format CHECK (jenis ~ '^[A-Z]{3}$'),
      tahun INTEGER NOT NULL CONSTRAINT penghitung_dokumen_tahun_valid CHECK (tahun BETWEEN 2000 AND 2999),
      nomor_terakhir INTEGER NOT NULL DEFAULT 0 CONSTRAINT penghitung_dokumen_nomor_valid CHECK (nomor_terakhir >= 0),
      PRIMARY KEY (jenis, tahun)
    )
  `.execute(db);
  // Nomor yang sudah dipakai tidak boleh mundur atau dipakai ulang (R13).
  await sql`
    CREATE FUNCTION jaga_penghitung_dokumen() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' OR NEW.nomor_terakhir < OLD.nomor_terakhir OR NEW.jenis <> OLD.jenis OR NEW.tahun <> OLD.tahun THEN
        RAISE EXCEPTION 'Penghitung nomor dokumen tidak boleh dimundurkan atau dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER penghitung_dokumen_jaga BEFORE UPDATE OR DELETE ON penghitung_dokumen
    FOR EACH ROW EXECUTE FUNCTION jaga_penghitung_dokumen()
  `.execute(db);

  await sql`
    CREATE TABLE sesi_kasir (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT sesi_kasir_nomor_format CHECK (nomor ~ '^KSR-[0-9]{4}-[0-9]{4,}$'),
      kasir_id UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'DIBUKA'
        CONSTRAINT sesi_kasir_status_valid CHECK (status IN ('DIBUKA', 'DITUTUP', 'TERVERIFIKASI')),
      saldo_awal_rp BIGINT NOT NULL CONSTRAINT sesi_kasir_saldo_awal_valid CHECK (saldo_awal_rp >= 0),
      dibuka_pada TIMESTAMPTZ NOT NULL,
      rincian_pecahan JSONB CONSTRAINT sesi_kasir_rincian_larik CHECK (jsonb_typeof(rincian_pecahan) = 'array'),
      uang_fisik_rp BIGINT CONSTRAINT sesi_kasir_uang_fisik_valid CHECK (uang_fisik_rp >= 0),
      seharusnya_rp BIGINT CONSTRAINT sesi_kasir_seharusnya_valid CHECK (seharusnya_rp >= 0),
      -- Selisih boleh negatif (uang kurang) atau positif (uang lebih).
      selisih_rp BIGINT,
      alasan_selisih TEXT
        CONSTRAINT sesi_kasir_alasan_valid CHECK (alasan_selisih = btrim(alasan_selisih) AND char_length(alasan_selisih) BETWEEN 1 AND 500),
      ditutup_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      ditutup_pada TIMESTAMPTZ,
      diverifikasi_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diverifikasi_pada TIMESTAMPTZ,
      catatan_verifikasi TEXT
        CONSTRAINT sesi_kasir_catatan_valid CHECK (catatan_verifikasi = btrim(catatan_verifikasi) AND char_length(catatan_verifikasi) BETWEEN 1 AND 500),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT sesi_kasir_versi_positif CHECK (versi >= 1),
      CONSTRAINT sesi_kasir_nomor_unik UNIQUE (nomor),
      CONSTRAINT sesi_kasir_penutupan_lengkap CHECK (
        (status = 'DIBUKA' AND rincian_pecahan IS NULL AND uang_fisik_rp IS NULL AND seharusnya_rp IS NULL AND selisih_rp IS NULL
          AND alasan_selisih IS NULL AND ditutup_oleh IS NULL AND ditutup_pada IS NULL)
        OR (status <> 'DIBUKA' AND rincian_pecahan IS NOT NULL AND uang_fisik_rp IS NOT NULL AND seharusnya_rp IS NOT NULL
          AND selisih_rp IS NOT NULL AND ditutup_oleh IS NOT NULL AND ditutup_pada IS NOT NULL)
      ),
      CONSTRAINT sesi_kasir_selisih_benar CHECK (selisih_rp = uang_fisik_rp - seharusnya_rp),
      CONSTRAINT sesi_kasir_selisih_beralasan CHECK (selisih_rp = 0 OR alasan_selisih IS NOT NULL),
      CONSTRAINT sesi_kasir_verifikasi_lengkap CHECK (
        (status = 'TERVERIFIKASI') = (diverifikasi_oleh IS NOT NULL AND diverifikasi_pada IS NOT NULL)
        AND (catatan_verifikasi IS NULL OR status = 'TERVERIFIKASI')
      ),
      CONSTRAINT sesi_kasir_pemverifikasi_bukan_pencatat CHECK (
        diverifikasi_oleh IS NULL OR (diverifikasi_oleh <> kasir_id AND diverifikasi_oleh <> ditutup_oleh)
      )
    )
  `.execute(db);
  // Satu laci, satu sesi dibuka sekaligus (N38).
  await sql`CREATE UNIQUE INDEX sesi_kasir_satu_dibuka ON sesi_kasir ((true)) WHERE status = 'DIBUKA'`.execute(db);
  await sql`CREATE INDEX sesi_kasir_kasir_idx ON sesi_kasir (kasir_id, dibuka_pada DESC)`.execute(db);
  await sql`CREATE INDEX sesi_kasir_menunggu_verifikasi_idx ON sesi_kasir (ditutup_pada) WHERE status = 'DITUTUP'`.execute(db);
  for (const kolom of ["ditutup_oleh", "diverifikasi_oleh", "dibuat_oleh", "diubah_oleh"]) {
    await sql`CREATE INDEX ${sql.id(`sesi_kasir_${kolom}_idx`)} ON sesi_kasir (${sql.id(kolom)})`.execute(db);
  }
  await sql`
    CREATE FUNCTION jaga_sesi_kasir() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Sesi kasir tidak boleh dihapus.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'TERVERIFIKASI' THEN
        RAISE EXCEPTION 'Sesi kasir % sudah diverifikasi dan tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      IF NOT (OLD.status = NEW.status
              OR (OLD.status = 'DIBUKA' AND NEW.status = 'DITUTUP')
              OR (OLD.status = 'DITUTUP' AND NEW.status = 'TERVERIFIKASI')) THEN
        RAISE EXCEPTION 'Status sesi kasir tidak boleh berubah dari % ke %.', OLD.status, NEW.status USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.nomor, NEW.kasir_id, NEW.saldo_awal_rp, NEW.dibuka_pada)
         IS DISTINCT FROM (OLD.nomor, OLD.kasir_id, OLD.saldo_awal_rp, OLD.dibuka_pada) THEN
        RAISE EXCEPTION 'Nomor, kasir, saldo awal, dan waktu buka sesi kasir tidak boleh diubah.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF OLD.status = 'DITUTUP' AND (NEW.rincian_pecahan, NEW.uang_fisik_rp, NEW.seharusnya_rp, NEW.selisih_rp, NEW.alasan_selisih,
                                     NEW.ditutup_oleh, NEW.ditutup_pada)
         IS DISTINCT FROM (OLD.rincian_pecahan, OLD.uang_fisik_rp, OLD.seharusnya_rp, OLD.selisih_rp, OLD.alasan_selisih,
                           OLD.ditutup_oleh, OLD.ditutup_pada) THEN
        RAISE EXCEPTION 'Hasil tutup kasir % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`
    CREATE TRIGGER sesi_kasir_jaga BEFORE UPDATE OR DELETE ON sesi_kasir
    FOR EACH ROW EXECUTE FUNCTION jaga_sesi_kasir()
  `.execute(db);

  await sql`
    CREATE TABLE pesanan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nomor TEXT NOT NULL CONSTRAINT pesanan_nomor_format CHECK (nomor ~ '^PSN-[0-9]{4}-[0-9]{5,}$'),
      sumber TEXT NOT NULL CONSTRAINT pesanan_sumber_valid CHECK (sumber IN ('KASIR')),
      status TEXT NOT NULL CONSTRAINT pesanan_status_valid CHECK (status IN (
        'INQUIRY', 'PENAWARAN_TERKIRIM', 'MENUNGGU_DP', 'PROSES_DESAIN', 'MENUNGGU_PERSETUJUAN_DESAIN', 'PRODUKSI', 'QC',
        'PERBAIKAN', 'MENUNGGU_PELUNASAN', 'SIAP_DISERAHKAN', 'SELESAI', 'DIBATALKAN'
      )),
      pelanggan_id UUID REFERENCES pelanggan (id) ON DELETE RESTRICT,
      sesi_kasir_id UUID REFERENCES sesi_kasir (id) ON DELETE RESTRICT,
      total_rp BIGINT NOT NULL CONSTRAINT pesanan_total_valid CHECK (total_rp >= 0),
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diubah_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pesanan_versi_positif CHECK (versi >= 1),
      CONSTRAINT pesanan_nomor_unik UNIQUE (nomor),
      CONSTRAINT pesanan_kasir_bersesi CHECK ((sumber = 'KASIR') = (sesi_kasir_id IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX pesanan_status_idx ON pesanan (status, dibuat_pada DESC)`.execute(db);
  for (const kolom of ["pelanggan_id", "sesi_kasir_id", "dibuat_oleh", "diubah_oleh"]) {
    await sql`CREATE INDEX ${sql.id(`pesanan_${kolom}_idx`)} ON pesanan (${sql.id(kolom)})`.execute(db);
  }
  await sql`
    CREATE FUNCTION jaga_pesanan() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Pesanan tidak boleh dihapus. Batalkan dengan alasan.' USING ERRCODE = 'restrict_violation';
      END IF;
      IF (NEW.nomor, NEW.sumber, NEW.sesi_kasir_id, NEW.total_rp) IS DISTINCT FROM (OLD.nomor, OLD.sumber, OLD.sesi_kasir_id, OLD.total_rp) THEN
        RAISE EXCEPTION 'Nomor, sumber, sesi kasir, dan total pesanan % tidak boleh diubah.', OLD.nomor USING ERRCODE = 'restrict_violation';
      END IF;
      RETURN NEW;
    END $$
  `.execute(db);
  await sql`CREATE TRIGGER pesanan_jaga BEFORE UPDATE OR DELETE ON pesanan FOR EACH ROW EXECUTE FUNCTION jaga_pesanan()`.execute(db);

  await sql`
    CREATE TABLE item_pesanan (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      urutan INTEGER NOT NULL CONSTRAINT item_pesanan_urutan_positif CHECK (urutan >= 1),
      produk_id UUID NOT NULL REFERENCES produk (id) ON DELETE RESTRICT,
      varian_produk_id UUID NOT NULL REFERENCES varian_produk (id) ON DELETE RESTRICT,
      kode_varian TEXT NOT NULL,
      nama_produk TEXT NOT NULL CONSTRAINT item_pesanan_nama_valid CHECK (char_length(nama_produk) BETWEEN 1 AND 120),
      nama_varian TEXT NOT NULL CONSTRAINT item_pesanan_varian_valid CHECK (char_length(nama_varian) BETWEEN 1 AND 120),
      satuan TEXT NOT NULL CONSTRAINT item_pesanan_satuan_valid CHECK (char_length(satuan) BETWEEN 1 AND 40),
      harga_satuan_rp BIGINT NOT NULL CONSTRAINT item_pesanan_harga_valid CHECK (harga_satuan_rp >= 0),
      jumlah INTEGER NOT NULL CONSTRAINT item_pesanan_jumlah_positif CHECK (jumlah >= 1),
      subtotal_rp BIGINT NOT NULL,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      dibuat_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      CONSTRAINT item_pesanan_urutan_unik UNIQUE (pesanan_id, urutan),
      CONSTRAINT item_pesanan_subtotal_benar CHECK (subtotal_rp = harga_satuan_rp * jumlah)
    )
  `.execute(db);
  for (const kolom of ["produk_id", "varian_produk_id", "dibuat_oleh"]) {
    await sql`CREATE INDEX ${sql.id(`item_pesanan_${kolom}_idx`)} ON item_pesanan (${sql.id(kolom)})`.execute(db);
  }
  await sql`
    CREATE TRIGGER item_pesanan_kunci BEFORE UPDATE OR DELETE ON item_pesanan
    FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()
  `.execute(db);

  await sql`
    CREATE TABLE pembayaran (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pesanan_id UUID NOT NULL REFERENCES pesanan (id) ON DELETE RESTRICT,
      sesi_kasir_id UUID REFERENCES sesi_kasir (id) ON DELETE RESTRICT,
      jenis TEXT NOT NULL DEFAULT 'PEMBAYARAN' CONSTRAINT pembayaran_jenis_valid CHECK (jenis IN ('PEMBAYARAN', 'DIBALIK')),
      merujuk_id UUID REFERENCES pembayaran (id) ON DELETE RESTRICT,
      metode TEXT NOT NULL CONSTRAINT pembayaran_metode_valid CHECK (metode IN ('TUNAI', 'QRIS', 'TRANSFER')),
      nominal_rp BIGINT NOT NULL CONSTRAINT pembayaran_nominal_positif CHECK (nominal_rp > 0),
      diterima_rp BIGINT,
      kembalian_rp BIGINT,
      status TEXT NOT NULL CONSTRAINT pembayaran_status_valid CHECK (status IN ('MENUNGGU_VERIFIKASI', 'TERVERIFIKASI', 'DITOLAK')),
      dicatat_oleh UUID NOT NULL REFERENCES pengguna (id) ON DELETE RESTRICT,
      dicatat_pada TIMESTAMPTZ NOT NULL,
      diverifikasi_oleh UUID REFERENCES pengguna (id) ON DELETE RESTRICT,
      diverifikasi_pada TIMESTAMPTZ,
      dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
      versi INTEGER NOT NULL DEFAULT 1 CONSTRAINT pembayaran_versi_positif CHECK (versi >= 1),
      CONSTRAINT pembayaran_rujukan_dibalik CHECK ((jenis = 'DIBALIK') = (merujuk_id IS NOT NULL)),
      -- Tunai hanya di sesi kasir yang dibuka (KSR-01); uang diterima dan kembalian hanya untuk tunai.
      CONSTRAINT pembayaran_tunai_bersesi CHECK (metode <> 'TUNAI' OR sesi_kasir_id IS NOT NULL),
      CONSTRAINT pembayaran_kembalian_benar CHECK (
        (diterima_rp IS NULL AND kembalian_rp IS NULL)
        OR (metode = 'TUNAI' AND kembalian_rp >= 0 AND kembalian_rp = diterima_rp - nominal_rp)
      ),
      CONSTRAINT pembayaran_verifikasi_lengkap CHECK (
        (status = 'MENUNGGU_VERIFIKASI') = (diverifikasi_oleh IS NULL AND diverifikasi_pada IS NULL)
      ),
      CONSTRAINT pencatat_bukan_pemverifikasi CHECK (diverifikasi_oleh IS NULL OR diverifikasi_oleh <> dicatat_oleh)
    )
  `.execute(db);
  await sql`CREATE UNIQUE INDEX pembayaran_dibalik_sekali ON pembayaran (merujuk_id) WHERE jenis = 'DIBALIK'`.execute(db);
  await sql`CREATE INDEX pembayaran_pesanan_idx ON pembayaran (pesanan_id)`.execute(db);
  await sql`CREATE INDEX pembayaran_sesi_kasir_idx ON pembayaran (sesi_kasir_id, metode)`.execute(db);
  await sql`CREATE INDEX pembayaran_menunggu_idx ON pembayaran (dicatat_pada) WHERE status = 'MENUNGGU_VERIFIKASI'`.execute(db);
  for (const kolom of ["dicatat_oleh", "diverifikasi_oleh"]) {
    await sql`CREATE INDEX ${sql.id(`pembayaran_${kolom}_idx`)} ON pembayaran (${sql.id(kolom)})`.execute(db);
  }
  await sql`
    CREATE FUNCTION jaga_pembayaran() RETURNS trigger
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
  await sql`CREATE TRIGGER pembayaran_jaga BEFORE UPDATE OR DELETE ON pembayaran FOR EACH ROW EXECUTE FUNCTION jaga_pembayaran()`.execute(db);

  // Role aplikasi tidak diberi hak menghapus atau mengosongkan tabel ini. Dilewati bila role-nya tidak ada.
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dad_aplikasi') THEN
        REVOKE DELETE, TRUNCATE ON penghitung_dokumen, sesi_kasir, pesanan, item_pesanan, pembayaran FROM dad_aplikasi;
      END IF;
    END $$
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE pembayaran`.execute(db);
  await sql`DROP TABLE item_pesanan`.execute(db);
  await sql`DROP TABLE pesanan`.execute(db);
  await sql`DROP TABLE sesi_kasir`.execute(db);
  await sql`DROP TABLE penghitung_dokumen`.execute(db);
  await sql`DROP FUNCTION jaga_pembayaran()`.execute(db);
  await sql`DROP FUNCTION jaga_pesanan()`.execute(db);
  await sql`DROP FUNCTION jaga_sesi_kasir()`.execute(db);
  await sql`DROP FUNCTION jaga_penghitung_dokumen()`.execute(db);
}
