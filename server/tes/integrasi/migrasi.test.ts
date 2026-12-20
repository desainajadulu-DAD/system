import { readdir } from "node:fs/promises";
import path from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { daftarMigrasi } from "@/db/migrasi";
import { jalankanMigrasiSampaiTerbaru, mundurkanSemuaMigrasi, mundurkanSatuMigrasi } from "@/db/migrator";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

const db = buatDbMigrasiTes();

async function fungsiAda(nama: string): Promise<boolean> {
  const { rows } = await sql<{ ada: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = ${nama}
    ) AS ada`.execute(db);
  return rows[0]?.ada ?? false;
}

beforeAll(async () => {
  await sql`DROP TABLE IF EXISTS uji_isi_migrasi`.execute(db);
});

afterAll(async () => {
  await sql`DROP TABLE IF EXISTS uji_isi_migrasi`.execute(db);
  // Kembalikan basis data tes ke migrasi terbaru untuk tes lain.
  await jalankanMigrasiSampaiTerbaru(db);
  await db.destroy();
});

describe("daftar migrasi", () => {
  it("mendaftarkan setiap berkas di src/db/migrasi (tidak ada yang terlewat)", async () => {
    const folder = path.resolve(import.meta.dirname, "../../src/db/migrasi");
    const berkas = (await readdir(folder))
      .filter((f) => /^\d{4}_.+\.ts$/.test(f))
      .map((f) => f.replace(/\.ts$/, ""))
      .sort();
    expect(Object.keys(daftarMigrasi).sort()).toEqual(berkas);
  });
});

async function tabelAda(nama: string): Promise<boolean> {
  const { rows } = await sql<{ ada: boolean }>`SELECT to_regclass(${`public.${nama}`}) IS NOT NULL AS ada`.execute(db);
  return rows[0]?.ada ?? false;
}

/** Mundurkan migrasi master (0011 sampai 0017) dan sesudahnya (sampai 0048) agar tes migrasi lama bisa memeriksa migrasinya sendiri. */
async function mundurkanMigrasiMaster(): Promise<void> {
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0048_lokasi_beban"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0047_kendali_owner"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0046_alur_operasi"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0045_inventori_harga"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0044_serah_terima"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0043_tautan_status"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0042_qc"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0041_desain"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0040_spk"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0039_penyimpanan_berkas"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0038_master_operasional"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0037_perubahan_order"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0036_pembatalan_pesanan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0035_pembalik_refund"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0034_verifikasi_pembayaran"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0033_pembayaran_alokasi_dana"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0032_tabel_invoice"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0031_pesanan_dua_jalur"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0030_tautan_pelanggan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0029_pengaturan_kanal"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0028_tabel_penawaran"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0027_tabel_inquiry_survei"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0026_tabel_kejadian"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0025_tabel_persetujuan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0024_pengajuan_void_kasir"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0023_antrean_pesanan_kasir"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0022_catatan_item_pesanan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0021_salinan_pelanggan_pesanan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0020_tabel_pengaturan_toko"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0019_tabel_kasir_pesanan_pembayaran"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0018_tabel_pelanggan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0017_tabel_daftar_harga"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0016_data_awal_produk"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0015_tabel_produk"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0014_kunci_idempotensi"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0013_hak_kelola_katalog_manager"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0012_data_awal_satuan"]);
  expect(await mundurkanSatuMigrasi(db)).toEqual(["0011_tabel_satuan_konversi"]);
}

const TABEL_AKSES = ["pengguna", "peran", "hak_akses", "peran_pengguna", "perangkat", "sesi", "pengaturan", "riwayat_pengaturan"];

describe("migrasi maju dan mundur di basis data kosong", () => {
  it("mundur sampai kosong lalu maju lagi tanpa galat", async () => {
    await mundurkanSemuaMigrasi(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(false);
    for (const tabel of TABEL_AKSES) expect(await tabelAda(tabel)).toBe(false);

    await jalankanMigrasiSampaiTerbaru(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(true);
    for (const tabel of TABEL_AKSES) expect(await tabelAda(tabel)).toBe(true);
  });

  it("setiap migrasi bisa dimundurkan satu per satu lalu dimajukan lagi", async () => {
    const jumlah = Object.keys(daftarMigrasi).length;
    for (let i = 0; i < jumlah; i++) {
      expect(await mundurkanSatuMigrasi(db)).toHaveLength(1);
    }
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(false);
    expect(await jalankanMigrasiSampaiTerbaru(db)).toHaveLength(jumlah);
  });
});

describe("migrasi maju dan mundur di basis data berisi data uji", () => {
  it("data yang sudah ada tetap utuh", async () => {
    await sql`CREATE TABLE uji_isi_migrasi (id INTEGER PRIMARY KEY, nominal_rp BIGINT NOT NULL)`.execute(db);
    await sql`INSERT INTO uji_isi_migrasi VALUES (1, 150000), (2, 2500000)`.execute(db);

    await mundurkanSemuaMigrasi(db);
    await jalankanMigrasiSampaiTerbaru(db);

    const { rows } = await sql<{ jumlah: string }>`SELECT sum(nominal_rp)::text AS jumlah FROM uji_isi_migrasi`.execute(db);
    expect(rows[0]?.jumlah).toBe("2650000");
  });

  it("tabel akses berisi akun dan sesi tetap bisa dimundurkan sampai kosong lalu dimajukan lagi", async () => {
    await kosongkanDataAkses(db);
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
      VALUES ('Uji Migrasi', '081299990000', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
    const id = rows[0].id;
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id) SELECT ${id}, id FROM peran WHERE kode = 'ADMIN'`.execute(db);
    const perangkat = await sql<{ id: string }>`
      INSERT INTO perangkat (pengguna_id, nama) VALUES (${id}, 'HP uji') RETURNING id`.execute(db);
    await sql`INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
              VALUES (${id}, ${perangkat.rows[0].id}, ${Buffer.alloc(32, 1)}, now() + interval '1 day')`.execute(db);
    // Antrean persetujuan dan kejadian (TASK-016, 0025 dan 0026) berisi data saat dimundurkan.
    const persetujuan = await sql<{ id: string }>`
      INSERT INTO persetujuan (nomor, jenis, ringkasan, nominal_rp, pemohon_id, pemohon_nama, pemohon_peran)
      VALUES ('APV-2026-0001', 'DISKON', 'Uji migrasi', 50000, ${id}, 'Uji Migrasi', 'ADMIN') RETURNING id`.execute(db);
    await sql`INSERT INTO langkah_persetujuan (persetujuan_id, pemohon_id, urutan, peran_penyetuju, tindakan)
              VALUES (${persetujuan.rows[0].id}, ${id}, 1, 'OWNER', 'SETUJUI')`.execute(db);
    await sql`INSERT INTO kejadian (jenis, peran_tujuan, jenis_objek, objek_id, pelaku_id)
              VALUES ('PERSETUJUAN_DIBUTUHKAN', 'OWNER', 'persetujuan', ${persetujuan.rows[0].id}, ${id})`.execute(db);

    await mundurkanSemuaMigrasi(db);
    for (const tabel of TABEL_AKSES) expect(await tabelAda(tabel)).toBe(false);
    await jalankanMigrasiSampaiTerbaru(db);
    const peran = await sql<{ n: number }>`SELECT count(*)::int AS n FROM peran`.execute(db);
    expect(peran.rows[0]?.n).toBe(8);
  });

  it("memundurkan data awal peran tidak menghapus peran yang sedang dipakai akun", async () => {
    await kosongkanDataAkses(db);
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
      VALUES ('Uji Migrasi', '081299990001', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id)
              SELECT ${rows[0].id}, id FROM peran WHERE kode = 'DESAINER'`.execute(db);

    await mundurkanMigrasiMaster();
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0010_data_awal_pengaturan"]);
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0009_tabel_pengaturan"]);
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0008_jejak_audit"]);
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0007_dua_langkah"]);
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0006_penguncian_masuk_tantangan"]);
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0005_data_awal_peran_hak_akses"]);
    const sisa = await sql<{ kode: string }>`SELECT kode FROM peran`.execute(db);
    expect(sisa.rows.map((r) => r.kode)).toEqual(["DESAINER"]);
    const hak = await sql<{ n: number }>`SELECT count(*)::int AS n FROM hak_akses`.execute(db);
    expect(hak.rows[0]?.n).toBe(0);

    await jalankanMigrasiSampaiTerbaru(db);
    const peran = await sql<{ n: number }>`SELECT count(*)::int AS n FROM peran`.execute(db);
    expect(peran.rows[0]?.n).toBe(8);
    await kosongkanDataAkses(db);
  });
});

describe("0010 data awal pengaturan", () => {
  it("mundur menghapus data awal lalu maju mengisinya lagi dengan nilai keputusan Owner", async () => {
    await kosongkanDataAkses(db);
    await mundurkanMigrasiMaster();
    expect(await mundurkanSatuMigrasi(db)).toEqual(["0010_data_awal_pengaturan"]);
    const kosong = await sql<{ n: number }>`SELECT count(*)::int AS n FROM pengaturan`.execute(db);
    expect(kosong.rows[0]?.n).toBe(0);

    await jalankanMigrasiSampaiTerbaru(db);
    const { rows } = await sql<{ kunci: string; nilai_awal_angka: string | null }>`
      SELECT kunci, nilai_awal_angka FROM pengaturan ORDER BY urutan`.execute(db);
    expect(rows).toHaveLength(13);
    expect(rows.find((r) => r.kunci === "dp_persen")?.nilai_awal_angka).toBe("5000");
  });
});

describe("0001 fungsi tolak_ubah_hapus (tabel append-only)", () => {
  const dbAplikasi = buatDbAplikasiTes();

  beforeAll(async () => {
    await sql`DROP TABLE IF EXISTS uji_append_only`.execute(db);
    await sql`CREATE TABLE uji_append_only (id INTEGER PRIMARY KEY, catatan TEXT NOT NULL)`.execute(db);
    await sql`CREATE TRIGGER uji_append_only_kunci BEFORE UPDATE OR DELETE ON uji_append_only
              FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus()`.execute(db);
  });

  afterAll(async () => {
    await sql`DROP TABLE IF EXISTS uji_append_only`.execute(db);
    await dbAplikasi.destroy();
  });

  it("role aplikasi boleh menambah baris", async () => {
    await expect(
      sql`INSERT INTO uji_append_only VALUES (1, 'awal')`.execute(dbAplikasi),
    ).resolves.toBeDefined();
  });

  it("UPDATE ditolak dengan galat restrict_violation dan pesan bahasa Indonesia", async () => {
    await expect(sql`UPDATE uji_append_only SET catatan = 'ubah'`.execute(dbAplikasi)).rejects.toMatchObject({
      code: "23001",
      message: "Data uji_append_only tidak boleh diubah atau dihapus. Gunakan transaksi pembalik.",
    });
  });

  it("DELETE ditolak dengan galat restrict_violation", async () => {
    await expect(sql`DELETE FROM uji_append_only`.execute(dbAplikasi)).rejects.toMatchObject({ code: "23001" });
  });

  it("migrasi mundur ditolak selama fungsi masih dipakai trigger (tidak ada CASCADE diam-diam)", async () => {
    await expect(mundurkanSemuaMigrasi(db)).rejects.toThrow(/Migrasi mundur gagal di "0001_fungsi_tolak_ubah_hapus"/);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(true);
  });
});
