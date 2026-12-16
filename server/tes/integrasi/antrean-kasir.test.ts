import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postTahap } from "@/app/api/v1/kasir/antrean/[nomor]/tahap/route";
import { GET as getAntrean } from "@/app/api/v1/kasir/antrean/route";
import { GET as getProduk } from "@/app/api/v1/kasir/produk/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { POST as postVerifikasiBayar } from "@/app/api/v1/pembayaran/[id]/verifikasi/route";
import { POST as postBuatPelanggan } from "@/app/api/v1/pelanggan/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaResponsAntrean,
  skemaResponsProdukKasir,
  skemaResponsSesi,
  skemaResponsTahapAntrean,
  skemaResponsTransaksi,
  type AksiAntrean,
  type PesananAntrean,
  type TransaksiKasir,
} from "@/kontrak/kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-116: antrean pesanan kasir (F-070; `docs/workflow-tim.md` 4.1; keputusan Owner N42).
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
const PERAN_UJI = ["MANAGER", "ADMIN", "DESAINER", "PRODUKSI", "KEPALA_PRODUKSI", "PERIKLANAN"];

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

let sesiId = "";
beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
  const res = await postBuka(minta("ADMIN", "/kasir/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp: 100_000 }));
  sesiId = skemaResponsSesi.parse(await res.json()).sesi.id;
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

async function jual(baris: unknown[], metode = "TUNAI", pelangganId?: string): Promise<TransaksiKasir> {
  const res = await postTransaksi(
    minta("ADMIN", "/kasir/transaksi", "POST", {
      kunciIdempotensi: randomUUID(),
      sesiId,
      ...(pelangganId === undefined ? {} : { pelangganId }),
      baris,
      metode,
      diterimaRp: metode === "TUNAI" ? 200_000 : null,
    }),
  );
  expect(res.status).toBe(201);
  return skemaResponsTransaksi.parse(await res.json()).transaksi;
}

async function antrean(peran = "PRODUKSI", cari?: string): Promise<PesananAntrean[]> {
  const res = await getAntrean(minta(peran, `/kasir/antrean${cari === undefined ? "" : `?cari=${encodeURIComponent(cari)}`}`));
  expect(res.status).toBe(200);
  return skemaResponsAntrean.parse(await res.json()).pesanan;
}

const tahap = (peran: string, nomor: string, isi: { versi: number; aksi: AksiAntrean; alasan?: string | null; kunci?: string }) =>
  postTahap(
    minta(peran, `/kasir/antrean/${nomor}/tahap`, "POST", {
      kunciIdempotensi: isi.kunci ?? randomUUID(),
      versi: isi.versi,
      aksi: isi.aksi,
      alasan: isi.alasan ?? null,
    }),
    { params: Promise.resolve({ nomor }) },
  );

async function tahapSah(peran: string, p: PesananAntrean, aksi: AksiAntrean, alasan: string | null = null): Promise<PesananAntrean> {
  const res = await tahap(peran, p.nomor, { versi: p.versi, aksi, alasan });
  expect(res.status).toBe(200);
  return skemaResponsTahapAntrean.parse(await res.json()).pesanan;
}

describe("masuk antrean dan nomor ambil (N42a)", () => {
  it("daftar produk kasir memberi tahu produk yang perlu dikerjakan", async () => {
    const { produk } = skemaResponsProdukKasir.parse(await (await getProduk(minta("ADMIN", "/kasir/produk"))).json());
    expect(produk.map((p) => [p.kode, p.perluDikerjakan])).toEqual([
      ["P06-V1", true],
      ["P10-V1", false],
    ]);
  });

  it("tunai berisi stempel masuk antre dengan nomor ambil; tunai tanpa pengerjaan langsung selesai", async () => {
    const stempel = await jual([STEMPEL, KERTAS]);
    expect(stempel).toMatchObject({ perluDikerjakan: true, nomorAmbil: "1", status: "LUNAS" });
    const kertas = await jual([KERTAS]);
    expect(kertas).toMatchObject({ perluDikerjakan: false, nomorAmbil: null });

    const daftar = await antrean();
    expect(daftar.map((p) => [p.nomorAmbil, p.tahap, p.aksi])).toEqual([["1", "ANTRE", ["MULAI"]]]);
    expect(daftar[0].baris.map((b) => b.catatan)).toEqual(["CV CONTOH JAYA", null]);
    const { rows } = await sql<{ nomor: string; status: string }>`SELECT nomor, status FROM pesanan ORDER BY nomor`.execute(db);
    expect(rows.map((r) => r.status)).toEqual(["PRODUKSI", "SELESAI"]);
  });

  it("QRIS dan transfer menunggu verifikasi tanpa aksi, dan tidak bisa dimulai (N42c)", async () => {
    const qris = await jual([STEMPEL], "QRIS");
    const transfer = await jual([KERTAS], "TRANSFER");
    expect(qris.nomorAmbil).toBe("1");
    expect(transfer).toMatchObject({ perluDikerjakan: false, nomorAmbil: "2" });
    const daftar = await antrean();
    expect(daftar.map((p) => [p.nomorAmbil, p.tahap, p.aksi.length])).toEqual([
      ["1", "MENUNGGU_VERIFIKASI", 0],
      ["2", "MENUNGGU_VERIFIKASI", 0],
    ]);
    const tolak = await galat(await tahap("PRODUKSI", qris.nomor, { versi: 1, aksi: "MULAI" }));
    expect(tolak).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(tolak.pesan).toContain("belum terverifikasi");
    const serah = await galat(await tahap("ADMIN", transfer.nomor, { versi: 1, aksi: "SERAHKAN" }));
    expect(serah.kode).toBe("VALIDASI_GAGAL");
  });

  it("mutasi QRIS dan transfer terverifikasi: yang perlu dikerjakan masuk antre, yang tidak siap diambil (TASK-037, N42)", async () => {
    const qris = await jual([STEMPEL], "QRIS");
    const transfer = await jual([KERTAS], "TRANSFER");
    for (const t of [qris, transfer]) {
      const b = await db.selectFrom("pembayaran").select(["id", "versi"]).where("pesanan_id", "=", t.id).executeTakeFirstOrThrow();
      const isi = { kunciIdempotensi: randomUUID(), versiData: b.versi, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null };
      const res = await postVerifikasiBayar(minta("MANAGER", `/pembayaran/${b.id}/verifikasi`, "POST", isi), { params: Promise.resolve({ id: b.id }) });
      expect(res.status).toBe(200);
    }
    const { rows } = await sql<{ status: string }>`SELECT status FROM pesanan ORDER BY nomor`.execute(db);
    expect(rows.map((r) => r.status)).toEqual(["PRODUKSI", "SIAP_DISERAHKAN"]);
    const daftar = await antrean();
    expect(daftar.map((p) => [p.nomorAmbil, p.tahap, p.aksi])).toEqual([
      ["2", "SIAP_DIAMBIL", ["SERAHKAN"]],
      ["1", "ANTRE", ["MULAI"]],
    ]);
  });
});

describe("tahap antrean (N42b)", () => {
  it("alur lengkap tercatat di riwayat dan audit; orang yang sama boleh mengerjakan dan memeriksa", async () => {
    const t = await jual([STEMPEL]);
    const penanda = await urutanAuditTerakhir(db);
    let p = (await antrean())[0];
    p = await tahapSah("PRODUKSI", p, "MULAI");
    expect(p).toMatchObject({ tahap: "DIKERJAKAN", versi: 2, aksi: ["SELESAI_DIKERJAKAN"] });
    p = await tahapSah("PRODUKSI", p, "SELESAI_DIKERJAKAN");
    expect(p.tahap).toBe("DIPERIKSA");
    p = await tahapSah("DESAINER", p, "PERLU_PERBAIKAN", "  Huruf terlalu kecil  ");
    expect(p).toMatchObject({ tahap: "PERBAIKAN", alasanPerbaikan: "Huruf terlalu kecil" });
    p = await tahapSah("PRODUKSI", p, "SELESAI_DIPERBAIKI");
    expect(p).toMatchObject({ tahap: "DIPERIKSA", alasanPerbaikan: null });
    p = await tahapSah("PRODUKSI", p, "LULUS_PERIKSA");
    expect(p).toMatchObject({ tahap: "SIAP_DIAMBIL", aksi: ["SERAHKAN"] });
    p = await tahapSah("ADMIN", p, "SERAHKAN");
    expect(p).toMatchObject({ tahap: "DISERAHKAN", versi: 7, aksi: [] });

    expect(p.riwayat.map((r) => [r.aksi, r.oleh.nama])).toEqual([
      ["MULAI", "Uji PRODUKSI"],
      ["SELESAI_DIKERJAKAN", "Uji PRODUKSI"],
      ["PERLU_PERBAIKAN", "Uji DESAINER"],
      ["SELESAI_DIPERBAIKI", "Uji PRODUKSI"],
      ["LULUS_PERIKSA", "Uji PRODUKSI"],
      ["SERAHKAN", "Uji ADMIN"],
    ]);
    expect(await antrean()).toEqual([]);
    const { rows } = await sql<{ status: string; dikerjakan: boolean }>`
      SELECT status, dikerjakan_oleh IS NOT NULL AS dikerjakan FROM pesanan WHERE nomor = ${t.nomor}`.execute(db);
    expect(rows).toEqual([{ status: "SELESAI", dikerjakan: true }]);
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => a.tindakan)).toEqual([...Array<string>(5).fill("TAHAP_PESANAN_DIUBAH"), "PESANAN_DISERAHKAN"]);
  });

  it("versi lama ditolak; kirim ulang dengan kunci yang sama tidak mencatat dua kali", async () => {
    await jual([STEMPEL]);
    const p = (await antrean())[0];
    const kunci = randomUUID();
    const pertama = await tahap("PRODUKSI", p.nomor, { versi: 1, aksi: "MULAI", kunci });
    const ulang = await tahap("PRODUKSI", p.nomor, { versi: 1, aksi: "MULAI", kunci });
    expect([pertama.status, ulang.status]).toEqual([200, 200]);
    expect(skemaResponsTahapAntrean.parse(await ulang.json()).pesanan.versi).toBe(2);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM riwayat_tahap_pesanan`.execute(db);
    expect(rows[0].n).toBe("1");

    const lama = await galat(await tahap("DESAINER", p.nomor, { versi: 1, aksi: "MULAI" }));
    expect(lama).toMatchObject({ status: 409, kode: "PESANAN_SUDAH_BERUBAH" });
  });

  it("perbaikan wajib beralasan; aksi yang bukan milik tahapnya dan nomor asing ditolak", async () => {
    await jual([STEMPEL]);
    let p = (await antrean())[0];
    expect((await galat(await tahap("PRODUKSI", p.nomor, { versi: 1, aksi: "LULUS_PERIKSA" }))).kode).toBe("VALIDASI_GAGAL");
    p = await tahapSah("PRODUKSI", p, "MULAI");
    p = await tahapSah("PRODUKSI", p, "SELESAI_DIKERJAKAN");
    const tanpa = await galat(await tahap("PRODUKSI", p.nomor, { versi: p.versi, aksi: "PERLU_PERBAIKAN", alasan: null }));
    expect(tanpa).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect((await galat(await tahap("PRODUKSI", "PSN-2026-99999", { versi: 1, aksi: "MULAI" }))).kode).toBe("TIDAK_DITEMUKAN");
  });

  it("riwayat tahap tidak bisa diubah atau dihapus", async () => {
    await jual([STEMPEL]);
    await tahapSah("PRODUKSI", (await antrean())[0], "MULAI");
    await expect(sql`UPDATE riwayat_tahap_pesanan SET alasan = 'ubah'`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`DELETE FROM riwayat_tahap_pesanan`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`UPDATE pesanan SET perlu_dikerjakan = false`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
  });
});

describe("akses, privasi, dan pencarian", () => {
  it("staf toko termasuk Kepala Produksi boleh; Periklanan ditolak", async () => {
    await jual([STEMPEL]);
    for (const peran of ["OWNER", "MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"]) {
      expect((await getAntrean(minta(peran, "/kasir/antrean"))).status).toBe(200);
    }
    expect((await galat(await getAntrean(minta("PERIKLANAN", "/kasir/antrean")))).kode).toBe("AKSES_DITOLAK");
    const p = (await antrean())[0];
    expect((await galat(await tahap("PERIKLANAN", p.nomor, { versi: 1, aksi: "MULAI" }))).kode).toBe("AKSES_DITOLAK");
    expect((await tahapSah("KEPALA_PRODUKSI", p, "MULAI")).tahap).toBe("DIKERJAKAN");
  });

  it("nomor WhatsApp pelanggan hanya untuk peran yang berhak melihat pelanggan", async () => {
    const res = await postBuatPelanggan(
      minta("ADMIN", "/pelanggan", "POST", {
        kunciIdempotensi: randomUUID(),
        nama: "Andi Pratama",
        namaUsaha: null,
        whatsapp: "081277700011",
        jenis: "PERORANGAN",
        sumber: "DATANG_LANGSUNG",
        alamat: [],
        izin: { promosiWhatsapp: false, portofolio: false },
      }),
    );
    const { pelanggan } = (await res.json()) as { pelanggan: { id: string } };
    await jual([STEMPEL], "TUNAI", pelanggan.id);
    expect((await antrean("ADMIN"))[0].pelanggan).toEqual({ nama: "Andi Pratama", whatsapp: "6281277700011" });
    expect((await antrean("PRODUKSI"))[0].pelanggan).toEqual({ nama: "Andi Pratama", whatsapp: null });
  });

  it("angka = nomor ambil persis; teks = nomor pesanan atau nama; tanda khusus dicari apa adanya", async () => {
    for (let i = 0; i < 11; i += 1) await jual([STEMPEL]);
    expect((await antrean("PRODUKSI", "1")).map((p) => p.nomorAmbil)).toEqual(["1"]);
    expect((await antrean("PRODUKSI", "2")).map((p) => p.nomorAmbil)).toEqual(["2"]);
    expect((await antrean("PRODUKSI", "00010")).map((p) => p.nomorAmbil)).toEqual(["10"]);
    expect((await antrean("PRODUKSI", "-00011")).map((p) => p.nomorAmbil)).toEqual(["11"]);
    expect(await antrean("PRODUKSI", "%")).toEqual([]);
    expect(await antrean("PRODUKSI", "Budi")).toEqual([]);
    expect((await antrean("PRODUKSI")).length).toBe(11);
  });
});
