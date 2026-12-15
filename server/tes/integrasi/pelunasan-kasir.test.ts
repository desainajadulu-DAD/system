import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getLaporan } from "@/app/api/v1/kasir/laporan-harian/route";
import { POST as postBayar } from "@/app/api/v1/kasir/pelunasan/[id]/bayar/route";
import { GET as getTagihan } from "@/app/api/v1/kasir/pelunasan/[id]/route";
import { GET as getCari } from "@/app/api/v1/kasir/pelunasan/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsSesi } from "@/kontrak/kasir/kontrak";
import { skemaResponsLaporanHarian } from "@/kontrak/kasir-laporan/kontrak";
import {
  skemaResponsBayarPelunasan,
  skemaResponsCariPelunasan,
  skemaResponsTagihanPelunasan,
  type TagihanPelunasan,
} from "@/kontrak/kasir-pelunasan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatInvoice, terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { tanggalWib } from "@/umum/waktu";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  kosongkanDataPersetujuan,
  kosongkanRiwayatPengaturan,
  urutanAuditTerakhir,
} from "../bantuan";
import { buatPenawaranUji, TABEL_PESANAN_UJI } from "../bantuan-pesanan";

/**
 * TASK-118: pelunasan pesanan proyek di kasir (F-070, F-036; keputusan N39 dan N60). Kriteria: serah terima terkunci
 * sampai saldo nol; tunai masuk laci dan dialokasikan ke invoice; non-tunai menunggu verifikasi; kelebihan menjadi
 * saldo pelanggan. Angka uang dan rekening di sini data uji, bukan data asli.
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
const idAkun = new Map<string, string>();
const SALDO_AWAL = 100_000;

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000201", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 210;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`081200000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

let sesiId = "";

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await sql.raw(`TRUNCATE ${TABEL_PESANAN_UJI}, sesi_kasir, kunci_idempotensi, saldo_pelanggan`).execute(dbMigrasi);
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji pelunasan kasir",
  });
  const res = await postBuka(minta("ADMIN", "/kasir/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp: SALDO_AWAL }));
  sesiId = (await isiDari(res, skemaResponsSesi, 201)).sesi.id;
});

afterAll(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";
const pelaku = (peran: string) => ({ id: id(peran), peran });

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (x: string) => ({ params: Promise.resolve({ id: x }) });

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

async function isiDari<T>(res: Response, skema: { parse: (x: unknown) => T }, status = 200): Promise<T> {
  if (res.status !== status) throw new Error(`${String(res.status)} ${await res.text()}`);
  return skema.parse(await res.json());
}

interface PesananUji {
  pesananId: string;
  nomor: string;
  penawaranId: string;
  pelangganId: string;
  invoiceId: string[];
}

/** Pesanan dari penawaran (2 x Rp100.000 = Rp200.000, termin 50/50) dengan kedua invoice terbit. */
async function pesananUji(terbitkan = 2): Promise<PesananUji> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji pelunasan",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  const invoiceId: string[] = [];
  for (let urutan = 1; urutan <= terbitkan; urutan += 1) {
    const { invoice } = await buatInvoice(db, pelaku("OWNER"), p.penawaranId, {
      kunciIdempotensi: randomUUID(),
      terminUrutan: urutan,
      jatuhTempo: null,
      catatan: null,
    });
    await terbitkanInvoice(db, pelaku("OWNER"), invoice.id, { kunciIdempotensi: randomUUID(), versiData: invoice.versiData });
    invoiceId.push(invoice.id);
  }
  return { pesananId: pesanan.id, nomor: pesanan.nomor, penawaranId: p.penawaranId, pelangganId: p.pelangganId, invoiceId };
}

