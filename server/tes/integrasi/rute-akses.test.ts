import { randomBytes } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as postDuaLangkah } from "@/app/api/v1/akses/dua-langkah/route";
import { POST as postPendaftaran } from "@/app/api/v1/akses/dua-langkah/pendaftaran/route";
import { POST as postKeluar } from "@/app/api/v1/akses/keluar/route";
import { POST as postMasuk } from "@/app/api/v1/akses/masuk/route";
import { GET as getSesi } from "@/app/api/v1/akses/sesi/route";
import { POST as postBlokir } from "@/app/api/v1/pengguna/[id]/blokir/route";
import { POST as postBukaBlokir } from "@/app/api/v1/pengguna/[id]/buka-blokir/route";
import { POST as postCabutSesi } from "@/app/api/v1/pengguna/[id]/cabut-sesi/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsPengguna } from "@/kontrak/pengguna/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { ambilToken } from "@/modul/akses/http";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { buatSesi } from "@/modul/akses/sesi";
import { dariBase32, kodeTotp, langkahDari } from "@/modul/akses/totp";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/** Route akses dan blokir jarak jauh (TASK-011): token lewat header Bearer (Android) atau cookie `httpOnly` (web). */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
// Log audit sementara tidak perlu memenuhi keluaran tes.
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

process.env.KUNCI_RAHASIA_TOTP = randomBytes(32).toString("base64");

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const SANDI = "sandi-admin-uji-1";
const URL = "http://localhost/api/v1";

let idOwner: string;
let idAdmin: string;
let tokenOwner: string;

function minta(jalur: string, opsi: { token?: string; cookie?: string; isi?: unknown } = {}): Request {
  const header = new Headers({ "Content-Type": "application/json" });
  if (opsi.token) header.set("Authorization", `Bearer ${opsi.token}`);
  if (opsi.cookie) header.set("Cookie", opsi.cookie);
  return new Request(`${URL}${jalur}`, {
    method: "POST",
    headers: header,
    body: opsi.isi === undefined ? undefined : JSON.stringify(opsi.isi),
  });
}

const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

