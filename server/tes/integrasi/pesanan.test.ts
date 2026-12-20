import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { GET as getDaftar } from "@/app/api/v1/pesanan/route";
import { GET as getDetail } from "@/app/api/v1/pesanan/[id]/route";
import { PUT as putCatatan } from "@/app/api/v1/pesanan/[id]/catatan/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsDaftarPesanan, skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { detailSpk } from "@/modul/produksi/baca";
import { perbaruiTahapSpk } from "@/modul/produksi/simpan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { setujuiDesainUji } from "../bantuan-desain";
import { putuskanQcUji } from "../bantuan-qc";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";

/**
 * TASK-034: pesanan dua jalur dan mesin status lewat API (F-034; PSN-01 sampai PSN-05, PSN-09; R06).
 * Setiap respons diperiksa dengan skema kontrak `pesanan` (KB-K). Angka uang di sini angka uji, bukan harga DAD.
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

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 80;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await sql`TRUNCATE kunci_idempotensi`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";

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

const CETAK: BarisUji = { jalur: "CETAK", deskripsi: "Spanduk flexi 280 g", jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000, spesifikasi: "Mata ayam 4 sudut", ukuran: { lebarCm: 300, tinggiCm: 100 } };
const PROYEK: BarisUji = { jalur: "PROYEK", deskripsi: "Neon box akrilik", jumlah: 1, satuan: "unit", hargaSatuanRp: 2_000_000 };

async function buat(baris: readonly BarisUji[], ubah: { biayaRp?: number; diskonRp?: number; tenggat?: string | null; peran?: string } = {}): Promise<DetailPesanan> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris, biayaRp: ubah.biayaRp, diskonRp: ubah.diskonRp });
  const res = await postBuat(
    minta(ubah.peran ?? "ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", {
      kunciIdempotensi: randomUUID(),
      judul: "Pesanan uji",
      tenggat: ubah.tenggat ?? null,
      penanggungJawabId: null,
      catatan: null,
    }),
    konteks(pw.penawaranId),
  );
  expect(res.status).toBe(201);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

async function detail(peran: string, pesananId: string): Promise<DetailPesanan> {
  const res = await getDetail(minta(peran, `/pesanan/${pesananId}`), konteks(pesananId));
  expect(res.status).toBe(200);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

async function tindakan(
  peran: string,
  p: DetailPesanan,
  kode: KodeTindakanPesanan,
  ubah: { pekerjaanId?: string | null; alasan?: string | null; versiData?: number; kunci?: string } = {},
): Promise<Response> {
  return postTindakan(
    minta(peran, `/pesanan/${p.id}/tindakan`, "POST", {
      kunciIdempotensi: ubah.kunci ?? randomUUID(),
      versiData: ubah.versiData ?? p.versiData,
      kode,
      pekerjaanId: ubah.pekerjaanId ?? null,
      alasan: ubah.alasan ?? null,
    }),
    konteks(p.id),
  );
}

async function berhasil(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan, ubah: Parameters<typeof tindakan>[3] = {}): Promise<DetailPesanan> {
  const res = await tindakan(peran, p, kode, ubah);
  if (res.status !== 200) throw new Error(`${kode}: ${String(res.status)} ${await res.text()}`);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

/** Hasil QC lewat modul QC (TASK-053); mengembalikan detail pesanan terbaru dari sudut pandang pemeriksa. */
async function qc(peran: string, p: DetailPesanan, hasil: "LULUS" | "PERBAIKAN", alasan?: string): Promise<DetailPesanan> {
  await putuskanQcUji(db, p.id, { id: id(peran), peran }, hasil, { alasan });
  return detail(peran, p.id);
}

/** Produksi selesai lewat SPK (TASK-052): semua tahap dimulai lalu diselesaikan berurutan. */
async function selesaiProduksi(peran: string, p: DetailPesanan, pekerjaanId: string | null = null): Promise<DetailPesanan> {
  let q = db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id);
  if (pekerjaanId !== null) q = q.where("pekerjaan_id", "=", pekerjaanId);
  const { id: spkId } = await q.executeTakeFirstOrThrow();
  const pelaku = { id: id(peran), peran };
  let s = (await detailSpk(db, pelaku, spkId)).spk;
  while (s.tahapAktif !== null) {
    const aktif = s.tahap[s.tahapSelesai];
    const aksi = aktif.status === "BELUM" ? "MULAI" : "SELESAI";
    s = (await perbaruiTahapSpk(db, pelaku, spkId, { kunciIdempotensi: randomUUID(), versiData: s.versiData, tahapId: aktif.id, aksi })).spk;
  }
  return detail(peran, p.id);
}

