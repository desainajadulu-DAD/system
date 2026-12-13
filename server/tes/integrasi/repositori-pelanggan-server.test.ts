import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriPelangganServer } from "@/app/(kelola)/pelanggan/_data/repositori-pelanggan-server";
import type { Pelaku } from "@/app/(kelola)/_umum/peran-contoh";
import { skemaDetailPelanggan, skemaRingkasanPelanggan, type PermintaanUbahPelanggan } from "@/kontrak/pelanggan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-024 KB-K: layar pelanggan dengan sumber data `api` memakai layanan server yang sama dengan
 * `/api/v1/pelanggan/*`, dengan hak akses yang sama, dan hasilnya berbentuk sama dengan repositori contoh.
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
const pelaku = new Map<string, Pelaku>();
const repo = buatRepositoriPelangganServer();

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  pelaku.set("OWNER", { id: owner.id, nama: "Pemilik", peran: "OWNER" });
  let nomor = 70;
  for (const peran of ["MANAGER", "ADMIN", "PRODUKSI"] as const) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    pelaku.set(peran, { id: rows[0].id, nama: `Uji ${peran}`, peran });
  }
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const orang = (peran: string): Pelaku => {
  const p = pelaku.get(peran);
  if (p === undefined) throw new Error(peran);
  return p;
};

const isian: PermintaanUbahPelanggan = {
  nama: "Dewi Lestari",
  namaUsaha: null,
  whatsapp: "081200001003",
  jenis: "KORPORAT",
  sumber: "SITUS",
  alamat: [],
  izin: { promosiWhatsapp: false, portofolio: true },
};

describe("repositori pelanggan sumber api", () => {
  it("Admin menambah, mengubah, dan mencari; hasilnya sesuai kontrak", async () => {
    const dibuat = await repo.buat(orang("ADMIN"), { kunciIdempotensi: randomUUID(), ...isian });
    expect(dibuat.ok && dibuat.status).toBe(201);
    if (!dibuat.ok) return;
    skemaDetailPelanggan.parse(dibuat.data);

    const diubah = await repo.ubah(orang("ADMIN"), dibuat.data.id, { ...isian, namaUsaha: "PT Contoh Dewi" });
    expect(diubah.ok && diubah.data.namaUsaha).toBe("PT Contoh Dewi");

    const daftar = await repo.daftar(orang("MANAGER"), { cari: "contoh dewi" });
    expect(daftar.ok && daftar.data.map((p) => skemaRingkasanPelanggan.parse(p).id)).toEqual([dibuat.data.id]);

    const cek = await repo.cekWhatsapp(orang("OWNER"), "081200001003");
    expect(cek.ok && cek.data.terdaftar?.id).toBe(dibuat.data.id);
  });

  it("nomor ganda dan id tidak dikenal menjadi galat kontrak, bukan pengecualian", async () => {
    const ganda = await repo.buat(orang("OWNER"), { kunciIdempotensi: randomUUID(), ...isian, nama: "Orang Lain" });
    expect(!ganda.ok && ganda.galat.kode).toBe("NOMOR_WA_SUDAH_TERDAFTAR");
    const hilang = await repo.detail(orang("OWNER"), "plg-contoh-01");
    expect(!hilang.ok && hilang.galat.kode).toBe("TIDAK_DITEMUKAN");
  });

  it("Manager tidak menambah; PRODUKSI tidak membaca apa pun", async () => {
    const manager = await repo.buat(orang("MANAGER"), { kunciIdempotensi: randomUUID(), ...isian, whatsapp: "081200001004" });
    expect(!manager.ok && manager.galat.kode).toBe("AKSES_DITOLAK");
    for (const hasil of [
      await repo.daftar(orang("PRODUKSI"), {}),
      await repo.cekWhatsapp(orang("PRODUKSI"), "081200001003"),
    ]) {
      expect(!hasil.ok && hasil.galat.kode).toBe("AKSES_DITOLAK");
    }
  });
});
