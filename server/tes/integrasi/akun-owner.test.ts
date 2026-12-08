import { sql } from "kysely";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buatAkunOwnerAwal, GalatAkunOwner } from "@/modul/akses/akun-owner";
import { cocokkanKataSandi } from "@/modul/akses/kata-sandi";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/** TASK-010 langkah 3: akun awal Owner dibuat sekali lewat skrip, kata sandi dari variabel lingkungan. */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();

const MASUKAN = { nama: "Pemilik Uji", nomorHp: "+6281200009999", kataSandi: "sandi-owner-uji-panjang" };

beforeEach(async () => {
  await kosongkanDataAkses(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("buatAkunOwnerAwal", () => {
  it("membuat akun Owner aktif dengan nomor dinormalkan dan kata sandi ter-hash", async () => {
    const { id } = await buatAkunOwnerAwal(db, MASUKAN);
    const { rows } = await sql<{ nomor_hp: string; status: string; kode: string; kata_sandi_hash: string }>`
      SELECT p.nomor_hp, p.status, r.kode, p.kata_sandi_hash
      FROM pengguna p JOIN peran_pengguna pp ON pp.pengguna_id = p.id JOIN peran r ON r.id = pp.peran_id
      WHERE p.id = ${id}`.execute(db);
    expect(rows[0]).toMatchObject({ nomor_hp: "081200009999", status: "AKTIF", kode: "OWNER" });
    await expect(cocokkanKataSandi(MASUKAN.kataSandi, rows[0].kata_sandi_hash)).resolves.toBe(true);
  });

  it("menolak dijalankan kedua kali bila akun Owner sudah ada", async () => {
    await buatAkunOwnerAwal(db, MASUKAN);
    await expect(buatAkunOwnerAwal(db, { ...MASUKAN, nomorHp: "081200008888" })).rejects.toThrow(
      new GalatAkunOwner("Akun Owner sudah ada. Skrip ini hanya untuk akun Owner pertama."),
    );
  });

  it("dua pemanggilan bersamaan hanya membuat satu Owner", async () => {
    const hasil = await Promise.allSettled([
      buatAkunOwnerAwal(db, MASUKAN),
      buatAkunOwnerAwal(db, { ...MASUKAN, nomorHp: "081200008888" }),
    ]);
    expect(hasil.filter((h) => h.status === "fulfilled")).toHaveLength(1);
    const { rows } = await sql<{ n: number }>`
      SELECT count(*)::int AS n FROM peran_pengguna pp JOIN peran r ON r.id = pp.peran_id
      WHERE r.kode = 'OWNER'`.execute(db);
    expect(rows[0]?.n).toBe(1);
  });

  it("menolak nomor HP yang sudah dipakai akun lain", async () => {
    await sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
              VALUES ('Lain', '081200009999', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ')`.execute(db);
    await expect(buatAkunOwnerAwal(db, MASUKAN)).rejects.toThrow(new GalatAkunOwner("Nomor HP sudah dipakai akun lain."));
  });

  it.each([
    [{ ...MASUKAN, kataSandi: "pendek" }, /OWNER_KATA_SANDI minimal 12 karakter/],
    [{ ...MASUKAN, nomorHp: "12345" }, /OWNER_NOMOR_HP/],
    [{ ...MASUKAN, nama: "  " }, /OWNER_NAMA wajib diisi/],
    [{}, /OWNER_NAMA/],
  ])("menolak masukan tidak sah tanpa menampilkan kata sandi (%#)", async (masukan, pesan) => {
    const galat = await buatAkunOwnerAwal(db, masukan).catch((g: unknown) => g);
    expect(galat).toBeInstanceOf(GalatAkunOwner);
    expect((galat as Error).message).toMatch(pesan);
    expect((galat as Error).message).not.toContain("pendek");
  });
});
