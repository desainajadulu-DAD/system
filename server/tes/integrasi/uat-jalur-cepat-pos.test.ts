import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAntrean } from "@/app/api/v1/kasir/antrean/route";
import { POST as postTahap } from "@/app/api/v1/kasir/antrean/[nomor]/tahap/route";
import { GET as getLaporan } from "@/app/api/v1/kasir/laporan-harian/route";
import { GET as getProduk } from "@/app/api/v1/kasir/produk/route";
import { GET as getSesiAktif } from "@/app/api/v1/kasir/sesi-aktif/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { GET as getTransaksiSesi } from "@/app/api/v1/kasir/sesi/[id]/transaksi/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsLaporanHarian } from "@/kontrak/kasir-laporan/kontrak";
import {
  skemaResponsAntrean,
  skemaResponsProdukKasir,
  skemaResponsSesi,
  skemaResponsSesiAktif,
  skemaResponsTahapAntrean,
  skemaResponsTransaksi,
  type AksiAntrean,
  type PesananAntrean,
  type SesiKasir,
  type TransaksiKasir,
} from "@/kontrak/kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { tanggalWib } from "@/umum/waktu";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-070a: pengujian ujung ke ujung jalur cepat POS lewat route API, berurutan seperti di toko.
 * - U04 (stempel di kasir): buka kasir → pilih produk → bayar lunas tunai tanpa DP → data struk → dikerjakan →
 *   diserahkan.
 * - U14 (tutup kasir dengan selisih): tutup dengan selisih beralasan → diverifikasi Manager → terkunci →
 *   laporan harian cocok (U21).
 * - Jalur gagal: transaksi sebelum kasir dibuka, MOQ tidak terpenuhi, internet putus saat bayar (kirim ulang).
 *   Printer mati diuji di Android (`TampilanCetakStrukTest`, `CetakStrukViewModelTest`) karena cetak terjadi di HP.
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

