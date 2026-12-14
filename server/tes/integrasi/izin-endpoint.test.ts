import { readdirSync } from "node:fs";
import path from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPeran } from "@/kontrak/akses/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { punyaHak, wajibMilikSendiriAtauHak, type Izin } from "@/modul/akses/izin";
import { buatSesi, periksaSesi } from "@/modul/akses/sesi";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-013 (AKS-05, R11): setiap endpoint wajib mendeklarasikan hak aksesnya lewat `endpoint()`,
 * dan setiap peran yang tidak berhak mendapat 403 dari server.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<object>()), ambilDb: () => bersama.db }));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;

const FOLDER_API = path.resolve(import.meta.dirname, "../../src/app/api");
const METODE = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const ID_ASING = "00000000-0000-4000-8000-000000000000";

type Penangan = ((permintaan: Request, konteks: { params: Promise<Record<string, string>> }) => Promise<Response>) & {
  izin?: Izin;
};
interface EndpointTerpindai {
  nama: string;
  penangan: Penangan;
}

function cariRoute(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
    const lengkap = path.join(folder, e.name);
    if (e.isDirectory()) return cariRoute(lengkap);
    return e.name === "route.ts" ? [lengkap] : [];
  });
}

async function pindaiEndpoint(): Promise<EndpointTerpindai[]> {
  const hasil: EndpointTerpindai[] = [];
  for (const berkas of cariRoute(FOLDER_API)) {
    const modul = (await import(berkas)) as Record<string, unknown>;
    for (const metode of METODE) {
      const penangan = modul[metode];
      if (typeof penangan === "function") {
        hasil.push({ nama: `${metode} ${path.relative(FOLDER_API, path.dirname(berkas))}`, penangan: penangan as Penangan });
      }
    }
  }
  return hasil;
}

let endpoint: EndpointTerpindai[];
const tokenPeran = new Map<string, string>();
const idPeran = new Map<string, string>();

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" }))
    .id;
  idPeran.set("OWNER", idOwner);
  let nomor = 10;
  for (const peran of skemaPeran.options) {
    if (peran !== "OWNER") {
      nomor += 1;
      const { rows } = await sql<{ id: string }>`
        INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
        VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${idOwner})
        RETURNING id`.execute(db);
      await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
                SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
      idPeran.set(peran, rows[0].id);
    }
    const pemilik = idPeran.get(peran) ?? "";
    tokenPeran.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, pemilik, "HP Uji"))).token);
  }
  endpoint = await pindaiEndpoint();
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function panggil(e: EndpointTerpindai, token?: string): Promise<Response> {
  const header = new Headers({ "Content-Type": "application/json" });
  if (token) header.set("Authorization", `Bearer ${token}`);
  const metode = e.nama.split(" ")[0];
  const permintaan = new Request("http://localhost/api", {
    method: metode,
    headers: header,
    body: metode === "GET" ? undefined : "{}",
  });
  return e.penangan(permintaan, { params: Promise.resolve({ id: ID_ASING }) });
}

/** Peran yang berhak menurut deklarasi endpoint dan matriks `hak_akses` di basis data (bukan daftar ditulis ulang). */
async function peranBerhak(izin: Izin): Promise<Set<string>> {
  const berhak = new Set<string>();
  for (const peran of skemaPeran.options) {
    if (izin.jenis === "login") berhak.add(peran);
    if (izin.jenis === "peran" && izin.peran.includes(peran)) berhak.add(peran);
    if (izin.jenis === "modul" && (await punyaHak(db, peran, izin.modul, izin.tindakan))) berhak.add(peran);
  }
  return berhak;
}

