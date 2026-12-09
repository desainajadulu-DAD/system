import { describe, expect, it, vi } from "vitest";
import { buatGalat } from "@/umum/galat";
import { AKSES_PUBLIK, AKSES_SESI, deklarasiAksesDari, denganIzin, hakAkses, type DeklarasiAkses } from "./izin";

/** TASK-013: bagian pembungkus yang tidak butuh basis data. Matriks per peran diuji di `tes/integrasi/izin.test.ts`. */

vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const permintaan = () => new Request("http://localhost/api", { method: "POST", body: "{}" });

describe("deklarasi hak akses", () => {
  it("handler biasa tanpa pembungkus tidak punya deklarasi", () => {
    const biasa = () => Promise.resolve(Response.json({}));
    expect(deklarasiAksesDari(biasa)).toBeUndefined();
    expect(deklarasiAksesDari(undefined)).toBeUndefined();
  });

  it("deklarasi tersimpan pada handler hasil pembungkus", () => {
    const publik = denganIzin(AKSES_PUBLIK, () => Promise.resolve(Response.json({})));
    const bersesi = denganIzin(AKSES_SESI, () => Promise.resolve(Response.json({})));
    const berhak = denganIzin(hakAkses("AKS", "KELOLA"), () => Promise.resolve(Response.json({})));
    expect(deklarasiAksesDari(publik)).toEqual({ jenis: "publik" });
    expect(deklarasiAksesDari(bersesi)).toEqual({ jenis: "sesi" });
    expect(deklarasiAksesDari(berhak)).toEqual({ jenis: "hak", modul: "AKS", tindakan: "KELOLA" });
  });

  it("deklarasi yang tidak lengkap ditolak saat endpoint dibuat, bukan saat dipanggil", () => {
    const salah = [
      {},
      { jenis: "hak" },
      { jenis: "hak", modul: "AKS" },
      { jenis: "hak", modul: "XYZ", tindakan: "LIHAT" },
      { jenis: "hak", modul: "AKS", tindakan: "HAPUS" },
      { jenis: "rahasia" },
    ] as unknown as DeklarasiAkses[];
    for (const deklarasi of salah) {
      expect(() => denganIzin(deklarasi as typeof AKSES_PUBLIK, () => Promise.resolve(Response.json({})))).toThrow(
        /Deklarasi hak akses tidak valid/,
      );
    }
  });
});

describe("pembungkus endpoint publik", () => {
  it("meneruskan permintaan dan params ke handler", async () => {
    const handler = denganIzin<{ id: string }>(AKSES_PUBLIK, async (_p, { params }) => Response.json(await params));
    const respons = await handler(permintaan(), { params: Promise.resolve({ id: "a" }) });
    expect(await respons.json()).toEqual({ id: "a" });
  });

  it("galat dari handler dijawab dalam bentuk seragam { kode, pesan }", async () => {
    const handler = denganIzin(AKSES_PUBLIK, () => Promise.reject(buatGalat("TIDAK_DITEMUKAN")));
    const respons = await handler(permintaan());
    expect(respons.status).toBe(404);
    expect(await respons.json()).toEqual({ kode: "TIDAK_DITEMUKAN", pesan: "Data yang dicari tidak ditemukan." });
  });
});