/** P06 stempel (perlu dikerjakan, wajib catatan), P10 kertas (MOQ 2). Harga uji fiktif. */
async function siapkanProdukUji(ownerId: string): Promise<void> {
  for (const [kode, rp, perlu, moq] of [
    ["P06", 75_000, true, null],
    ["P10", 12_000, false, 2],
  ] as const) {
    await sql`UPDATE produk SET status = 'AKTIF', boleh_kasir = true, perlu_dikerjakan_kasir = ${perlu},
              wajib_catatan_kasir = ${perlu} WHERE kode = ${kode}`.execute(dbMigrasi);
    await sql`UPDATE varian_produk SET moq = ${moq}, kelipatan = ${moq === null ? null : 1} WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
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
  let nomor = 80;
  for (const peran of ["MANAGER", "ADMIN", "PRODUKSI"]) {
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

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/kasir${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

async function bukaKasir(saldoAwalRp: number): Promise<SesiKasir> {
  const res = await postBuka(minta("ADMIN", "/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp }));
  expect(res.status).toBe(201);
  return skemaResponsSesi.parse(await res.json()).sesi;
}

type Baris = { kodeProduk: string; jumlah: number; catatan?: string | null }[];
const STEMPEL: Baris = [{ kodeProduk: "P06-V1", jumlah: 1, catatan: "CV CONTOH JAYA, alamat 2 baris" }];
const KERTAS: Baris = [{ kodeProduk: "P10-V1", jumlah: 2 }];

const bayar = (sesiId: string, baris: Baris, metode: string, diterimaRp: number | null, kunci = randomUUID()) =>
  postTransaksi(minta("ADMIN", "/transaksi", "POST", { kunciIdempotensi: kunci, sesiId, baris, metode, diterimaRp }));

async function bayarSah(sesiId: string, baris: Baris, metode = "TUNAI", diterimaRp: number | null = 100_000): Promise<TransaksiKasir> {
  const res = await bayar(sesiId, baris, metode, diterimaRp);
  expect(res.status).toBe(201);
  return skemaResponsTransaksi.parse(await res.json()).transaksi;
}

async function antrean(): Promise<PesananAntrean[]> {
  const res = await getAntrean(minta("ADMIN", "/antrean"));
  expect(res.status).toBe(200);
  return skemaResponsAntrean.parse(await res.json()).pesanan;
}

async function tahap(peran: string, p: PesananAntrean, aksi: AksiAntrean): Promise<PesananAntrean> {
  const res = await postTahap(
    minta(peran, `/antrean/${p.nomor}/tahap`, "POST", { kunciIdempotensi: randomUUID(), versi: p.versi, aksi, alasan: null }),
    { params: Promise.resolve({ nomor: p.nomor }) },
  );
  expect(res.status).toBe(200);
  return skemaResponsTahapAntrean.parse(await res.json()).pesanan;
}

/** Pecah uang fisik ke pecahan rupiah yang dihitung kasir. */
function pecahan(rp: number): { pecahanRp: number; jumlah: number }[] {
  let sisa = rp;
  return [100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000].flatMap((pecahanRp) => {
    const jumlah = Math.floor(sisa / pecahanRp);
    sisa -= jumlah * pecahanRp;
    return jumlah > 0 ? [{ pecahanRp, jumlah }] : [];
  });
}

const tutup = (sesiId: string, uangFisikRp: number, alasanSelisih: string | null) =>
  postTutup(
    minta("ADMIN", `/sesi/${sesiId}/tutup`, "POST", {
      kunciIdempotensi: randomUUID(),
      rincianPecahan: pecahan(uangFisikRp),
      uangFisikRp,
      alasanSelisih,
    }),
    konteks(sesiId),
  );

async function laporanHariIni() {
  const res = await getLaporan(minta("OWNER", `/laporan-harian?tanggal=${tanggalWib(new Date())}`));
  expect(res.status).toBe(200);
  return skemaResponsLaporanHarian.parse(await res.json()).laporan;
}

describe("U04: stempel di kasir, lunas di depan tanpa alur DP (KSR-02, KSR-04)", () => {
  it("buka kasir, bayar tunai, data struk lengkap, dikerjakan, lalu diserahkan", async () => {
    // 1. Ayura membuka kasir; belum ada sesi sebelumnya.
    expect(skemaResponsSesiAktif.parse(await (await getSesiAktif(minta("ADMIN", "/sesi-aktif"))).json()).sesi).toBeNull();
    const sesi = await bukaKasir(200_000);
    expect(sesi).toMatchObject({ status: "DIBUKA", saldoAwalRp: 200_000 });

    // 2. Stempel tampil di daftar produk kasir dengan tanda perlu dikerjakan dan wajib catatan.
    const { produk } = skemaResponsProdukKasir.parse(await (await getProduk(minta("ADMIN", "/produk"))).json());
    expect(produk.find((p) => p.kode === "P06-V1")).toMatchObject({ perluDikerjakan: true, wajibCatatan: true });

    // 3. Bayar lunas tunai di depan: tidak ada DP, tidak menunggu verifikasi.
    const t = await bayarSah(sesi.id, STEMPEL, "TUNAI", 100_000);
    expect(t).toMatchObject({ totalRp: 75_000, diterimaRp: 100_000, kembalianRp: 25_000, status: "LUNAS", perluDikerjakan: true, nomorAmbil: "1" });
    const { rows: pesanan } = await sql<{ status: string }>`SELECT status FROM pesanan WHERE id = ${t.id}`.execute(db);
    expect(pesanan[0].status).toBe("PRODUKSI");
    expect(pesanan[0].status).not.toBe("MENUNGGU_DP");

    // 4. Data struk (KSR-04): nomor, kasir, baris dengan catatan, total, uang diterima, kembalian, nomor ambil.
    //    Struk bisa dicetak ulang dari daftar transaksi sesi.
    expect(t.nomor).toMatch(/^PSN-\d{4}-00001$/);
    expect(t.kasir.id).toBe(idPengguna.get("ADMIN"));
    expect(t.baris).toEqual([expect.objectContaining({ nama: "Stempel", jumlah: 1, subtotalRp: 75_000, catatan: "CV CONTOH JAYA, alamat 2 baris" })]);
    const ulang = await getTransaksiSesi(minta("ADMIN", `/sesi/${sesi.id}/transaksi`), konteks(sesi.id));
    expect(ulang.status).toBe(200);
    expect(JSON.stringify(await ulang.json())).toContain(t.nomor);

    // 5. Produksi mengerjakan, memeriksa, lalu kasir menyerahkan dengan nomor ambil.
    let p = (await antrean())[0];
    expect(p).toMatchObject({ nomorAmbil: "1", tahap: "ANTRE" });
    p = await tahap("PRODUKSI", p, "MULAI");
    p = await tahap("PRODUKSI", p, "SELESAI_DIKERJAKAN");
    p = await tahap("PRODUKSI", p, "LULUS_PERIKSA");
    expect(p.tahap).toBe("SIAP_DIAMBIL");
    p = await tahap("ADMIN", p, "SERAHKAN");
    expect(p.tahap).toBe("DISERAHKAN");
    const { rows: akhir } = await sql<{ status: string }>`SELECT status FROM pesanan WHERE id = ${t.id}`.execute(db);
    expect(akhir[0].status).toBe("SELESAI");
  });
});

describe("U14: tutup kasir dengan selisih, diverifikasi Manager (KSR-06), laporan cocok (U21)", () => {
  it("selisih wajib beralasan, diverifikasi orang lain, terkunci, dan laporan harian sama", async () => {
    const sesi = await bukaKasir(200_000);
    await bayarSah(sesi.id, STEMPEL, "TUNAI", 100_000); // tunai 75.000
    await bayarSah(sesi.id, KERTAS, "TUNAI", 24_000); // tunai 24.000
    await bayarSah(sesi.id, KERTAS, "QRIS", null); // QRIS 24.000, tidak masuk laci
    // Seharusnya di laci 200.000 + 75.000 + 24.000 = 299.000. Uang fisik 297.000: kurang 2.000.

    const tanpaAlasan = await galat(await tutup(sesi.id, 297_000, null));
    expect(tanpaAlasan).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(tanpaAlasan.pesan).toContain("Alasan selisih wajib diisi");

    const penanda = await urutanAuditTerakhir(db);
    const res = await tutup(sesi.id, 297_000, "Kembalian terlebih saat antrean ramai.");
    expect(res.status).toBe(200);
    const ditutup = skemaResponsSesi.parse(await res.json()).sesi;
    expect(ditutup.penutupan).toMatchObject({ uangFisikRp: 297_000, selisihRp: -2_000, alasanSelisih: "Kembalian terlebih saat antrean ramai." });
    expect(ditutup.ringkasan).toMatchObject({ jumlahTransaksi: 3, tunaiMasukRp: 99_000, nonTunaiMenungguRp: 24_000, seharusnyaDiLaciRp: 299_000 });

    // Setelah ditutup: tidak ada transaksi baru, tidak bisa ditutup ulang, kasir tidak memverifikasi sendiri.
    expect((await galat(await bayar(sesi.id, KERTAS, "TUNAI", 24_000))).kode).toBe("SESI_KASIR_SUDAH_DITUTUP");
    expect((await galat(await tutup(sesi.id, 299_000, null))).kode).toBe("SESI_KASIR_SUDAH_DITUTUP");
    expect((await galat(await postVerifikasi(minta("ADMIN", `/sesi/${sesi.id}/verifikasi`, "POST", { catatan: null }), konteks(sesi.id)))).kode).toBe(
      "AKSES_DITOLAK",
    );

    // Manager (Ananda) memverifikasi.
    const v = await postVerifikasi(minta("MANAGER", `/sesi/${sesi.id}/verifikasi`, "POST", { catatan: "Selisih dicek dengan struk." }), konteks(sesi.id));
    expect(v.status).toBe(200);
    expect(skemaResponsSesi.parse(await v.json()).sesi).toMatchObject({ status: "TERVERIFIKASI", verifikasi: { oleh: { id: idPengguna.get("MANAGER") } } });
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["KASIR_DITUTUP", "KASIR_DIVERIFIKASI"]);

    // Selisih tidak bisa dihapus atau diubah, bahkan langsung di basis data.
    await expect(sql`UPDATE sesi_kasir SET selisih_rp = 0 WHERE id = ${sesi.id}`.execute(dbMigrasi)).rejects.toThrow(/sudah diverifikasi/);
    await expect(sql`DELETE FROM sesi_kasir WHERE id = ${sesi.id}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);

    // U21: laporan harian sama dengan transaksi dan tutup kasir.
    const laporan = await laporanHariIni();
    expect(laporan.ringkasan).toMatchObject({
      jumlahSesi: 1,
      sesiBelumDitutup: 0,
      sesiBelumDiverifikasi: 0,
      jumlahTransaksi: 3,
      penjualanBersihRp: 123_000,
      selisihRp: -2_000,
      nonTunaiMenungguRp: 24_000,
    });
    expect(laporan.sesi[0]).toMatchObject({ status: "TERVERIFIKASI", seharusnyaDiLaciRp: 299_000, uangFisikRp: 297_000, selisihRp: -2_000 });
  });
});

