import type { Kysely } from "kysely";
import { afterAll, describe, expect, it, vi } from "vitest";
import { buatDb } from "@/db/koneksi";
import type * as ModulKoneksi from "@/db/koneksi";
import type { Basisdata } from "@/db/skema";
import { GalatAplikasi } from "@/umum/galat";
import { periksaKesehatan } from "@/modul/kesehatan/layanan";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { endpointPeriksaKesehatan } from "@/kontrak/kesehatan/kontrak";
import { buatDbAplikasiTes } from "../bantuan";

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

// Port 1 tidak pernah dipakai PostgreSQL, sehingga koneksi pasti gagal.
const URL_MATI = "postgres://tidak_ada:tidak_ada@127.0.0.1:1/dad_tes";

const dbSehat = buatDbAplikasiTes();
const dbMati = buatDb(URL_MATI, 1);

afterAll(async () => {
  await dbSehat.destroy();
  await dbMati.destroy();
});

describe("periksaKesehatan", () => {
  it("melaporkan basis data tersambung pada PostgreSQL asli", async () => {
    await expect(periksaKesehatan(dbSehat)).resolves.toEqual({
      status: "sehat",
      basisData: "tersambung",
    });
  });

  it("melempar BASIS_DATA_TIDAK_TERSEDIA bila basis data tidak bisa dihubungi", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const janji = periksaKesehatan(dbMati);
    await expect(janji).rejects.toBeInstanceOf(GalatAplikasi);
    await expect(janji).rejects.toMatchObject({ kode: "BASIS_DATA_TIDAK_TERSEDIA", status: 503 });
    log.mockRestore();
  });
});

describe("GET /api/v1/kesehatan", () => {
  it("mengembalikan 200 dengan status basis data", async () => {
    vi.resetModules();
    vi.doMock("@/db/koneksi", async (asli) => ({
      ...(await asli<typeof ModulKoneksi>()),
      ambilDb: (): Kysely<Basisdata> => dbSehat,
    }));
    const { GET } = await import("@/app/api/v1/kesehatan/route");
    const res = await GET(new Request("http://localhost/api/v1/kesehatan"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const isi: unknown = await res.json();
    expect(isi).toEqual({ status: "sehat", basisData: "tersambung" });
    // Tes kontrak: respons API asli harus lolos skema yang sama dengan yang dipakai layar.
    expect(res.status).toBe(endpointPeriksaKesehatan.respons.status);
    expect(endpointPeriksaKesehatan.respons.skema.safeParse(isi).success).toBe(true);
    vi.doUnmock("@/db/koneksi");
  });

  it("mengembalikan 503 dengan format galat PRD 8.4 bila basis data mati", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.resetModules();
    vi.doMock("@/db/koneksi", async (asli) => ({
      ...(await asli<typeof ModulKoneksi>()),
      ambilDb: (): Kysely<Basisdata> => dbMati,
    }));
    const { GET } = await import("@/app/api/v1/kesehatan/route");
    const res = await GET(new Request("http://localhost/api/v1/kesehatan"));
    expect(res.status).toBe(503);
    const isi: unknown = await res.json();
    expect(skemaGalatUntuk(endpointPeriksaKesehatan.galat).safeParse(isi).success).toBe(true);
    expect(isi).toEqual({
      kode: "BASIS_DATA_TIDAK_TERSEDIA",
      pesan: "Basis data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.",
    });
    vi.doUnmock("@/db/koneksi");
    log.mockRestore();
  });
});
