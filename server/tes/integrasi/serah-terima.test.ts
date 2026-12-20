import { bacaRilis } from "@/modul/master/rilis";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { GET as getAntrean } from "@/app/api/v1/serah-terima/route";
import { GET as getDetail } from "@/app/api/v1/serah-terima/[id]/route";
import { POST as postFoto } from "@/app/api/v1/serah-terima/[id]/foto/route";
import { GET as getFoto } from "@/app/api/v1/serah-terima/[id]/foto/[fotoId]/route";
import { POST as postSerahkan } from "@/app/api/v1/serah-terima/[id]/serahkan/route";
import { GET as getTandaTangan } from "@/app/api/v1/serah-terima/[id]/tanda-tangan/[penyerahanId]/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { skemaResponsAntreanSerahTerima, skemaResponsSerahTerima, type DetailSerahTerima } from "@/kontrak/serah-terima/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { verifikasiPembayaran } from "@/modul/keuangan/pembayaran/verifikasi";
import { susunStatusPublik } from "@/modul/status-pesanan/layanan";
import { detailSpk } from "@/modul/produksi/baca";
import { perbaruiTahapSpk } from "@/modul/produksi/simpan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";
import { fotoUji, putuskanQcUji } from "../bantuan-qc";

/**
 * TASK-054: serah terima, pengiriman, dan instalasi lewat API (F-054; SRT-01 sampai SRT-05; U07; keputusan N66, N74).
 * Setiap respons diperiksa dengan skema kontrak `serah-terima` (KB-K). Angka uang dan teks garansi di sini angka dan
 * teks uji, bukan harga atau ketentuan DAD.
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
let folder = "";

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "dad-serah-uji-"));
  aturPenyimpananBerkas(new PenyimpananDiskLokal(folder));
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 70;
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
  aturPenyimpananBerkas(undefined);
  await rm(folder, { recursive: true, force: true });
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown, kepala: Record<string, string> = {}): Request {
  const biner = isi instanceof Uint8Array;
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": biner ? "application/octet-stream" : "application/json", ...kepala },
    body: isi === undefined ? undefined : biner ? (isi as Uint8Array<ArrayBuffer>) : JSON.stringify(isi),
  });
}
const konteks = <P extends Record<string, string>>(p: P) => ({ params: Promise.resolve(p) });

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

const CETAK: BarisUji = { jalur: "CETAK", deskripsi: "Spanduk flexi 280 g", jumlah: 3, satuan: "lembar", hargaSatuanRp: 150_000 };
const PROYEK: BarisUji = { jalur: "PROYEK", deskripsi: "Neon box akrilik", jumlah: 1, satuan: "unit", hargaSatuanRp: 2_000_000 };

/** PNG tanda tangan uji: kepala PNG asli ditambah isi acak, base64 lebih dari 100 karakter. */
function tandaTanganUji(): string {
  const isi = new Uint8Array(120);
  isi.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (let i = 8; i < isi.length; i++) isi[i] = Math.floor(Math.random() * 256);
  return Buffer.from(isi).toString("base64");
}

async function tindakan(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan): Promise<DetailPesanan> {
  const res = await postTindakan(
    minta(peran, `/pesanan/${p.id}/tindakan`, "POST", { kunciIdempotensi: randomUUID(), versiData: p.versiData, kode, pekerjaanId: null, alasan: null }),
    konteks({ id: p.id }),
  );
  if (res.status !== 200) throw new Error(`${kode}: ${String(res.status)} ${await res.text()}`);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

async function selesaikanSpk(peran: string, pesananId: string): Promise<void> {
  const { id: spkId } = await db.selectFrom("spk").select("id").where("pesanan_id", "=", pesananId).executeTakeFirstOrThrow();
  const pelaku = { id: id(peran), peran };
  let s = (await detailSpk(db, pelaku, spkId)).spk;
  while (s.tahapAktif !== null) {
    const aktif = s.tahap[s.tahapSelesai];
    s = (await perbaruiTahapSpk(db, pelaku, spkId, { kunciIdempotensi: randomUUID(), versiData: s.versiData, tahapId: aktif.id, aksi: aktif.status === "BELUM" ? "MULAI" : "SELESAI" })).spk;
  }
}

interface Siap {
  pesananId: string;
  serahId: string;
  totalRp: number;
  dibayarRp: number;
}

/** Pesanan satu jalur sampai lulus QC: dibayar `bayarBp` dari total, produksi, SPK selesai, QC lulus. */
async function sampaiSerah(baris: BarisUji, bayarBp = 10_000, garansi: string | null = null): Promise<Siap> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris: [baris], garansi });
  const res = await postBuat(
    minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", { kunciIdempotensi: randomUUID(), judul: "Pesanan uji serah terima", tenggat: null, penanggungJawabId: null, catatan: null }),
    konteks({ id: pw.penawaranId }),
  );
  expect(res.status).toBe(201);
  const awal = skemaResponsPesanan.parse(await res.json()).pesanan;
  const totalRp = pw.totalRp;
  const dibayarRp = Math.floor((totalRp * bayarBp) / 10_000);
  await catatPembayaranUji(db, awal.id, dibayarRp, "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
  const peran = baris.jalur === "CETAK" ? "ADMIN" : "KEPALA_PRODUKSI";
  await tindakan(peran, awal, "MULAI_PRODUKSI");
  await selesaikanSpk(peran, awal.id);
  await putuskanQcUji(db, awal.id, { id: id(peran), peran }, "LULUS");
  const { id: serahId } = await db.selectFrom("serah_terima").select("id").where("pesanan_id", "=", awal.id).executeTakeFirstOrThrow();
  return { pesananId: awal.id, serahId, totalRp, dibayarRp };
}

