import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { berkasEkspor, buatOpenApi, FOLDER_CONTOH_ANDROID, FOLDER_REPO } from "@/kontrak/ekspor";

type Objek = Record<string, unknown>;

function ambil(objek: unknown, ...kunci: string[]): unknown {
  let kini: unknown = objek;
  for (const k of kunci) {
    expect(kini, `kunci ${k} tidak ditemukan`).toBeTypeOf("object");
    kini = (kini as Objek)[k];
  }
  return kini;
}

const normalkan = (teks: string): string => teks.replace(/\r\n/g, "\n");

describe("buatOpenApi", () => {
  const dokumen = buatOpenApi();

  it("memakai OpenAPI 3.1 dengan judul berbahasa Indonesia", () => {
    expect(dokumen.openapi).toBe("3.1.0");
    expect(ambil(dokumen, "info", "title")).toBe("API Sistem Desain Aja Dulu");
  });

  it("memuat endpoint kesehatan dengan skema respons dari Zod", () => {
    const get = ambil(dokumen, "paths", "/api/v1/kesehatan", "get");
    expect(ambil(get, "operationId")).toBe("periksaKesehatan");
    expect(ambil(get, "tags")).toEqual(["kesehatan"]);
    const skema = ambil(get, "responses", "200", "content", "application/json", "schema");
    expect(ambil(skema, "properties", "status")).toMatchObject({ const: "sehat" });
    expect(ambil(skema, "additionalProperties")).toBe(false);
    expect(skema).not.toHaveProperty("$schema");
  });

  it("menyertakan data contoh berhasil dan galat sesuai status HTTP-nya", () => {
    const respons = ambil(dokumen, "paths", "/api/v1/kesehatan", "get", "responses");
    expect(ambil(respons, "200", "content", "application/json", "examples", "sehat", "value")).toEqual({
      status: "sehat",
      basisData: "tersambung",
    });
    expect(
      ambil(respons, "503", "content", "application/json", "examples", "basis-data-mati", "value"),
    ).toMatchObject({ kode: "BASIS_DATA_TIDAK_TERSEDIA" });
    // GALAT_INTERNAL terdaftar tanpa contoh: respons 500 tetap ada dengan skemanya.
    const skema500 = ambil(respons, "500", "content", "application/json", "schema");
    expect(ambil(skema500, "properties", "kode", "enum")).toEqual(["GALAT_INTERNAL"]);
  });
});

describe("berkasEkspor", () => {
  const berkas = berkasEkspor();
  const jalur = berkas.map((b) => b.jalur);

  it("menghasilkan OpenAPI, indeks contoh Android, dan salinan data contoh", () => {
    expect(jalur).toContain("docs/api/openapi.json");
    expect(jalur).toContain("android/core/data/contoh/indeks-contoh.json");
    expect(jalur).toContain("android/core/data/contoh/kesehatan/sehat.json");
    expect(jalur).toContain("android/core/data/contoh/kesehatan/basis-data-mati.json");
  });

  it("indeks contoh Android memetakan modul, endpoint, dan skenario", () => {
    const indeks = berkas.find((b) => b.jalur.endsWith("indeks-contoh.json"));
    expect(JSON.parse(indeks?.isi ?? "{}")).toMatchObject({
      modul: {
        kesehatan: {
          periksaKesehatan: [
            { nama: "sehat", jenis: "berhasil", status: 200, berkas: "kesehatan/sehat.json" },
            { nama: "basis-data-mati", jenis: "galat", status: 503, berkas: "kesehatan/basis-data-mati.json" },
          ],
        },
      },
    });
  });

  // Mencegah salinan basi: setelah kontrak atau data contoh diubah, `npm run kontrak:ekspor` wajib dijalankan.
  it.each(berkas.map((b) => [b.jalur, b] as const))(
    "%s sudah diperbarui (jalankan `npm run kontrak:ekspor` bila gagal)",
    (jalurBerkas, { isi }) => {
      const lengkap = path.join(FOLDER_REPO, jalurBerkas);
      expect(existsSync(lengkap), `${jalurBerkas} belum ada`).toBe(true);
      expect(normalkan(readFileSync(lengkap, "utf8"))).toBe(normalkan(isi));
    },
  );

  it("folder contoh Android tidak berisi berkas sisa yang tidak ada di kontrak", () => {
    const diDisk = readdirSync(FOLDER_CONTOH_ANDROID, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.relative(FOLDER_REPO, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
      .sort();
    const diharapkan = jalur.filter((j) => j.startsWith("android/")).sort();
    expect(diDisk).toEqual(diharapkan);
  });
});

describe("parameter jalur", () => {
  it("setiap {nama} di jalur menjadi parameter path wajib di OpenAPI", () => {
    const get = ambil(buatOpenApi(), "paths", "/api/v1/pengguna/{id}", "get");
    expect(ambil(get, "parameters")).toEqual([
      { name: "id", in: "path", required: true, schema: { type: "string", minLength: 1 } },
    ]);
  });

  it("jalur tanpa parameter tidak memuat daftar parameter", () => {
    expect(ambil(buatOpenApi(), "paths", "/api/v1/kesehatan", "get")).not.toHaveProperty("parameters");
  });

  it("isi berkas biner menjadi requestBody biner per tipe berkas", () => {
    const post = ambil(buatOpenApi(), "paths", "/api/v1/pembayaran/{id}/bukti", "post");
    expect(ambil(post, "requestBody", "content", "image/jpeg")).toEqual({ schema: { type: "string", format: "binary" } });
    expect(ambil(post, "requestBody", "content")).not.toHaveProperty("application/json");
  });
});
