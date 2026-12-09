import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ModulKoneksi from "@/db/koneksi";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsCariJejakAudit } from "@/kontrak/jejak-audit/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { buatSesiBaru } from "@/modul/akses/sesi";
import { catatAudit, type EntriAudit } from "@/modul/audit/catat";
import { cariJejakAudit } from "@/modul/audit/cari";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-014: jejak audit append-only (F-014; APV-03, APV-04, APV-05, R02, R10).
 * Kriteria:
 * - `UPDATE`, `DELETE`, dan `TRUNCATE` pada `jejak_audit` ditolak basis data, termasuk untuk role migrasi.
 * - Bila tindakan gagal, catatan audit ikut batal karena ditulis di transaksi yang sama.
 * - Pencarian per orang, objek, dan rentang tanggal hanya untuk Owner dan Manager; peran lain 403.
 */

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const db = buatDbAplikasiTes();
const dbMigrasi = buatDbMigrasiTes();
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<typeof ModulKoneksi>()), ambilDb: () => db }));

const SANDI = "sandi-uji-panjang-1";

let idOwner: string;
let idManager: string;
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

async function jumlahJejak(): Promise<number> {
  const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM jejak_audit`.execute(db);
  return rows[0].n;
}

/** Tulis satu catatan audit dengan waktu tertentu (role migrasi, hanya untuk menyiapkan data uji rentang tanggal). */
async function sisipkanDenganWaktu(entri: EntriAudit, waktu: string): Promise<void> {
  await sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id, dibuat_pada)
            VALUES (${entri.pelakuId}, ${entri.tindakan}, ${entri.jenisObjek}, ${entri.objekId}, ${waktu})`.execute(
    dbMigrasi,
  );
}