describe("jalur gagal di toko", () => {
  it("transaksi sebelum kasir dibuka ditolak dan tidak mencatat apa pun", async () => {
    expect(await galat(await bayar(randomUUID(), STEMPEL, "TUNAI", 100_000))).toMatchObject({ kode: "KASIR_BELUM_DIBUKA" });
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pesanan`.execute(db);
    expect(rows[0].n).toBe("0");
  });

  it("MOQ tidak terpenuhi dan stempel tanpa catatan ditolak dengan pesan jelas", async () => {
    const sesi = await bukaKasir(100_000);
    const moq = await galat(await bayar(sesi.id, [{ kodeProduk: "P10-V1", jumlah: 1 }], "TUNAI", 50_000));
    expect(moq).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(moq.pesan).toContain("minimal");
    const tanpaCatatan = await galat(await bayar(sesi.id, [{ kodeProduk: "P06-V1", jumlah: 1 }], "TUNAI", 100_000));
    expect(tanpaCatatan).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran`.execute(db);
    expect(rows[0].n).toBe("0");
  });

  it("internet putus saat bayar: HP mengirim ulang dengan kunci yang sama, tercatat sekali", async () => {
    const sesi = await bukaKasir(100_000);
    const kunci = randomUUID();
    // Kiriman pertama sampai di server, tetapi jawabannya hilang di jalan. HP mengirim ulang dua kali.
    const pertama = await bayar(sesi.id, STEMPEL, "TUNAI", 100_000, kunci);
    expect(pertama.status).toBe(201);
    const id = skemaResponsTransaksi.parse(await pertama.json()).transaksi.id;
    const ulang = await Promise.all([bayar(sesi.id, STEMPEL, "TUNAI", 100_000, kunci), bayar(sesi.id, STEMPEL, "TUNAI", 100_000, kunci)]);
    for (const r of ulang) {
      expect(skemaResponsTransaksi.parse(await r.json()).transaksi.id).toBe(id);
    }
    // Kunci yang sama dengan isi berbeda ditolak, bukan mencatat transaksi kedua.
    expect((await bayar(sesi.id, KERTAS, "TUNAI", 24_000, kunci)).status).toBeGreaterThanOrEqual(400);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran`.execute(db);
    expect(rows[0].n).toBe("1");
    const laporan = await laporanHariIni();
    expect(laporan.ringkasan).toMatchObject({ jumlahTransaksi: 1, penjualanBersihRp: 75_000 });
  });
});