async function detail(peran: string, serahId: string): Promise<DetailSerahTerima> {
  const res = await getDetail(minta(peran, `/serah-terima/${serahId}`), konteks({ id: serahId }));
  if (res.status !== 200) throw new Error(`detail: ${String(res.status)} ${await res.text()}`);
  return skemaResponsSerahTerima.parse(await res.json()).serahTerima;
}

async function antrean(peran: string): Promise<string[]> {
  const res = await getAntrean(minta(peran, "/serah-terima"));
  if (res.status !== 200) throw new Error(`antrean: ${String(res.status)} ${await res.text()}`);
  return skemaResponsAntreanSerahTerima.parse(await res.json()).serahTerima.map((s) => s.id);
}

async function foto(peran: string, serahId: string, jenis: string, isi: Uint8Array = fotoUji()): Promise<Response> {
  return postFoto(minta(peran, `/serah-terima/${serahId}/foto`, "POST", isi, { "X-Jenis-Foto": jenis }), konteks({ id: serahId }));
}

async function fotoOk(peran: string, serahId: string, jenis: string): Promise<DetailSerahTerima> {
  const res = await foto(peran, serahId, jenis);
  if (res.status !== 200) throw new Error(`foto: ${String(res.status)} ${await res.text()}`);
  return skemaResponsSerahTerima.parse(await res.json()).serahTerima;
}

interface UbahSerah {
  cara?: "AMBIL_DI_TOKO" | "EKSPEDISI" | "INSTALASI";
  jumlah?: { itemId: string; jumlah: number }[];
  fotoId?: string[];
  versiData?: number;
  kunciIdempotensi?: string;
  nomorResi?: string | null;
}

function isiSerah(s: DetailSerahTerima, u: UbahSerah = {}) {
  const cara = u.cara ?? "AMBIL_DI_TOKO";
  return {
    kunciIdempotensi: u.kunciIdempotensi ?? randomUUID(),
    versiData: u.versiData ?? s.versiData,
    cara,
    nomorResi: u.nomorResi ?? (cara === "EKSPEDISI" ? "JNE1234567" : null),
    kurir: cara === "EKSPEDISI" ? "JNE" : null,
    jumlah: u.jumlah ?? s.item.map((i) => ({ itemId: i.id, jumlah: i.jumlahPesanan - i.jumlahDiserahkan })),
    kondisi: "BAIK",
    catatanKondisi: null,
    namaPenerima: "Budi Penerima",
    tandaTanganPng: tandaTanganUji(),
    fotoId: u.fotoId ?? [],
  };
}

async function serah(peran: string, s: DetailSerahTerima, u: UbahSerah = {}): Promise<Response> {
  return postSerahkan(minta(peran, `/serah-terima/${s.id}/serahkan`, "POST", isiSerah(s, u)), konteks({ id: s.id }));
}

async function serahOk(peran: string, s: DetailSerahTerima, u: UbahSerah = {}): Promise<DetailSerahTerima> {
  const res = await serah(peran, s, u);
  if (res.status !== 201) throw new Error(`serahkan: ${String(res.status)} ${await res.text()}`);
  return skemaResponsSerahTerima.parse(await res.json()).serahTerima;
}

