import { describe, expect, it } from "vitest";
import { DAFTAR_MODUL, menuUntukPeran, menuWeb, PERAN_INTERNAL, punyaAkses, type KodeModul } from "./menu-peran";

// Isi bilah samping per peran mengikuti PRD bagian 2 dan workflow-tim.md bagian 2 (prinsip akses seminimal mungkin).
describe("menu bilah samping per peran", () => {
  it("memuat tujuh peran internal tanpa PELANGGAN", () => {
    expect(PERAN_INTERNAL).toEqual([
      "OWNER",
      "MANAGER",
      "ADMIN",
      "DESAINER",
      "PERIKLANAN",
      "KEPALA_PRODUKSI",
      "PRODUKSI",
    ]);
  });

  it("setiap peran diawali Beranda, tanpa modul ganda atau tak dikenal", () => {
    const kodeSah = new Set(DAFTAR_MODUL.map((m) => m.kode));
    for (const peran of PERAN_INTERNAL) {
      const kode = menuUntukPeran(peran).map((m) => m.kode);
      expect(kode[0], peran).toBe("beranda");
      expect(new Set(kode).size, peran).toBe(kode.length);
      for (const k of kode) expect(kodeSah.has(k), `${peran}: ${k}`).toBe(true);
    }
  });

  it("Owner melihat semua modul", () => {
    expect(menuUntukPeran("OWNER").map((m) => m.kode)).toEqual(DAFTAR_MODUL.map((m) => m.kode));
  });

  it.each<[string, readonly KodeModul[]]>([
    ["DESAINER", ["pembayaran", "kasir", "pengeluaran", "penggajian"]],
    ["PERIKLANAN", ["pesanan", "pembayaran", "kasir", "pengeluaran", "penggajian"]],
    ["KEPALA_PRODUKSI", ["pembayaran", "kasir", "pengeluaran", "penggajian"]],
    ["PRODUKSI", ["pembayaran", "kasir", "pengeluaran", "penggajian", "laporan", "pengaturan"]],
    ["ADMIN", ["penggajian", "pengaturan"]],
  ])("%s tidak melihat modul terlarang", (peran, terlarang) => {
    for (const kode of terlarang) {
      expect(punyaAkses(peran as (typeof PERAN_INTERNAL)[number], kode), `${peran}: ${kode}`).toBe(false);
    }
  });

  it("Manager memegang verifikasi pembayaran, pengeluaran, dan laporan", () => {
    for (const kode of ["pembayaran", "pengeluaran", "laporan"] as const) {
      expect(punyaAkses("MANAGER", kode)).toBe(true);
    }
  });

  // TASK-023, keputusan N30: katalog dibuka Owner, Manager, Admin, dan Periklanan.
  it("Katalog dan harga untuk Owner, Manager, Admin, Periklanan", () => {
    const boleh = new Set(["OWNER", "MANAGER", "ADMIN", "PERIKLANAN"]);
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "katalog"), peran).toBe(boleh.has(peran));
    }
  });

    it("Admin memegang pelanggan, penawaran, kasir, dan pencatatan pembayaran", () => {
    for (const kode of ["pelanggan", "penawaran", "kasir", "pembayaran"] as const) {
      expect(punyaAkses("ADMIN", kode)).toBe(true);
    }
  });

  // Keputusan N16 (TASK-018): Pengguna dan Pengaturan hanya Owner; antrean persetujuan Owner, Manager, Admin.
  it("Pengguna dan Pengaturan hanya untuk Owner", () => {
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "pengguna"), peran).toBe(peran === "OWNER");
      expect(punyaAkses(peran, "pengaturan"), peran).toBe(peran === "OWNER");
    }
  });

  it("toko online untuk Owner, Manager, dan Admin saja (TASK-132)", () => {
    const boleh = new Set(["OWNER", "MANAGER", "ADMIN"]);
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "toko-online"), peran).toBe(boleh.has(peran));
    }
  });

  it("member dan CRM untuk Owner dan Manager saja (TASK-133, keputusan T9)", () => {
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "member-crm"), peran).toBe(peran === "OWNER" || peran === "MANAGER");
    }
  });

  // Keputusan N33 (TASK-025a): Manager membuka Pelanggan untuk melihat saja; mengubah tetap Owner dan Admin.
  it("Pelanggan dibuka Owner, Manager, dan Admin saja", () => {
    const boleh = new Set(["OWNER", "MANAGER", "ADMIN"]);
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "pelanggan"), peran).toBe(boleh.has(peran));
    }
  });

  it("antrean persetujuan untuk Owner, Manager, dan Admin saja", () => {
    const boleh = new Set(["OWNER", "MANAGER", "ADMIN"]);
    for (const peran of PERAN_INTERNAL) {
      expect(punyaAkses(peran, "persetujuan"), peran).toBe(boleh.has(peran));
    }
  });
});

describe("menu operasional web", () => {
  it("memisahkan layar kosong, layar contoh, dan katalog resmi", () => {
    const menu = menuWeb("OWNER", "api");
    expect(menu.some((m) => m.kode === "absensi" || m.kode === "kasir")).toBe(false);
    expect(menu.find((m) => m.kode === "pengguna")?.label).toContain("DEMO");
    expect(menu.find((m) => m.kode === "toko-online")?.label).toContain("pesanan DEMO");
    expect(menu.find((m) => m.kode === "katalog")?.label).toBe("Katalog dan harga");
  });

  it.each(PERAN_INTERNAL)("mempertahankan batas peran %s dan menu contoh", (peran) => {
    expect(menuWeb(peran, "contoh")).toEqual(menuUntukPeran(peran));
    for (const m of menuWeb(peran, "api")) expect(punyaAkses(peran, m.kode)).toBe(true);
  });
});