/** DP terverifikasi: dicatat Admin, diverifikasi Manager (pencatat bukan pemverifikasi). */
async function bayar(p: DetailPesanan, nominalRp: number, status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" = "TERVERIFIKASI"): Promise<string> {
  return catatPembayaranUji(db, p.id, nominalRp, status, id("ADMIN"), id("MANAGER"));
}

describe("buat pesanan dari penawaran (PSN-01)", () => {
  it("menyalin baris, biaya, diskon, dan syarat DP dari versi yang disetujui; pesanan gabungan dipecah per jalur", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const p = await buat([PROYEK, CETAK], { biayaRp: 250_000, diskonRp: 50_000 });
    expect(p).toMatchObject({ status: "MENUNGGU_DP", jalur: "GABUNGAN", asal: "PENAWARAN", versiData: 1, demo: false, terlambat: false });
    expect(p.nomor).toMatch(/^PSN-\d{4}-\d{5}$/);
    expect(p.pekerjaan.map((k) => [k.jalur, k.status])).toEqual([
      ["CETAK", "MENUNGGU_DP"],
      ["PROYEK", "MENUNGGU_DP"],
    ]);
    expect(p.pekerjaan[0].item[0]).toMatchObject({ nama: "Spanduk flexi 280 g", spesifikasi: "300 × 100 cm, Mata ayam 4 sudut", jumlah: "2 lembar", subtotalRp: 300_000 });
    expect(p.pembayaran).toMatchObject({ totalRp: 2_500_000, biayaTambahanRp: 250_000, diskonRp: 50_000, dpSyaratRp: 1_250_000, sisaRp: 2_500_000, dpTerverifikasi: false });
    expect(p.penanggungJawab?.id).toBe(id("ADMIN"));
    expect(p.riwayat).toHaveLength(1);
    expect(p.riwayat[0].catatan).toMatch(/^Dibuat dari penawaran PNW-2026-\d{4} versi 1\.$/);
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => a.tindakan)).toContain("PESANAN_DIBUAT");
  });

  it("menolak penawaran yang belum disetujui, pesanan ganda, peran tanpa hak, dan penawaran tak dikenal", async () => {
    const terkirim = await buatPenawaranUji(db, id("ADMIN"), { baris: [CETAK], status: "TERKIRIM" });
    const isi = () => ({ kunciIdempotensi: randomUUID(), judul: "Uji", tenggat: null, penanggungJawabId: null, catatan: null });
    await galat(await postBuat(minta("ADMIN", "/", "POST", isi()), konteks(terkirim.penawaranId)), 409, "PENAWARAN_BELUM_DISETUJUI");

    const pw = await buatPenawaranUji(db, id("ADMIN"), { baris: [CETAK] });
    const kunci = isi();
    const pertama = await postBuat(minta("ADMIN", "/", "POST", kunci), konteks(pw.penawaranId));
    expect(pertama.status).toBe(201);
    const ulang = await postBuat(minta("ADMIN", "/", "POST", kunci), konteks(pw.penawaranId));
    expect(ulang.status).toBe(201);
    const idUlang = skemaResponsPesanan.parse(await ulang.json()).pesanan.id;
    expect(idUlang).toBe(skemaResponsPesanan.parse(await pertama.json()).pesanan.id);
    expect(await galat(await postBuat(minta("ADMIN", "/", "POST", isi()), konteks(pw.penawaranId)), 409, "PESANAN_SUDAH_ADA")).toMatch(/PSN-/);

    const lain = await buatPenawaranUji(db, id("ADMIN"), { baris: [CETAK] });
    await galat(await postBuat(minta("DESAINER", "/", "POST", isi()), konteks(lain.penawaranId)), 403, "AKSES_DITOLAK");
    await galat(await postBuat(minta("ADMIN", "/", "POST", isi()), konteks(randomUUID())), 404, "TIDAK_DITEMUKAN");
    await galat(
      await postBuat(minta("ADMIN", "/", "POST", { ...isi(), penanggungJawabId: randomUUID() }), konteks(lain.penawaranId)),
      400,
      "VALIDASI_GAGAL",
    );
  });
});