describe("serah terima terbit saat lulus QC (SRT-05)", () => {
  it("lulus QC lunas: serah terima menunggu, penanggung jawab Admin untuk cetak, tanpa nominal uang", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const { serahId } = await sampaiSerah(CETAK);
    const s = await detail("ADMIN", serahId);
    expect(s).toMatchObject({ jalur: "CETAK", status: "MENUNGGU", terkunci: false, pembayaran: { lunas: true, tempoDisetujui: false }, lokasi: null, jadwalInstalasi: null });
    expect(s.penanggungJawab.id).toBe(id("ADMIN"));
    expect(s.caraTersedia).toEqual(["AMBIL_DI_TOKO", "EKSPEDISI"]);
    expect(s.item).toEqual([expect.objectContaining({ jumlahPesanan: 3, jumlahDiserahkan: 0, satuan: "lembar" })]);
    expect(JSON.stringify(s)).not.toMatch(/Rp|_rp|nominal|total/i);
    expect(await antrean("ADMIN")).toContain(serahId);
    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    expect(audit.filter((a) => a.objekId === serahId).map((a) => a.tindakan)).toContain("SERAH_TERIMA_DIBUAT");
  });

  it("Jalur Proyek: penanggung jawab Kepala produksi, instalasi tersedia; Kepala produksi tidak melihat Jalur Cetak", async () => {
    const proyek = await sampaiSerah(PROYEK);
    const cetak = await sampaiSerah(CETAK);
    const s = await detail("KEPALA_PRODUKSI", proyek.serahId);
    expect(s.penanggungJawab.id).toBe(id("KEPALA_PRODUKSI"));
    expect(s.caraTersedia).toEqual(["AMBIL_DI_TOKO", "EKSPEDISI", "INSTALASI"]);
    const daftar = await antrean("KEPALA_PRODUKSI");
    expect(daftar).toContain(proyek.serahId);
    expect(daftar).not.toContain(cetak.serahId);
    await galat(await getDetail(minta("KEPALA_PRODUKSI", `/serah-terima/${cetak.serahId}`), konteks({ id: cetak.serahId })), 403, "AKSES_DITOLAK");
    expect(await antrean("PRODUKSI")).not.toContain(cetak.serahId);
  });
});

describe("U07: serah terima terkunci selama saldo belum nol (SRT-01)", () => {
  it("tombol terkunci dan server menolak; setelah pelunasan terverifikasi serahkan berhasil", async () => {
    const { pesananId, serahId, totalRp, dibayarRp } = await sampaiSerah(CETAK, 5000);
    let s = await detail("ADMIN", serahId);
    expect(s).toMatchObject({ terkunci: true, pembayaran: { lunas: false, tempoDisetujui: false } });
    expect(s.tindakan.find((t) => t.kode === "SERAHKAN")).toMatchObject({ boleh: false });
    expect(s.tindakan.find((t) => t.kode === "UNGGAH_FOTO")).toMatchObject({ boleh: true });
    await galat(await serah("ADMIN", s), 409, "SERAH_TERIMA_TERKUNCI");
    await galat(await serah("OWNER", s), 409, "SERAH_TERIMA_TERKUNCI");
    expect(await db.selectFrom("penyerahan").select("id").where("serah_terima_id", "=", serahId).execute()).toEqual([]);

    // Pelunasan dicatat Admin, diverifikasi Manager dari mutasi rekening: pekerjaan pindah ke siap diserahkan.
    const bayarId = await catatPembayaranUji(db, pesananId, totalRp - dibayarRp, "MENUNGGU_VERIFIKASI", id("ADMIN"), id("MANAGER"));
    const { versi } = await db.selectFrom("pembayaran").select("versi").where("id", "=", bayarId).executeTakeFirstOrThrow();
    await verifikasiPembayaran(db, { id: id("MANAGER"), peran: "MANAGER" }, bayarId, {
      kunciIdempotensi: randomUUID(),
      versiData: versi,
      hasil: "TERVERIFIKASI",
      sumber: "MUTASI_REKENING",
      alasan: null,
    });
    s = await detail("ADMIN", serahId);
    expect(s).toMatchObject({ terkunci: false, pembayaran: { lunas: true } });
    s = await serahOk("ADMIN", s);
    expect(s.status).toBe("SELESAI");
    const laporan = await bacaRilis(db);
    expect(laporan.hasil.find(x=>x.id===pesananId)).toMatchObject({bersih:totalRp,hpp:null});
  });
});

