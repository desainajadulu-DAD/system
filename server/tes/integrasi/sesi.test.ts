import { createHash } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { skemaResponsMasuk, skemaResponsSesi } from "@/kontrak/akses/kontrak";
import { skemaResponsPengguna } from "@/kontrak/pengguna/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { blokirPengguna, cabutSemuaSesi } from "@/modul/akses/kelola-akun";
import type { PeristiwaAudit } from "@/modul/akses/jejak-sementara";
import { keluar, masuk, periksaSesi, type OpsiSesi } from "@/modul/akses/sesi";
import { GalatAplikasi, type KodeGalat } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-011: login, sesi, kunci gagal login, dan blokir jarak jauh.
 * Kriteria: sesi yang dicabut ditolak pada permintaan berikutnya (AKS-04),
 * dan lima kali gagal mengunci akun 15 menit serta tercatat di jejak audit (AKS-06).
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();

const SANDI = "sandi-uji-panjang-1";
const HP_OWNER = "081200000001";
const HP_ADMIN = "081200000003";
const HP_MANAGER = "081200000005";

let audit: PeristiwaAudit[] = [];
const opsi: OpsiSesi = { masaSesiHari: 30, catatAudit: (p) => audit.push(p) };

let idOwner: string;
let idAdmin: string;

async function tambah(nama: string, nomorHp: string, peran: string): Promise<string> {
  const hash = await hashKataSandi(SANDI);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh) VALUES (${nama}, ${nomorHp}, ${hash}, ${idOwner})
    RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
  return rows[0].id;
}

async function harapGalat(janji: Promise<unknown>, kode: KodeGalat): Promise<void> {
  const galat = await janji.then(
    () => null,
    (g: unknown) => g,
  );
  expect(galat).toBeInstanceOf(GalatAplikasi);
  expect((galat as GalatAplikasi).kode).toBe(kode);
}

const masukAdmin = (kataSandi = SANDI, nomorHp = HP_ADMIN) =>
  masuk(db, { nomorHp, kataSandi, namaPerangkat: "Samsung A15" }, opsi);

async function tokenAdmin(): Promise<string> {
  const hasil = await masukAdmin();
  if (hasil.langkah !== "selesai") throw new Error("Admin seharusnya langsung mendapat sesi.");
  return hasil.sesi.token;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: HP_OWNER, kataSandi: SANDI })).id;
  idAdmin = await tambah("Admin Uji", HP_ADMIN, "ADMIN");
  await tambah("Manager Uji", HP_MANAGER, "MANAGER");
});