describe("syarat DP sebelum desain atau produksi (PSN-04, R06)", () => {
  it("menolak masuk desain atau produksi sebelum DP terverifikasi; bukti yang menunggu verifikasi tidak dihitung", async () => {
    let p = await buat([CETAK]);
    expect(p.tindakan.find((t) => t.kode === "MULAI_DESAIN")).toMatchObject({ boleh: false, pekerjaanId: null });
    await galat(await tindakan("ADMIN", p, "MULAI_DESAIN"), 409, "DP_BELUM_TERVERIFIKASI");
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI"), 409, "DP_BELUM_TERVERIFIKASI");

    await bayar(p, 150_000, "MENUNGGU_VERIFIKASI");
    await galat(await tindakan("ADMIN", p, "MULAI_DESAIN"), 409, "DP_BELUM_TERVERIFIKASI");
    await bayar(p, 149_999);
    await galat(await tindakan("ADMIN", p, "MULAI_DESAIN"), 409, "DP_BELUM_TERVERIFIKASI");

    await bayar(p, 1);
    p = await detail("ADMIN", p.id);
    expect(p.pembayaran).toMatchObject({ terverifikasiRp: 150_000, menungguVerifikasiRp: 150_000, dpTerverifikasi: true });
    p = await berhasil("ADMIN", p, "MULAI_DESAIN");
    expect(p.status).toBe("PROSES_DESAIN");
  });

  it("DP yang dibalik tidak lagi dihitung terverifikasi", async () => {
    const p = await buat([CETAK]);
    const asal = await bayar(p, 150_000);
    await sql`
      INSERT INTO pembayaran (pesanan_id, jenis, merujuk_id, metode, nominal_rp, status, dicatat_oleh, dicatat_pada, diverifikasi_oleh, diverifikasi_pada)
      VALUES (${p.id}, 'DIBALIK', ${asal}, 'TRANSFER', 150000, 'TERVERIFIKASI', ${id("ADMIN")}, now(), ${id("MANAGER")}, now())`.execute(db);
    expect((await detail("ADMIN", p.id)).pembayaran).toMatchObject({ terverifikasiRp: 0, dpTerverifikasi: false, riwayat: [] });
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI"), 409, "DP_BELUM_TERVERIFIKASI");
  });
});

