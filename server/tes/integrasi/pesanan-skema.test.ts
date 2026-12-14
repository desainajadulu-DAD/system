import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TRANSISI_PRD_5_2 } from "@/db/migrasi/0031_pesanan_dua_jalur";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan } from "../bantuan";
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-034: batasan basis data pesanan dua jalur (migrasi 0031; PSN-01, PSN-02, PSN-03) sebagai pengaman terakhir.
 * Aturan lengkap diperiksa server di `src/modul/pesanan`.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let admin = "";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
    VALUES ('Uji Admin', '081299980001', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
  admin = rows[0].id;
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

async function galat(kerja: Promise<unknown>): Promise<string> {
  try {
    await kerja;
  } catch (e) {
    return (e as { constraint?: string; message: string }).constraint ?? (e as Error).message;
  }
  throw new Error("Perintah seharusnya ditolak basis data.");
}

async function pesananPenawaran(nomor = "PSN-2026-00001"): Promise<{ id: string; pekerjaanId: string; versiId: string; penawaranId: string }> {
  const p = await buatPenawaranUji(db, admin, {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
  });
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pesanan (nomor, sumber, status, pelanggan_id, nama_pelanggan, total_rp, jalur, judul, penawaran_id, versi_penawaran_id,
      dp_syarat_rp, dibuat_oleh)
    VALUES (${nomor}, 'PENAWARAN', 'MENUNGGU_DP', ${p.pelangganId}, 'Pelanggan Uji', ${p.totalRp}, 'CETAK', 'Spanduk uji',
      ${p.penawaranId}, ${p.versiId}, ${p.terminRp[0]}, ${admin})
    RETURNING id`.execute(db);
  const { rows: k } = await sql<{ id: string }>`
    INSERT INTO pekerjaan (pesanan_id, jalur, status, dibuat_oleh) VALUES (${rows[0].id}, 'CETAK', 'MENUNGGU_DP', ${admin}) RETURNING id`.execute(db);
  return { id: rows[0].id, pekerjaanId: k[0].id, versiId: p.versiId, penawaranId: p.penawaranId };
}

describe("pesanan dari penawaran", () => {
  it("wajib merujuk penawaran, versi, judul, dan syarat DP", async () => {
    const p = await buatPenawaranUji(db, admin, {
      baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 1, satuan: "lembar", hargaSatuanRp: 50_000 }],
    });
    expect(
      await galat(sql`
        INSERT INTO pesanan (nomor, sumber, status, total_rp, jalur, judul, penawaran_id, versi_penawaran_id)
        VALUES ('PSN-2026-00009', 'PENAWARAN', 'MENUNGGU_DP', 50000, 'CETAK', 'Spanduk', ${p.penawaranId}, ${p.versiId})`.execute(db)),
    ).toBe("pesanan_penawaran_lengkap");
    expect(
      await galat(sql`
        INSERT INTO pesanan (nomor, sumber, status, total_rp, jalur, judul, penawaran_id, versi_penawaran_id, dp_syarat_rp)
        VALUES ('PSN-2026-00009', 'PENAWARAN', 'MENUNGGU_DP', 50000, 'CETAK', 'Spanduk', ${p.penawaranId}, ${p.versiId}, 60000)`.execute(db)),
    ).toBe("pesanan_dp_tidak_melebihi_total");
  });

  it("satu penawaran hanya menjadi satu pesanan", async () => {
    const a = await pesananPenawaran();
    expect(
      await galat(sql`
        INSERT INTO pesanan (nomor, sumber, status, total_rp, jalur, judul, penawaran_id, versi_penawaran_id, dp_syarat_rp)
        VALUES ('PSN-2026-00002', 'PENAWARAN', 'MENUNGGU_DP', 200000, 'CETAK', 'Spanduk', ${a.penawaranId}, ${a.versiId}, 100000)`.execute(db)),
    ).toBe("pesanan_satu_per_penawaran");
  });

  it("rujukan penawaran, jalur, dan salinan uang terkunci; catatan dan tenggat boleh berubah", async () => {
    const a = await pesananPenawaran();
    await sql`UPDATE pesanan SET catatan = 'Ambil sore', tenggat = '2026-12-20', versi = versi + 1 WHERE id = ${a.id}`.execute(db);
    for (const ubah of [sql`jalur = 'PROYEK'`, sql`dp_syarat_rp = 1`, sql`diskon_rp = 5`, sql`biaya_tambahan_rp = 5`, sql`total_rp = 1`]) {
      expect(await galat(sql`UPDATE pesanan SET ${ubah} WHERE id = ${a.id}`.execute(db))).toMatch(/tidak boleh diubah/);
    }
    // Role aplikasi tidak punya hak DELETE; role migrasi pun ditolak trigger.
    expect(await galat(sql`DELETE FROM pesanan WHERE id = ${a.id}`.execute(dbMigrasi))).toMatch(/tidak boleh dihapus/);
  });
});

describe("pekerjaan dan transisi status (PRD 5.2)", () => {
  it("tabel transisi berisi 18 panah diagram dan tidak bisa diubah", async () => {
    const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM transisi_status_pesanan`.execute(db);
    expect(rows[0].n).toBe(TRANSISI_PRD_5_2.length);
    expect(TRANSISI_PRD_5_2).toHaveLength(18);
    expect(await galat(sql`DELETE FROM transisi_status_pesanan WHERE dari_status = 'QC'`.execute(db))).toMatch(/permission denied/);
    expect(await galat(sql`DELETE FROM transisi_status_pesanan WHERE dari_status = 'QC'`.execute(dbMigrasi))).toMatch(/tidak boleh diubah atau dihapus/);
    expect(await galat(sql`INSERT INTO transisi_status_pesanan (dari_status, ke_status) VALUES ('QC', 'QC')`.execute(dbMigrasi))).toBe(
      "transisi_status_pesanan_beda",
    );
  });

  it("status pekerjaan hanya berpindah lewat transisi sah", async () => {
    const a = await pesananPenawaran();
    await sql`UPDATE pekerjaan SET status = 'PROSES_DESAIN' WHERE id = ${a.pekerjaanId}`.execute(db);
    expect(await galat(sql`UPDATE pekerjaan SET status = 'QC' WHERE id = ${a.pekerjaanId}`.execute(db))).toBe("pekerjaan_transisi_sah");
    expect(await galat(sql`UPDATE pekerjaan SET status = 'SELESAI' WHERE id = ${a.pekerjaanId}`.execute(db))).toBe("pekerjaan_transisi_sah");
    await sql`UPDATE pekerjaan SET status = 'MENUNGGU_PERSETUJUAN_DESAIN' WHERE id = ${a.pekerjaanId}`.execute(db);
    await sql`UPDATE pekerjaan SET status = 'PRODUKSI' WHERE id = ${a.pekerjaanId}`.execute(db);
    await sql`UPDATE pekerjaan SET status = 'QC' WHERE id = ${a.pekerjaanId}`.execute(db);
    expect(await galat(sql`UPDATE pekerjaan SET status = 'DIBATALKAN' WHERE id = ${a.pekerjaanId}`.execute(db))).toBe("pekerjaan_transisi_sah");
  });

  it("satu pekerjaan per jalur; pesanan dan jalur pekerjaan terkunci; tidak bisa dihapus", async () => {
    const a = await pesananPenawaran();
    expect(
      await galat(sql`INSERT INTO pekerjaan (pesanan_id, jalur, status) VALUES (${a.id}, 'CETAK', 'MENUNGGU_DP')`.execute(db)),
    ).toBe("pekerjaan_satu_per_jalur");
    expect(await galat(sql`UPDATE pekerjaan SET jalur = 'PROYEK' WHERE id = ${a.pekerjaanId}`.execute(db))).toMatch(/tidak boleh diubah/);
    expect(await galat(sql`DELETE FROM pekerjaan WHERE id = ${a.pekerjaanId}`.execute(db))).toMatch(/permission denied/);
    expect(await galat(sql`DELETE FROM pekerjaan WHERE id = ${a.pekerjaanId}`.execute(dbMigrasi))).toMatch(/tidak boleh dihapus/);
  });

  it("riwayat status append-only", async () => {
    const a = await pesananPenawaran();
    const { rows } = await sql<{ id: string }>`
      INSERT INTO riwayat_status_pesanan (pesanan_id, ke_status, tindakan, oleh) VALUES (${a.id}, 'MENUNGGU_DP', 'BUAT_PESANAN', ${admin})
      RETURNING id`.execute(db);
    expect(await galat(sql`UPDATE riwayat_status_pesanan SET catatan = 'x' WHERE id = ${rows[0].id}`.execute(db))).toMatch(
      /tidak boleh diubah atau dihapus/,
    );
    expect(await galat(sql`DELETE FROM riwayat_status_pesanan WHERE id = ${rows[0].id}`.execute(dbMigrasi))).toMatch(/tidak boleh diubah atau dihapus/);
    expect(
      await galat(sql`
        INSERT INTO riwayat_status_pesanan (pesanan_id, dari_status, ke_status, tindakan) VALUES (${a.id}, 'QC', 'QC', 'LULUS_QC')`.execute(db)),
    ).toBe("riwayat_status_pesanan_berubah");
  });
});

