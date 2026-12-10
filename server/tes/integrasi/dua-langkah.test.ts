import { randomBytes } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { skemaResponsPendaftaranDuaLangkah, skemaSesiBaru } from "@/kontrak/akses/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { daftarDuaLangkah, verifikasiDuaLangkah } from "@/modul/akses/dua-langkah";
import { masuk, periksaSesi } from "@/modul/akses/sesi";
import { dariBase32, kodeTotp, langkahDari } from "@/modul/akses/totp";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-012: verifikasi dua langkah wajib untuk Owner dan Manager (AKS-03).
 * Kriteria: tanpa kode ditolak, kode salah ditolak, kode benar diterima, kode cadangan hanya sekali.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
const KUNCI = randomBytes(32);
const SANDI = "sandi-owner-uji-1";
/** Waktu tetap agar kode TOTP bisa dihitung tes. */
const WAKTU = 1_900_000_000_000;

let idOwner: string;
let rahasia: Buffer;
let kodeCadangan: string[];
let mulai: string;
/** Tindakan jejak audit sejak awal tes ini, urut waktu. */
async function tindakanAudit(): Promise<string[]> {
  const { rows } = await sql<{ tindakan: string }>`
    SELECT tindakan FROM jejak_audit WHERE dibuat_pada >= ${mulai}::timestamptz ORDER BY dibuat_pada, id`.execute(db);
  return rows.map((r) => r.tindakan);
}

async function tantangan(): Promise<string> {
  const hasil = await masuk(db, { nomorHp: "081200000001", kataSandi: SANDI, namaPerangkat: "HP Owner" });
  if (hasil.langkah !== "verifikasi_dua_langkah") throw new Error("Owner seharusnya diminta dua langkah.");
  return hasil.tokenTantangan;
}

const kodeSaat = (waktu: number): string => kodeTotp(rahasia, langkahDari(waktu));

async function kodeGalat(janji: Promise<unknown>): Promise<string> {
  try {
    await janji;
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return galat.kode;
    throw galat;
  }
  throw new Error("Seharusnya galat.");
}

const verifikasi = (tokenTantangan: string, kode: unknown, waktu = WAKTU) =>
  verifikasiDuaLangkah(db, { tokenTantangan, kode }, KUNCI, waktu);

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: SANDI })).id;
});

