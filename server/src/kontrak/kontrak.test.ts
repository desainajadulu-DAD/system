import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { DAFTAR_KONTRAK } from "@/kontrak";
import { periksaContoh, type KontrakEndpoint } from "@/kontrak/jenis";

/**
 * Tes kontrak: setiap data contoh wajib lolos validasi skema kontraknya.
 * Data contoh yang tidak sesuai membuat tes ini gagal, sehingga layar tidak pernah dibangun
 * di atas bentuk data yang berbeda dari API.
 */

const FOLDER_KONTRAK = path.resolve(import.meta.dirname);

const semuaContoh = DAFTAR_KONTRAK.flatMap((kontrak) =>
  kontrak.endpoint.flatMap((endpoint) =>
    endpoint.contoh.map((contoh) => ({ modul: kontrak.modul, endpoint, contoh })),
  ),
);

describe("data contoh setiap modul", () => {
  it("ada minimal satu modul dan satu contoh", () => {
    expect(DAFTAR_KONTRAK.length).toBeGreaterThan(0);
    expect(semuaContoh.length).toBeGreaterThan(0);
  });

  it.each(semuaContoh.map((c) => [`${c.modul}/${c.endpoint.id}/${c.contoh.nama}`, c] as const))(
    "%s lolos validasi skema",
    (_judul, { endpoint, contoh }) => {
      expect(periksaContoh(endpoint, contoh.jenis, contoh.data)).toEqual([]);
    },
  );

  it.each(semuaContoh.map((c) => [`${c.modul}/${c.endpoint.id}/${c.contoh.nama}`, c] as const))(
    "%s sama dengan isi berkas JSON-nya",
    (_judul, { modul, contoh }) => {
      const isi = readFileSync(path.join(FOLDER_KONTRAK, modul, "contoh", contoh.berkas), "utf8");
      expect(JSON.parse(isi)).toEqual(contoh.data);
    },
  );

  it.each(DAFTAR_KONTRAK.map((k) => [k.modul, k] as const))(
    "modul %s: setiap berkas di folder contoh terdaftar di kontrak",
    (modul, kontrak) => {
      const diFolder = readdirSync(path.join(FOLDER_KONTRAK, modul, "contoh"))
        .filter((nama) => nama.endsWith(".json"))
        .sort();
      const terdaftar = kontrak.endpoint.flatMap((e) => e.contoh.map((c) => c.berkas)).sort();
      expect(diFolder).toEqual(terdaftar);
    },
  );

  it.each(
    DAFTAR_KONTRAK.flatMap((k) => k.endpoint.map((e) => [`${k.modul}/${e.id}`, e] as const)),
  )("%s punya contoh berhasil dan nama contoh unik", (_judul, endpoint) => {
    expect(endpoint.contoh.some((c) => c.jenis === "berhasil")).toBe(true);
    const nama = endpoint.contoh.map((c) => c.nama);
    expect(new Set(nama).size).toBe(nama.length);
  });

  it.each(
    DAFTAR_KONTRAK.flatMap((k) => k.endpoint.map((e) => [`${k.modul}/${e.id}`, e] as const)),
  )("%s: isi berkas biner tidak bersamaan dengan isi JSON", (_judul, endpoint) => {
    expect(endpoint.permintaanBerkas !== undefined && endpoint.permintaan !== undefined).toBe(false);
    if (endpoint.permintaanBerkas) {
      expect(endpoint.permintaanBerkas.tipe.length).toBeGreaterThan(0);
      expect(endpoint.metode).toBe("POST");
    }
  });

  it("id endpoint unik di seluruh kontrak", () => {
    const id = DAFTAR_KONTRAK.flatMap((k) => k.endpoint.map((e) => `${k.modul}.${e.id}`));
    expect(new Set(id).size).toBe(id.length);
  });
});

describe("periksaContoh menolak data yang tidak sesuai kontrak", () => {
  const endpointUji: KontrakEndpoint = {
    id: "uji",
    metode: "POST",
    jalur: "/api/v1/uji",
    ringkasan: "Endpoint khusus tes",
    permintaan: z.object({ jumlahRp: z.number().int() }).strict(),
    respons: { status: 201, deskripsi: "Dibuat", skema: z.object({ id: z.string() }).strict() },
    galat: ["VALIDASI_GAGAL"],
    contoh: [],
  };

  it("respons berhasil dengan bidang salah", () => {
    expect(periksaContoh(endpointUji, "berhasil", { id: 12 })).not.toEqual([]);
  });

  it("respons berhasil dengan bidang tambahan yang tidak ada di kontrak", () => {
    expect(periksaContoh(endpointUji, "berhasil", { id: "a", lain: 1 })).not.toEqual([]);
  });

  it("permintaan dengan uang pecahan (uang wajib bilangan bulat rupiah)", () => {
    expect(periksaContoh(endpointUji, "permintaan", { jumlahRp: 1500.5 })).not.toEqual([]);
  });

  it("galat dengan kode yang tidak didaftarkan untuk endpoint itu", () => {
    const masalah = periksaContoh(endpointUji, "galat", {
      kode: "BASIS_DATA_TIDAK_TERSEDIA",
      pesan: "Basis data mati.",
    });
    expect(masalah).not.toEqual([]);
  });

  it("galat tanpa pesan", () => {
    expect(periksaContoh(endpointUji, "galat", { kode: "VALIDASI_GAGAL", pesan: "" })).not.toEqual([]);
  });

  it("contoh permintaan untuk endpoint tanpa skema permintaan", () => {
    const tanpaPermintaan: KontrakEndpoint = { ...endpointUji, permintaan: undefined };
    expect(periksaContoh(tanpaPermintaan, "permintaan", {})).toEqual([
      "Endpoint uji tidak punya skema permintaan, tetapi ada contoh permintaan.",
    ]);
  });

  it("menerima data yang sesuai", () => {
    expect(periksaContoh(endpointUji, "berhasil", { id: "a" })).toEqual([]);
    expect(periksaContoh(endpointUji, "permintaan", { jumlahRp: 1500 })).toEqual([]);
    expect(periksaContoh(endpointUji, "galat", { kode: "VALIDASI_GAGAL", pesan: "Tidak valid." })).toEqual([]);
  });
});