/** Pekerjaan lulus QC tapi belum lunas (status dari tindakan LULUS_QC; disiapkan langsung untuk uji). */
async function tungguPelunasan(pesananId: string): Promise<void> {
  await ubahLangsung(sql`UPDATE pekerjaan SET status = 'MENUNGGU_PELUNASAN' WHERE pesanan_id = ${pesananId}`);
  await ubahLangsung(sql`UPDATE pesanan SET status = 'MENUNGGU_PELUNASAN' WHERE id = ${pesananId}`);
}

/**
 * Ubah data uji melewati pemicu penjaga (mesin status, kunci salinan). Pemicu dimatikan di dalam satu transaksi
 * sehingga sesi lain tidak pernah melihat tabel tanpa penjaga.
 */
async function ubahLangsung(perintah: ReturnType<typeof sql<unknown>>): Promise<void> {
  await dbMigrasi.transaction().execute(async (trx) => {
    await sql`ALTER TABLE pekerjaan DISABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pesanan DISABLE TRIGGER USER`.execute(trx);
    await perintah.execute(trx);
    await sql`ALTER TABLE pekerjaan ENABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pesanan ENABLE TRIGGER USER`.execute(trx);
  });
}

async function tagihan(pesananId: string, peran = "ADMIN"): Promise<TagihanPelunasan> {
  return (await isiDari(await getTagihan(minta(peran, `/kasir/pelunasan/${pesananId}`), konteks(pesananId)), skemaResponsTagihanPelunasan)).tagihan;
}

const isiBayar = (ubah: Record<string, unknown> = {}) => ({
  kunciIdempotensi: randomUUID(),
  sesiId,
  metode: "TUNAI",
  nominalRp: 100_000,
  diterimaRp: 100_000,
  ...ubah,
});

const bayar = (pesananId: string, isi: Record<string, unknown>, peran = "ADMIN") =>
  postBayar(minta(peran, `/kasir/pelunasan/${pesananId}/bayar`, "POST", isi), konteks(pesananId));

async function bayarBerhasil(pesananId: string, ubah: Record<string, unknown> = {}) {
  return isiDari(await bayar(pesananId, isiBayar(ubah)), skemaResponsBayarPelunasan, 201);
}

const statusPesanan = async (pesananId: string) =>
  (await db.selectFrom("pesanan").select("status").where("id", "=", pesananId).executeTakeFirstOrThrow()).status;
const statusInvoice = async (invoiceId: string) =>
  (await db.selectFrom("invoice").select("status").where("id", "=", invoiceId).executeTakeFirstOrThrow()).status;