describe("penyerahan bertahap, ekspedisi, foto, tanda tangan (SRT-02, SRT-04)", () => {
  it("sebagian lalu sisanya; jumlah melebihi sisa ditolak; selesai keluar dari antrean", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const { serahId } = await sampaiSerah(CETAK);
    let s = await detail("ADMIN", serahId);
    const itemId = s.item[0].id;
    s = await fotoOk("ADMIN", serahId, "BARANG");
    const fotoId = s.foto[0].id;
    await galat(await serah("ADMIN", s, { jumlah: [{ itemId, jumlah: 4 }] }), 400, "VALIDASI_GAGAL");
    s = await serahOk("ADMIN", s, { cara: "EKSPEDISI", jumlah: [{ itemId, jumlah: 1 }], fotoId: [fotoId] });
    expect(s).toMatchObject({ status: "SEBAGIAN", item: [expect.objectContaining({ jumlahDiserahkan: 1 })] });
    expect(s.penyerahan[0]).toMatchObject({ cara: "EKSPEDISI", nomorResi: "JNE1234567", kurir: "JNE", namaPenerima: "Budi Penerima", garansiMulai: null });
    expect(s.foto[0].penyerahanId).toBe(s.penyerahan[0].id);
    // Foto yang sudah dipakai tidak boleh dipakai lagi.
    await galat(await serah("ADMIN", s, { jumlah: [{ itemId, jumlah: 1 }], fotoId: [fotoId] }), 400, "VALIDASI_GAGAL");
    await galat(await serah("ADMIN", s, { jumlah: [{ itemId, jumlah: 3 }] }), 400, "VALIDASI_GAGAL");
    expect(await antrean("ADMIN")).toContain(serahId);
    s = await serahOk("ADMIN", s, { jumlah: [{ itemId, jumlah: 2 }] });
    expect(s).toMatchObject({ status: "SELESAI", tindakan: [] });
    expect(s.penyerahan).toHaveLength(2);
    expect(await antrean("ADMIN")).not.toContain(serahId);
    await galat(await serah("ADMIN", s, { jumlah: [{ itemId, jumlah: 1 }] }), 409, "TRANSISI_TIDAK_SAH");

    // Tanda tangan dan foto hanya bisa dibuka staf berhak.
    const ttd = await getTandaTangan(minta("MANAGER", s.penyerahan[0].tandaTanganUrl.replace("/api/v1", "")), konteks({ id: serahId, penyerahanId: s.penyerahan[0].id }));
    expect(ttd.status).toBe(200);
    expect(ttd.headers.get("content-type")).toBe("image/png");
    const f = await getFoto(minta("ADMIN", `/serah-terima/${serahId}/foto/${fotoId}`), konteks({ id: serahId, fotoId }));
    expect(f.status).toBe(200);
    expect((await getTandaTangan(minta("DESAINER", "/x"), konteks({ id: serahId, penyerahanId: s.penyerahan[0].id }))).status).toBe(403);

    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    const dicatat = audit.filter((a) => a.objekId === serahId && a.tindakan === "SERAH_TERIMA_DICATAT");
    expect(dicatat).toHaveLength(2);
    expect(JSON.stringify(dicatat)).not.toContain("tandaTanganPng");
  });

  it("versi lama ditolak; kunci idempotensi sama mengembalikan hasil sama tanpa penyerahan ganda", async () => {
    const { serahId } = await sampaiSerah(CETAK);
    const s = await detail("ADMIN", serahId);
    await galat(await serah("ADMIN", s, { versiData: s.versiData + 1 }), 409, "SERAH_TERIMA_SUDAH_DIUBAH");
    const kunci = randomUUID();
    const isi = isiSerah(s, { kunciIdempotensi: kunci, jumlah: [{ itemId: s.item[0].id, jumlah: 1 }] });
    const a = await postSerahkan(minta("ADMIN", `/serah-terima/${serahId}/serahkan`, "POST", isi), konteks({ id: serahId }));
    const b = await postSerahkan(minta("ADMIN", `/serah-terima/${serahId}/serahkan`, "POST", isi), konteks({ id: serahId }));
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(await db.selectFrom("penyerahan").select("id").where("serah_terima_id", "=", serahId).execute()).toHaveLength(1);
    expect(await db.selectFrom("berkas").select("id").where("jenis", "=", "TANDA_TANGAN").where("pesanan_id", "=", s.pesanan.id).execute()).toHaveLength(1);
  });

  it("tanda tangan bukan PNG dan instalasi untuk Jalur Cetak ditolak", async () => {
    const { serahId } = await sampaiSerah(CETAK);
    const s = await detail("ADMIN", serahId);
    const isi = { ...isiSerah(s), tandaTanganPng: Buffer.from(new Uint8Array(120).fill(65)).toString("base64") };
    await galat(await postSerahkan(minta("ADMIN", `/serah-terima/${serahId}/serahkan`, "POST", isi), konteks({ id: serahId })), 400, "VALIDASI_GAGAL");
    await galat(await serah("ADMIN", s, { cara: "INSTALASI", fotoId: [randomUUID()] }), 400, "VALIDASI_GAGAL");
    await galat(await foto("ADMIN", serahId, "SESUDAH"), 400, "VALIDASI_GAGAL");
    await galat(await foto("ADMIN", serahId, "LAIN"), 400, "VALIDASI_GAGAL");
  });
});

