import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getSatuan } from "@/app/api/v1/master/satuan/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointDaftarSatuan } from "@/kontrak/master/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { punyaHak } from "@/modul/akses/izin";
import { buatSesi } from "@/modul/akses/sesi";
import { DATA_SATUAN } from "@/modul/master/data-awal";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-019: master satuan dan konversi (F-017; MST-01, MST-04).
 * Kriteria: kode satuan ganda ditolak; konversi tanpa bahan atau kemasan ditolak; konversi berupa pecahan
 * bilangan bulat yang nilainya tidak bisa diubah. Semua tindakan memakai role aplikasi, sama seperti server.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;

let tokenDesainer: string;

/** Kode galat PostgreSQL dan nama batasannya dari janji yang diharapkan gagal. */
async function galatPg(janji: Promise<unknown>): Promise<{ kode: string; batasan?: string }> {
  try {
    await janji;
  } catch (galat) {
    const g = galat as { code?: string; constraint?: string };
    return { kode: g.code ?? "", batasan: g.constraint };
  }
  throw new Error("Perintah seharusnya ditolak basis data.");
}

/**
 * Penghapusan yang ditolak foreign key `ON DELETE RESTRICT`: PostgreSQL versi CI menjawab `23001`
 * (restrict_violation), versi lokal lama `23503` (foreign_key_violation). Keduanya berarti ditolak.
 */
const DITOLAK_RESTRICT = ["23001", "23503"];

async function idSatuan(kode: string): Promise<string> {
  const { rows } = await sql<{ id: string }>`SELECT id FROM satuan WHERE kode = ${kode}`.execute(db);
  return rows[0].id;
}

