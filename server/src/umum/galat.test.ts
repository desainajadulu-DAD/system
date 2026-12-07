import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GalatAplikasi, buatGalat, responsGalat } from "./galat";

describe("buatGalat", () => {
  it("mengambil status dan pesan bahasa Indonesia dari katalog", () => {
    const g = buatGalat("BASIS_DATA_TIDAK_TERSEDIA");
    expect(g).toBeInstanceOf(GalatAplikasi);
    expect(g.kode).toBe("BASIS_DATA_TIDAK_TERSEDIA");
    expect(g.status).toBe(503);
    expect(g.pesan).toMatch(/basis data/i);
  });

  it("boleh mengganti pesan bawaan", () => {
    expect(buatGalat("VALIDASI_GAGAL", "Nama wajib diisi.").pesan).toBe("Nama wajib diisi.");
  });
});

describe("responsGalat (format PRD 8.4)", () => {
  it("mengubah GalatAplikasi menjadi { kode, pesan } dengan status HTTP yang sesuai", async () => {
    const res = responsGalat(buatGalat("BASIS_DATA_TIDAK_TERSEDIA"));
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
    const isi: unknown = await res.json();
    expect(isi).toEqual({
      kode: "BASIS_DATA_TIDAK_TERSEDIA",
      pesan: "Basis data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.",
    });
  });

  it("mengubah galat validasi Zod menjadi VALIDASI_GAGAL 400 dengan pesan bahasa Indonesia", async () => {
    const hasil = z.object({ nama: z.string() }).safeParse({});
    if (hasil.success) throw new Error("contoh seharusnya gagal");
    const res = responsGalat(hasil.error);
    expect(res.status).toBe(400);
    const isi = (await res.json()) as { kode: string; pesan: string };
    expect(isi.kode).toBe("VALIDASI_GAGAL");
    expect(isi.pesan).toContain("nama");
    expect(Object.keys(isi).sort()).toEqual(["kode", "pesan"]);
  });

  it("menyembunyikan rincian galat tak terduga dan mencatatnya di log server", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = responsGalat(new Error("koneksi ke 10.0.0.5 ditolak, sandi=rahasia"));
    expect(res.status).toBe(500);
    const isi = (await res.json()) as { kode: string; pesan: string };
    expect(isi).toEqual({
      kode: "GALAT_INTERNAL",
      pesan: "Terjadi kesalahan di server. Coba lagi beberapa saat lagi.",
    });
    expect(JSON.stringify(isi)).not.toContain("rahasia");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
