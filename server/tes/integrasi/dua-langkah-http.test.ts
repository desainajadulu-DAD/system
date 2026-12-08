import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type * as ModulKoneksi from "@/db/koneksi";
import { POST as postDuaLangkah } from "@/app/api/v1/akses/dua-langkah/route";
import { POST as postPendaftaran } from "@/app/api/v1/akses/dua-langkah/pendaftaran/route";
import { POST as postMasuk } from "@/app/api/v1/akses/masuk/route";
import { skemaResponsMasuk, skemaResponsPendaftaranDuaLangkah, skemaSesiBaru } from "@/kontrak/akses/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { dekodeBase32, kodeTotp, langkahWaktu } from "@/modul/akses/totp";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/** TASK-012: endpoint `akses/dua-langkah` dan `akses/dua-langkah/pendaftaran` lewat route handler Next.js. */

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const db = buatDbAplikasiTes();
const dbMigrasi = buatDbMigrasiTes();
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<typeof ModulKoneksi>()), ambilDb: () => db }));

const SANDI = "sandi-uji-panjang-1";
const HP_OWNER = "081200000001";

const kirim = (handler: (p: Request) => Promise<Response>, isi: unknown) =>
  handler(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(isi) }));

beforeAll(async () => {
  vi.stubEnv("DUA_LANGKAH_KUNCI", randomBytes(32).toString("base64"));
  // Audit sementara menulis ke keluaran standar; dibungkam agar hasil tes mudah dibaca.
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  await kosongkanDataAkses(dbMigrasi);
  await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: HP_OWNER, kataSandi: SANDI });
});

afterEach(() => {
  vi.stubEnv("DUA_LANGKAH_KUNCI", randomBytes(32).toString("base64"));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

async function tantangan(): Promise<string> {
  const respons = await kirim(postMasuk, { nomorHp: HP_OWNER, kataSandi: SANDI, namaPerangkat: "Peramban Uji" });
  expect(respons.status).toBe(200);
  const isi = skemaResponsMasuk.parse(await respons.json());
  if (isi.langkah !== "verifikasi_dua_langkah") throw new Error("Owner wajib dua langkah.");
  expect(respons.headers.get("set-cookie")).toBeNull();
  return isi.tokenTantangan;
}

describe("POST /api/v1/akses/dua-langkah/pendaftaran lalu /api/v1/akses/dua-langkah", () => {
  it("Owner mendaftar, mengirim kode benar, lalu mendapat sesi dan cookie httpOnly", async () => {
    const tokenTantangan = await tantangan();

    const daftar = await kirim(postPendaftaran, { tokenTantangan });
    expect(daftar.status).toBe(200);
    expect(daftar.headers.get("cache-control")).toBe("no-store");
    const { kunciManual } = skemaResponsPendaftaranDuaLangkah.parse(await daftar.json());

    const kode = kodeTotp(dekodeBase32(kunciManual), langkahWaktu(new Date()));
    const verifikasi = await kirim(postDuaLangkah, { tokenTantangan, kode });
    expect(verifikasi.status).toBe(200);
    const sesi = skemaSesiBaru.parse(await verifikasi.json());
    expect(sesi.pengguna.peran).toBe("OWNER");
    const cookie = verifikasi.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`dad_sesi=${sesi.token}`);
    expect(cookie).toContain("HttpOnly");
  });

  it("tanpa kode dijawab 400 VALIDASI_GAGAL dengan pesan bahasa Indonesia", async () => {
    const tokenTantangan = await tantangan();
    const respons = await kirim(postDuaLangkah, { tokenTantangan });
    expect(respons.status).toBe(400);
    const isi = (await respons.json()) as { kode: string; pesan: string };
    expect(isi.kode).toBe("VALIDASI_GAGAL");
    expect(isi.pesan).toContain("Isi kode verifikasi 6 angka atau satu kode cadangan.");
  });

  it("tantangan tak dikenal dijawab 401 TANTANGAN_KEDALUWARSA", async () => {
    const respons = await kirim(postDuaLangkah, { tokenTantangan: "x".repeat(43), kode: "123456" });
    expect(respons.status).toBe(401);
    expect(await respons.json()).toMatchObject({ kode: "TANTANGAN_KEDALUWARSA" });
  });

  it("server tanpa DUA_LANGKAH_KUNCI menjawab GALAT_INTERNAL tanpa membocorkan rincian", async () => {
    vi.stubEnv("DUA_LANGKAH_KUNCI", "");
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const respons = await kirim(postPendaftaran, { tokenTantangan: "x".repeat(43) });
    expect(respons.status).toBe(500);
    expect(await respons.json()).toMatchObject({ kode: "GALAT_INTERNAL" });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