describe("cari dan tagihan", () => {
  it("mencari pesanan proyek dengan nomor atau nama pelanggan", async () => {
    const p = await pesananUji();
    const lewatNomor = await isiDari(await getCari(minta("ADMIN", `/kasir/pelunasan?q=${p.nomor.slice(-4)}`)), skemaResponsCariPelunasan);
    expect(lewatNomor.pesanan.map((x) => x.id)).toContain(p.pesananId);
    const { rows } = await sql<{ nama_pelanggan: string }>`SELECT nama_pelanggan FROM pesanan WHERE id = ${p.pesananId}`.execute(db);
    const nama = encodeURIComponent(rows[0].nama_pelanggan.slice(0, 4).toLowerCase());
    const lewatNama = await isiDari(await getCari(minta("ADMIN", `/kasir/pelunasan?q=${nama}`)), skemaResponsCariPelunasan);
    expect(lewatNama.pesanan.at(0)).toMatchObject({ id: p.pesananId, totalRp: 200_000, sisaRp: 200_000 });
    const tanpaHasil = await isiDari(await getCari(minta("ADMIN", "/kasir/pelunasan?q=%25%25")), skemaResponsCariPelunasan);
    expect(tanpaHasil.pesanan).toEqual([]);
  });

  it("kata cari terlalu pendek dan peran tanpa KSR KELOLA ditolak", async () => {
    await galat(await getCari(minta("ADMIN", "/kasir/pelunasan?q=4")), 400, "VALIDASI_GAGAL");
    await galat(await getCari(minta("MANAGER", "/kasir/pelunasan?q=PSN")), 403, "AKSES_DITOLAK");
    await galat(await getCari(minta("DESAINER", "/kasir/pelunasan?q=PSN")), 403, "AKSES_DITOLAK");
  });

  it("menampilkan invoice terbuka, sisa tagihan, dan serah terima terkunci", async () => {
    const p = await pesananUji();
    const t = await tagihan(p.pesananId);
    expect(t.invoice.map((i) => [i.jenis, i.sisaRp])).toEqual([
      ["DP", 100_000],
      ["PELUNASAN", 100_000],
    ]);
    expect(t.ringkasan).toEqual({ totalRp: 200_000, terverifikasiRp: 0, menungguRp: 0, sisaRp: 200_000, kelebihanRp: 0 });
    expect(t.bolehBayar).toBe(true);
    expect(t.serahTerima).toEqual({ boleh: false, alasan: "Serah terima terkunci sampai tagihan lunas. Sisa Rp 200.000." });
  });

  it("pesanan tanpa invoice terbit tidak bisa dibayar", async () => {
    const p = await pesananUji(0);
    const t = await tagihan(p.pesananId);
    expect(t.bolehBayar).toBe(false);
    expect(t.alasanTidakBolehBayar).toContain("Belum ada invoice terbit");
    await galat(await bayar(p.pesananId, isiBayar()), 409, "PESANAN_TIDAK_MENERIMA_PEMBAYARAN");
  });

  it("id tidak dikenal dan pesanan kasir menjawab 404", async () => {
    await galat(await getTagihan(minta("ADMIN", "/kasir/pelunasan/bukan-uuid"), konteks("bukan-uuid")), 404, "TIDAK_DITEMUKAN");
    const acak = randomUUID();
    await galat(await getTagihan(minta("ADMIN", `/kasir/pelunasan/${acak}`), konteks(acak)), 404, "TIDAK_DITEMUKAN");
  });
});