describe("transisi sah (PSN-02, PRD 5.2)", () => {
  it("jalur desain lengkap: desain, draf, revisi, produksi, QC, perbaikan, lulus dengan sisa tagihan", async () => {
    let p = await buat([CETAK]);
    await bayar(p, 150_000);
    p = await berhasil("ADMIN", p, "MULAI_DESAIN");
    // Draf dikirim dan diputuskan pelanggan lewat modul desain (N71); tombol pesanan ditahan.
    await galat(await tindakan("DESAINER", p, "KIRIM_DRAF_DESAIN"), 409, "TRANSISI_TIDAK_SAH");
    await setujuiDesainUji(db, p.id, { id: id("DESAINER"), peran: "DESAINER" }, { revisiDulu: "Warna logo kurang terang" });
    p = await detail("ADMIN", p.id);
    expect(p.status).toBe("MENUNGGU_PERSETUJUAN_DESAIN");
    p = await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    expect(p.status).toBe("PRODUKSI");
    p = await selesaiProduksi("DESAINER", p);
    expect(p.status).toBe("QC");
    // Hasil QC disimpan dari modul QC (TASK-053, N72); tombol pesanan ditahan.
    await galat(await tindakan("ADMIN", p, "PERLU_PERBAIKAN", { alasan: "Mata ayam kurang satu" }), 409, "TRANSISI_TIDAK_SAH");
    p = await qc("ADMIN", p, "PERBAIKAN", "Mata ayam kurang satu");
    expect(p.status).toBe("PERBAIKAN");
    p = await berhasil("DESAINER", p, "SELESAI_PERBAIKAN");
    expect(p.status).toBe("QC");
    await galat(await tindakan("ADMIN", p, "LULUS_QC"), 409, "TRANSISI_TIDAK_SAH");
    p = await qc("ADMIN", p, "LULUS");
    expect(p.status).toBe("MENUNGGU_PELUNASAN");
    expect(p.versiData).toBe(10);
    expect(p.riwayat.map((r) => r.status)).toEqual([
      "MENUNGGU_DP",
      "PROSES_DESAIN",
      "MENUNGGU_PERSETUJUAN_DESAIN",
      "PROSES_DESAIN",
      "MENUNGGU_PERSETUJUAN_DESAIN",
      "PRODUKSI",
      "QC",
      "PERBAIKAN",
      "QC",
      "MENUNGGU_PELUNASAN",
    ]);
    expect(p.riwayat.find((r) => r.status === "PERBAIKAN")?.catatan).toBe("Mata ayam kurang satu");
    expect(p.riwayat.every((r) => r.jalur === null)).toBe(true);
  });

  it("langsung produksi dari file final, lalu lulus QC tanpa sisa menjadi siap diserahkan", async () => {
    let p = await buat([CETAK]);
    await bayar(p, 300_000);
    p = await berhasil("KEPALA_PRODUKSI", p, "MULAI_PRODUKSI");
    expect(p.status).toBe("PRODUKSI");
    p = await selesaiProduksi("ADMIN", p);
    await qc("ADMIN", p, "LULUS");
    p = await detail("KEPALA_PRODUKSI", p.id);
    expect(p.status).toBe("SIAP_DISERAHKAN");
    expect(p.tindakan.map((t) => [t.kode, t.boleh])).toEqual([]);
    const admin = await detail("ADMIN", p.id);
    expect(admin.tindakan).toEqual([expect.objectContaining({ kode: "TUTUP_PESANAN", boleh: false })]);
  });

  it("menolak contoh transisi tidak sah", async () => {
    let p = await buat([CETAK]);
    await bayar(p, 150_000);
    await galat(await tindakan("ADMIN", p, "LULUS_QC"), 409, "TRANSISI_TIDAK_SAH");
    await galat(await tindakan("ADMIN", p, "SELESAI_PRODUKSI"), 409, "TRANSISI_TIDAK_SAH");
    await galat(await tindakan("ADMIN", p, "TUTUP_PESANAN"), 409, "TRANSISI_TIDAK_SAH");
    p = await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    await galat(await tindakan("DESAINER", p, "KIRIM_DRAF_DESAIN"), 409, "TRANSISI_TIDAK_SAH");
    await galat(await tindakan("ADMIN", p, "MULAI_DESAIN"), 409, "TRANSISI_TIDAK_SAH");
    expect(await galat(await tindakan("ADMIN", p, "AJUKAN_PEMBATALAN", { alasan: "Pelanggan batal" }), 409, "TRANSISI_TIDAK_SAH")).toMatch(
      /formulir pembatalan/,
    );
    expect((await detail("ADMIN", p.id)).status).toBe("PRODUKSI");
  });
});

describe("pesanan gabungan (PSN-03)", () => {
  it("status pesanan mengikuti pekerjaan yang paling belum maju; tindakan wajib memilih pekerjaan", async () => {
    let p = await buat([CETAK, PROYEK]);
    await bayar(p, 1_150_000);
    const cetak = p.pekerjaan.find((k) => k.jalur === "CETAK")?.id ?? "";
    const proyek = p.pekerjaan.find((k) => k.jalur === "PROYEK")?.id ?? "";
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI"), 409, "TRANSISI_TIDAK_SAH");
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI", { pekerjaanId: randomUUID() }), 400, "VALIDASI_GAGAL");
    p = await berhasil("ADMIN", p, "MULAI_PRODUKSI", { pekerjaanId: cetak });
    expect(p.status).toBe("MENUNGGU_DP");
    p = await berhasil("KEPALA_PRODUKSI", p, "MULAI_PRODUKSI", { pekerjaanId: proyek });
    expect(p.status).toBe("PRODUKSI");
    p = await selesaiProduksi("DESAINER", p, cetak);
    expect(p.status).toBe("PRODUKSI");
    expect(p.pekerjaan.map((k) => k.status)).toEqual(["QC", "PRODUKSI"]);
    // Respons memakai sudut pandang pelaku (Desainer tanpa hak QC); tindakan QC dilihat dari Admin.
    expect(p.tindakan.some((t) => t.kode === "LULUS_QC")).toBe(false);
    expect((await detail("ADMIN", p.id)).tindakan.find((t) => t.kode === "LULUS_QC")).toMatchObject({ pekerjaanId: cetak, label: "Lulus QC · Cetak" });
    p = await selesaiProduksi("KEPALA_PRODUKSI", p, proyek);
    expect(p.status).toBe("QC");
    const jalurRiwayat = p.riwayat.map((r) => [r.status, r.jalur]);
    expect(jalurRiwayat).toContainEqual(["PRODUKSI", "CETAK"]);
    expect(jalurRiwayat).toContainEqual(["PRODUKSI", null]);
    expect(jalurRiwayat).toContainEqual(["QC", null]);
  });
});