const entriBlokir = (): EntriAudit => ({
  tindakan: "AKUN_DIBLOKIR",
  pelakuId: idOwner,
  jenisObjek: "pengguna",
  objekId: idAdmin,
  dataSebelum: { status: "AKTIF" },
  dataSesudah: { status: "DIBLOKIR" },
  alasan: "HP hilang",
  namaPerangkat: "Samsung A15",
});

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081400000001", kataSandi: SANDI })).id;
  idManager = await tambah("Manager Uji", "081400000002", "MANAGER");
  idAdmin = await tambah("Admin Uji", "081400000003", "ADMIN");
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("tabel jejak_audit append-only (APV-04, R02)", () => {
  beforeAll(async () => {
    await denganTransaksi(db, (trx) => catatAudit(trx, entriBlokir()));
  });

  it("role aplikasi boleh menambah dan membaca catatan", async () => {
    expect(await jumlahJejak()).toBeGreaterThan(0);
  });

  it("UPDATE ditolak basis data dengan restrict_violation, juga untuk role migrasi", async () => {
    for (const koneksi of [db, dbMigrasi]) {
      await expect(sql`UPDATE jejak_audit SET alasan = 'diubah'`.execute(koneksi)).rejects.toMatchObject({
        code: "23001",
        message: "Data jejak_audit tidak boleh diubah atau dihapus. Gunakan transaksi pembalik.",
      });
    }
  });

  it("DELETE ditolak basis data, juga untuk role migrasi", async () => {
    for (const koneksi of [db, dbMigrasi]) {
      await expect(sql`DELETE FROM jejak_audit`.execute(koneksi)).rejects.toMatchObject({ code: "23001" });
    }
  });

  it("TRUNCATE ditolak basis data (tidak ada jalan pintas menghapus semua catatan)", async () => {
    await expect(sql`TRUNCATE jejak_audit`.execute(dbMigrasi)).rejects.toMatchObject({ code: "23001" });
    expect(await jumlahJejak()).toBeGreaterThan(0);
  });

  it("tindakan dan jenis objek wajib berformat kode; data sebelum/sesudah wajib objek JSON", async () => {
    const dasar = { pelaku: idOwner, objek: idAdmin };
    await expect(
      sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id)
          VALUES (${dasar.pelaku}, 'akun diblokir', 'pengguna', ${dasar.objek})`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id)
          VALUES (${dasar.pelaku}, 'AKUN_DIBLOKIR', 'Pengguna', ${dasar.objek})`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id, data_sesudah)
          VALUES (${dasar.pelaku}, 'AKUN_DIBLOKIR', 'pengguna', ${dasar.objek}, '[1, 2]')`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id, alasan)
          VALUES (${dasar.pelaku}, 'AKUN_DIBLOKIR', 'pengguna', ${dasar.objek}, '  ')`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("pelaku wajib akun yang ada (foreign key)", async () => {
    await expect(
      sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, objek_id)
          VALUES ('00000000-0000-4000-8000-000000000000', 'AKUN_DIBLOKIR', 'pengguna', ${idAdmin})`.execute(db),
    ).rejects.toMatchObject({ code: "23503" });
  });
});

describe("catatAudit() di transaksi yang sama dengan tindakan (R10)", () => {
  it("menyimpan semua isi catatan: pelaku, tindakan, objek, data sebelum dan sesudah, alasan, perangkat, waktu", async () => {
    const { id } = await denganTransaksi(db, (trx) => catatAudit(trx, entriBlokir()));
    const baris = await db.selectFrom("jejak_audit").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    expect(baris).toMatchObject({
      pelaku_id: idOwner,
      tindakan: "AKUN_DIBLOKIR",
      jenis_objek: "pengguna",
      objek_id: idAdmin,
      data_sebelum: { status: "AKTIF" },
      data_sesudah: { status: "DIBLOKIR" },
      alasan: "HP hilang",
      nama_perangkat: "Samsung A15",
    });
    expect(baris.dibuat_pada).toBeInstanceOf(Date);
  });

  it("bila tindakan gagal setelah audit dicatat, catatan audit ikut batal", async () => {
    const sebelum = await jumlahJejak();
    const gagal = denganTransaksi(db, async (trx) => {
      await trx.updateTable("pengguna").set({ nama: "Nama Diubah" }).where("id", "=", idAdmin).execute();
      await catatAudit(trx, entriBlokir());
      throw new Error("tindakan gagal di tengah jalan");
    });
    await expect(gagal).rejects.toThrow("tindakan gagal di tengah jalan");
    expect(await jumlahJejak()).toBe(sebelum);
    const akun = await db.selectFrom("pengguna").select("nama").where("id", "=", idAdmin).executeTakeFirstOrThrow();
    expect(akun.nama).toBe("Admin Uji");
  });

  it("bila audit gagal ditulis, tindakannya ikut batal", async () => {
    const gagal = denganTransaksi(db, async (trx) => {
      await trx.updateTable("pengguna").set({ nama: "Nama Diubah" }).where("id", "=", idAdmin).execute();
      await catatAudit(trx, { ...entriBlokir(), pelakuId: "00000000-0000-4000-8000-000000000000" });
    });
    await expect(gagal).rejects.toMatchObject({ code: "23503" });
    const akun = await db.selectFrom("pengguna").select("nama").where("id", "=", idAdmin).executeTakeFirstOrThrow();
    expect(akun.nama).toBe("Admin Uji");
  });

  it("menolak dipanggil di luar transaksi", async () => {
    // Tipe TypeScript sudah menolak `db`; pemeriksaan waktu jalan menjaga pemanggil yang memaksa tipe.
    const sebelum = await jumlahJejak();
    await expect(catatAudit(db as never, entriBlokir())).rejects.toThrow(/di dalam transaksi/);
    expect(await jumlahJejak()).toBe(sebelum);
  });

  it("menolak data yang memuat kata sandi, token, PIN, atau rahasia", async () => {
    for (const kunci of ["kataSandi", "kata_sandi", "token", "tokenTantangan", "pin", "rahasia"]) {
      const janji = denganTransaksi(db, (trx) =>
        catatAudit(trx, { ...entriBlokir(), dataSesudah: { rincian: { [kunci]: "rahasia-sekali" } } }),
      );
      await expect(janji, kunci).rejects.toThrow(/tidak boleh menyimpan/);
    }
  });

  it("kata biasa yang mirip tidak ikut ditolak", async () => {
    const { id } = await denganTransaksi(db, (trx) =>
      catatAudit(trx, { ...entriBlokir(), dataSesudah: { sisaKodeCadangan: 9, pinjaman: 1, spinner: "x" } }),
    );
    const baris = await db.selectFrom("jejak_audit").select("data_sesudah").where("id", "=", id).executeTakeFirstOrThrow();
    expect(baris.data_sesudah).toEqual({ sisaKodeCadangan: 9, pinjaman: 1, spinner: "x" });
  });
});

describe("cariJejakAudit: per orang, objek, dan rentang tanggal (APV-05)", () => {
  let idObjekLain: string;

  beforeAll(async () => {
    idObjekLain = await tambah("Desainer Uji", "081400000004", "DESAINER");
    // Batas hari WIB: 7 Jan 23.59.59 dan 8 Jan 00.00, 9 Jan 23.59.59 dan 10 Jan 00.00 (semua sudah lewat).
    const lama = (tindakan: EntriAudit["tindakan"], objekId: string, pelakuId = idOwner): EntriAudit => ({
      tindakan,
      pelakuId,
      jenisObjek: "pengguna",
      objekId,
    });
    await sisipkanDenganWaktu(lama("AKUN_DIBLOKIR", idObjekLain), "2026-01-07T23:59:59+07:00");
    await sisipkanDenganWaktu(lama("SESI_DICABUT_SEMUA", idObjekLain), "2026-01-08T00:00:00+07:00");
    await sisipkanDenganWaktu(lama("MASUK_GAGAL", idObjekLain, idObjekLain), "2026-01-09T23:59:59+07:00");
    await sisipkanDenganWaktu(lama("MASUK_BERHASIL", idObjekLain, idObjekLain), "2026-01-10T00:00:00+07:00");
  });

  it("tanpa saringan: terbaru di atas, sesuai kontrak", async () => {
    const hasil = await cariJejakAudit(db, {});
    expect(skemaResponsCariJejakAudit.parse(hasil)).toEqual(hasil);
    expect(hasil.jejak.length).toBeGreaterThan(4);
    const waktu = hasil.jejak.map((j) => Date.parse(j.waktu));
    expect([...waktu].sort((a, b) => b - a)).toEqual(waktu);
  });

  it("per objek: hanya catatan objek itu", async () => {
    const hasil = await cariJejakAudit(db, { jenisObjek: "pengguna", objekId: idObjekLain });
    expect(hasil.jejak.map((j) => j.tindakan)).toEqual([
      "MASUK_BERHASIL",
      "MASUK_GAGAL",
      "SESI_DICABUT_SEMUA",
      "AKUN_DIBLOKIR",
    ]);
    expect(hasil.jejak[0]).toMatchObject({
      pelaku: { id: idObjekLain, nama: "Desainer Uji" },
      objek: { jenis: "pengguna", id: idObjekLain },
      waktu: "2026-01-10T00:00:00+07:00",
    });
  });

  it("per orang: hanya catatan yang pelakunya orang itu", async () => {
    const hasil = await cariJejakAudit(db, { pelakuId: idObjekLain });
    expect(hasil.jejak.map((j) => j.tindakan)).toEqual(["MASUK_BERHASIL", "MASUK_GAGAL"]);
    expect(hasil.jejak.every((j) => j.pelaku.id === idObjekLain)).toBe(true);
  });

  it("rentang tanggal WIB inklusif: batas awal 00.00 dan batas akhir 23.59.59 ikut, di luar itu tidak", async () => {
    const hasil = await cariJejakAudit(db, {
      jenisObjek: "pengguna",
      objekId: idObjekLain,
      dari: "2026-01-08",
      sampai: "2026-01-09",
    });
    expect(hasil.jejak.map((j) => j.tindakan)).toEqual(["MASUK_GAGAL", "SESI_DICABUT_SEMUA"]);
  });

  it("satu hari: dari dan sampai sama", async () => {
    const hasil = await cariJejakAudit(db, { objekId: idObjekLain, jenisObjek: "pengguna", dari: "2026-01-10", sampai: "2026-01-10" });
    expect(hasil.jejak.map((j) => j.tindakan)).toEqual(["MASUK_BERHASIL"]);
  });

  it("halaman: batas membatasi jumlah, `berikutnya` membuka halaman berikutnya sampai habis", async () => {
    const saringan = { jenisObjek: "pengguna", objekId: idObjekLain, batas: 3 } as const;
    const pertama = await cariJejakAudit(db, saringan);
    expect(pertama.jejak).toHaveLength(3);
    expect(pertama.berikutnya).not.toBeNull();
    const kedua = await cariJejakAudit(db, { ...saringan, sebelum: pertama.berikutnya });
    expect(kedua.jejak.map((j) => j.tindakan)).toEqual(["AKUN_DIBLOKIR"]);
    expect(kedua.berikutnya).toBeNull();
  });

  it("objek tanpa catatan menghasilkan daftar kosong", async () => {
    const hasil = await cariJejakAudit(db, { jenisObjek: "pengguna", objekId: idManager });
    expect(hasil).toEqual({ jejak: [], berikutnya: null });
  });

  it("saringan tidak valid ditolak VALIDASI_GAGAL", async () => {
    const salah: unknown[] = [
      { dari: "2026-01-10", sampai: "2026-01-09" },
      { objekId: idAdmin },
      { pelakuId: "bukan-uuid" },
      { batas: 0 },
      { batas: 101 },
      { sebelum: "abc" },
      { tidakDikenal: 1 },
    ];
    for (const permintaan of salah) {
      const galat = await cariJejakAudit(db, permintaan).catch((g: unknown) => g);
      expect((galat as { name?: string }).name, JSON.stringify(permintaan)).toBe("ZodError");
    }
  });
});

describe("endpoint POST /api/v1/jejak-audit/cari", () => {
  const token = {} as Record<"OWNER" | "MANAGER" | "ADMIN", string>;
  let POST: (permintaan: Request) => Promise<Response>;

  beforeAll(async () => {
    ({ POST } = await import("@/app/api/v1/jejak-audit/cari/route"));
    for (const [peran, id] of [
      ["OWNER", idOwner],
      ["MANAGER", idManager],
      ["ADMIN", idAdmin],
    ] as const) {
      token[peran] = (await denganTransaksi(db, (trx) => buatSesiBaru(trx, id, "Perangkat Uji", 30))).token;
    }
  });

  beforeEach(async () => {
    await denganTransaksi(db, (trx) => catatAudit(trx, entriBlokir()));
  });

  const panggil = (tokenSesi: string | null, isi: unknown) =>
    POST(
      new Request("http://localhost/api/v1/jejak-audit/cari", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(tokenSesi === null ? {} : { authorization: `Bearer ${tokenSesi}` }),
        },
        body: JSON.stringify(isi),
      }),
    );

  it("Owner dan Manager mendapat hasil sesuai kontrak", async () => {
    for (const peran of ["OWNER", "MANAGER"] as const) {
      const respons = await panggil(token[peran], { pelakuId: idOwner, batas: 5 });
      expect(respons.status, peran).toBe(200);
      expect(respons.headers.get("cache-control")).toBe("no-store");
      const isi = skemaResponsCariJejakAudit.parse(await respons.json());
      expect(isi.jejak.length).toBeGreaterThan(0);
      expect(isi.jejak[0]).toMatchObject({ tindakan: "AKUN_DIBLOKIR", alasan: "HP hilang", namaPerangkat: "Samsung A15" });
    }
  });

  it("Admin ditolak 403 AKSES_DITOLAK", async () => {
    const respons = await panggil(token.ADMIN, {});
    expect(respons.status).toBe(403);
    expect(await respons.json()).toMatchObject({ kode: "AKSES_DITOLAK" });
  });

  it("tanpa sesi ditolak 401", async () => {
    const respons = await panggil(null, {});
    expect(respons.status).toBe(401);
  });

  it("saringan salah dijawab 400 VALIDASI_GAGAL", async () => {
    const respons = await panggil(token.OWNER, { dari: "2026-01-10", sampai: "2026-01-01" });
    expect(respons.status).toBe(400);
    expect(await respons.json()).toMatchObject({ kode: "VALIDASI_GAGAL" });
  });

  it("melihat jejak audit tidak menambah catatan dan tidak mengubah apa pun", async () => {
    const sebelum = await jumlahJejak();
    await panggil(token.MANAGER, {});
    expect(await jumlahJejak()).toBe(sebelum);
  });
});
