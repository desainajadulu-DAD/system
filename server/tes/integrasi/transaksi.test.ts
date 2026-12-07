import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { denganTransaksi } from "@/db/transaksi";
import { buatDbMigrasiTes } from "../bantuan";

const db = buatDbMigrasiTes();

async function jumlahBaris(): Promise<number> {
  const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM uji_transaksi`.execute(db);
  return rows[0]?.n ?? -1;
}

beforeAll(async () => {
  await sql`DROP TABLE IF EXISTS uji_transaksi`.execute(db);
  await sql`CREATE TABLE uji_transaksi (id INTEGER PRIMARY KEY)`.execute(db);
});

beforeEach(async () => {
  await sql`TRUNCATE uji_transaksi`.execute(db);
});

afterAll(async () => {
  await sql`DROP TABLE IF EXISTS uji_transaksi`.execute(db);
  await db.destroy();
});

describe("denganTransaksi", () => {
  it("menyimpan semua perubahan bila fungsi selesai dan mengembalikan hasilnya", async () => {
    const hasil = await denganTransaksi(db, async (trx) => {
      await sql`INSERT INTO uji_transaksi VALUES (1), (2)`.execute(trx);
      return "selesai";
    });
    expect(hasil).toBe("selesai");
    expect(await jumlahBaris()).toBe(2);
  });

  it("membatalkan semua perubahan bila fungsi melempar galat, dan galatnya diteruskan", async () => {
    await expect(
      denganTransaksi(db, async (trx) => {
        await sql`INSERT INTO uji_transaksi VALUES (1)`.execute(trx);
        throw new Error("gagal di tengah jalan");
      }),
    ).rejects.toThrow("gagal di tengah jalan");
    expect(await jumlahBaris()).toBe(0);
  });

  it("membatalkan semua perubahan bila salah satu perintah SQL gagal", async () => {
    await expect(
      denganTransaksi(db, async (trx) => {
        await sql`INSERT INTO uji_transaksi VALUES (1)`.execute(trx);
        await sql`INSERT INTO uji_transaksi VALUES (1)`.execute(trx); // kunci ganda
      }),
    ).rejects.toMatchObject({ code: "23505" });
    expect(await jumlahBaris()).toBe(0);
  });

  it("memakai tingkat isolasi yang diminta", async () => {
    const tingkat = await denganTransaksi(
      db,
      async (trx) => {
        const { rows } = await sql<{ t: string }>`SELECT current_setting('transaction_isolation') AS t`.execute(trx);
        return rows[0]?.t;
      },
      { isolasi: "serializable" },
    );
    expect(tingkat).toBe("serializable");
  });
});
