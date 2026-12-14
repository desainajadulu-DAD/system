import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriKatalogServer } from "@/app/(kelola)/katalog/_data/repositori-katalog-server";
import type { Pelaku } from "@/app/(kelola)/_umum/peran-contoh";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatProdukAwal } from "@/modul/master/data-awal";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-021 KB-K: layar katalog dengan sumber data `api` memakai layanan server yang sama dengan `/api/v1/master/*`,
 * dengan hak akses yang sama, dan hasilnya berbentuk sama dengan repositori contoh (HasilApi sesuai kontrak).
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
const repo = buatRepositoriKatalogServer();

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  pelaku.set("OWNER", { id: owner.id, nama: "Pemilik", peran: "OWNER" });
  let nomor = 80;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"] as const) {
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

describe("repositori katalog sumber api", () => {
  it("Admin membaca daftar yang sama dengan data awal; Desainer ditolak", async () => {
    const hasil = await repo.daftar(orang("ADMIN"));
    expect(hasil.ok && hasil.data.produk.map((r) => r.produk)).toEqual(buatProdukAwal());
    expect(await repo.daftar(orang("DESAINER"))).toMatchObject({ ok: false, status: 403, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("satuan untuk semua peran internal; produk tidak dikenal 404", async () => {
    const satuan = await repo.satuan(orang("DESAINER"));
    expect(satuan.ok && satuan.data).toHaveLength(19);
    expect(await repo.detail(orang("OWNER"), "P99")).toMatchObject({ ok: false, status: 404, galat: { kode: "TIDAK_DITEMUKAN" } });
  });

  it("Manager mengubah dan mengajukan harga; Admin ditolak; isi tidak sah ditolak dengan pesan", async () => {
    const awal = await repo.detail(orang("MANAGER"), "P02");
    if (!awal.ok) throw new Error("detail gagal");
    const p = awal.data.produk;
    const isi = {
      kunciIdempotensi: randomUUID(),
      nama: p.nama,
      kategori: p.kategori,
      subkategori: "Kanvas",
      satuanJual: p.satuanJual,
      satuanProduksi: p.satuanProduksi,
      satuanPembelian: p.satuanPembelian,
      estimasi: p.estimasi,
      bolehKasir: p.bolehKasir,
      wajibCatatanKasir: p.wajibCatatanKasir,
      perluDikerjakanKasir: p.perluDikerjakanKasir,
      varian: p.varian,
    };
    expect(await repo.ubah(orang("ADMIN"), "P02", isi)).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
    const ubah = await repo.ubah(orang("MANAGER"), "P02", isi);
    expect(ubah.ok && ubah.data.produk.subkategori).toBe("Kanvas");
    expect(await repo.ubah(orang("MANAGER"), "P02", { ...isi, nama: "" })).toMatchObject({
      ok: false,
      status: 400,
      galat: { kode: "VALIDASI_GAGAL" },
    });

    // Harga uji fiktif, hanya untuk memeriksa alur.
    const harga = await repo.ajukanHarga(orang("MANAGER"), "P02", {
      kunciIdempotensi: randomUUID(),
      tingkat: [{ idVarian: "P02-V1", jumlahMin: 100, jumlahMaks: null, hargaRp: 15_000 }],
      berlakuMulai: "2099-01-01",
      alasan: "Harga uji fiktif",
    });
    expect(harga).toMatchObject({ ok: true, status: 201, data: { id: "HRG-P02-1", status: "MENUNGGU_PERSETUJUAN" } });
    const putus = await repo.putuskanHarga(orang("OWNER"), "HRG-P02-1", {
      kunciIdempotensi: randomUUID(),
      keputusan: "SETUJUI",
      catatan: null,
    });
    expect(putus).toMatchObject({ ok: true, data: { status: "DISETUJUI" } });
  });
});
