import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { skemaResponsMasuk, skemaResponsSesi } from "@/kontrak/akses/kontrak";
import { skemaDetailPengguna } from "@/kontrak/pengguna/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import {
  BATAS_GAGAL_MASUK,
  blokirPengguna,
  bukaBlokirPengguna,
  cabutSesiPengguna,
  keluar,
  masuk,
  periksaSesi,
} from "@/modul/akses/sesi";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-011: login, sesi, kunci gagal login, dan blokir jarak jauh.
 * Kriteria: sesi dicabut ditolak (AKS-04) dan penguncian setelah 5 kali gagal (AKS-06).
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
const SANDI = "sandi-admin-uji-1";
const PERANGKAT = "Samsung A15";

let idOwner: string;
let idAdmin: string;
let mulai: string;
/** Tindakan jejak audit sejak awal tes ini, urut waktu. */
async function tindakanAudit(): Promise<string[]> {
  const { rows } = await sql<{ tindakan: string }>`
    SELECT tindakan FROM jejak_audit WHERE dibuat_pada >= ${mulai}::timestamptz ORDER BY dibuat_pada, id`.execute(db);
  return rows.map((r) => r.tindakan);
}

async function tambah(nama: string, nomorHp: string, peran: string): Promise<string> {
  const hash = await hashKataSandi(SANDI);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh) VALUES (${nama}, ${nomorHp}, ${hash}, ${idOwner})
    RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
  return rows[0].id;
}

async function kodeGalat(janji: Promise<unknown>): Promise<string> {
  try {
    await janji;
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return galat.kode;
    throw galat;
  }
  throw new Error("Seharusnya galat.");
}

async function masukAdmin(): Promise<string> {
  const hasil = await masuk(db, { nomorHp: "081200000003", kataSandi: SANDI, namaPerangkat: PERANGKAT });
  if (hasil.langkah !== "selesai") throw new Error("Admin seharusnya langsung mendapat sesi.");
  return hasil.sesi.token;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (
    await buatAkunOwnerAwal(db, {
      nama: "Pemilik",
      nomorHp: "081200000001",
      kataSandi: "sandi-owner-uji-1",
    })
  ).id;
  idAdmin = await tambah("Admin Uji", "081200000003", "ADMIN");
});