async function buatBahan(kode: string, satuanPakai = "LBR"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO bahan (kode, nama, satuan_pakai_id) VALUES (${kode}, ${`Bahan ${kode}`}, ${await idSatuan(satuanPakai)})
    RETURNING id`.execute(db);
  return rows[0].id;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES ('Uji Desainer', '081200000031', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id}) RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = 'DESAINER'`.execute(db);
  tokenDesainer = (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token;
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("GET /api/v1/master/satuan", () => {
  it("semua peran internal (termasuk Desainer tanpa hak MST) membaca 19 satuan resmi sesuai kontrak", async () => {
    const res = await getSatuan(
      new Request("http://localhost/api/v1/master/satuan", { headers: { Authorization: `Bearer ${tokenDesainer}` } }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(200);
    const isi = endpointDaftarSatuan.respons.skema.parse(await res.json());
    // Basis data dan data contoh layar (TASK-023) sama persis, agar layar tidak berubah saat tersambung.
    expect(isi.satuan).toEqual(DATA_SATUAN);
    expect(isi.satuan.map((s) => s.kode).at(-1)).toBe("BLOK");
  });

  it("tanpa sesi ditolak 401", async () => {
    const res = await getSatuan(new Request("http://localhost/api/v1/master/satuan"), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
  });

  it("satuan nonaktif tidak ikut dibaca", async () => {
    await sql`UPDATE satuan SET status = 'NONAKTIF' WHERE kode = 'JAM'`.execute(db);
    const res = await getSatuan(
      new Request("http://localhost/api/v1/master/satuan", { headers: { Authorization: `Bearer ${tokenDesainer}` } }),
      { params: Promise.resolve({}) },
    );
    const isi = endpointDaftarSatuan.respons.skema.parse(await res.json());
    expect(isi.satuan.map((s) => s.kode)).not.toContain("JAM");
    await sql`UPDATE satuan SET status = 'AKTIF' WHERE kode = 'JAM'`.execute(db);
  });
});

describe("tabel satuan (MST-01)", () => {
  it("kode satuan ganda ditolak", async () => {
    const g = await galatPg(sql`INSERT INTO satuan (kode, simbol, nama, penggunaan, urutan)
      VALUES ('PCS', 'pcs', 'Ganda', 'Uji', 99)`.execute(db));
    expect(g).toEqual({ kode: "23505", batasan: "satuan_kode_unik" });
  });

  it("kode satuan tidak bisa diubah; satuan yang dipakai bahan tidak bisa dihapus", async () => {
    expect((await galatPg(sql`UPDATE satuan SET kode = 'PCS2' WHERE kode = 'PCS'`.execute(db))).kode).toBe("23001");
    await buatBahan("KERTAS-UJI-HAPUS", "GR");
    expect(DITOLAK_RESTRICT).toContain((await galatPg(sql`DELETE FROM satuan WHERE kode = 'GR'`.execute(db))).kode);
  });

  it("kode yang tidak sesuai format ditolak", async () => {
    const g = await galatPg(sql`INSERT INTO satuan (kode, simbol, nama, penggunaan, urutan)
      VALUES ('rim', 'rim', 'Rim', 'Uji', 98)`.execute(db));
    expect(g).toEqual({ kode: "23514", batasan: "satuan_kode_format" });
  });
});

describe("tabel konversi_satuan (MST-04)", () => {
  it("konversi tanpa bahan atau kemasan ditolak", async () => {
    const g = await galatPg(sql`INSERT INTO konversi_satuan (satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${await idSatuan("ROLL")}, ${await idSatuan("M")}, 50, 1, 'Label pemasok')`.execute(db));
    expect(g).toEqual({ kode: "23514", batasan: "konversi_satuan_terikat_acuan" });
  });

  it("pecahan bilangan bulat positif; satuan asal dan tujuan berbeda", async () => {
    const bahan = await buatBahan("VINYL-UJI");
    const roll = await idSatuan("ROLL");
    const m = await idSatuan("M");
    const nol = await galatPg(sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${roll}, ${m}, 0, 1, 'Uji')`.execute(db));
    expect(nol).toEqual({ kode: "23514", batasan: "konversi_satuan_pembilang_positif" });
    const desimal = await galatPg(sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${roll}, ${m}, '2.5', 1, 'Uji')`.execute(db));
    expect(desimal.kode).toBe("22P02");
    const sama = await galatPg(sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${roll}, ${roll}, 1, 1, 'Uji')`.execute(db));
    expect(sama).toEqual({ kode: "23514", batasan: "konversi_satuan_asal_beda_tujuan" });
  });

  it("nilai konversi tidak bisa diubah; koreksi dengan menonaktifkan lalu membuat baris baru", async () => {
    const bahan = await buatBahan("KERTAS-UJI");
    const rim = await idSatuan("PCS");
    const lbr = await idSatuan("LBR");
    const { rows } = await sql<{ id: string }>`
      INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${rim}, ${lbr}, 500, 1, 'Label pemasok') RETURNING id`.execute(db);
    const id = rows[0].id;

    expect((await galatPg(sql`UPDATE konversi_satuan SET pembilang = 480 WHERE id = ${id}`.execute(db))).kode).toBe("23001");
    const ganda = await galatPg(sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${rim}, ${lbr}, 480, 1, 'Hasil hitung ulang')`.execute(db));
    expect(ganda).toEqual({ kode: "23505", batasan: "konversi_satuan_bahan_aktif_unik" });

    await sql`UPDATE konversi_satuan SET status = 'NONAKTIF', versi = versi + 1 WHERE id = ${id}`.execute(db);
    await sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${rim}, ${lbr}, 480, 1, 'Hasil hitung ulang')`.execute(db);
    const { rows: semua } = await sql<{ pembilang: string; status: string }>`
      SELECT pembilang, status FROM konversi_satuan WHERE bahan_id = ${bahan} ORDER BY dibuat_pada, pembilang DESC`.execute(db);
    expect(semua).toEqual([
      { pembilang: "500", status: "NONAKTIF" },
      { pembilang: "480", status: "AKTIF" },
    ]);
  });

  it("bahan yang sudah dipakai konversi tidak bisa dihapus", async () => {
    const bahan = await buatBahan("CAT-UJI", "L");
    await sql`INSERT INTO konversi_satuan (bahan_id, satuan_asal_id, satuan_tujuan_id, pembilang, penyebut, sumber)
      VALUES (${bahan}, ${await idSatuan("L")}, ${await idSatuan("ML")}, 1000, 1, 'Satuan baku')`.execute(db);
    expect(DITOLAK_RESTRICT).toContain((await galatPg(sql`DELETE FROM bahan WHERE id = ${bahan}`.execute(db))).kode);
  });
});

describe("hak akses katalog (N30)", () => {
  it("Owner dan Manager mengelola katalog; Admin dan Periklanan hanya melihat", async () => {
    expect(await punyaHak(db, "MANAGER", "MST", "KELOLA")).toBe(true);
    expect(await punyaHak(db, "OWNER", "MST", "KELOLA")).toBe(true);
    for (const peran of ["ADMIN", "PERIKLANAN", "DESAINER", "PRODUKSI"] as const) {
      expect(await punyaHak(db, peran, "MST", "KELOLA"), peran).toBe(false);
    }
    expect(await punyaHak(db, "PERIKLANAN", "MST", "LIHAT")).toBe(true);
  });
});
