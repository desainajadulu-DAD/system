import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as ModulKoneksi from "@/db/koneksi";
import { denganTransaksi } from "@/db/transaksi";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import {
  cakupanDataPribadi,
  pastikanBolehLihatDataPribadi,
  punyaHakAkses,
  type DeklarasiAkses,
} from "@/modul/akses/izin";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { buatSesiBaru } from "@/modul/akses/sesi";
import { hashToken } from "@/modul/akses/token-sesi";
import { GalatAplikasi, type KodeGalat } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";
import { daftarEndpointApi, type EndpointApi } from "../rute-api";

/**
 * TASK-013: pemeriksa hak akses per endpoint (AKS-05, R11; PRD uji U18).
 * - Pemindai: setiap endpoint di `src/app/api` wajib punya deklarasi hak akses.
 * - Matriks: untuk setiap endpoint berhak akses, setiap peran yang tidak berhak mendapat 403 AKSES_DITOLAK.
 * - Data milik sendiri: karyawan hanya melihat data miliknya kecuali perannya berhak LIHAT modul itu.
 */

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const db = buatDbAplikasiTes();
const dbMigrasi = buatDbMigrasiTes();
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<typeof ModulKoneksi>()), ambilDb: () => db }));

/** Tujuh peran akun internal (PRD bagian 2). Pelanggan tidak punya akun internal. */
const PERAN_INTERNAL = [
  "OWNER",
  "MANAGER",
  "ADMIN",
  "DESAINER",
  "PERIKLANAN",
  "KEPALA_PRODUKSI",
  "PRODUKSI",
] as const;
type PeranInternal = (typeof PERAN_INTERNAL)[number];

const SANDI = "sandi-uji-panjang-1";
/** Id yang pasti tidak ada, agar peran yang berhak tidak mengubah data sungguhan. */
const ID_TIDAK_ADA = "00000000-0000-4000-8000-000000000000";

const endpoint = await daftarEndpointApi();
const endpointBersesi = endpoint.filter((e) => e.deklarasi !== undefined && e.deklarasi.jenis !== "publik");
const endpointBerhak = endpoint.filter(
  (e): e is EndpointApi & { deklarasi: Extract<DeklarasiAkses, { jenis: "hak" }> } => e.deklarasi?.jenis === "hak",
);

const akun = {} as Record<PeranInternal, { id: string; token: string }>;

async function tambahAkun(peran: PeranInternal, urutan: number, idOwner: string): Promise<string> {
  const hash = await hashKataSandi(SANDI);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES (${`Uji ${peran}`}, ${`08130000000${String(urutan)}`}, ${hash}, ${idOwner})
    RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
  return rows[0].id;
}

async function sesiUntuk(penggunaId: string): Promise<string> {
  const sesi = await denganTransaksi(db, (trx) => buatSesiBaru(trx, penggunaId, "Perangkat Uji", 30));
  return sesi.token;
}

/** Panggil handler seperti Next.js: permintaan JSON dan `params` berisi id yang tidak ada. */
function panggil(e: EndpointApi, token: string | null): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json" });
  if (token !== null) headers.set("authorization", `Bearer ${token}`);
  const adaIsi = e.metode !== "GET" && e.metode !== "HEAD";
  const permintaan = new Request("http://localhost/api", {
    method: e.metode,
    headers,
    body: adaIsi ? JSON.stringify({ alasan: "Uji hak akses" }) : undefined,
  });
  return e.handler(permintaan, { params: Promise.resolve({ id: ID_TIDAK_ADA }) });
}

async function kodeDari(respons: Response): Promise<string | undefined> {
  const isi = (await respons.json()) as { kode?: string };
  return isi.kode;
}

