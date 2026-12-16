import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getEkspor } from "@/app/api/v1/kasir/laporan-harian/ekspor/route";
import { GET as getLaporan } from "@/app/api/v1/kasir/laporan-harian/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { POST as postAjukan } from "@/app/api/v1/kasir/transaksi/[id]/void/route";
import { POST as postKeputusan } from "@/app/api/v1/kasir/void/[id]/keputusan/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsLaporanHarian, type LaporanHarianKasir } from "@/kontrak/kasir-laporan/kontrak";
import { skemaResponsPengajuanVoid, type PengajuanVoid } from "@/kontrak/kasir-void/kontrak";
import { skemaResponsSesi, skemaResponsTransaksi, type TransaksiKasir } from "@/kontrak/kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { tanggalWib } from "@/umum/waktu";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-119: laporan harian kasir untuk Owner. Kriteria utama: angka laporan sama dengan transaksi dan tutup kasir.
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
const idPengguna = new Map<string, string>();
const PERAN_UJI = ["MANAGER", "ADMIN", "PRODUKSI", "PERIKLANAN"];

/** P06 (stempel) perlu dikerjakan; P10 tidak. Harga uji fiktif. */
async function siapkanProdukUji(ownerId: string): Promise<void> {
  for (const [kode, rp, perlu] of [
    ["P06", 75_000, true],
    ["P10", 12_000, false],
  ] as const) {
    await sql`UPDATE produk SET status = 'AKTIF', boleh_kasir = true, perlu_dikerjakan_kasir = ${perlu} WHERE kode = ${kode}`.execute(dbMigrasi);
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
  idPengguna.set("OWNER", owner.id);
  let nomor = 70;
  for (const peran of PERAN_UJI) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
    idPengguna.set(peran, rows[0].id);
  }
  await siapkanProdukUji(owner.id);
});