beforeEach(async () => {
  mulai = (await sql<{ t: string }>`SELECT now()::text AS t`.execute(db)).rows[0].t;
  await sql`UPDATE pengguna SET status = 'AKTIF', alasan_status = NULL WHERE id = ${idAdmin}`.execute(db);
  await sql`UPDATE penguncian_masuk SET gagal_berturut = 0, terkunci_sampai = NULL`.execute(db);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("masuk", () => {
  it("peran tanpa dua langkah langsung mendapat sesi 30 hari; hanya hash token yang disimpan", async () => {
    const hasil = await masuk(db, { nomorHp: "+6281200000003", kataSandi: SANDI, namaPerangkat: PERANGKAT });
    expect(skemaResponsMasuk.parse(hasil)).toEqual(hasil);
    if (hasil.langkah !== "selesai") throw new Error("langkah salah");
    expect(hasil.sesi.pengguna).toEqual({
      id: idAdmin,
      nama: "Admin Uji",
      peran: "ADMIN",
    });

    const { rows } = await sql<{ hari: number; cocok: number }>`
      SELECT round(extract(epoch FROM kedaluwarsa_pada - dibuat_pada) / 86400)::int AS hari,
             count(*) FILTER (WHERE token_hash = sha256(convert_to(${hasil.sesi.token}, 'UTF8')))::int AS cocok
      FROM sesi WHERE pengguna_id = ${idAdmin} GROUP BY 1 ORDER BY 1 DESC LIMIT 1`.execute(db);
    expect(rows[0]).toEqual({ hari: 30, cocok: 1 });
    expect(await tindakanAudit()).toContain("MASUK_BERHASIL");
  });

  it("Owner dan Manager mendapat tantangan dua langkah, bukan token sesi", async () => {
    const hasil = await masuk(db, {
      nomorHp: "081200000001",
      kataSandi: "sandi-owner-uji-1",
      namaPerangkat: "Laptop",
    });
    expect(skemaResponsMasuk.parse(hasil).langkah).toBe("verifikasi_dua_langkah");
    const { rows } = await sql<{
      n: number;
    }>`SELECT count(*)::int AS n FROM sesi WHERE pengguna_id = ${idOwner}`.execute(db);
    expect(rows[0].n).toBe(0);
  });

  it("nomor tidak terdaftar dan kata sandi salah sama-sama KREDENSIAL_SALAH", async () => {
    expect(
      await kodeGalat(
        masuk(db, {
          nomorHp: "081299999999",
          kataSandi: SANDI,
          namaPerangkat: PERANGKAT,
        }),
      ),
    ).toBe("KREDENSIAL_SALAH");
    expect(
      await kodeGalat(
        masuk(db, {
          nomorHp: "081200000003",
          kataSandi: "salah",
          namaPerangkat: PERANGKAT,
        }),
      ),
    ).toBe("KREDENSIAL_SALAH");
  });

  it("masukan tidak valid ditolak VALIDASI_GAGAL", async () => {
    expect(await kodeGalat(masuk(db, { nomorHp: "12345", kataSandi: SANDI, namaPerangkat: PERANGKAT }))).toBe(
      "VALIDASI_GAGAL",
    );
  });

  it(`terkunci setelah ${String(BATAS_GAGAL_MASUK)} kali gagal berturut-turut, termasuk dengan kata sandi benar (AKS-06)`, async () => {
    const salah = {
      nomorHp: "081200000003",
      kataSandi: "salah",
      namaPerangkat: PERANGKAT,
    };
    for (let i = 1; i < BATAS_GAGAL_MASUK; i++) expect(await kodeGalat(masuk(db, salah))).toBe("KREDENSIAL_SALAH");
    expect(await kodeGalat(masuk(db, salah))).toBe("AKUN_TERKUNCI");
    expect(await kodeGalat(masuk(db, { ...salah, kataSandi: SANDI }))).toBe("AKUN_TERKUNCI");
    expect((await tindakanAudit()).filter((t) => t === "AKUN_TERKUNCI")).toHaveLength(1);

    const { rows } = await sql<{ menit: number }>`
      SELECT round(extract(epoch FROM terkunci_sampai - now()) / 60)::int AS menit
      FROM penguncian_masuk WHERE pengguna_id = ${idAdmin}`.execute(db);
    expect(rows[0].menit).toBe(15);
  });

  it("kunci yang sudah lewat waktunya tidak menghalangi; login berhasil mengosongkan hitungan gagal", async () => {
    await sql`UPDATE penguncian_masuk SET gagal_berturut = 4, terkunci_sampai = now() - interval '1 second'
              WHERE pengguna_id = ${idAdmin}`.execute(db);
    await masukAdmin();
    const { rows } = await sql<{ gagal_berturut: number }>`
      SELECT gagal_berturut FROM penguncian_masuk WHERE pengguna_id = ${idAdmin}`.execute(db);
    expect(rows[0].gagal_berturut).toBe(0);
  });

  it("gagal bersamaan tetap terhitung semua (tidak hilang karena balapan)", async () => {
    const salah = {
      nomorHp: "081200000003",
      kataSandi: "salah",
      namaPerangkat: PERANGKAT,
    };
    const hasil = await Promise.all(Array.from({ length: 3 }, () => kodeGalat(masuk(db, salah))));
    expect(hasil).toEqual(["KREDENSIAL_SALAH", "KREDENSIAL_SALAH", "KREDENSIAL_SALAH"]);
    const { rows } = await sql<{ gagal_berturut: number }>`
      SELECT gagal_berturut FROM penguncian_masuk WHERE pengguna_id = ${idAdmin}`.execute(db);
    expect(rows[0].gagal_berturut).toBe(3);
  });

  it("akun diblokir atau nonaktif ditolak walau kata sandi benar", async () => {
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'uji' WHERE id = ${idAdmin}`.execute(db);
    expect(await kodeGalat(masukAdmin())).toBe("AKUN_DIBLOKIR");
    await sql`UPDATE pengguna SET status = 'NONAKTIF', alasan_status = 'uji' WHERE id = ${idAdmin}`.execute(db);
    expect(await kodeGalat(masukAdmin())).toBe("AKUN_NONAKTIF");
  });
});

describe("periksaSesi dan keluar", () => {
  it("token sah mengembalikan pengguna; token asal-asalan SESI_KEDALUWARSA", async () => {
    const token = await masukAdmin();
    const sesi = await periksaSesi(db, token);
    expect(skemaResponsSesi.parse(sesi.respons)).toEqual(sesi.respons);
    expect(sesi.respons.pengguna.peran).toBe("ADMIN");
    expect(await kodeGalat(periksaSesi(db, "x".repeat(43)))).toBe("SESI_KEDALUWARSA");
  });

  it("sesi kedaluwarsa ditolak SESI_KEDALUWARSA", async () => {
    const token = await masukAdmin();
    await sql`UPDATE sesi SET dibuat_pada = now() - interval '2 day', kedaluwarsa_pada = now() - interval '1 second'
              WHERE token_hash = sha256(convert_to(${token}, 'UTF8'))`.execute(db);
    expect(await kodeGalat(periksaSesi(db, token))).toBe("SESI_KEDALUWARSA");
  });

  it("keluar mengakhiri sesi; keluar kedua kali tetap berhasil", async () => {
    const token = await masukAdmin();
    expect(await keluar(db, token)).toEqual({ status: "keluar" });
    expect(await keluar(db, token)).toEqual({ status: "keluar" });
    expect(await kodeGalat(periksaSesi(db, token))).toBe("SESI_KEDALUWARSA");
  });
});

describe("blokir jarak jauh oleh Owner (AKS-04)", () => {
  it("cabut sesi: token lama ditolak SESI_DICABUT, akun tetap aktif dan bisa masuk lagi", async () => {
    const token = await masukAdmin();
    const detail = await cabutSesiPengguna(db, idOwner, idAdmin);
    expect(skemaDetailPengguna.parse(detail)).toMatchObject({
      status: "AKTIF",
      sesiAktif: 0,
      sesi: [],
    });
    expect(await kodeGalat(periksaSesi(db, token))).toBe("SESI_DICABUT");
    await masukAdmin();
    expect(await tindakanAudit()).toContain("SESI_DICABUT");
  });

  it("blokir mencabut semua sesi dan menolak login; buka blokir mengaktifkan lagi", async () => {
    const token = await masukAdmin();
    const detail = await blokirPengguna(db, idOwner, idAdmin, { alasan: "HP hilang" });
    expect(detail).toMatchObject({
      status: "DIBLOKIR",
      alasanStatus: "HP hilang",
      sesiAktif: 0,
    });
    expect(await kodeGalat(periksaSesi(db, token))).toBe("SESI_DICABUT");
    expect(await kodeGalat(masukAdmin())).toBe("AKUN_DIBLOKIR");
    expect(await kodeGalat(blokirPengguna(db, idOwner, idAdmin, { alasan: "lagi" }))).toBe("STATUS_AKUN_TIDAK_SESUAI");

    expect(await bukaBlokirPengguna(db, idOwner, idAdmin, { alasan: "HP ketemu" })).toMatchObject({
      status: "AKTIF",
    });
    await masukAdmin();
    expect(await tindakanAudit()).toEqual(expect.arrayContaining(["AKUN_DIBLOKIR", "AKUN_DIBUKA"]));
    const { rows } = await sql<Record<string, unknown>>`
      SELECT pelaku_id, objek_id, data_sebelum, data_sesudah, alasan FROM jejak_audit
      WHERE tindakan = 'AKUN_DIBLOKIR' AND dibuat_pada >= ${mulai}::timestamptz`.execute(db);
    expect(rows).toEqual([
      {
        pelaku_id: idOwner,
        objek_id: idAdmin,
        data_sebelum: { status: "AKTIF" },
        data_sesudah: { status: "DIBLOKIR" },
        alasan: "HP hilang",
      },
    ]);
  });

  it("Owner tidak bisa memblokir akun sendiri; alasan wajib; id tak dikenal TIDAK_DITEMUKAN", async () => {
    expect(await kodeGalat(blokirPengguna(db, idOwner, idOwner, { alasan: "uji" }))).toBe("TIDAK_BOLEH_AKUN_SENDIRI");
    expect(await kodeGalat(blokirPengguna(db, idOwner, idAdmin, { alasan: "  " }))).toBe("VALIDASI_GAGAL");
    const asing = "00000000-0000-4000-8000-000000000000";
    expect(await kodeGalat(blokirPengguna(db, idOwner, asing, { alasan: "uji" }))).toBe("TIDAK_DITEMUKAN");
    expect(await kodeGalat(cabutSesiPengguna(db, idOwner, "bukan-uuid"))).toBe("TIDAK_DITEMUKAN");
    expect(await kodeGalat(bukaBlokirPengguna(db, idOwner, idAdmin, { alasan: "uji" }))).toBe(
      "STATUS_AKUN_TIDAK_SESUAI",
    );
  });
});