describe("item pesanan dari penawaran", () => {
  it("salinan baris penawaran wajib merujuk pekerjaan dan baris asal; baris kasir tetap wajib produk", async () => {
    const a = await pesananPenawaran();
    const { rows: ip } = await sql<{ id: string }>`
      SELECT i.id FROM item_penawaran i WHERE i.versi_penawaran_id = ${a.versiId} ORDER BY urutan LIMIT 1`.execute(db);
    await sql`
      INSERT INTO item_pesanan (pesanan_id, urutan, pekerjaan_id, item_penawaran_id, nama_produk, spesifikasi, lebar_cm, tinggi_cm,
        satuan, harga_satuan_rp, jumlah, subtotal_rp)
      VALUES (${a.id}, 1, ${a.pekerjaanId}, ${ip[0].id}, ${"Spanduk uji ".repeat(20).trim()}, 'Flexi 280 g', 300, 100,
        'lembar', 100000, 2, 200000)`.execute(db);
    expect(
      await galat(sql`
        INSERT INTO item_pesanan (pesanan_id, urutan, nama_produk, satuan, harga_satuan_rp, jumlah, subtotal_rp)
        VALUES (${a.id}, 2, 'Tanpa asal', 'lembar', 1000, 1, 1000)`.execute(db)),
    ).toBe("item_pesanan_asal_lengkap");
    expect(
      await galat(sql`
        INSERT INTO item_pesanan (pesanan_id, urutan, pekerjaan_id, item_penawaran_id, nama_produk, lebar_cm, satuan, harga_satuan_rp, jumlah, subtotal_rp)
        VALUES (${a.id}, 3, ${a.pekerjaanId}, ${ip[0].id}, 'Ukuran setengah', 300, 'lembar', 1000, 1, 1000)`.execute(db)),
    ).toBe("item_pesanan_ukuran_lengkap");
  });
});