describe("bayar di kasir", () => {
  it("tunai sebagian masuk laci, dialokasikan ke DP, dan tercatat di audit; kunci sama hanya sekali", async () => {
    const p = await pesananUji();
    const penanda = await urutanAuditTerakhir(db);
    const isi = isiBayar({ nominalRp: 100_000, diterimaRp: 150_000 });
    const hasil = await isiDari(await bayar(p.pesananId, isi), skemaResponsBayarPelunasan, 201);
    expect(hasil.pembayaran).toMatchObject({ metode: "TUNAI", nominalRp: 100_000, kembalianRp: 50_000, kelebihanRp: 0 });
    expect(hasil.tagihan.ringkasan).toMatchObject({ menungguRp: 100_000, sisaRp: 100_000 });
    expect(hasil.tagihan.invoice.map((i) => i.jenis)).toEqual(["PELUNASAN"]);
    expect(hasil.tagihan.serahTerima.alasan).toBe("Serah terima terkunci sampai tagihan lunas. Sisa Rp 100.000.");

    const ulang = await isiDari(await bayar(p.pesananId, isi), skemaResponsBayarPelunasan, 201);
    expect(ulang.pembayaran.id).toBe(hasil.pembayaran.id);
    const { rows } = await sql<{ sesi_kasir_id: string; status: string; n: string }>`
      SELECT sesi_kasir_id, status, count(*) OVER () AS n FROM pembayaran WHERE pesanan_id = ${p.pesananId}`.execute(db);
    expect(rows).toEqual([{ sesi_kasir_id: sesiId, status: "MENUNGGU_VERIFIKASI", n: "1" }]);
    const { rows: alokasi } = await sql<{ invoice_id: string; nominal_rp: string }>`
      SELECT invoice_id, nominal_rp FROM alokasi_pembayaran WHERE pembayaran_id = ${hasil.pembayaran.id}`.execute(db);
    expect(alokasi).toEqual([{ invoice_id: p.invoiceId[0], nominal_rp: "100000" }]);
    const audit = (await bacaAuditSetelah(db, penanda)).filter((a) => a.tindakan === "PEMBAYARAN_KASIR_PESANAN");
    expect(audit).toHaveLength(1);
    expect(audit[0].dataSesudah).toMatchObject({ metode: "TUNAI", nominalRp: 100_000, kembalianRp: 50_000 });
  });

  it("tunai yang melunasi memindahkan pesanan ke siap diserahkan, serah terima tetap terkunci sampai modulnya ada", async () => {
    const p = await pesananUji();
    await tungguPelunasan(p.pesananId);
    const hasil = await bayarBerhasil(p.pesananId, { nominalRp: 200_000, diterimaRp: 200_000 });
    expect(await statusPesanan(p.pesananId)).toBe("SIAP_DISERAHKAN");
    expect(hasil.tagihan.pesanan.status).toBe("SIAP_DISERAHKAN");
    expect(hasil.tagihan.ringkasan.sisaRp).toBe(0);
    expect(hasil.tagihan.serahTerima).toEqual({ boleh: false, alasan: "Pencatatan serah terima belum tersedia di aplikasi." });
    const { rows } = await sql<{ tindakan: string; ke_status: string }>`
      SELECT tindakan, ke_status FROM riwayat_status_pesanan WHERE pesanan_id = ${p.pesananId} AND tindakan = 'LUNAS_DI_KASIR'`.execute(db);
    expect(rows).toEqual([{ tindakan: "LUNAS_DI_KASIR", ke_status: "SIAP_DISERAHKAN" }]);
    const pesan = await galat(await bayar(p.pesananId, isiBayar()), 409, "PESANAN_TIDAK_MENERIMA_PEMBAYARAN");
    expect(pesan).toBe("Semua sisa tagihan sudah tercatat dan menunggu verifikasi.");
  });

  it("QRIS menunggu verifikasi mutasi dan tidak membuka serah terima", async () => {
    const p = await pesananUji();
    await tungguPelunasan(p.pesananId);
    const hasil = await bayarBerhasil(p.pesananId, { metode: "QRIS", nominalRp: 200_000, diterimaRp: null });
    expect(hasil.pembayaran).toMatchObject({ metode: "QRIS", diterimaRp: null, kembalianRp: null });
    expect(await statusPesanan(p.pesananId)).toBe("MENUNGGU_PELUNASAN");
    expect(hasil.tagihan.serahTerima.alasan).toBe("Menunggu verifikasi mutasi QRIS atau transfer Rp 200.000.");
  });

  it("tunai belum lunas tidak memindahkan status pesanan", async () => {
    const p = await pesananUji();
    await tungguPelunasan(p.pesananId);
    await bayarBerhasil(p.pesananId, { nominalRp: 150_000, diterimaRp: 150_000 });
    expect(await statusPesanan(p.pesananId)).toBe("MENUNGGU_PELUNASAN");
  });

  it("kelebihan bayar hanya untuk pelanggan terdaftar dan menjadi saldo setelah tutup kasir diverifikasi", async () => {
    const p = await pesananUji();
    const hasil = await bayarBerhasil(p.pesananId, { nominalRp: 250_000, diterimaRp: 250_000 });
    expect(hasil.pembayaran.kelebihanRp).toBe(50_000);
    expect(hasil.tagihan.ringkasan).toMatchObject({ menungguRp: 250_000, sisaRp: 0, kelebihanRp: 50_000 });

    // Laporan dan tutup kasir menghitung tunai pelunasan sebagai uang laci.
    const uangFisikRp = SALDO_AWAL + 250_000;
    const tutup = await postTutup(
      minta("ADMIN", `/kasir/sesi/${sesiId}/tutup`, "POST", {
        kunciIdempotensi: randomUUID(),
        rincianPecahan: [{ pecahanRp: 1_000, jumlah: uangFisikRp / 1_000 }],
        uangFisikRp,
        alasanSelisih: null,
      }),
      konteks(sesiId),
    );
    expect((await isiDari(tutup, skemaResponsSesi)).sesi.penutupan?.selisihRp).toBe(0);
    const { laporan } = await isiDari(await getLaporan(minta("OWNER", `/kasir/laporan-harian?tanggal=${tanggalWib(new Date())}`)), skemaResponsLaporanHarian);
    const sesi = laporan.sesi.find((s) => s.id === sesiId);
    expect(sesi?.perMetode.find((m) => m.metode === "TUNAI")?.totalRp).toBe(250_000);
    expect(sesi?.seharusnyaDiLaciRp).toBe(uangFisikRp);

    await isiDari(await postVerifikasi(minta("MANAGER", `/kasir/sesi/${sesiId}/verifikasi`, "POST", { catatan: null }), konteks(sesiId)), skemaResponsSesi);
    expect(await statusInvoice(p.invoiceId[0])).toBe("LUNAS");
    expect(await statusInvoice(p.invoiceId[1])).toBe("LUNAS");
    const { rows } = await sql<{ saldo_rp: string }>`SELECT saldo_rp FROM saldo_pelanggan WHERE pelanggan_id = ${p.pelangganId}`.execute(db);
    expect(rows).toEqual([{ saldo_rp: "50000" }]);
  });

  it("kelebihan untuk pesanan tanpa pelanggan terdaftar ditolak", async () => {
    const p = await pesananUji();
    await ubahLangsung(sql`UPDATE pesanan SET pelanggan_id = NULL, nama_pelanggan = NULL, whatsapp_pelanggan = NULL WHERE id = ${p.pesananId}`);
    const t = await tagihan(p.pesananId);
    expect(t.bolehKelebihan).toBe(false);
    const pesan = await galat(await bayar(p.pesananId, isiBayar({ nominalRp: 250_000, diterimaRp: 250_000 })), 400, "VALIDASI_GAGAL");
    expect(pesan).toContain("pelanggan terdaftar");
  });

  it("sesi milik orang lain, sesi tidak ada, dan sesi ditutup ditolak", async () => {
    const p = await pesananUji();
    await galat(await bayar(p.pesananId, isiBayar(), "OWNER"), 403, "AKSES_DITOLAK");
    await galat(await bayar(p.pesananId, isiBayar({ sesiId: randomUUID() })), 409, "KASIR_BELUM_DIBUKA");
    await postTutup(
      minta("ADMIN", `/kasir/sesi/${sesiId}/tutup`, "POST", {
        kunciIdempotensi: randomUUID(),
        rincianPecahan: [{ pecahanRp: 1_000, jumlah: SALDO_AWAL / 1_000 }],
        uangFisikRp: SALDO_AWAL,
        alasanSelisih: null,
      }),
      konteks(sesiId),
    );
    await galat(await bayar(p.pesananId, isiBayar()), 409, "SESI_KASIR_SUDAH_DITUTUP");
  });

  it("tunai tanpa uang diterima ditolak sebelum menyentuh basis data", async () => {
    const p = await pesananUji();
    await galat(await bayar(p.pesananId, isiBayar({ diterimaRp: null })), 400, "VALIDASI_GAGAL");
    await galat(await bayar(p.pesananId, isiBayar({ diterimaRp: 1_000 })), 400, "VALIDASI_GAGAL");
  });

  it("dua pembayaran bersamaan tidak menembus total invoice", async () => {
    const p = await pesananUji();
    const hasil = await Promise.all([
      bayar(p.pesananId, isiBayar({ nominalRp: 200_000, diterimaRp: 200_000 })),
      bayar(p.pesananId, isiBayar({ nominalRp: 200_000, diterimaRp: 200_000 })),
    ]);
    expect(hasil.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