describe("hak akses per peran", () => {
  it("tindakan hanya untuk peran dengan hak modulnya; uang disembunyikan dari peran tanpa BYR", async () => {
    let p = await buat([CETAK]);
    await bayar(p, 300_000);
    p = await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    p = await selesaiProduksi("ADMIN", p);
    await galat(await tindakan("DESAINER", p, "LULUS_QC"), 403, "AKSES_DITOLAK");
    await galat(await tindakan("MANAGER", p, "LULUS_QC"), 403, "AKSES_DITOLAK");

    const desainer = await detail("DESAINER", p.id);
    expect(desainer.pembayaran).toBeNull();
    expect(desainer.pekerjaan[0].item.every((i) => i.subtotalRp === null)).toBe(true);
    expect(desainer.tindakan).toEqual([]);
    expect(desainer.bolehUbahCatatan).toBe(false);
    expect((await detail("MANAGER", p.id)).pembayaran).not.toBeNull();

    await galat(await getDetail(minta("PRODUKSI", `/pesanan/${p.id}`), konteks(p.id)), 403, "AKSES_DITOLAK");
    await galat(await getDaftar(minta("PRODUKSI", "/pesanan")), 403, "AKSES_DITOLAK");
    await galat(await getDetail(minta("ADMIN", "/pesanan/bukan-id"), konteks("bukan-id")), 404, "TIDAK_DITEMUKAN");
  });
});

describe("penguncian optimis, idempotensi, dan audit", () => {
  it("versi lama ditolak; ketukan ganda dengan kunci sama tidak menjalankan dua kali; jejak audit tercatat", async () => {
    let p = await buat([CETAK]);
    await bayar(p, 150_000);
    const kunci = randomUUID();
    const penanda = await urutanAuditTerakhir(db);
    const a = await berhasil("ADMIN", p, "MULAI_DESAIN", { kunci });
    const b = await berhasil("ADMIN", p, "MULAI_DESAIN", { kunci });
    expect(b).toEqual(a);
    expect(a.versiData).toBe(2);
    await galat(await tindakan("ADMIN", p, "MULAI_DESAIN", { kunci, alasan: "isi berbeda" }), 400, "VALIDASI_GAGAL");
    await galat(await tindakan("DESAINER", p, "MULAI_PRODUKSI"), 409, "PESANAN_SUDAH_DIUBAH");
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.filter((x) => x.tindakan === "PESANAN_TINDAKAN")).toHaveLength(1);
    expect(audit[0]).toMatchObject({ jenisObjek: "PESANAN", objekId: p.id, pelakuId: id("ADMIN") });
    p = a;
    expect(p.riwayat).toHaveLength(2);
  });

  it("catatan internal hanya untuk PSN KELOLA, dengan versi dan audit", async () => {
    const p = await buat([CETAK]);
    const isi = (ubah: object = {}) => ({ kunciIdempotensi: randomUUID(), versiData: p.versiData, catatan: "Ambil sore hari", ...ubah });
    await galat(await putCatatan(minta("DESAINER", "/", "PUT", isi()), konteks(p.id)), 403, "AKSES_DITOLAK");
    const res = await putCatatan(minta("ADMIN", "/", "PUT", isi()), konteks(p.id));
    expect(res.status).toBe(200);
    const baru = skemaResponsPesanan.parse(await res.json()).pesanan;
    expect(baru).toMatchObject({ catatan: "Ambil sore hari", versiData: 2 });
    await galat(await putCatatan(minta("ADMIN", "/", "PUT", isi()), konteks(p.id)), 409, "PESANAN_SUDAH_DIUBAH");
    const hapus = await putCatatan(minta("ADMIN", "/", "PUT", isi({ versiData: 2, catatan: "" })), konteks(p.id));
    expect(skemaResponsPesanan.parse(await hapus.json()).pesanan.catatan).toBeNull();
  });
});

