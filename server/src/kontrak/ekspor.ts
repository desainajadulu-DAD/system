import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { DAFTAR_KONTRAK } from "@/kontrak";
import { skemaGalatUntuk, type ContohEndpoint, type KontrakEndpoint, type KontrakModul } from "@/kontrak/jenis";
import { entriGalat, type KodeGalat } from "@/umum/galat";

/**
 * Ekspor kontrak menjadi berkas turunan:
 * - `docs/api/openapi.json`: dokumen OpenAPI 3.1 untuk dibaca manusia dan alat lain;
 * - `android/core/data/contoh/`: salinan data contoh dan indeksnya untuk repositori palsu Android.
 *
 * Fungsi di sini tidak menulis apa pun; penulisan dilakukan `skrip/ekspor-kontrak.ts`.
 * Tes `ekspor.test.ts` memastikan berkas di repositori sama dengan hasil fungsi ini.
 */

/** Folder akar repositori (server/src/kontrak → tiga tingkat ke atas). */
export const FOLDER_REPO = path.resolve(import.meta.dirname, "..", "..", "..");
export const FOLDER_CONTOH_ANDROID = path.join(FOLDER_REPO, "android", "core", "data", "contoh");
const FOLDER_KONTRAK = import.meta.dirname;

export interface BerkasEkspor {
  /** Jalur relatif dari akar repositori, selalu memakai `/`. */
  jalur: string;
  isi: string;
}

type ObjekJson = Record<string, unknown>;

const keJson = (data: unknown): string => `${JSON.stringify(data, null, 2)}\n`;

function skemaJson(skema: z.ZodType, io: "input" | "output"): ObjekJson {
  // `$schema` dibuang: OpenAPI 3.1 sudah menetapkan dialek JSON Schema-nya sendiri.
  const hasil: ObjekJson = { ...z.toJSONSchema(skema, { target: "draft-2020-12", io }) };
  delete hasil.$schema;
  return hasil;
}

/** Status HTTP satu data contoh; contoh galat memakai status dari katalog galat. */
function statusContoh(endpoint: KontrakEndpoint, contoh: ContohEndpoint): number | undefined {
  if (contoh.jenis === "berhasil") return endpoint.respons.status;
  if (contoh.jenis === "permintaan") return undefined;
  return entriGalat(skemaGalatUntuk(endpoint.galat).parse(contoh.data).kode).status;
}

function contohOpenApi(daftar: readonly ContohEndpoint[]): ObjekJson | undefined {
  if (daftar.length === 0) return undefined;
  return Object.fromEntries(daftar.map((c) => [c.nama, { value: c.data }]));
}

function isiJson(skema: ObjekJson, contoh?: ObjekJson): ObjekJson {
  return { "application/json": contoh ? { schema: skema, examples: contoh } : { schema: skema } };
}