describe("tautan status pelanggan (TTS, TASK-058)", () => {
  it("serah terima kosong sebelum diserahkan, lalu cara kirim dan resi tanpa nama penerima", async () => {
    const { serahId, pesananId } = await sampaiSerah(CETAK);
    expect((await susunStatusPublik(db, pesananId, "kode-uji")).serahTerima).toBeNull();
    await serahOk("ADMIN", await detail("ADMIN", serahId), { cara: "EKSPEDISI" });
    const status = await susunStatusPublik(db, pesananId, "kode-uji");
    expect(status.serahTerima).toEqual({ cara: "KIRIM", jadwal: null, resi: "JNE1234567" });
    expect(JSON.stringify(status)).not.toContain("Budi Penerima");
  });
});

describe("instalasi Jalur Proyek dan garansi (SRT-03)", () => {
  it("instalasi wajib foto sesudah; log instalasi dan garansi mulai hari serah terima tanpa tanggal berakhir", async () => {
    const { serahId, pesananId } = await sampaiSerah(PROYEK, 10_000, "Garansi uji konstruksi");
    let s = await fotoOk("KEPALA_PRODUKSI", serahId, "SEBELUM");
    const sebelum = s.foto[0].id;
    await galat(await serah("KEPALA_PRODUKSI", s, { cara: "INSTALASI", fotoId: [sebelum] }), 400, "VALIDASI_GAGAL");
    s = await fotoOk("KEPALA_PRODUKSI", serahId, "SESUDAH");
    const sesudah = s.foto[0].id;
    s = await serahOk("KEPALA_PRODUKSI", s, { cara: "INSTALASI", fotoId: [sebelum, sesudah] });
    expect(s.status).toBe("SELESAI");
    expect(s.penyerahan[0].cara).toBe("INSTALASI");
    expect(s.penyerahan[0].garansiMulai).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const log = await db.selectFrom("log_instalasi").selectAll().where("penyerahan_id", "=", s.penyerahan[0].id).executeTakeFirstOrThrow();
    expect(log).toMatchObject({ jumlah_foto_sebelum: 1, jumlah_foto_sesudah: 1 });
    const g = await db.selectFrom("garansi").selectAll().where("pesanan_id", "=", pesananId).executeTakeFirstOrThrow();
    expect(g).toMatchObject({ ketentuan: "Garansi uji konstruksi", berakhir: null });
  });
});

describe("hak akses (N66 b)", () => {
  it("Manager hanya melihat tanpa tindakan; Desainer ditolak; Produksi mencatat Jalur Proyek", async () => {
    const proyek = await sampaiSerah(PROYEK);
    const lihat = await detail("MANAGER", proyek.serahId);
    expect(lihat.tindakan).toEqual([]);
    await galat(await serah("MANAGER", lihat), 403, "AKSES_DITOLAK");
    await galat(await foto("MANAGER", proyek.serahId, "BARANG"), 403, "AKSES_DITOLAK");
    await galat(await getAntrean(minta("DESAINER", "/serah-terima")), 403, "AKSES_DITOLAK");
    const s = await serahOk("PRODUKSI", lihat);
    expect(s.status).toBe("SELESAI");
  });

  it("tabel serah terima append-only: penyerahan tidak bisa diubah atau dihapus", async () => {
    const { serahId } = await sampaiSerah(CETAK);
    await serahOk("ADMIN", await detail("ADMIN", serahId));
    await expect(sql`UPDATE penyerahan SET nama_penerima = 'Orang lain' WHERE serah_terima_id = ${serahId}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM item_serah_terima`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE serah_terima SET status = 'MENUNGGU' WHERE id = ${serahId}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM serah_terima WHERE id = ${serahId}`.execute(db)).rejects.toThrow();
  });
});
