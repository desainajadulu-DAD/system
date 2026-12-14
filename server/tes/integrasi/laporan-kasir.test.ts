import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { POST as postAjukan } from "@/app/api/v1/kasir/transaksi/[id]/void/route";
import { POST as postKeputusan } from "@/app/api/v1/kasir/void/[id]/keputusan/route";
import { GET as getLaporan } from "@/app/api/v1/laporan/kasir-harian/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsPengajuanVoid } from "@/kontrak/kasir-void/kontrak";
import { skemaResponsSesi, skemaResponsTransaksi, type SesiKasir, type TransaksiKasir } from "@/kontrak/kasir/kontrak";
import { skemaResponsLaporanKasirHarian, type LaporanKasirHarian } from "@/kontrak/laporan-kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { csvLaporanKasir } from "@/modul/kasir/laporan";
import { tanggalWib } from "@/umum/waktu";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-119: laporan harian kasir. Kriteria utama: angka laporan sama dengan jumlah transaksi dan tutup kasir (LAP-05).
 * PERHATIAN: semua harga di berkas ini angka uji fiktif untuk memeriksa alur, bukan harga DAD.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const token = new Map<string, string>();
const PERAN_UJI = ["MANAGER", "ADMIN", "PERIKLANAN"];

async function siapkanProdukUji(ownerId: string): Promise<void> {
  for (const [kode, rp] of [
    ["P06", 75_000],
    ["P10", 12_000],
  ] as const) {
    await sql`UPDATE produk SET status = 'AKTIF', boleh_kasir = true, perlu_dikerjakan_kasir = false WHERE kode = ${kode}`.execute(dbMigrasi);
    await sql`UPDATE varian_produk SET moq = NULL, kelipatan = NULL WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
    const { rows } = await sql<{ id: string }>`
      INSERT INTO daftar_harga (kode, produk_id, nomor, status, berlaku_mulai, alasan, diajukan_oleh, diajukan_pada,
        langsung_owner, diputuskan_oleh, diputuskan_pada)
      SELECT ${`HRG-${kode}-1`}, id, 1, 'DISETUJUI', DATE '2026-01-01', 'Harga uji fiktif', ${ownerId}, now(), true, ${ownerId}, now()
      FROM produk WHERE kode = ${kode} RETURNING id`.execute(dbMigrasi);
    await sql`INSERT INTO item_daftar_harga (daftar_harga_id, varian_produk_id, jumlah_min, jumlah_maks, harga_rp)
              SELECT ${rows[0].id}, id, 1, NULL, ${rp} FROM varian_produk WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
  }
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 80;
  for (const peran of PERAN_UJI) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
  await siapkanProdukUji(owner.id);
});