async function peranBerhak(modul: string, tindakan: string): Promise<PeranInternal[]> {
  const { rows } = await sql<{ kode: PeranInternal }>`
    SELECT r.kode FROM hak_akses h JOIN peran r ON r.id = h.peran_id
    WHERE h.modul = ${modul} AND h.tindakan = ${tindakan} AND r.akun_internal
    ORDER BY r.kode`.execute(db);
  return rows.map((r) => r.kode);
}

async function harapGalat(janji: Promise<unknown>, kode: KodeGalat): Promise<void> {
  const galat = await janji.then(
    () => null,
    (g: unknown) => g,
  );
  expect(galat).toBeInstanceOf(GalatAplikasi);
  expect((galat as GalatAplikasi).kode).toBe(kode);
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081300000000", kataSandi: SANDI })).id;
  for (const [urutan, peran] of PERAN_INTERNAL.entries()) {
    const id = peran === "OWNER" ? idOwner : await tambahAkun(peran, urutan, idOwner);
    akun[peran] = { id, token: await sesiUntuk(id) };
  }
});

afterAll(async () => {
  vi.restoreAllMocks();
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("pemindai endpoint (AKS-05, R11)", () => {
  it("menemukan semua endpoint yang sudah ada", () => {
    expect(endpoint.map((e) => e.nama)).toEqual(
      expect.arrayContaining([
        "POST /api/v1/akses/masuk",
        "POST /api/v1/akses/dua-langkah",
        "POST /api/v1/akses/dua-langkah/pendaftaran",
        "GET /api/v1/akses/sesi",
        "POST /api/v1/akses/keluar",
        "GET /api/v1/kesehatan",
        "POST /api/v1/pengguna/[id]/blokir",
        "POST /api/v1/pengguna/[id]/cabut-sesi",
        "POST /api/v1/jejak-audit/cari",
        "GET /api/v1/pengaturan",
        "PUT /api/v1/pengaturan/[kunci]",
        "GET /api/v1/pengaturan/riwayat",
        "GET /api/v1/persetujuan",
        "GET /api/v1/persetujuan/[id]",
        "POST /api/v1/persetujuan/[id]/keputusan",
      ]),
    );
  });

  it("gagal bila ada endpoint tanpa deklarasi hak akses", () => {
    const tanpaDeklarasi = endpoint.filter((e) => e.deklarasi === undefined).map((e) => `${e.nama} (${e.berkas})`);
    expect(tanpaDeklarasi, "Bungkus handler dengan denganIzin() dari @/modul/akses/izin").toEqual([]);
  });

  it("deklarasi endpoint yang sudah ada tidak berubah dari perilaku TASK-011 dan TASK-012", () => {
    const peta = Object.fromEntries(endpoint.map((e) => [e.nama, e.deklarasi]));
    const publik: DeklarasiAkses = { jenis: "publik" };
    expect(peta).toMatchObject({
      "POST /api/v1/akses/masuk": publik,
      "POST /api/v1/akses/dua-langkah": publik,
      "POST /api/v1/akses/dua-langkah/pendaftaran": publik,
      "GET /api/v1/kesehatan": publik,
      // Keluar memakai token yang sudah tidak berlaku pun tetap dijawab berhasil (TASK-011).
      "POST /api/v1/akses/keluar": publik,
      "GET /api/v1/akses/sesi": { jenis: "sesi" },
      "POST /api/v1/pengguna/[id]/blokir": { jenis: "hak", modul: "AKS", tindakan: "KELOLA" },
      "POST /api/v1/pengguna/[id]/cabut-sesi": { jenis: "hak", modul: "AKS", tindakan: "KELOLA" },
      // TASK-014: pencarian jejak audit hanya Owner dan Manager (APV-05, keputusan terbuka N25).
      "POST /api/v1/jejak-audit/cari": { jenis: "hak", modul: "APV", tindakan: "SETUJUI" },
      // Pengaturan sistem (TASK-015): melihat PGT LIHAT, mengubah PGT KELOLA; keduanya hanya Owner (N16).
      "GET /api/v1/pengaturan": { jenis: "hak", modul: "PGT", tindakan: "LIHAT" },
      "PUT /api/v1/pengaturan/[kunci]": { jenis: "hak", modul: "PGT", tindakan: "KELOLA" },
      "GET /api/v1/pengaturan/riwayat": { jenis: "hak", modul: "PGT", tindakan: "LIHAT" },
      // Antrean persetujuan (TASK-016): membuka APV LIHAT (Owner, Manager, Admin; N16), memutuskan APV SETUJUI.
      "GET /api/v1/persetujuan": { jenis: "hak", modul: "APV", tindakan: "LIHAT" },
      "GET /api/v1/persetujuan/[id]": { jenis: "hak", modul: "APV", tindakan: "LIHAT" },
      "POST /api/v1/persetujuan/[id]/keputusan": { jenis: "hak", modul: "APV", tindakan: "SETUJUI" },
    });
  });
});

describe("matriks hak akses per endpoint (U18)", () => {
  it("blokir dan cabut sesi hanya untuk Owner (keputusan N16)", async () => {
    expect(await peranBerhak("AKS", "KELOLA")).toEqual(["OWNER"]);
  });

  it("pengaturan sistem hanya untuk Owner (keputusan N16, TASK-015)", async () => {
    expect(await peranBerhak("PGT", "LIHAT")).toEqual(["OWNER"]);
    expect(await peranBerhak("PGT", "KELOLA")).toEqual(["OWNER"]);
  });

  it("antrean persetujuan dibuka Owner, Manager, dan Admin; diputuskan Owner dan Manager (N16, N17, TASK-016)", async () => {
    expect(await peranBerhak("APV", "LIHAT")).toEqual(["ADMIN", "MANAGER", "OWNER"]);
    expect(await peranBerhak("APV", "SETUJUI")).toEqual(["MANAGER", "OWNER"]);
  });

  it("pencarian jejak audit hanya untuk Owner dan Manager (APV-05)", async () => {
    expect(await peranBerhak("APV", "SETUJUI")).toEqual(["MANAGER", "OWNER"]);
  });

  it.each(endpointBerhak.map((e) => [e.nama, e] as const))(
    "%s: setiap peran yang tidak berhak mendapat 403 AKSES_DITOLAK",
    async (_nama, e) => {
      const berhak = await peranBerhak(e.deklarasi.modul, e.deklarasi.tindakan);
      for (const peran of PERAN_INTERNAL) {
        const respons = await panggil(e, akun[peran].token);
        const kode = await kodeDari(respons);
        if (berhak.includes(peran)) {
          expect.soft(kode, `${peran} berhak`).not.toBe("AKSES_DITOLAK");
          expect.soft(respons.status, `${peran} berhak`).not.toBe(401);
        } else {
          expect.soft(respons.status, `${peran} tidak berhak`).toBe(403);
          expect.soft(kode, `${peran} tidak berhak`).toBe("AKSES_DITOLAK");
        }
      }
    },
  );

  it.each(endpointBersesi.map((e) => [e.nama, e] as const))(
    "%s: tanpa token 401 SESI_KEDALUWARSA, token palsu 401 SESI_KEDALUWARSA",
    async (_nama, e) => {
      const tanpaToken = await panggil(e, null);
      expect(tanpaToken.status).toBe(401);
      expect(await kodeDari(tanpaToken)).toBe("SESI_KEDALUWARSA");

      const palsu = await panggil(e, "x".repeat(43));
      expect(palsu.status).toBe(401);
      expect(await kodeDari(palsu)).toBe("SESI_KEDALUWARSA");
    },
  );

  it.each(endpointBersesi.map((e) => [e.nama, e] as const))(
    "%s: sesi yang dicabut Owner ditolak 401 SESI_DICABUT, bahkan untuk Owner",
    async (_nama, e) => {
      const token = await sesiUntuk(akun.OWNER.id);
      await db
        .updateTable("sesi")
        .set({ diakhiri_pada: sql`now()`, cara_berakhir: "DICABUT" })
        .where("token_hash", "=", hashToken(token))
        .execute();
      const respons = await panggil(e, token);
      expect(respons.status).toBe(401);
      expect(await kodeDari(respons)).toBe("SESI_DICABUT");
    },
  );
});

describe("punyaHakAkses: matriks dibaca dari basis data", () => {
  it("normal: Manager boleh SETUJUI BYR, Admin hanya LIHAT dan KELOLA BYR", async () => {
    expect(await punyaHakAkses(db, "MANAGER", "BYR", "SETUJUI")).toBe(true);
    expect(await punyaHakAkses(db, "ADMIN", "BYR", "KELOLA")).toBe(true);
    expect(await punyaHakAkses(db, "ADMIN", "BYR", "SETUJUI")).toBe(false);
  });

  it("terlarang: peran tak dikenal dan Pelanggan tidak punya hak modul internal", async () => {
    expect(await punyaHakAkses(db, "BUKAN_PERAN", "AKS", "LIHAT")).toBe(false);
    expect(await punyaHakAkses(db, "PELANGGAN", "AKS", "LIHAT")).toBe(false);
  });
});

describe("aturan data milik sendiri (TASK-013 langkah 3)", () => {
  it("normal: karyawan boleh melihat absensi dan slip gajinya sendiri", async () => {
    const pelaku = { id: akun.PRODUKSI.id, peran: "PRODUKSI" };
    await expect(pastikanBolehLihatDataPribadi(db, pelaku, "ABS", akun.PRODUKSI.id)).resolves.toBeUndefined();
    await expect(pastikanBolehLihatDataPribadi(db, pelaku, "GAJ", akun.PRODUKSI.id)).resolves.toBeUndefined();
    expect(await cakupanDataPribadi(db, pelaku, "GAJ")).toEqual({ semua: false, penggunaId: akun.PRODUKSI.id });
  });

  it("terlarang: karyawan tanpa hak LIHAT tidak boleh melihat data karyawan lain", async () => {
    await harapGalat(
      pastikanBolehLihatDataPribadi(db, { id: akun.PRODUKSI.id, peran: "PRODUKSI" }, "GAJ", akun.ADMIN.id),
      "AKSES_DITOLAK",
    );
    // Admin memegang banyak modul, tetapi tidak GAJ dan ABS.
    await harapGalat(
      pastikanBolehLihatDataPribadi(db, { id: akun.ADMIN.id, peran: "ADMIN" }, "ABS", akun.PRODUKSI.id),
      "AKSES_DITOLAK",
    );
  });

  it("batas: data tanpa pemilik hanya untuk peran yang berhak LIHAT modulnya", async () => {
    await harapGalat(
      pastikanBolehLihatDataPribadi(db, { id: akun.PRODUKSI.id, peran: "PRODUKSI" }, "GAJ", null),
      "AKSES_DITOLAK",
    );
    await expect(
      pastikanBolehLihatDataPribadi(db, { id: akun.MANAGER.id, peran: "MANAGER" }, "GAJ", null),
    ).resolves.toBeUndefined();
  });

  it("peran yang berhak LIHAT modul (Manager untuk GAJ dan ABS, Owner semua) melihat data semua karyawan", async () => {
    const manager = { id: akun.MANAGER.id, peran: "MANAGER" };
    await expect(pastikanBolehLihatDataPribadi(db, manager, "GAJ", akun.PRODUKSI.id)).resolves.toBeUndefined();
    await expect(pastikanBolehLihatDataPribadi(db, manager, "ABS", akun.ADMIN.id)).resolves.toBeUndefined();
    expect(await cakupanDataPribadi(db, manager, "ABS")).toEqual({ semua: true });
    expect(await cakupanDataPribadi(db, { id: akun.OWNER.id, peran: "OWNER" }, "GAJ")).toEqual({ semua: true });
  });
});