function operasiOpenApi(modul: string, endpoint: KontrakEndpoint): ObjekJson {
  const responses: ObjekJson = {
    [String(endpoint.respons.status)]: {
      description: endpoint.respons.deskripsi,
      content: isiJson(
        skemaJson(endpoint.respons.skema, "output"),
        contohOpenApi(endpoint.contoh.filter((c) => c.jenis === "berhasil")),
      ),
    },
  };

  // Kode galat dikelompokkan per status HTTP; satu status bisa punya beberapa kode.
  const kodePerStatus = new Map<number, KodeGalat[]>();
  for (const kode of endpoint.galat) {
    const { status } = entriGalat(kode);
    kodePerStatus.set(status, [...(kodePerStatus.get(status) ?? []), kode]);
  }
  for (const [status, kode] of [...kodePerStatus].sort(([a], [b]) => a - b)) {
    const contoh = endpoint.contoh.filter((c) => c.jenis === "galat" && statusContoh(endpoint, c) === status);
    responses[String(status)] = {
      description: `Galat: ${kode.join(", ")}`,
      content: isiJson(skemaJson(skemaGalatUntuk(kode), "output"), contohOpenApi(contoh)),
    };
  }

  const operasi: ObjekJson = {
    operationId: endpoint.id,
    summary: endpoint.ringkasan,
    tags: [modul],
    responses,
  };
  // `{id}` di jalur menjadi parameter path wajib, misalnya `/api/v1/pengguna/{id}`.
  const parameter = [...endpoint.jalur.matchAll(/\{([^}]+)\}/g)].map(([, nama]) => ({
    name: nama,
    in: "path",
    required: true,
    schema: { type: "string", minLength: 1 },
  }));
  // Parameter kueri, misalnya filter pencarian `?dari=2026-12-01`.
  const skemaKueri = endpoint.kueri ? skemaJson(endpoint.kueri, "input") : { properties: {} };
  const wajib = (skemaKueri.required as string[] | undefined) ?? [];
  const kueri = Object.entries(skemaKueri.properties as Record<string, ObjekJson>).map(([nama, skema]) => ({
    name: nama,
    in: "query",
    required: wajib.includes(nama),
    schema: skema,
  }));
  if (parameter.length + kueri.length > 0) operasi.parameters = [...parameter, ...kueri];
  if (endpoint.permintaan) {
    operasi.requestBody = {
      required: true,
      content: isiJson(
        skemaJson(endpoint.permintaan, "input"),
        contohOpenApi(endpoint.contoh.filter((c) => c.jenis === "permintaan")),
      ),
    };
  }
  if (endpoint.permintaanBerkas) {
    const { tipe, keterangan } = endpoint.permintaanBerkas;
    operasi.requestBody = {
      required: true,
      description: keterangan,
      content: Object.fromEntries(tipe.map((t) => [t, { schema: { type: "string", format: "binary" } }])),
    };
  }
  return operasi;
}

/** Dokumen OpenAPI 3.1 dari seluruh kontrak. */
export function buatOpenApi(daftar: readonly KontrakModul[] = DAFTAR_KONTRAK): ObjekJson & { openapi: string } {
  const paths: Record<string, ObjekJson> = {};
  for (const kontrak of daftar) {
    for (const endpoint of kontrak.endpoint) {
      paths[endpoint.jalur] ??= {};
      paths[endpoint.jalur][endpoint.metode.toLowerCase()] = operasiOpenApi(kontrak.modul, endpoint);
    }
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "API Sistem Desain Aja Dulu",
      version: "1",
      description: "Dibuat otomatis dari server/src/kontrak dengan `npm run kontrak:ekspor`. Jangan diedit langsung.",
    },
    tags: daftar.map((k) => ({ name: k.modul })),
    paths,
  };
}

/** Semua berkas turunan beserta isinya. */
export function berkasEkspor(daftar: readonly KontrakModul[] = DAFTAR_KONTRAK): BerkasEkspor[] {
  const hasil: BerkasEkspor[] = [{ jalur: "docs/api/openapi.json", isi: keJson(buatOpenApi(daftar)) }];
  const indeks: Record<string, Record<string, ObjekJson[]>> = {};

  for (const kontrak of daftar) {
    indeks[kontrak.modul] = {};
    for (const endpoint of kontrak.endpoint) {
      indeks[kontrak.modul][endpoint.id] = endpoint.contoh.map((c) => {
        const berkas = `${kontrak.modul}/${c.berkas}`;
        const isiAsli = readFileSync(path.join(FOLDER_KONTRAK, kontrak.modul, "contoh", c.berkas), "utf8");
        hasil.push({ jalur: `android/core/data/contoh/${berkas}`, isi: isiAsli.replace(/\r\n/g, "\n") });
        const status = statusContoh(endpoint, c);
        return status === undefined
          ? { nama: c.nama, jenis: c.jenis, berkas }
          : { nama: c.nama, jenis: c.jenis, status, berkas };
      });
    }
  }

  hasil.push({
    jalur: "android/core/data/contoh/indeks-contoh.json",
    isi: keJson({
      catatan: "Dibuat otomatis dari server/src/kontrak dengan `npm run kontrak:ekspor`. Jangan diedit langsung.",
      modul: indeks,
    }),
  });
  return hasil;
}