let sesiId = "";
let kasir = "ADMIN";
async function bukaKasir(peran: string): Promise<void> {
  const res = await postBuka(minta(peran, "/kasir/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp: 100_000 }));
  sesiId = skemaResponsSesi.parse(await res.json()).sesi.id;
  kasir = peran;
}

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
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

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

const STEMPEL = { kodeProduk: "P06-V1", jumlah: 1, catatan: "CV CONTOH JAYA" };
const KERTAS = { kodeProduk: "P10-V1", jumlah: 2 };

async function jual(baris: unknown[], metode = "TUNAI"): Promise<TransaksiKasir> {
  const res = await postTransaksi(
    minta(kasir, "/kasir/transaksi", "POST", { kunciIdempotensi: randomUUID(), sesiId, baris, metode, diterimaRp: metode === "TUNAI" ? 200_000 : null }),
  );
  expect(res.status).toBe(201);
  return skemaResponsTransaksi.parse(await res.json()).transaksi;
}

const ajukan = (peran: string, transaksiId: string, alasan = "Salah pilih varian; pelanggan minta ganti.", kunci = randomUUID()) =>
  postAjukan(minta(peran, `/kasir/transaksi/${transaksiId}/void`, "POST", { kunciIdempotensi: kunci, alasan }), {
    params: Promise.resolve({ id: transaksiId }),
  });

async function ajukanOk(peran: string, transaksiId: string): Promise<PengajuanVoid> {
  const res = await ajukan(peran, transaksiId);
  expect(res.status).toBe(201);
  return skemaResponsPengajuanVoid.parse(await res.json()).void;
}

const putuskan = (peran: string, id: string, keputusan: "SETUJUI" | "TOLAK", catatan: string | null = null, kunci = randomUUID()) =>
  postKeputusan(minta(peran, `/kasir/void/${id}/keputusan`, "POST", { kunciIdempotensi: kunci, keputusan, catatan }), {
    params: Promise.resolve({ id }),
  });

async function putuskanOk(peran: string, id: string, keputusan: "SETUJUI" | "TOLAK", catatan: string | null = null): Promise<PengajuanVoid> {
  const res = await putuskan(peran, id, keputusan, catatan);
  expect(res.status).toBe(200);
  return skemaResponsPengajuanVoid.parse(await res.json()).void;
}



const tutup = (uangFisikRp: number, alasanSelisih: string | null = null) =>
  postTutup(
    minta(kasir, `/kasir/sesi/${sesiId}/tutup`, "POST", {
      kunciIdempotensi: randomUUID(),
      rincianPecahan: uangFisikRp === 0 ? [] : [{ pecahanRp: 1_000, jumlah: uangFisikRp / 1_000 }],
      uangFisikRp,
      alasanSelisih,
    }),
    { params: Promise.resolve({ id: sesiId }) },
  );


const HARI_INI = tanggalWib(new Date());

async function laporan(peran = "OWNER", tanggal = HARI_INI): Promise<LaporanHarianKasir> {
  const res = await getLaporan(minta(peran, `/kasir/laporan-harian?tanggal=${tanggal}`));
  expect(res.status).toBe(200);
  return skemaResponsLaporanHarian.parse(await res.json()).laporan;
}

const verifikasi = (peran: string) =>
  postVerifikasi(minta(peran, `/kasir/sesi/${sesiId}/verifikasi`, "POST", { catatan: null }), {
    params: Promise.resolve({ id: sesiId }),
  });

/**
 * Hari uji: sesi 1 (saldo awal 100.000) berisi stempel tunai 75.000, kertas tunai, QRIS, transfer masing-masing
 * 24.000, dan satu kertas tunai 24.000 yang di-void (disetujui Manager); ditutup dengan uang fisik kurang 1.000 lalu
 * diverifikasi. Sesi 2 masih dibuka: kertas QRIS 24.000 dan kertas tunai 24.000 yang void-nya masih menunggu.
 */
async function siapkanHariUji(): Promise<{ sesi1: string; tutup1: { seharusnyaRp: number; selisihRp: number } }> {
  await bukaKasir("ADMIN");
  const sesi1 = sesiId;
  await jual([STEMPEL]);
  await jual([KERTAS]);
  await jual([KERTAS], "QRIS");
  await jual([KERTAS], "TRANSFER");
  const batal = await jual([KERTAS]);
  await putuskanOk("MANAGER", (await ajukanOk("ADMIN", batal.id)).id, "SETUJUI");
  const resTutup = await tutup(198_000, "Uang kembalian kurang Rp1.000; sudah dicek dengan struk.");
  expect(resTutup.status).toBe(200);
  const sesiTutup = skemaResponsSesi.parse(await resTutup.json()).sesi;
  expect((await verifikasi("MANAGER")).status).toBe(200);

  await bukaKasir("ADMIN");
  await jual([KERTAS], "QRIS");
  const menunggu = await jual([KERTAS]);
  await ajukanOk("ADMIN", menunggu.id);
  return {
    sesi1,
    tutup1: { seharusnyaRp: sesiTutup.ringkasan.seharusnyaDiLaciRp, selisihRp: sesiTutup.penutupan?.selisihRp ?? Number.NaN },
  };
}

describe("laporan harian kasir", () => {
  it("angka laporan sama dengan transaksi dan tutup kasir", async () => {
    const { sesi1, tutup1 } = await siapkanHariUji();
    const l = await laporan();

    expect(l.tanggal).toBe(HARI_INI);
    expect(l.sesi.map((s) => s.status)).toEqual(["TERVERIFIKASI", "DIBUKA"]);
    const [s1, s2] = l.sesi;
    expect(s1.id).toBe(sesi1);
    expect(s1).toMatchObject({
      saldoAwalRp: 100_000,
      jumlahTransaksi: 5,
      jumlahVoid: 1,
      voidRp: 24_000,
      voidMenunggu: 0,
      penjualanBersihRp: 147_000,
      // Sama dengan hasil tutup kasir.
      seharusnyaDiLaciRp: tutup1.seharusnyaRp,
      uangFisikRp: 198_000,
      selisihRp: tutup1.selisihRp,
      alasanSelisih: "Uang kembalian kurang Rp1.000; sudah dicek dengan struk.",
      diverifikasiOleh: { id: idPengguna.get("MANAGER"), nama: "Uji MANAGER" },
    });
    expect(tutup1).toEqual({ seharusnyaRp: 199_000, selisihRp: -1_000 });
    expect(s1.perMetode).toEqual([
      { metode: "TUNAI", jumlahTransaksi: 2, totalRp: 99_000 },
      { metode: "QRIS", jumlahTransaksi: 1, totalRp: 24_000 },
      { metode: "TRANSFER", jumlahTransaksi: 1, totalRp: 24_000 },
    ]);
    expect(s2).toMatchObject({
      jumlahTransaksi: 2,
      jumlahVoid: 0,
      voidMenunggu: 1,
      penjualanBersihRp: 48_000,
      seharusnyaDiLaciRp: 124_000,
      ditutupPada: null,
      uangFisikRp: null,
      selisihRp: null,
    });

    expect(l.ringkasan).toEqual({
      jumlahSesi: 2,
      sesiBelumDitutup: 1,
      sesiBelumDiverifikasi: 0,
      jumlahTransaksi: 7,
      jumlahVoid: 1,
      voidRp: 24_000,
      voidMenunggu: 1,
      perMetode: [
        { metode: "TUNAI", jumlahTransaksi: 3, totalRp: 123_000 },
        { metode: "QRIS", jumlahTransaksi: 2, totalRp: 48_000 },
        { metode: "TRANSFER", jumlahTransaksi: 1, totalRp: 24_000 },
      ],
      penjualanBersihRp: 195_000,
      selisihRp: -1_000,
      nonTunaiMenungguRp: 72_000,
    });

    // Penjualan bersih sama dengan total pesanan yang tidak dibatalkan.
    const { rows } = await sql<{ total: string }>`
      SELECT COALESCE(sum(total_rp), 0) AS total FROM pesanan WHERE sumber = 'KASIR' AND status <> 'DIBATALKAN'`.execute(db);
    expect(Number(rows[0].total)).toBe(l.ringkasan.penjualanBersihRp);
  });

  it("produk terlaris menurut nilai penjualan, tanpa transaksi yang dibatalkan", async () => {
    await siapkanHariUji();
    const l = await laporan();
    expect(l.produkTerlaris.map((p) => [p.kodeVarian, p.jumlah, p.totalRp])).toEqual([
      ["P10-V1", 10, 120_000],
      ["P06-V1", 1, 75_000],
    ]);
    expect(l.produkTerlaris.reduce((t, p) => t + p.totalRp, 0)).toBe(l.ringkasan.penjualanBersihRp);
  });

  it("daftar non-tunai yang belum terverifikasi, termasuk dari sesi yang sudah ditutup", async () => {
    await siapkanHariUji();
    const l = await laporan();
    expect(l.nonTunaiMenunggu.map((p) => [p.metode, p.nominalRp, p.dicatatOleh.nama])).toEqual([
      ["QRIS", 24_000, "Uji ADMIN"],
      ["TRANSFER", 24_000, "Uji ADMIN"],
      ["QRIS", 24_000, "Uji ADMIN"],
    ]);
    expect(new Set(l.nonTunaiMenunggu.map((p) => p.nomorSesi)).size).toBe(2);
  });

  it("hari tanpa sesi kasir menghasilkan laporan kosong", async () => {
    await siapkanHariUji();
    const kemarin = tanggalWib(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const l = await laporan("OWNER", kemarin);
    expect(l.sesi).toEqual([]);
    expect(l.ringkasan.penjualanBersihRp).toBe(0);
    expect(l.ringkasan.perMetode.map((m) => m.metode)).toEqual(["TUNAI", "QRIS", "TRANSFER"]);
  });

  it("hanya Owner dan Manager; tanggal wajib benar", async () => {
    expect((await getLaporan(minta("MANAGER", `/kasir/laporan-harian?tanggal=${HARI_INI}`))).status).toBe(200);
    for (const peran of ["ADMIN", "PRODUKSI", "PERIKLANAN"]) {
      expect(await galat(await getLaporan(minta(peran, `/kasir/laporan-harian?tanggal=${HARI_INI}`)))).toMatchObject({
        status: 403,
        kode: "AKSES_DITOLAK",
      });
      expect((await getEkspor(minta(peran, `/kasir/laporan-harian/ekspor?tanggal=${HARI_INI}`))).status).toBe(403);
    }
    for (const salah of ["", "?tanggal=10-12-2026", "?tanggal=2026-13-01", `?tanggal=${HARI_INI}&lain=1`]) {
      expect(await galat(await getLaporan(minta("OWNER", `/kasir/laporan-harian${salah}`)))).toMatchObject({
        status: 400,
        kode: "VALIDASI_GAGAL",
      });
    }
  });
});

describe("ekspor spreadsheet", () => {
  it("CSV berisi angka yang sama dengan laporan dan tercatat di jejak audit", async () => {
    await siapkanHariUji();
    const penanda = await urutanAuditTerakhir(db);
    const res = await getEkspor(minta("OWNER", `/kasir/laporan-harian/ekspor?tanggal=${HARI_INI}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="laporan-kasir-${HARI_INI}.csv"`);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const bita = new Uint8Array(await res.arrayBuffer());
    // BOM UTF-8 agar Excel membaca huruf Indonesia dengan benar.
    expect([...bita.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const teks = new TextDecoder().decode(bita);
    expect(teks).toContain('"Penjualan bersih (Rp)","195000"');
    expect(teks).toContain('"Selisih tutup kasir (Rp)","-1000"');
    expect(teks).toContain('"Penjualan TUNAI (Rp)","123000"');
    expect(teks).toContain('"Uang kembalian kurang Rp1.000; sudah dicek dengan struk."');

    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit).toEqual([
      expect.objectContaining({
        tindakan: "LAPORAN_KASIR_DIEKSPOR",
        jenisObjek: "LAPORAN_KASIR",
        pelakuId: idPengguna.get("OWNER"),
        dataSesudah: { tanggal: HARI_INI, jumlahSesi: 2 },
      }),
    ]);
  });
});
