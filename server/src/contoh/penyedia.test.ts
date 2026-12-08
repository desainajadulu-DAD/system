import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { buatPenyediaApi } from "@/contoh/penyedia-api";
import { buatPenyediaContoh } from "@/contoh/penyedia-contoh";
import { bacaSumberData, buatPenyediaData, GalatKontrak } from "@/contoh/penyedia";
import type { KontrakEndpoint } from "@/kontrak/jenis";
import { endpointPeriksaKesehatan } from "@/kontrak/kesehatan/kontrak";
import { GalatKonfigurasi } from "@/umum/konfigurasi";

describe("bacaSumberData", () => {
  it("memakai nilai yang disetel", () => {
    expect(bacaSumberData("contoh", "production")).toBe("contoh");
    expect(bacaSumberData("api", "development")).toBe("api");
  });

  it("bawaan: data contoh saat pengembangan, API saat produksi", () => {
    expect(bacaSumberData(undefined, "development")).toBe("contoh");
    expect(bacaSumberData("", "test")).toBe("contoh");
    expect(bacaSumberData(undefined, "production")).toBe("api");
  });

  it("menolak nilai yang tidak dikenal dengan pesan berbahasa Indonesia", () => {
    expect(() => bacaSumberData("palsu", "development")).toThrow(GalatKonfigurasi);
    expect(() => bacaSumberData("palsu", "development")).toThrow(
      "NEXT_PUBLIC_SUMBER_DATA harus berisi 'contoh' atau 'api'.",
    );
  });
});

describe("buatPenyediaData memilih sumber lewat konfigurasi", () => {
  it("contoh", () => {
    expect(buatPenyediaData({ sumber: "contoh", alamatDasar: "" }).sumber).toBe("contoh");
  });

  it("api", () => {
    expect(buatPenyediaData({ sumber: "api", alamatDasar: "" }).sumber).toBe("api");
  });
});

describe("penyedia data contoh", () => {
  const penyedia = buatPenyediaContoh();

  it("mengembalikan contoh berhasil pertama bila skenario tidak dipilih", async () => {
    await expect(penyedia.panggil(endpointPeriksaKesehatan)).resolves.toEqual({
      ok: true,
      status: 200,
      data: { status: "sehat", basisData: "tersambung" },
    });
  });

  it("mengembalikan galat sesuai skenario, dengan status dari katalog galat", async () => {
    await expect(penyedia.panggil(endpointPeriksaKesehatan, { skenario: "basis-data-mati" })).resolves.toEqual({
      ok: false,
      status: 503,
      galat: {
        kode: "BASIS_DATA_TIDAK_TERSEDIA",
        pesan: "Basis data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.",
      },
    });
  });

  it("menolak skenario yang tidak ada di kontrak", async () => {
    await expect(penyedia.panggil(endpointPeriksaKesehatan, { skenario: "tidak-ada" })).rejects.toThrow(
      "Skenario 'tidak-ada' tidak ada di kontrak periksaKesehatan.",
    );
  });

  const endpointSimpan: KontrakEndpoint = {
    id: "simpanUji",
    metode: "POST",
    jalur: "/api/v1/uji",
    ringkasan: "Endpoint khusus tes",
    permintaan: z.object({ jumlahRp: z.number().int() }).strict(),
    respons: { status: 201, deskripsi: "Dibuat", skema: z.object({ id: z.string() }).strict() },
    galat: ["VALIDASI_GAGAL"],
    contoh: [{ nama: "dibuat", jenis: "berhasil", berkas: "dibuat.json", data: { id: "U-1" } }],
  };

  it("meniru server: isi permintaan yang tidak sesuai skema dijawab VALIDASI_GAGAL", async () => {
    const hasil = await penyedia.panggil(endpointSimpan, { isi: { jumlahRp: 10.5 } });
    expect(hasil).toMatchObject({ ok: false, status: 400, galat: { kode: "VALIDASI_GAGAL" } });
  });

  it("isi permintaan yang sesuai mendapat contoh berhasil", async () => {
    await expect(penyedia.panggil(endpointSimpan, { isi: { jumlahRp: 10 } })).resolves.toEqual({
      ok: true,
      status: 201,
      data: { id: "U-1" },
    });
  });
});

describe("penyedia data API", () => {
  function fetchPalsu(status: number, isi: unknown): typeof fetch {
    return vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(isi), { status, headers: { "Content-Type": "application/json" } })),
    );
  }

  it("memanggil jalur kontrak dan memvalidasi respons berhasil", async () => {
    const f = fetchPalsu(200, { status: "sehat", basisData: "tersambung" });
    const penyedia = buatPenyediaApi({ alamatDasar: "https://contoh.test", fetch: f });
    await expect(penyedia.panggil(endpointPeriksaKesehatan)).resolves.toEqual({
      ok: true,
      status: 200,
      data: { status: "sehat", basisData: "tersambung" },
    });
    expect(f).toHaveBeenCalledWith(
      "https://contoh.test/api/v1/kesehatan",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
  });

  it("mengirim isi permintaan sebagai JSON", async () => {
    const f = fetchPalsu(201, { id: "U-1" });
    const penyedia = buatPenyediaApi({ alamatDasar: "", fetch: f });
    const endpoint: KontrakEndpoint = {
      id: "simpanUji",
      metode: "POST",
      jalur: "/api/v1/uji",
      ringkasan: "Endpoint khusus tes",
      permintaan: z.object({ jumlahRp: z.number().int() }).strict(),
      respons: { status: 201, deskripsi: "Dibuat", skema: z.object({ id: z.string() }).strict() },
      galat: [],
      contoh: [],
    };
    await penyedia.panggil(endpoint, { isi: { jumlahRp: 1000 } });
    expect(f).toHaveBeenCalledWith(
      "/api/v1/uji",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ jumlahRp: 1000 }) }),
    );
  });

  it("meneruskan respons galat `{ kode, pesan }`", async () => {
    const galat = { kode: "BASIS_DATA_TIDAK_TERSEDIA", pesan: "Basis data mati." };
    const penyedia = buatPenyediaApi({ alamatDasar: "", fetch: fetchPalsu(503, galat) });
    await expect(penyedia.panggil(endpointPeriksaKesehatan)).resolves.toEqual({ ok: false, status: 503, galat });
  });

  it("melempar GalatKontrak bila respons berhasil tidak sesuai kontrak", async () => {
    const penyedia = buatPenyediaApi({ alamatDasar: "", fetch: fetchPalsu(200, { status: "sakit" }) });
    await expect(penyedia.panggil(endpointPeriksaKesehatan)).rejects.toBeInstanceOf(GalatKontrak);
  });

  it("melempar GalatKontrak bila respons galat tidak berbentuk `{ kode, pesan }`", async () => {
    const penyedia = buatPenyediaApi({ alamatDasar: "", fetch: fetchPalsu(502, { salah: true }) });
    await expect(penyedia.panggil(endpointPeriksaKesehatan)).rejects.toBeInstanceOf(GalatKontrak);
  });
});