beforeEach(async () => {
  audit = [];
  await sql`UPDATE sesi SET diakhiri_pada = now(), cara_berakhir = 'KELUAR' WHERE diakhiri_pada IS NULL`.execute(db);
  await sql`UPDATE pengguna SET status = 'AKTIF', alasan_status = NULL, gagal_masuk_berturut = 0, terkunci_sampai = NULL`.execute(
    db,
  );
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("masuk dengan nomor HP dan kata sandi (AKS-02)", () => {
  it("Admin langsung mendapat sesi sesuai kontrak; berlaku 30 hari", async () => {
    const hasil = await masukAdmin();
    expect(skemaResponsMasuk.parse(hasil)).toEqual(hasil);
    if (hasil.langkah !== "selesai") throw new Error("harus selesai");
    expect(hasil.sesi.pengguna).toEqual({ id: idAdmin, nama: "Admin Uji", peran: "ADMIN" });
    const selisihHari = (Date.parse(hasil.sesi.kedaluwarsa) - Date.now()) / 86_400_000;
    expect(selisihHari).toBeGreaterThan(29.9);
    expect(selisihHari).toBeLessThanOrEqual(30);
  });

  it("basis data hanya menyimpan hash SHA-256 token, bukan token aslinya", async () => {
    const token = await tokenAdmin();
    const hash = createHash("sha256").update(token).digest();
    const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM sesi WHERE token_hash = ${hash}`.execute(db);
    expect(rows[0].n).toBe(1);
    const { rows: polos } = await sql<{ n: number }>`
      SELECT count(*)::int AS n FROM sesi WHERE encode(token_hash, 'escape') LIKE ${"%" + token + "%"}`.execute(db);
    expect(polos[0].n).toBe(0);
  });

  it("nomor HP berawalan +62 dikenali sebagai akun yang sama", async () => {
    const hasil = await masukAdmin(SANDI, "+6281200000003");
    expect(hasil.langkah).toBe("selesai");
  });

  it("kata sandi salah dan nomor tak dikenal sama-sama KREDENSIAL_SALAH", async () => {
    await harapGalat(masukAdmin("salah-sekali"), "KREDENSIAL_SALAH");
    await harapGalat(masukAdmin(SANDI, "081299999999"), "KREDENSIAL_SALAH");
  });

  it("permintaan tidak valid ditolak VALIDASI_GAGAL", async () => {
    const galat = await masuk(db, { nomorHp: "12345", kataSandi: "" }, opsi).catch((g: unknown) => g);
    expect((galat as { name?: string }).name).toBe("ZodError");
  });

  it("Owner dan Manager diminta verifikasi dua langkah dan belum mendapat sesi (AKS-03)", async () => {
    for (const nomorHp of [HP_OWNER, HP_MANAGER]) {
      const hasil = await masuk(db, { nomorHp, kataSandi: SANDI, namaPerangkat: "HP Owner" }, opsi);
      expect(skemaResponsMasuk.parse(hasil).langkah).toBe("verifikasi_dua_langkah");
    }
    const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM sesi WHERE diakhiri_pada IS NULL`.execute(db);
    expect(rows[0].n).toBe(0);
  });

  it("akun diblokir atau nonaktif ditolak hanya bila kata sandinya benar", async () => {
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'uji' WHERE id = ${idAdmin}`.execute(db);
    await harapGalat(masukAdmin("salah-sekali"), "KREDENSIAL_SALAH");
    await harapGalat(masukAdmin(), "AKUN_DIBLOKIR");
    await sql`UPDATE pengguna SET status = 'NONAKTIF', alasan_status = 'uji' WHERE id = ${idAdmin}`.execute(db);
    await harapGalat(masukAdmin(), "AKUN_NONAKTIF");
  });
});

describe("kunci setelah 5 kali gagal (AKS-06)", () => {
  it("gagal kelima mengunci akun, tercatat di jejak audit, dan kata sandi benar pun ditolak", async () => {
    for (let i = 0; i < 4; i++) await harapGalat(masukAdmin("salah-sekali"), "KREDENSIAL_SALAH");
    await harapGalat(masukAdmin("salah-sekali"), "AKUN_TERKUNCI");
    await harapGalat(masukAdmin(), "AKUN_TERKUNCI");

    expect(audit.filter((p) => p.jenis === "MASUK_GAGAL")).toHaveLength(5);
    expect(audit.filter((p) => p.jenis === "AKUN_TERKUNCI")).toEqual([
      expect.objectContaining({ jenis: "AKUN_TERKUNCI", penggunaId: idAdmin }),
    ]);

    const { rows } = await sql<{ menit: number }>`
      SELECT round(extract(epoch FROM terkunci_sampai - now()) / 60)::int AS menit FROM pengguna WHERE id = ${idAdmin}`.execute(db);
    expect(rows[0].menit).toBe(15);
  });

  it("setelah 15 menit lewat, kata sandi benar diterima dan hitungan gagal kembali nol", async () => {
    for (let i = 0; i < 5; i++) await masukAdmin("salah-sekali").catch(() => undefined);
    await sql`UPDATE pengguna SET terkunci_sampai = now() - interval '1 second' WHERE id = ${idAdmin}`.execute(db);
    expect((await masukAdmin()).langkah).toBe("selesai");
    const { rows } = await sql<{ gagal: number; kunci: Date | null }>`
      SELECT gagal_masuk_berturut AS gagal, terkunci_sampai AS kunci FROM pengguna WHERE id = ${idAdmin}`.execute(db);
    expect(rows[0]).toEqual({ gagal: 0, kunci: null });
  });

  it("login berhasil memutus hitungan: 4 gagal, berhasil, 4 gagal lagi belum terkunci", async () => {
    for (let i = 0; i < 4; i++) await harapGalat(masukAdmin("salah-sekali"), "KREDENSIAL_SALAH");
    expect((await masukAdmin()).langkah).toBe("selesai");
    for (let i = 0; i < 4; i++) await harapGalat(masukAdmin("salah-sekali"), "KREDENSIAL_SALAH");
    expect((await masukAdmin()).langkah).toBe("selesai");
  });

  it("percobaan bersamaan tidak lolos dari hitungan (baris akun dikunci saat dihitung)", async () => {
    await Promise.allSettled(Array.from({ length: 5 }, () => masukAdmin("salah-sekali")));
    await harapGalat(masukAdmin(), "AKUN_TERKUNCI");
  });
});

describe("periksa sesi dan keluar", () => {
  it("sesi aktif dijawab sesuai kontrak", async () => {
    const hasil = await periksaSesi(db, await tokenAdmin());
    expect(skemaResponsSesi.parse(hasil.respons)).toEqual(hasil.respons);
    expect(hasil.respons.pengguna.peran).toBe("ADMIN");
  });

  it("token tak dikenal, sesi yang sudah keluar, dan sesi kedaluwarsa ditolak SESI_KEDALUWARSA", async () => {
    await harapGalat(periksaSesi(db, "x".repeat(43)), "SESI_KEDALUWARSA");

    const token = await tokenAdmin();
    await keluar(db, token);
    await harapGalat(periksaSesi(db, token), "SESI_KEDALUWARSA");

    const token2 = await tokenAdmin();
    const hash = createHash("sha256").update(token2).digest();
    await sql`UPDATE sesi SET kedaluwarsa_pada = now() - interval '1 second', dibuat_pada = now() - interval '1 day'
              WHERE token_hash = ${hash}`.execute(db);
    await harapGalat(periksaSesi(db, token2), "SESI_KEDALUWARSA");
  });

  it("keluar dengan token yang sudah tidak berlaku tetap berhasil", async () => {
    await expect(keluar(db, "x".repeat(43))).resolves.toEqual({ status: "keluar" });
  });
});

describe("Owner memblokir dan mencabut sesi dari jarak jauh (AKS-04)", () => {
  it("blokir: sesi yang sudah ada ditolak SESI_DICABUT pada permintaan berikutnya", async () => {
    const token = await tokenAdmin();
    const hasil = await blokirPengguna(db, { id: idOwner, peran: "OWNER" }, idAdmin, { alasan: "HP hilang" }, opsi);
    expect(skemaResponsPengguna.parse(hasil)).toEqual(hasil);
    expect(hasil.pengguna).toMatchObject({ status: "DIBLOKIR", alasanStatus: "HP hilang", sesiAktif: 0 });
    await harapGalat(periksaSesi(db, token), "SESI_DICABUT");
    expect(audit.filter((p) => p.jenis === "AKUN_DIBLOKIR")).toEqual([
      expect.objectContaining({ penggunaId: idAdmin, pelakuId: idOwner, rincian: { alasan: "HP hilang" } }),
    ]);
  });

  it("cabut semua sesi: sesi ditolak SESI_DICABUT, akun tetap aktif dan bisa masuk lagi", async () => {
    const token1 = await tokenAdmin();
    const token2 = await tokenAdmin();
    const hasil = await cabutSemuaSesi(db, { id: idOwner, peran: "OWNER" }, idAdmin, opsi);
    expect(hasil.pengguna).toMatchObject({ status: "AKTIF", sesiAktif: 0 });
    await harapGalat(periksaSesi(db, token1), "SESI_DICABUT");
    await harapGalat(periksaSesi(db, token2), "SESI_DICABUT");
    expect((await masukAdmin()).langkah).toBe("selesai");
    expect(audit.filter((p) => p.jenis === "SESI_DICABUT_SEMUA")).toEqual([
      expect.objectContaining({ penggunaId: idAdmin, pelakuId: idOwner, rincian: { jumlahSesi: 2 } }),
    ]);
  });

  it("selain Owner ditolak AKSES_DITOLAK, tanpa mengubah apa pun", async () => {
    const token = await tokenAdmin();
    await harapGalat(blokirPengguna(db, { id: idAdmin, peran: "ADMIN" }, idOwner, { alasan: "coba" }, opsi), "AKSES_DITOLAK");
    await harapGalat(cabutSemuaSesi(db, { id: idAdmin, peran: "MANAGER" }, idOwner, opsi), "AKSES_DITOLAK");
    await expect(periksaSesi(db, token)).resolves.toBeDefined();
    expect(audit.filter((p) => p.jenis !== "MASUK_BERHASIL")).toEqual([]);
  });

  it("Owner tidak bisa memblokir akunnya sendiri", async () => {
    await harapGalat(blokirPengguna(db, { id: idOwner, peran: "OWNER" }, idOwner, { alasan: "coba" }, opsi), "TIDAK_BOLEH_AKUN_SENDIRI");
  });

  it("akun yang sudah diblokir tidak bisa diblokir lagi; id tak dikenal TIDAK_DITEMUKAN", async () => {
    const pelaku = { id: idOwner, peran: "OWNER" } as const;
    await blokirPengguna(db, pelaku, idAdmin, { alasan: "HP hilang" }, opsi);
    await harapGalat(blokirPengguna(db, pelaku, idAdmin, { alasan: "lagi" }, opsi), "STATUS_AKUN_TIDAK_SESUAI");
    await harapGalat(blokirPengguna(db, pelaku, "00000000-0000-4000-8000-000000000000", { alasan: "x" }, opsi), "TIDAK_DITEMUKAN");
    await harapGalat(cabutSemuaSesi(db, pelaku, "bukan-uuid", opsi), "TIDAK_DITEMUKAN");
  });

  it("alasan blokir wajib diisi", async () => {
    const galat = await blokirPengguna(db, { id: idOwner, peran: "OWNER" }, idAdmin, { alasan: "  " }, opsi).catch((g: unknown) => g);
    expect((galat as { name?: string }).name).toBe("ZodError");
  });
});