beforeEach(async () => {
  await sql`TRUNCATE pengajuan_void_kasir, riwayat_tahap_pesanan, pembayaran, item_pesanan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}

const STEMPEL = { kodeProduk: "P06-V1", jumlah: 1, catatan: "CV CONTOH JAYA" };
const KERTAS = { kodeProduk: "P10-V1", jumlah: 2 };

async function bukaKasir(peran: string, saldoAwalRp: number): Promise<string> {
  const res = await postBuka(minta(peran, "/kasir/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp }));
  expect(res.status).toBe(201);
  return skemaResponsSesi.parse(await res.json()).sesi.id;
}

async function jual(peran: string, sesiId: string, baris: unknown[], metode = "TUNAI"): Promise<TransaksiKasir> {
  const res = await postTransaksi(
    minta(peran, "/kasir/transaksi", "POST", { kunciIdempotensi: randomUUID(), sesiId, baris, metode, diterimaRp: metode === "TUNAI" ? 200_000 : null }),
  );
  expect(res.status).toBe(201);
  return skemaResponsTransaksi.parse(await res.json()).transaksi;
}

async function voidKan(transaksiId: string, keputusan: "SETUJUI" | "TOLAK"): Promise<void> {
  const ajukan = await postAjukan(
    minta("ADMIN", `/kasir/transaksi/${transaksiId}/void`, "POST", { kunciIdempotensi: randomUUID(), alasan: "Salah input varian." }),
    { params: Promise.resolve({ id: transaksiId }) },
  );
  const id = skemaResponsPengajuanVoid.parse(await ajukan.json()).void.id;
  const res = await postKeputusan(
    minta("MANAGER", `/kasir/void/${id}/keputusan`, "POST", {
      kunciIdempotensi: randomUUID(),
      keputusan,
      catatan: keputusan === "TOLAK" ? "Dana sudah masuk; tidak perlu void." : null,
    }),
    { params: Promise.resolve({ id }) },
  );
  expect(res.status).toBe(200);
}

async function tutup(peran: string, sesiId: string, uangFisikRp: number, alasanSelisih: string | null = null): Promise<SesiKasir> {
  const res = await postTutup(
    minta(peran, `/kasir/sesi/${sesiId}/tutup`, "POST", {
      kunciIdempotensi: randomUUID(),
      rincianPecahan: [{ pecahanRp: 1_000, jumlah: uangFisikRp / 1_000 }],
      uangFisikRp,
      alasanSelisih,
    }),
    { params: Promise.resolve({ id: sesiId }) },
  );
  expect(res.status).toBe(200);
  return skemaResponsSesi.parse(await res.json()).sesi;
}

async function laporan(peran = "OWNER", tanggal?: string): Promise<LaporanKasirHarian> {
  const res = await getLaporan(minta(peran, `/laporan/kasir-harian${tanggal === undefined ? "" : `?tanggal=${tanggal}`}`));
  expect(res.status).toBe(200);
  return skemaResponsLaporanKasirHarian.parse(await res.json()).laporan;
}

describe("laporan harian kasir", () => {
  it("angka laporan sama dengan transaksi dan tutup kasir; void, selisih, dan non-tunai menunggu terhitung", async () => {
    const sesiId = await bukaKasir("ADMIN", 100_000);
    await jual("ADMIN", sesiId, [STEMPEL]);
    const dibatalkan = await jual("ADMIN", sesiId, [KERTAS]);
    await jual("ADMIN", sesiId, [KERTAS], "QRIS");
    const ditolak = await jual("ADMIN", sesiId, [STEMPEL, KERTAS], "TRANSFER");
    await voidKan(dibatalkan.id, "SETUJUI");
    await voidKan(ditolak.id, "TOLAK");
    const sesi = await tutup("ADMIN", sesiId, 174_000, "Kembalian terlebih Rp 1.000.");
    const verifikasi = await postVerifikasi(minta("MANAGER", `/kasir/sesi/${sesiId}/verifikasi`, "POST", { catatan: null }), {
      params: Promise.resolve({ id: sesiId }),
    });
    expect(verifikasi.status).toBe(200);

    const l = await laporan("MANAGER");
    expect(l.tanggal).toBe(tanggalWib(new Date()));
    expect(l.sesi).toHaveLength(1);
    const [s] = l.sesi;
    expect(s).toMatchObject({
      status: "TERVERIFIKASI",
      jumlahTransaksi: 4,
      jumlahDibatalkan: 1,
      penjualanBersihRp: 198_000,
      void: { disetujui: 1, ditolak: 1, menunggu: 0, kedaluwarsa: 0, tunaiDikembalikanRp: 24_000 },
      nonTunaiMenungguRp: 123_000,
      penutupan: { seharusnyaRp: 175_000, uangFisikRp: 174_000, selisihRp: -1_000, alasanSelisih: "Kembalian terlebih Rp 1.000." },
      diverifikasiOleh: { nama: "Uji MANAGER" },
    });
    expect(s.perMetode).toEqual([
      { metode: "TUNAI", jumlahTransaksi: 1, totalRp: 75_000 },
      { metode: "QRIS", jumlahTransaksi: 1, totalRp: 24_000 },
      { metode: "TRANSFER", jumlahTransaksi: 1, totalRp: 99_000 },
    ]);

    // Sama dengan ringkasan tutup kasir (sumber angka laci).
    expect(s.perMetode[0].totalRp).toBe(sesi.ringkasan.tunaiMasukRp);
    expect(s.penutupan?.seharusnyaRp).toBe(sesi.ringkasan.seharusnyaDiLaciRp);
    expect(s.nonTunaiMenungguRp).toBe(sesi.ringkasan.nonTunaiMenungguRp);
    expect(s.jumlahTransaksi).toBe(sesi.ringkasan.jumlahTransaksi);
    expect(s.void.tunaiDikembalikanRp).toBe(sesi.ringkasan.tunaiDikembalikanRp);

    // Sama dengan jumlah langsung dari tabel pembayaran (pembayaran asal dikurangi pembalik).
    const { rows } = await sql<{ bersih: string }>`
      SELECT sum(CASE WHEN jenis = 'DIBALIK' THEN -nominal_rp ELSE nominal_rp END) AS bersih
      FROM pembayaran WHERE sesi_kasir_id = ${sesiId}`.execute(db);
    expect(Number(rows[0].bersih)).toBe(s.penjualanBersihRp);

    // Barang dari transaksi yang dibatalkan tidak dihitung.
    expect(l.produkTerlaris.map((p) => [p.kodeVarian, p.jumlah, p.totalRp])).toEqual([
      ["P06-V1", 2, 150_000],
      ["P10-V1", 4, 48_000],
    ]);
    expect(l.nonTunaiMenunggu.map((n) => [n.metode, n.nominalRp])).toEqual([
      ["QRIS", 24_000],
      ["TRANSFER", 99_000],
    ]);
    expect(l.total).toMatchObject({ jumlahSesi: 1, sesiBelumDitutup: 0, sesiBelumDiverifikasi: 0, selisihRp: -1_000 });
  });

  it("total hari adalah jumlah semua sesi; sesi yang masih dibuka tanpa penutupan; non-tunai ditolak tidak dihitung", async () => {
    const pagi = await bukaKasir("ADMIN", 100_000);
    await jual("ADMIN", pagi, [KERTAS]);
    const qris = await jual("ADMIN", pagi, [STEMPEL], "QRIS");
    await tutup("ADMIN", pagi, 124_000);
    // Verifikasi mutasi menolak QRIS ini (alur BYR-05 belum dibangun; disimulasikan langsung di basis data).
    await sql`UPDATE pembayaran SET status = 'DITOLAK', diverifikasi_oleh = (SELECT id FROM pengguna WHERE nama = 'Uji MANAGER'),
              diverifikasi_pada = now() WHERE pesanan_id = ${qris.id}`.execute(dbMigrasi);
    const sore = await bukaKasir("OWNER", 50_000);
    await jual("OWNER", sore, [STEMPEL]);

    const l = await laporan();
    expect(l.sesi.map((s) => s.status)).toEqual(["DITUTUP", "DIBUKA"]);
    const [p, s] = l.sesi;
    expect(p.perMetode[1]).toEqual({ metode: "QRIS", jumlahTransaksi: 0, totalRp: 0 });
    expect(p.nonTunaiMenungguRp).toBe(0);
    expect(s.penutupan).toBeNull();
    expect(l.total).toMatchObject({
      jumlahSesi: 2,
      sesiBelumDitutup: 1,
      sesiBelumDiverifikasi: 2,
      jumlahTransaksi: 3,
      penjualanBersihRp: 99_000,
      perMetode: [
        { metode: "TUNAI", jumlahTransaksi: 2, totalRp: 99_000 },
        { metode: "QRIS", jumlahTransaksi: 0, totalRp: 0 },
        { metode: "TRANSFER", jumlahTransaksi: 0, totalRp: 0 },
      ],
    });
  });

  it("sesi masuk ke tanggal WIB saat dibuka; tanggal lain kosong", async () => {
    // Waktu buka sesi dikunci basis data, jadi jam aplikasi yang dimundurkan ke 23.59 WIB.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T23:59:00+07:00"));
    let sesiId = "";
    try {
      sesiId = await bukaKasir("ADMIN", 100_000);
    } finally {
      vi.useRealTimers();
    }
    expect((await laporan("OWNER", "2026-12-09")).sesi.map((s) => s.id)).toEqual([sesiId]);
    const kosong = await laporan("OWNER", "2026-12-10");
    expect(kosong.sesi).toEqual([]);
    expect(kosong.total.penjualanBersihRp).toBe(0);
  });

  it("hanya Owner dan Manager; tanggal salah ditolak", async () => {
    for (const peran of ["ADMIN", "PERIKLANAN"]) {
      const res = await getLaporan(minta(peran, "/laporan/kasir-harian"));
      expect(res.status, peran).toBe(403);
    }
    const salah = await getLaporan(minta("OWNER", "/laporan/kasir-harian?tanggal=10-12-2026"));
    expect(salah.status).toBe(400);
    const tidakAda = await getLaporan(minta("OWNER", "/laporan/kasir-harian?tanggal=2026-02-30"));
    expect(tidakAda.status).toBe(400);
  });

  it("ekspor CSV memuat sesi, total, dan menjaga sel dari injeksi rumus", async () => {
    const sesiId = await bukaKasir("ADMIN", 100_000);
    await jual("ADMIN", sesiId, [KERTAS]);
    await tutup("ADMIN", sesiId, 123_000, "=HYPERLINK(\"x\")");
    const csv = csvLaporanKasir(await laporan());
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Nomor sesi","Kasir"');
    expect(csv).toContain("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csv).toContain('"Total","","","","1","0","24000","0","0","24000"');
  });
});