async function masukAdmin(): Promise<{ token: string; cookie: string }> {
  const res = await postMasuk(
    minta("/akses/masuk", {
      isi: {
        nomorHp: "081200000003",
        kataSandi: SANDI,
        namaPerangkat: "HP Uji",
      },
    }),
  );
  expect(res.status).toBe(200);
  const isi = (await res.json()) as { sesi: { token: string } };
  return { token: isi.sesi.token, cookie: res.headers.get("set-cookie") ?? "" };
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (
    await buatAkunOwnerAwal(db, {
      nama: "Pemilik",
      nomorHp: "081200000001",
      kataSandi: "sandi-owner-uji-1",
    })
  ).id;
  const hash = await hashKataSandi(SANDI);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh) VALUES ('Admin Uji', '081200000003', ${hash}, ${idOwner})
    RETURNING id`.execute(db);
  idAdmin = rows[0].id;
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${idAdmin}, id, ${idOwner} FROM peran WHERE kode = 'ADMIN'`.execute(db);
  // Login Owner butuh dua langkah (TASK-012); di sini sesinya dibuat langsung.
  tokenOwner = (await denganTransaksi(db, (trx) => buatSesi(trx, idOwner, "Laptop Owner"))).token;
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("route akses", () => {
  it("masuk memasang cookie httpOnly SameSite=Strict yang berisi token sesi", async () => {
    const { token, cookie } = await masukAdmin();
    expect(cookie).toMatch(/^dad_sesi=[^;]+; Expires=.+; Path=\/; HttpOnly; SameSite=Strict$/);
    expect(ambilToken(new Request(URL, { headers: { Cookie: cookie.split(";")[0] } }))).toBe(token);
  });

  it("sesi terbaca lewat Bearer maupun cookie; tanpa token 401 SESI_KEDALUWARSA", async () => {
    const { token } = await masukAdmin();
    const daftarHeader: Record<string, string>[] = [
      { Authorization: `Bearer ${token}` },
      { Cookie: `lain=1; dad_sesi=${token}` },
    ];
    for (const header of daftarHeader) {
      const res = await getSesi(new Request(`${URL}/akses/sesi`, { headers: header }));
      expect(res.status).toBe(200);
      expect(((await res.json()) as { pengguna: { id: string } }).pengguna.id).toBe(idAdmin);
    }
    const tanpa = await getSesi(new Request(`${URL}/akses/sesi`));
    expect(tanpa.status).toBe(401);
    expect(await tanpa.json()).toMatchObject({ kode: "SESI_KEDALUWARSA" });
  });

  it("keluar menghapus cookie dan token tidak berlaku lagi", async () => {
    const { token } = await masukAdmin();
    const res = await postKeluar(minta("/akses/keluar", { token }));
    expect(await res.json()).toEqual({ status: "keluar" });
    expect(res.headers.get("set-cookie")).toMatch(/^dad_sesi=; Max-Age=0;/);
    expect(
      (
        await getSesi(
          new Request(`${URL}/akses/sesi`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        )
      ).status,
    ).toBe(401);
  });

  it("kata sandi salah 401 KREDENSIAL_SALAH tanpa cookie; JSON rusak 400", async () => {
    const res = await postMasuk(
      minta("/akses/masuk", {
        isi: {
          nomorHp: "081200000003",
          kataSandi: "salah",
          namaPerangkat: "HP",
        },
      }),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
    const rusak = await postMasuk(new Request(`${URL}/akses/masuk`, { method: "POST", body: "{" }));
    expect(rusak.status).toBe(400);
  });
});

describe("route blokir jarak jauh", () => {
  it("bukan Owner 403 AKSES_DITOLAK; tanpa sesi 401", async () => {
    const { token } = await masukAdmin();
    const res = await postCabutSesi(minta(`/pengguna/${idOwner}/cabut-sesi`, { token }), konteks(idOwner));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ kode: "AKSES_DITOLAK" });
    expect((await postCabutSesi(minta(`/pengguna/${idAdmin}/cabut-sesi`), konteks(idAdmin))).status).toBe(401);
  });

  it("Owner mencabut sesi: permintaan berikutnya dari HP karyawan 401 SESI_DICABUT (AKS-04)", async () => {
    const { token } = await masukAdmin();
    const res = await postCabutSesi(minta(`/pengguna/${idAdmin}/cabut-sesi`, { token: tokenOwner }), konteks(idAdmin));
    expect(res.status).toBe(200);
    expect(skemaResponsPengguna.parse(await res.json()).pengguna.sesiAktif).toBe(0);
    const ditolak = await getSesi(
      new Request(`${URL}/akses/sesi`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(ditolak.status).toBe(401);
    expect(await ditolak.json()).toMatchObject({ kode: "SESI_DICABUT" });
  });

  it("Owner memblokir lalu membuka blokir; alasan kosong 400", async () => {
    const { token } = await masukAdmin();
    const kosong = await postBlokir(minta(`/pengguna/${idAdmin}/blokir`, { token: tokenOwner }), konteks(idAdmin));
    expect(kosong.status).toBe(400);

    const blokir = await postBlokir(
      minta(`/pengguna/${idAdmin}/blokir`, {
        token: tokenOwner,
        isi: { alasan: "HP hilang" },
      }),
      konteks(idAdmin),
    );
    expect(skemaResponsPengguna.parse(await blokir.json()).pengguna.status).toBe("DIBLOKIR");
    expect(
      (
        await getSesi(
          new Request(`${URL}/akses/sesi`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        )
      ).status,
    ).toBe(401);

    const buka = await postBukaBlokir(
      minta(`/pengguna/${idAdmin}/buka-blokir`, {
        token: tokenOwner,
        isi: { alasan: "HP ketemu" },
      }),
      konteks(idAdmin),
    );
    expect(skemaResponsPengguna.parse(await buka.json()).pengguna.status).toBe("AKTIF");
  });
});

describe("route dua langkah Owner (TASK-012)", () => {
  it("masuk → pendaftaran kode QR → kode TOTP benar → sesi Owner dan cookie", async () => {
    const res = await postMasuk(
      minta("/akses/masuk", {
        isi: { nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1", namaPerangkat: "HP Owner" },
      }),
    );
    const masuk = (await res.json()) as { langkah: string; tokenTantangan: string };
    expect(masuk.langkah).toBe("verifikasi_dua_langkah");
    expect(res.headers.get("set-cookie")).toBeNull();

    const daftar = await postPendaftaran(
      minta("/akses/dua-langkah/pendaftaran", { isi: { tokenTantangan: masuk.tokenTantangan } }),
    );
    expect(daftar.status).toBe(200);
    const { rahasia } = (await daftar.json()) as { rahasia: string };

    const salah = await postDuaLangkah(
      minta("/akses/dua-langkah", { isi: { tokenTantangan: masuk.tokenTantangan, kode: "12" } }),
    );
    expect(salah.status).toBe(400);

    const kode = kodeTotp(dariBase32(rahasia), langkahDari(Date.now()));
    const benar = await postDuaLangkah(
      minta("/akses/dua-langkah", { isi: { tokenTantangan: masuk.tokenTantangan, kode } }),
    );
    expect(benar.status).toBe(200);
    expect(((await benar.json()) as { pengguna: { peran: string } }).pengguna.peran).toBe("OWNER");
    expect(benar.headers.get("set-cookie")).toMatch(/^dad_sesi=/);
  });
});