describe("daftar pesanan (PSN-05, PSN-09)", () => {
  async function daftar(peran: string, kueri = "") {
    const res = await getDaftar(minta(peran, `/pesanan${kueri}`));
    expect(res.status).toBe(200);
    return skemaResponsDaftarPesanan.parse(await res.json());
  }

  it("menyaring status, jalur, terlambat, tenggat, penanggung jawab, dan kata cari", async () => {
    await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, riwayat_status_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, pekerjaan, pesanan CASCADE`.execute(dbMigrasi);
    const lewat = await buat([CETAK], { tenggat: "2020-01-01" });
    const gabungan = await buat([CETAK, PROYEK], { tenggat: "2099-01-01" });
    const proyek = await buat([PROYEK], { peran: "OWNER" });
    await bayar(proyek, 1_000_000);
    await berhasil("OWNER", proyek, "MULAI_PRODUKSI");

    const semua = await daftar("ADMIN");
    expect(semua.pesanan).toHaveLength(3);
    expect(semua.pesanan[0].id).toBe(proyek.id);
    expect(semua.pesanan.find((x) => x.id === lewat.id)).toMatchObject({ terlambat: true, tenggat: "2020-01-01" });
    expect(semua.pilihanPenanggungJawab.map((x) => x.peran)).toEqual(expect.arrayContaining(["ADMIN", "DESAINER", "KEPALA_PRODUKSI"]));
    expect(semua.pilihanPenanggungJawab.map((x) => x.peran)).not.toContain("PERIKLANAN");

    expect((await daftar("ADMIN", "?terlambat=ya")).pesanan.map((x) => x.id)).toEqual([lewat.id]);
    expect((await daftar("ADMIN", "?status=PRODUKSI")).pesanan.map((x) => x.id)).toEqual([proyek.id]);
    expect((await daftar("ADMIN", "?jalur=PROYEK")).pesanan.map((x) => x.id).sort()).toEqual([gabungan.id, proyek.id].sort());
    expect((await daftar("ADMIN", "?jalur=GABUNGAN")).pesanan.map((x) => x.id)).toEqual([gabungan.id]);
    expect((await daftar("ADMIN", "?penanggungJawab=SAYA")).pesanan.map((x) => x.id).sort()).toEqual([lewat.id, gabungan.id].sort());
    expect((await daftar("ADMIN", `?penanggungJawab=${id("OWNER")}`)).pesanan.map((x) => x.id)).toEqual([proyek.id]);
    expect((await daftar("ADMIN", `?cari=${encodeURIComponent(lewat.nomor)}`)).pesanan.map((x) => x.id)).toEqual([lewat.id]);
    expect((await daftar("ADMIN", "?cari=%25")).pesanan).toEqual([]);
    expect((await daftar("ADMIN", "?tenggat=TUJUH_HARI")).pesanan).toEqual([]);
    const desainer = await daftar("DESAINER");
    expect(desainer.pesanan.every((x) => x.pembayaran === null)).toBe(true);
    await galat(await getDaftar(minta("ADMIN", "/pesanan?urut=nama")), 400, "VALIDASI_GAGAL");
    await galat(await getDaftar(minta("ADMIN", "/pesanan?kursor=rusak")), 400, "VALIDASI_GAGAL");
  });

  it("halaman berikutnya lewat kursor tanpa baris ganda atau terlewat", async () => {
    await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, riwayat_status_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, pekerjaan, pesanan CASCADE`.execute(dbMigrasi);
    const dibuat = new Set<string>();
    for (let i = 0; i < 32; i += 1) dibuat.add((await buat([CETAK])).id);
    const satu = await daftar("ADMIN");
    expect(satu.pesanan).toHaveLength(30);
    expect(satu.kursorBerikutnya).not.toBeNull();
    const dua = await daftar("ADMIN", `?kursor=${satu.kursorBerikutnya ?? ""}`);
    expect(dua.pesanan).toHaveLength(2);
    expect(dua.kursorBerikutnya).toBeNull();
    expect(new Set([...satu.pesanan, ...dua.pesanan].map((x) => x.id))).toEqual(dibuat);
  });
});