describe("pemindai endpoint", () => {
  it("menemukan semua route API", () => {
    expect(endpoint.length).toBeGreaterThanOrEqual(10);
    expect(endpoint.map((e) => e.nama)).toContain("POST v1/pengguna/[id]/blokir");
  });

  it("setiap endpoint mendeklarasikan hak akses lewat endpoint() (AKS-05, R11)", () => {
    const tanpa = endpoint.filter((e) => e.penangan.izin === undefined).map((e) => e.nama);
    expect(tanpa, "Endpoint tanpa deklarasi hak akses; bungkus dengan endpoint() dari @/modul/akses/izin").toEqual([]);
  });

  it("endpoint publik wajib menyebut alasannya", () => {
    for (const e of endpoint) {
      if (e.penangan.izin?.jenis === "publik") expect(e.penangan.izin.alasan.length, e.nama).toBeGreaterThan(10);
    }
  });
});

describe("matriks peran", () => {
  it("tanpa sesi, setiap endpoint yang tidak publik menjawab 401", async () => {
    for (const e of endpoint.filter((x) => x.penangan.izin?.jenis !== "publik")) {
      const res = await panggil(e);
      expect(res.status, e.nama).toBe(401);
    }
  });

  it("setiap peran yang tidak berhak mendapat 403 AKSES_DITOLAK; peran berhak lolos pemeriksaan", async () => {
    for (const e of endpoint) {
      const izin = e.penangan.izin;
      if (izin === undefined || izin.jenis === "publik") continue;
      const berhak = await peranBerhak(izin);
      for (const peran of skemaPeran.options) {
        const res = await panggil(e, tokenPeran.get(peran));
        const isi = (await res.json().catch(() => ({}))) as { kode?: string };
        if (berhak.has(peran)) {
          expect(isi.kode, `${e.nama} untuk ${peran}`).not.toBe("AKSES_DITOLAK");
          expect(res.status, `${e.nama} untuk ${peran}`).not.toBe(401);
        } else {
          expect(res.status, `${e.nama} untuk ${peran}`).toBe(403);
          expect(isi.kode, `${e.nama} untuk ${peran}`).toBe("AKSES_DITOLAK");
        }
      }
    }
  });

  it("kelola akun (blokir, cabut sesi) hanya Owner (N16)", async () => {
    for (const peran of skemaPeran.options) {
      expect(await punyaHak(db, peran, "AKS", "KELOLA"), peran).toBe(peran === "OWNER");
    }
  });

  it("pengaturan sistem hanya Owner (N16, TASK-015)", async () => {
    for (const peran of skemaPeran.options) {
      expect(await punyaHak(db, peran, "PGT", "LIHAT"), peran).toBe(peran === "OWNER");
      expect(await punyaHak(db, peran, "PGT", "KELOLA"), peran).toBe(peran === "OWNER");
    }
  });

  it("antrean persetujuan dibuka Owner, Manager, dan Admin; diputuskan Owner dan Manager (N16, N17, TASK-016)", async () => {
    for (const peran of skemaPeran.options) {
      expect(await punyaHak(db, peran, "APV", "LIHAT"), peran).toBe(["OWNER", "MANAGER", "ADMIN"].includes(peran));
      expect(await punyaHak(db, peran, "APV", "SETUJUI"), peran).toBe(["OWNER", "MANAGER"].includes(peran));
    }
  });
});

describe("data milik sendiri", () => {
  async function kode(janji: Promise<unknown>): Promise<string | null> {
    try {
      await janji;
      return null;
    } catch (galat) {
      if (galat instanceof GalatAplikasi) return galat.kode;
      throw galat;
    }
  }

  it("karyawan boleh membuka datanya sendiri, bukan data orang lain; peran berhak LIHAT modul boleh semua", async () => {
    const produksi = await periksaSesi(db, tokenPeran.get("PRODUKSI") ?? "");
    const owner = await periksaSesi(db, tokenPeran.get("OWNER") ?? "");
    const idProduksi = idPeran.get("PRODUKSI") ?? "";
    const idAdmin = idPeran.get("ADMIN") ?? "";
    expect(await kode(wajibMilikSendiriAtauHak(db, produksi, idProduksi, "GAJ"))).toBeNull();
    expect(await kode(wajibMilikSendiriAtauHak(db, produksi, idAdmin, "GAJ"))).toBe("AKSES_DITOLAK");
    expect(await kode(wajibMilikSendiriAtauHak(db, owner, idAdmin, "GAJ"))).toBeNull();
  });
});
