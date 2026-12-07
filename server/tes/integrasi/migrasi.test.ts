import { readdir } from "node:fs/promises";
import path from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { daftarMigrasi } from "@/db/migrasi";
import { jalankanMigrasiSampaiTerbaru, mundurkanSemuaMigrasi, mundurkanSatuMigrasi } from "@/db/migrator";
import { buatDbAplikasiTes, buatDbMigrasiTes } from "../bantuan";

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

describe("migrasi maju dan mundur di basis data kosong", () => {
  it("mundur sampai kosong lalu maju lagi tanpa galat", async () => {
    await mundurkanSemuaMigrasi(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(false);

    await jalankanMigrasiSampaiTerbaru(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(true);

    await mundurkanSatuMigrasi(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(false);

    await jalankanMigrasiSampaiTerbaru(db);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(true);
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
    await expect(mundurkanSatuMigrasi(db)).rejects.toThrow(/Migrasi mundur gagal/);
    expect(await fungsiAda("tolak_ubah_hapus")).toBe(true);
  });
});
