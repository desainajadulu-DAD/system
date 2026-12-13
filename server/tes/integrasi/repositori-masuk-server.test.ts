import { randomBytes } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriMasukServer } from "@/app/(masuk)/masuk/_data/repositori-masuk-server";
import { skemaResponsMasuk } from "@/kontrak/akses/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { periksaSesi } from "@/modul/akses/sesi";
import { dariBase32, kodeTotp, langkahDari } from "@/modul/akses/totp";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-143 backend: halaman masuk dengan sumber data `api` memakai layanan akses yang sama dengan
 * `POST /api/v1/akses/*` (kunci gagal login, dua langkah, jejak audit), dan galat layanan sampai ke layar
 * sebagai `HasilApi` berbahasa Indonesia, bukan pengecualian.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.stubEnv("KUNCI_RAHASIA_TOTP", randomBytes(32).toString("base64"));

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const repo = buatRepositoriMasukServer();
const SANDI_OWNER = "sandi-owner-uji-143";
const SANDI_ADMIN = "sandi-admin-uji-143";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: SANDI_OWNER });
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES ('Admin Uji', '081200000003', ${await hashKataSandi(SANDI_ADMIN)}, ${owner.id}) RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = 'ADMIN'`.execute(db);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await Promise.all([db.destroy(), dbMigrasi.destroy()]);
});

describe("repositori masuk server", () => {
  it("Admin langsung mendapat sesi sah yang bisa diperiksa server", async () => {
    const hasil = await repo.masuk({
      nomorHp: "+6281200000003",
      kataSandi: SANDI_ADMIN,
      namaPerangkat: "Chrome di Windows (web)",
    });
    if (!hasil.ok || hasil.data.langkah !== "selesai") throw new Error("Admin seharusnya langsung mendapat sesi.");
    expect(skemaResponsMasuk.safeParse(hasil.data).success).toBe(true);
    const aktif = await periksaSesi(db, hasil.data.sesi.token);
    expect(aktif.respons.pengguna.peran).toBe("ADMIN");
  });

  it("kata sandi salah menjadi galat layar, bukan pengecualian", async () => {
    const hasil = await repo.masuk({ nomorHp: "081200000003", kataSandi: "salah", namaPerangkat: "Chrome di Windows (web)" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.galat.kode).toBe("KREDENSIAL_SALAH");
      expect(hasil.status).toBe(401);
    }
    const kosong = await repo.masuk({ nomorHp: "", kataSandi: "", namaPerangkat: "" });
    expect(kosong.ok ? null : kosong.galat.kode).toBe("VALIDASI_GAGAL");
  });

  it("Owner melewati dua langkah: pendaftaran, kode salah ditolak, kode benar memberi sesi", async () => {
    const awal = await repo.masuk({ nomorHp: "081200000001", kataSandi: SANDI_OWNER, namaPerangkat: "Chrome di Windows (web)" });
    if (!awal.ok || awal.data.langkah !== "verifikasi_dua_langkah") throw new Error("Owner seharusnya diminta dua langkah.");
    const { tokenTantangan } = awal.data;

    const sebelumDaftar = await repo.verifikasiDuaLangkah({ tokenTantangan, kode: "000000" });
    expect(sebelumDaftar.ok ? null : sebelumDaftar.galat.kode).toBe("DUA_LANGKAH_BELUM_AKTIF");

    const daftar = await repo.daftarDuaLangkah({ tokenTantangan });
    if (!daftar.ok) throw new Error(daftar.galat.pesan);
    expect(daftar.data.kodeCadangan).toHaveLength(10);
    const kodeBenar = kodeTotp(dariBase32(daftar.data.rahasia), langkahDari(Date.now()));
    const kodeSalah = kodeBenar === "000000" ? "111111" : "000000";

    const salah = await repo.verifikasiDuaLangkah({ tokenTantangan, kode: kodeSalah });
    expect(salah.ok ? null : salah.galat.kode).toBe("KODE_VERIFIKASI_SALAH");

    const benar = await repo.verifikasiDuaLangkah({ tokenTantangan, kode: kodeBenar });
    if (!benar.ok) throw new Error(benar.galat.pesan);
    expect(benar.data.pengguna.peran).toBe("OWNER");
    expect((await periksaSesi(db, benar.data.token)).respons.pengguna.nama).toBe("Pemilik");
  });
});
