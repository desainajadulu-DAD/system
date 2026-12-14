import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriPengaturanServer } from "@/app/(kelola)/pengaturan/_data/repositori-pengaturan-server";
import type { Pelaku } from "@/app/(kelola)/_umum/peran-contoh";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { tanggalWib } from "@/umum/waktu";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanRiwayatPengaturan } from "../bantuan";

/**
 * TASK-016 KB-K dan keputusan N28: layar pengaturan web dengan sumber data `api` memakai layanan server yang sama
 * dengan `/api/v1/pengaturan`, dengan hak akses yang sama (hanya Owner).
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const repo = buatRepositoriPengaturanServer();
let owner: Pelaku;
let manager: Pelaku;

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  const akun = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  owner = { id: akun.id, nama: "Pemilik", peran: "OWNER" };
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES ('Uji Manager', '081200000091', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${akun.id}) RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${akun.id} FROM peran WHERE kode = 'MANAGER'`.execute(db);
  manager = { id: rows[0].id, nama: "Uji Manager", peran: "MANAGER" };
});

afterAll(async () => {
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("repositori pengaturan sumber api", () => {
  it("Owner membaca dan mengubah pengaturan; perubahan masuk riwayat", async () => {
    const daftar = await repo.daftar(owner);
    expect(daftar.ok && daftar.data.some((p) => p.kunci === "batas_persetujuan_owner")).toBe(true);
    // Angka uji fiktif, bukan keputusan Owner.
    const ubah = await repo.ubah(owner, "batas_persetujuan_owner", {
      nilai: 40_000,
      berlakuMulai: tanggalWib(new Date()),
      alasan: "Uji penyambungan layar",
    });
    expect(ubah.ok).toBe(true);
    const riwayat = await repo.riwayat(owner);
    expect(riwayat.ok && riwayat.data.map((r) => r.kunci)).toContain("batas_persetujuan_owner");
  });

  it("Manager ditolak membaca maupun mengubah (PGT hanya Owner)", async () => {
    expect(await repo.daftar(manager)).toMatchObject({ ok: false, status: 403 });
    expect(await repo.ubah(manager, "batas_persetujuan_owner", { nilai: 1, berlakuMulai: "2027-01-01", alasan: "x" })).toMatchObject({
      ok: false,
      status: 403,
    });
  });
});
