import { randomBytes } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { skemaDetailPengguna, skemaRingkasanPengguna } from "@/kontrak/pengguna/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { ambilDaftarPengguna, ambilDetailPengguna } from "@/modul/akses/baca-pengguna";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * Skema TASK-010 memenuhi kontrak `pengguna` tanpa mengubah bentuknya: data dari basis data
 * lolos `skemaRingkasanPengguna` dan `skemaDetailPengguna` apa adanya.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
const HASH = "$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ";

let idOwner: string;
let idAdmin: string;
let idDiblokir: string;

async function tambah(nama: string, nomorHp: string, peran: string): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh) VALUES (${nama}, ${nomorHp}, ${HASH}, ${idOwner})
    RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
  return rows[0].id;
}

async function sesiBaru(penggunaId: string, namaPerangkat: string): Promise<void> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO perangkat (pengguna_id, nama) VALUES (${penggunaId}, ${namaPerangkat}) RETURNING id`.execute(db);
  await sql`INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
            VALUES (${penggunaId}, ${rows[0].id}, ${randomBytes(32)}, now() + interval '1 day')`.execute(db);
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" })).id;
  idAdmin = await tambah("Admin Uji", "+6281200000003", "ADMIN");
  idDiblokir = await tambah("Desainer Uji", "081200000004", "DESAINER");
  await sesiBaru(idAdmin, "Samsung A15");
  await sesiBaru(idAdmin, "Laptop toko");
  await sesiBaru(idDiblokir, "HP lama");
  await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'HP hilang' WHERE id = ${idDiblokir}`.execute(db);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("ambilDaftarPengguna", () => {
  it("setiap baris lolos skema kontrak ringkasan pengguna", async () => {
    const daftar = await ambilDaftarPengguna(db);
    expect(daftar).toHaveLength(3);
    for (const baris of daftar) expect(skemaRingkasanPengguna.parse(baris)).toEqual(baris);
  });

  it("menghitung sesi aktif; akun diblokir selalu 0 dan belum pernah masuk berarti terakhirAktif null", async () => {
    const daftar = await ambilDaftarPengguna(db);
    expect(daftar.find((p) => p.id === idAdmin)).toMatchObject({ nomorHp: "081200000003", peran: "ADMIN", sesiAktif: 2 });
    expect(daftar.find((p) => p.id === idDiblokir)).toMatchObject({ status: "DIBLOKIR", sesiAktif: 0 });
    expect(daftar.find((p) => p.id === idOwner)).toMatchObject({ peran: "OWNER", terakhirAktif: null });
  });
});

describe("ambilDetailPengguna", () => {
  it("lolos skema kontrak detail pengguna, termasuk daftar sesi perangkat", async () => {
    const detail = await ambilDetailPengguna(db, idAdmin);
    expect(skemaDetailPengguna.parse(detail)).toEqual(detail);
    expect(detail?.sesi.map((s) => s.namaPerangkat).sort()).toEqual(["Laptop toko", "Samsung A15"]);
    expect(detail?.dibuat).toMatch(/\+07:00$/);
  });

  it("akun diblokir membawa alasan dan tanpa sesi", async () => {
    const detail = await ambilDetailPengguna(db, idDiblokir);
    expect(skemaDetailPengguna.parse(detail)).toMatchObject({ status: "DIBLOKIR", alasanStatus: "HP hilang", sesi: [] });
  });

  it("id yang tidak ada atau bukan UUID mengembalikan null", async () => {
    await expect(ambilDetailPengguna(db, "00000000-0000-0000-0000-000000000000")).resolves.toBeNull();
    await expect(ambilDetailPengguna(db, "usr-bukan-uuid")).resolves.toBeNull();
  });
});