beforeEach(async () => {
  mulai = (await sql<{ t: string }>`SELECT now()::text AS t`.execute(db)).rows[0].t;
  await sql`UPDATE penguncian_masuk SET gagal_berturut = 0, terkunci_sampai = NULL`.execute(db);
  await sql`UPDATE pengguna SET status = 'AKTIF', alasan_status = NULL WHERE id = ${idOwner}`.execute(db);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("pendaftaran aplikasi autentikator", () => {
  it("sebelum didaftarkan, verifikasi ditolak DUA_LANGKAH_BELUM_AKTIF", async () => {
    expect(await kodeGalat(verifikasi(await tantangan(), "123456"))).toBe("DUA_LANGKAH_BELUM_AKTIF");
  });

  it("memberi kode QR dan 10 kode cadangan; pendaftaran ulang mengganti rahasia dan kode lama", async () => {
    const token = await tantangan();
    const pertama = await daftarDuaLangkah(db, { tokenTantangan: token }, KUNCI);
    expect(skemaResponsPendaftaranDuaLangkah.parse(pertama)).toEqual(pertama);
    expect(pertama.uriOtpauth).toContain(`secret=${pertama.rahasia}`);

    const kedua = await daftarDuaLangkah(db, { tokenTantangan: token }, KUNCI);
    expect(kedua.rahasia).not.toBe(pertama.rahasia);
    const { rows } = await sql<{ berlaku: number; batal: number }>`
      SELECT count(*) FILTER (WHERE dibatalkan_pada IS NULL)::int AS berlaku,
             count(*) FILTER (WHERE dibatalkan_pada IS NOT NULL)::int AS batal
      FROM kode_cadangan WHERE pengguna_id = ${idOwner}`.execute(db);
    expect(rows[0]).toEqual({ berlaku: 10, batal: 10 });

    // Rahasia di basis data terenkripsi, tidak sama dengan rahasia polos.
    const simpan = await sql<{
      r: Buffer;
    }>`SELECT rahasia_terenkripsi AS r FROM dua_langkah WHERE pengguna_id = ${idOwner}`.execute(db);
    expect(simpan.rows[0].r.includes(dariBase32(kedua.rahasia))).toBe(false);

    rahasia = dariBase32(kedua.rahasia);
    kodeCadangan = kedua.kodeCadangan;
  });

  it("tanpa kode dan dengan kode salah ditolak; tidak ada sesi dibuat (AKS-03)", async () => {
    const token = await tantangan();
    expect(await kodeGalat(verifikasi(token, undefined))).toBe("VALIDASI_GAGAL");
    expect(await kodeGalat(verifikasi(token, ""))).toBe("VALIDASI_GAGAL");
    const salah = kodeSaat(WAKTU) === "000000" ? "111111" : "000000";
    expect(await kodeGalat(verifikasi(token, salah))).toBe("KODE_VERIFIKASI_SALAH");
    const { rows } = await sql<{
      n: number;
    }>`SELECT count(*)::int AS n FROM sesi WHERE pengguna_id = ${idOwner}`.execute(db);
    expect(rows[0].n).toBe(0);
  });

  it("kode cadangan belum berlaku sebelum pendaftaran dikonfirmasi", async () => {
    expect(await kodeGalat(verifikasi(await tantangan(), kodeCadangan[0]))).toBe("KODE_VERIFIKASI_SALAH");
  });

  it("kode benar mengaktifkan dua langkah dan memberi sesi; tantangan hanya sekali pakai", async () => {
    const token = await tantangan();
    const sesi = await verifikasi(token, kodeSaat(WAKTU));
    expect(skemaSesiBaru.parse(sesi).pengguna).toEqual({ id: idOwner, nama: "Pemilik", peran: "OWNER" });
    expect((await periksaSesi(db, sesi.token)).respons.pengguna.peran).toBe("OWNER");
    expect(await tindakanAudit()).toEqual(expect.arrayContaining(["DUA_LANGKAH_DIAKTIFKAN", "MASUK_BERHASIL"]));

    expect(await kodeGalat(verifikasi(token, kodeSaat(WAKTU + 30_000), WAKTU + 30_000))).toBe("TANTANGAN_KEDALUWARSA");
    expect(await kodeGalat(daftarDuaLangkah(db, { tokenTantangan: await tantangan() }, KUNCI))).toBe(
      "DUA_LANGKAH_SUDAH_AKTIF",
    );
  });
});

describe("setelah aktif", () => {
  it("kode yang sama tidak bisa dipakai ulang; kode berikutnya diterima", async () => {
    expect(await kodeGalat(verifikasi(await tantangan(), kodeSaat(WAKTU)))).toBe("KODE_VERIFIKASI_SALAH");
    const nanti = WAKTU + 60_000;
    expect((await verifikasi(await tantangan(), kodeSaat(nanti), nanti)).token.length).toBeGreaterThanOrEqual(32);
  });

  it("kode cadangan diterima sekali saja, huruf kecil pun boleh", async () => {
    const kode = kodeCadangan[1];
    expect((await verifikasi(await tantangan(), kode.toLowerCase())).pengguna.peran).toBe("OWNER");
    expect(await tindakanAudit()).toContain("KODE_CADANGAN_DIPAKAI");
    expect(await kodeGalat(verifikasi(await tantangan(), kode))).toBe("KODE_VERIFIKASI_SALAH");
  });

  it("tantangan kedaluwarsa ditolak", async () => {
    const token = await tantangan();
    await sql`UPDATE tantangan_dua_langkah SET dibuat_pada = now() - interval '10 minute',
              kedaluwarsa_pada = now() - interval '1 second' WHERE dipakai_pada IS NULL`.execute(db);
    expect(await kodeGalat(verifikasi(token, kodeSaat(WAKTU + 120_000), WAKTU + 120_000))).toBe(
      "TANTANGAN_KEDALUWARSA",
    );
  });

  it("5 kode salah berturut-turut mengunci akun 15 menit, juga untuk login kata sandi", async () => {
    const salah = kodeSaat(WAKTU + 180_000) === "000000" ? "111111" : "000000";
    for (let i = 1; i < 5; i++) {
      expect(await kodeGalat(verifikasi(await tantangan(), salah, WAKTU + 180_000))).toBe("KODE_VERIFIKASI_SALAH");
    }
    const token = await tantangan();
    expect(await kodeGalat(verifikasi(token, salah, WAKTU + 180_000))).toBe("AKUN_TERKUNCI");
    expect(await kodeGalat(verifikasi(token, kodeSaat(WAKTU + 180_000), WAKTU + 180_000))).toBe("AKUN_TERKUNCI");
    expect(await kodeGalat(tantangan())).toBe("AKUN_TERKUNCI");
  });

  it("akun yang diblokir saat menunggu kode ditolak", async () => {
    const token = await tantangan();
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'uji' WHERE id = ${idOwner}`.execute(db);
    expect(await kodeGalat(verifikasi(token, kodeSaat(WAKTU + 240_000), WAKTU + 240_000))).toBe("AKUN_DIBLOKIR");
  });
});
