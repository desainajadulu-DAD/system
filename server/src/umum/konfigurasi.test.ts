import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { GalatKonfigurasi, bacaKonfigurasi, bacaKonfigurasiMigrasi, bacaKunciDuaLangkah } from "./konfigurasi";

const URL_CONTOH = "postgres://dad_aplikasi:rahasia@127.0.0.1:5432/dad";

describe("bacaKonfigurasi", () => {
  it("membaca URL basis data dan memakai pool bawaan 5", () => {
    const hasil = bacaKonfigurasi({ DATABASE_URL: URL_CONTOH });
    expect(hasil).toEqual({ databaseUrl: URL_CONTOH, dbPoolMaks: 5, masaSesiHari: 30 });
  });

  it("mengubah DB_POOL_MAKS dari teks menjadi angka", () => {
    expect(bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "10" }).dbPoolMaks).toBe(10);
  });

  it("menolak bila DATABASE_URL tidak ada, dengan pesan bahasa Indonesia", () => {
    expect(() => bacaKonfigurasi({})).toThrow(GalatKonfigurasi);
    expect(() => bacaKonfigurasi({})).toThrow(/DATABASE_URL/);
    expect(() => bacaKonfigurasi({})).toThrow(/Konfigurasi server tidak valid/);
  });

  it("menolak URL yang bukan PostgreSQL", () => {
    expect(() => bacaKonfigurasi({ DATABASE_URL: "mysql://a:b@host/db" })).toThrow(/DATABASE_URL/);
  });

  it("menolak pool di luar batas 1 sampai 50 (kasus batas)", () => {
    expect(() => bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "0" })).toThrow(/DB_POOL_MAKS/);
    expect(() => bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "51" })).toThrow(/DB_POOL_MAKS/);
    expect(bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "1" }).dbPoolMaks).toBe(1);
    expect(bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "50" }).dbPoolMaks).toBe(50);
  });

  it("masa berlaku sesi bisa disetel 1 sampai 365 hari (keputusan N12)", () => {
    expect(bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, SESI_MASA_BERLAKU_HARI: "7" }).masaSesiHari).toBe(7);
    expect(bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, SESI_MASA_BERLAKU_HARI: "365" }).masaSesiHari).toBe(365);
    expect(() => bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, SESI_MASA_BERLAKU_HARI: "0" })).toThrow(/SESI_MASA_BERLAKU_HARI/);
    expect(() => bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, SESI_MASA_BERLAKU_HARI: "366" })).toThrow(
      /SESI_MASA_BERLAKU_HARI/,
    );
  });

  it("tidak membocorkan sandi di pesan galat", () => {
    try {
      bacaKonfigurasi({ DATABASE_URL: URL_CONTOH, DB_POOL_MAKS: "abc" });
      expect.unreachable("seharusnya melempar galat");
    } catch (e) {
      expect(String(e)).not.toContain("rahasia");
    }
  });
});

describe("bacaKonfigurasiMigrasi", () => {
  it("membaca MIGRASI_DATABASE_URL", () => {
    const url = "postgres://dad_migrasi:x@127.0.0.1:5432/dad";
    expect(bacaKonfigurasiMigrasi({ MIGRASI_DATABASE_URL: url })).toEqual({ migrasiDatabaseUrl: url });
  });

  it("menolak bila MIGRASI_DATABASE_URL tidak ada", () => {
    expect(() => bacaKonfigurasiMigrasi({})).toThrow(/MIGRASI_DATABASE_URL/);
  });
});

describe("bacaKunciDuaLangkah", () => {
  it("membaca 32 byte dari base64", () => {
    const kunci = randomBytes(32);
    expect(bacaKunciDuaLangkah({ DUA_LANGKAH_KUNCI: kunci.toString("base64") })).toEqual(kunci);
  });

  it("menolak bila kosong, tanpa menampilkan nilai apa pun", () => {
    expect(() => bacaKunciDuaLangkah({})).toThrow(GalatKonfigurasi);
    expect(() => bacaKunciDuaLangkah({ DUA_LANGKAH_KUNCI: " " })).toThrow(/DUA_LANGKAH_KUNCI wajib diisi/);
  });

  it.each([randomBytes(16).toString("base64"), randomBytes(33).toString("base64"), "bukan base64!!"])(
    "menolak kunci yang bukan 32 byte base64 (%s)",
    (nilai) => {
      const galat = (() => {
        try {
          bacaKunciDuaLangkah({ DUA_LANGKAH_KUNCI: nilai });
          return null;
        } catch (g) {
          return g as Error;
        }
      })();
      expect(galat).toBeInstanceOf(GalatKonfigurasi);
      expect(galat?.message).toMatch(/DUA_LANGKAH_KUNCI harus 32 byte/);
      expect(galat?.message).not.toContain(nilai);
    },
  );
});
