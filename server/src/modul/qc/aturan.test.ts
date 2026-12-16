import { describe, expect, it } from "vitest";
import { acuanDariSpesifikasi, bacaKursorQc, buatKursorQc, jalurQcUntukPeran, qcTerlambat, statusTampilQc, susunTindakanQc } from "./aturan";

describe("aturan QC (TASK-053, N72)", () => {
  it("jalur mengikuti peran: Kepala produksi hanya Proyek, peran lain kedua jalur (hak modul diperiksa terpisah)", () => {
    expect(jalurQcUntukPeran("KEPALA_PRODUKSI")).toEqual(["PROYEK"]);
    expect(jalurQcUntukPeran("ADMIN")).toEqual(["CETAK", "PROYEK"]);
  });

  it("tolak tampil menunggu keputusan selama persetujuan menunggu, lalu ditolak", () => {
    expect(statusTampilQc("MENUNGGU_KEPUTUSAN", true)).toBe("MENUNGGU_KEPUTUSAN");
    expect(statusTampilQc("MENUNGGU_KEPUTUSAN", false)).toBe("DITOLAK");
    expect(statusTampilQc("LULUS", false)).toBe("LULUS");
  });

  it("simpan hasil tertahan sampai ada foto putaran berjalan bila foto wajib", () => {
    const dasar = { status: "MENUNGGU" as const, kelola: true, fotoWajib: true, adaFotoPutaran: false, pekerjaanDiQc: true };
    expect(susunTindakanQc(dasar).find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(false);
    expect(susunTindakanQc({ ...dasar, adaFotoPutaran: true }).find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(true);
    expect(susunTindakanQc({ ...dasar, fotoWajib: false }).find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(true);
    expect(susunTindakanQc({ ...dasar, kelola: false })).toEqual([]);
    expect(susunTindakanQc({ ...dasar, status: "PERBAIKAN" })).toEqual([]);
  });

  it("terlambat hanya bila lewat tenggat dan belum lulus; kursor dan acuan", () => {
    expect(qcTerlambat("2026-01-01", "MENUNGGU", "2026-01-02")).toBe(true);
    expect(qcTerlambat("2026-01-01", "LULUS", "2026-01-02")).toBe(false);
    expect(qcTerlambat(null, "MENUNGGU", "2026-01-02")).toBe(false);
    expect(bacaKursorQc(buatKursorQc(30))).toBe(30);
    expect(bacaKursorQc("x")).toBeNull();
    expect(acuanDariSpesifikasi([])).toBe("Sesuai SPK");
    expect(acuanDariSpesifikasi([{ label: "Ukuran", nilai: "300 x 100 cm" }])).toBe("Sesuai SPK: Ukuran: 300 x 100 cm");
    expect(acuanDariSpesifikasi([{ label: "A", nilai: "x".repeat(400) }])).toHaveLength(300);
  });
});
