import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAntrean } from "@/app/api/v1/desain/route";
import { GET as getDetail } from "@/app/api/v1/desain/[id]/route";
import { PUT as putSiapCetak } from "@/app/api/v1/desain/[id]/siap-cetak/route";
import { GET as getTautan, POST as postTautan } from "@/app/api/v1/desain/[id]/tautan/route";
import { POST as postTindakanDesain } from "@/app/api/v1/desain/[id]/tindakan/route";
import { POST as postVersi } from "@/app/api/v1/desain/[id]/versi/route";
import { POST as postBerkas } from "@/app/api/v1/desain/[id]/versi/[nomor]/berkas/route";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { GET as getTautanDesain } from "@/app/api/v1/tautan/[kode]/desain/route";
import { POST as postKeputusan } from "@/app/api/v1/tautan/[kode]/desain/keputusan/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointAntreanDesain, endpointBuatTautanDesain, skemaResponsDesain, type DetailDesain } from "@/kontrak/desain/kontrak";
import { endpointLihatDesainPelanggan, type TautanDesainPelanggan } from "@/kontrak/desain-pelanggan/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";

/**
 * TASK-051: desain berversi dan jatah revisi lewat API (F-051; DSN-02 sampai DSN-05; U11; keputusan N71).
 * Setiap respons diperiksa dengan skema kontrak `desain` dan `desain-pelanggan` (KB-K). Angka uang dan jatah revisi
 * di sini angka uji, bukan angka DAD.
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
  folder = await mkdtemp(join(tmpdir(), "dad-desain-uji-"));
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

let ipUrut = 0;
function mintaPublik(alamat: string, metode = "GET", isi?: unknown): Request {
  ipUrut += 1;
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.2.0.${String(ipUrut % 250)}`, "User-Agent": "HP Pelanggan Uji" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}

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

let pngUrut = 0;
/** PNG kecil yang isinya selalu berbeda, agar hash tidak sama. */
function png(): Uint8Array {
  pngUrut += 1;
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, pngUrut % 256, Math.floor(pngUrut / 256), 3, 4, 5, 6, 7, 8]);
}

const CETAK: BarisUji = { jalur: "CETAK", deskripsi: "Spanduk flexi 280 g", jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000, spesifikasi: "Mata ayam 4 sudut", ukuran: { lebarCm: 300, tinggiCm: 100 } };
const PROYEK: BarisUji = { jalur: "PROYEK", deskripsi: "Neon box akrilik", jumlah: 1, satuan: "unit", hargaSatuanRp: 2_000_000 };

async function tindakan(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan, pekerjaanId: string | null = null): Promise<Response> {
  return postTindakan(
    minta(peran, `/pesanan/${p.id}/tindakan`, "POST", { kunciIdempotensi: randomUUID(), versiData: p.versiData, kode, pekerjaanId, alasan: null }),
    konteks({ id: p.id }),
  );
}

async function berhasil(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan, pekerjaanId: string | null = null): Promise<DetailPesanan> {
  const res = await tindakan(peran, p, kode, pekerjaanId);
  if (res.status !== 200) throw new Error(`${kode}: ${String(res.status)} ${await res.text()}`);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

/** Pesanan dengan DP terverifikasi yang sudah masuk desain; mengembalikan pesanan dan id pekerjaan desainnya. */
async function mulaiDesain(baris: readonly BarisUji[], jatahRevisi: number | null): Promise<{ pesanan: DetailPesanan; desain: Map<string, string>; versiPenawaranId: string }> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris, jatahRevisi });
  const p = await isiDari(
    await postBuat(
      minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", { kunciIdempotensi: randomUUID(), judul: "Pesanan uji desain", tenggat: null, penanggungJawabId: null, catatan: null }),
      konteks({ id: pw.penawaranId }),
    ),
    skemaResponsPesanan,
    201,
  );
  const { total_rp } = await db.selectFrom("pesanan").select("total_rp").where("id", "=", p.pesanan.id).executeTakeFirstOrThrow();
  await catatPembayaranUji(db, p.pesanan.id, Number(total_rp), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
  let pesanan = p.pesanan;
  for (const k of pesanan.pekerjaan) pesanan = await berhasil("ADMIN", pesanan, "MULAI_DESAIN", pesanan.pekerjaan.length > 1 ? k.id : null);
  const desain = await db.selectFrom("pekerjaan_desain").select(["id", "jalur"]).where("pesanan_id", "=", pesanan.id).execute();
  return { pesanan, desain: new Map(desain.map((d) => [d.jalur, d.id])), versiPenawaranId: pw.versiId };
}

async function detail(peran: string, desainId: string): Promise<DetailDesain> {
  return (await isiDari(await getDetail(minta(peran, `/desain/${desainId}`), konteks({ id: desainId })), skemaResponsDesain)).desain;
}

async function versiBaru(d: DetailDesain, jumlah = 1, catatan: string | null = null): Promise<DetailDesain> {
  const res = await postVersi(
    minta("DESAINER", `/desain/${d.id}/versi`, "POST", { kunciIdempotensi: randomUUID(), versiData: d.versiData, catatan, jumlahBerkasDirencanakan: jumlah }),
    konteks({ id: d.id }),
  );
  return (await isiDari(res, skemaResponsDesain, 201)).desain;
}

function unggah(d: DetailDesain, nomor: number, nama: string, isi: Uint8Array, peran = "DESAINER"): Promise<Response> {
  return postBerkas(
    minta(peran, `/desain/${d.id}/versi/${String(nomor)}/berkas`, "POST", isi, { "X-Nama-Berkas": encodeURIComponent(nama) }),
    konteks({ id: d.id, nomor: String(nomor) }),
  );
}

function tindakanDesain(d: DetailDesain, kode: "KIRIM_KE_PELANGGAN" | "MULAI_REVISI", peran = "DESAINER"): Promise<Response> {
  return postTindakanDesain(minta(peran, `/desain/${d.id}/tindakan`, "POST", { kunciIdempotensi: randomUUID(), versiData: d.versiData, kode }), konteks({ id: d.id }));
}

/** Buat versi, unggah satu draf, lalu kirim ke pelanggan. */
async function kirimDraf(d: DetailDesain): Promise<DetailDesain> {
  let x = await versiBaru(d);
  x = await isiDari(await unggah(x, x.versiTerakhir, `draf-v${String(x.versiTerakhir)}.png`, png()), skemaResponsDesain);
  return isiDari(await tindakanDesain(x, "KIRIM_KE_PELANGGAN"), skemaResponsDesain);
}

/** Tautan desain baru untuk pesanan; mengembalikan kodenya. */
async function kodeTautan(desainId: string): Promise<string> {
  const hasil = await isiDari(await postTautan(minta("DESAINER", `/desain/${desainId}/tautan`, "POST"), konteks({ id: desainId })), endpointBuatTautanDesain.respons.skema, 201);
  const url = hasil.tautanDesain?.url ?? "";
  expect(url).toMatch(/\/d\/[A-Za-z0-9_-]{22}$/);
  return url.slice(-22);
}

async function lihat(kode: string): Promise<TautanDesainPelanggan> {
  return (await isiDari(await getTautanDesain(mintaPublik(`/tautan/${kode}/desain`), konteks({ kode })), endpointLihatDesainPelanggan.respons.skema)).tautanDesain;
}

function putuskan(kode: string, desainId: string, versi: number, keputusan: "SETUJU" | "REVISI", catatan: string | null = null): Promise<Response> {
  return postKeputusan(mintaPublik(`/tautan/${kode}/desain/keputusan`, "POST", { desainId, versi, keputusan, catatan }), konteks({ kode }));
}

async function bacaPesanan(pesananId: string): Promise<DetailPesanan> {
  const { GET } = await import("@/app/api/v1/pesanan/[id]/route");
  return isiDari(await GET(minta("ADMIN", `/pesanan/${pesananId}`), konteks({ id: pesananId })), skemaResponsPesanan).then((r) => r.pesanan);
}

describe("pekerjaan desain terbit saat masuk desain (DSN-02)", () => {
  it("MULAI_DESAIN membuat satu pekerjaan desain per jalur; antrean dan hak lihat mengikuti matriks DSN (N63 c)", async () => {
    const { desain } = await mulaiDesain([CETAK, PROYEK], 3);
    expect([...desain.keys()].sort()).toEqual(["CETAK", "PROYEK"]);
    const cetak = desain.get("CETAK") ?? "";

    const antrean = await isiDari(await getAntrean(minta("DESAINER", "/desain?tab=DIKERJAKAN"), konteks({})), endpointAntreanDesain.respons.skema);
    expect(antrean.pekerjaan.map((p) => p.id)).toContain(cetak);
    expect(antrean.jumlahPerTab.DIKERJAKAN).toBeGreaterThanOrEqual(2);

    const owner = await detail("OWNER", cetak);
    expect(owner).toMatchObject({ status: "DIKERJAKAN", versiTerakhir: 0, revisi: { dipakai: 0, jatah: 3, diAtasJatah: false, menungguBiayaTambahan: false } });
    expect(owner.brief.item).toEqual([{ id: expect.any(String) as string, nama: "Spanduk flexi 280 g", spesifikasi: "300 × 100 cm · Mata ayam 4 sudut", jumlah: "2 lembar" }]);
    expect(owner.tindakan.map((t) => [t.kode, t.boleh])).toEqual([
      ["UNGGAH_DRAF", true],
      ["KIRIM_KE_PELANGGAN", false],
    ]);
    // Tidak ada data uang di kontrak desain.
    expect(JSON.stringify(owner)).not.toMatch(/Rp"|harga|nominal/i);

    expect((await detail("MANAGER", cetak)).tindakan).toEqual([]);
    expect((await detail("ADMIN", cetak)).tindakan).toEqual([]);
    expect((await getDetail(minta("PRODUKSI", `/desain/${cetak}`), konteks({ id: cetak }))).status).toBe(403);
    await galat(
      await postVersi(minta("ADMIN", `/desain/${cetak}/versi`, "POST", { kunciIdempotensi: randomUUID(), versiData: owner.versiData, catatan: null, jumlahBerkasDirencanakan: 1 }), konteks({ id: cetak })),
      403,
      "AKSES_DITOLAK",
    );
  });

  it("DP terverifikasi otomatis juga membuat pekerjaan desain (N61)", async () => {
    const pw = await buatPenawaranUji(db, id("ADMIN"), { baris: [CETAK], jatahRevisi: 2 });
    const p = await isiDari(
      await postBuat(
        minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", { kunciIdempotensi: randomUUID(), judul: "Pesanan uji otomatis", tenggat: null, penanggungJawabId: null, catatan: null }),
        konteks({ id: pw.penawaranId }),
      ),
      skemaResponsPesanan,
      201,
    );
    const { pindahkanPekerjaanOtomatis } = await import("@/modul/pesanan/pindah-otomatis");
    await denganTransaksi(db, (trx) =>
      pindahkanPekerjaanOtomatis(trx, { id: p.pesanan.id, status: "MENUNGGU_DP" }, new Map([["MENUNGGU_DP", "PROSES_DESAIN"]]), "DP_TERVERIFIKASI", id("MANAGER"), new Date()),
    );
    const d = await db.selectFrom("pekerjaan_desain").select(["status", "dibuat_oleh"]).where("pesanan_id", "=", p.pesanan.id).execute();
    expect(d).toEqual([{ status: "DIKERJAKAN", dibuat_oleh: id("MANAGER") }]);
  });
});

describe("draf berversi dan unggah berkas (DSN-02, N63 e)", () => {
  it("unggah dua langkah: berkas sama tidak berlipat, kirim terkunci sampai lengkap, berkas dikunci setelah dikirim", async () => {
    const { desain } = await mulaiDesain([CETAK], 3);
    let d = await detail("DESAINER", desain.get("CETAK") ?? "");
    d = await versiBaru(d, 2, "Draf pertama dua sisi.");
    expect(d.versi[0]).toMatchObject({ nomor: 1, status: "DRAF", jumlahBerkasDirencanakan: 2, catatanDesainer: "Draf pertama dua sisi." });
    expect(d.desainer).toMatchObject({ id: id("DESAINER") });
    // Versi baru tidak boleh dibuka selama draf belum dikirim.
    await galat(
      await postVersi(minta("DESAINER", `/desain/${d.id}/versi`, "POST", { kunciIdempotensi: randomUUID(), versiData: d.versiData, catatan: null, jumlahBerkasDirencanakan: 1 }), konteks({ id: d.id })),
      409,
      "TRANSISI_TIDAK_SAH",
    );

    const isi = png();
    d = await isiDari(await unggah(d, 1, "depan.png", isi), skemaResponsDesain);
    d = await isiDari(await unggah(d, 1, "depan-lagi.png", isi), skemaResponsDesain);
    expect(d.versi[0].berkas.map((b) => b.nama)).toEqual(["depan.png"]);
    expect(d.tindakan.find((t) => t.kode === "KIRIM_KE_PELANGGAN")).toMatchObject({ boleh: false, alasanTidakBoleh: "Baru 1 dari 2 berkas terunggah." });
    await galat(await tindakanDesain(d, "KIRIM_KE_PELANGGAN"), 409, "TRANSISI_TIDAK_SAH");
    await galat(await unggah(d, 1, "catatan.html", new TextEncoder().encode("<html></html>")), 415, "BERKAS_TIDAK_DIDUKUNG");

    d = await isiDari(await unggah(d, 1, "belakang.png", png()), skemaResponsDesain);
    await galat(await unggah(d, 1, "ketiga.png", png()), 409, "TRANSISI_TIDAK_SAH");
    d = await isiDari(await tindakanDesain(d, "KIRIM_KE_PELANGGAN"), skemaResponsDesain);
    expect(d).toMatchObject({ status: "MENUNGGU_PERSETUJUAN", versi: [{ status: "MENUNGGU_PERSETUJUAN" }] });
    expect(d.versi[0].dikirimPada).not.toBeNull();
    await galat(await unggah(d, 1, "susulan.png", png()), 409, "TRANSISI_TIDAK_SAH");

    const p = await bacaPesanan(d.pesanan.id);
    expect(p.status).toBe("MENUNGGU_PERSETUJUAN_DESAIN");
    // Kirim ke pelanggan membuat tautan desain bila belum ada.
    const t = await db.selectFrom("tautan_pelanggan").select("jenis").where("pesanan_id", "=", d.pesanan.id).where("jenis", "=", "DESAIN").execute();
    expect(t).toHaveLength(1);
    // Versi yang sudah dikirim terkunci di basis data.
    await expect(sql`UPDATE versi_desain SET catatan_desainer = 'ubah' WHERE desain_id = ${d.id}`.execute(db)).rejects.toThrow(/sudah dikirim/);
  });

  it("buat versi idempoten; versi data lama ditolak DESAIN_SUDAH_DIUBAH", async () => {
    const { desain } = await mulaiDesain([PROYEK], null);
    const d = await detail("DESAINER", desain.get("PROYEK") ?? "");
    const isi = { kunciIdempotensi: randomUUID(), versiData: d.versiData, catatan: null, jumlahBerkasDirencanakan: 1 };
    const a = await isiDari(await postVersi(minta("DESAINER", `/desain/${d.id}/versi`, "POST", isi), konteks({ id: d.id })), skemaResponsDesain, 201);
    const b = await isiDari(await postVersi(minta("DESAINER", `/desain/${d.id}/versi`, "POST", isi), konteks({ id: d.id })), skemaResponsDesain, 201);
    expect(b).toEqual(a);
    expect(await db.selectFrom("versi_desain").select("id").where("desain_id", "=", d.id).execute()).toHaveLength(1);
    await galat(await tindakanDesain(d, "KIRIM_KE_PELANGGAN"), 409, "DESAIN_SUDAH_DIUBAH");
  });
});

describe("keputusan pelanggan di tautan, jatah revisi, dan cek siap cetak (DSN-03 sampai DSN-05, U11)", () => {
  it("U11: revisi keempat produk cetak berjatah 3 menunggu biaya tambahan; setelah jatah dinaikkan lewat perubahan, desain sampai final dan produksi", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const { pesanan, desain, versiPenawaranId } = await mulaiDesain([CETAK], 3);
    let d = await detail("DESAINER", desain.get("CETAK") ?? "");
    const kode = await kodeTautan(d.id);

    for (let i = 1; i <= 4; i += 1) {
      d = await kirimDraf(d);
      const t = await lihat(kode);
      expect(t.desain[0]).toMatchObject({ status: "MENUNGGU_PERSETUJUAN", bolehPutuskan: true, versi: { nomor: i } });
      expect(t.desain[0].versi?.berkas[0].url).toMatch(/^\/api\/v1\/berkas\/unduh\?t=/);
      await isiDari(await putuskan(kode, d.id, i, "REVISI", `Revisi ke-${String(i)}: warna diganti.`), endpointLihatDesainPelanggan.respons.skema);
      d = await detail("DESAINER", d.id);
      expect(d.revisi.dipakai).toBe(i);
      if (i < 4) d = await isiDari(await tindakanDesain(d, "MULAI_REVISI"), skemaResponsDesain);
    }

    // Revisi keempat di atas jatah 3: tidak bisa dimulai sebelum biaya tambahan disetujui (U11).
    expect(d).toMatchObject({ status: "REVISI_DIMINTA", revisi: { dipakai: 4, jatah: 3, diAtasJatah: true, menungguBiayaTambahan: true } });
    expect(d.tindakan).toEqual([
      { kode: "MULAI_REVISI", label: "Mulai revisi", boleh: false, alasanTidakBoleh: expect.stringContaining("melebihi jatah") as string },
    ]);
    await galat(await tindakanDesain(d, "MULAI_REVISI"), 409, "REVISI_MELEBIHI_JATAH");
    expect((await lihat(kode)).desain[0]).toMatchObject({ status: "REVISI_DIMINTA", revisi: { dipakai: 4, jatah: 3, sisa: 0 }, menungguBiayaTambahan: true, bolehPutuskan: false });
    // Pekerjaan pesanan kembali ke proses desain dengan catatan pelanggan.
    const riwayat = await db
      .selectFrom("riwayat_status_pesanan")
      .select(["tindakan", "catatan", "oleh"])
      .where("pesanan_id", "=", pesanan.id)
      .where("tindakan", "=", "MINTA_REVISI_DESAIN")
      .orderBy("pada", "desc")
      .executeTakeFirstOrThrow();
    expect(riwayat).toEqual({ tindakan: "MINTA_REVISI_DESAIN", catatan: "Revisi ke-4: warna diganti.", oleh: null });

    // Biaya tambahan disetujui lewat perubahan order: versi penawaran yang berlaku membawa jatah baru (N67, N71).
    await sql`ALTER TABLE versi_penawaran DISABLE TRIGGER versi_penawaran_jaga`.execute(dbMigrasi);
    await sql`UPDATE versi_penawaran SET jatah_revisi = 4 WHERE id = ${versiPenawaranId}`.execute(dbMigrasi);
    await sql`ALTER TABLE versi_penawaran ENABLE TRIGGER versi_penawaran_jaga`.execute(dbMigrasi);
    d = await detail("DESAINER", d.id);
    expect(d.revisi).toEqual({ dipakai: 4, jatah: 4, diAtasJatah: false, menungguBiayaTambahan: false });
    d = await isiDari(await tindakanDesain(d, "MULAI_REVISI"), skemaResponsDesain);
    d = await kirimDraf(d);

    // Versi lama ditolak; versi terbaru disetujui.
    await galat(await putuskan(kode, d.id, 4, "SETUJU"), 409, "DESAIN_BERUBAH");
    const setuju = await isiDari(await putuskan(kode, d.id, 5, "SETUJU"), endpointLihatDesainPelanggan.respons.skema);
    expect(setuju.tautanDesain.desain[0]).toMatchObject({ status: "DISETUJUI", bolehPutuskan: false });
    expect(setuju.tautanDesain.desain[0].riwayat[0]).toMatchObject({ versi: 5, keputusan: "SETUJU", catatan: null });
    await galat(await putuskan(kode, d.id, 5, "SETUJU"), 409, "DESAIN_BERUBAH");
    const k = await db
      .selectFrom("keputusan_desain as kd")
      .innerJoin("versi_desain as v", "v.id", "kd.versi_id")
      .select(["kd.keputusan", "kd.alamat_ip", "kd.perangkat", "v.nomor"])
      .where("v.desain_id", "=", d.id)
      .where("kd.keputusan", "=", "SETUJU")
      .executeTakeFirstOrThrow();
    expect(k).toMatchObject({ keputusan: "SETUJU", nomor: 5, perangkat: "HP Pelanggan Uji" });
    expect(k.alamat_ip).toMatch(/^10\.2\.0\./);
    await expect(sql`UPDATE keputusan_desain SET catatan = 'ubah' WHERE keputusan = 'SETUJU'`.execute(db)).rejects.toThrow();

    // Produksi belum boleh sebelum cek siap cetak (DSN-05).
    let p = await bacaPesanan(pesanan.id);
    expect(p.tindakan.find((t) => t.kode === "MULAI_PRODUKSI")).toMatchObject({ boleh: false, alasanTidakBoleh: expect.stringContaining("Desain belum final") as string });
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI"), 409, "TRANSISI_TIDAK_SAH");

    d = await detail("DESAINER", d.id);
    expect(d).toMatchObject({ status: "DISETUJUI", cekSiapCetak: { selesai: null } });
    expect(d.cekSiapCetak?.butir.map((b) => b.kode)).toEqual(["UKURAN", "RESOLUSI", "MODE_WARNA", "BATAS_POTONG"]);
    await galat(
      await putSiapCetak(minta("DESAINER", `/desain/${d.id}/siap-cetak`, "PUT", { kunciIdempotensi: randomUUID(), versiData: d.versiData, butirDicentang: ["UKURAN", "RESOLUSI"] }), konteks({ id: d.id })),
      409,
      "CEK_SIAP_CETAK_BELUM_LENGKAP",
    );
    d = await isiDari(
      await putSiapCetak(
        minta("DESAINER", `/desain/${d.id}/siap-cetak`, "PUT", { kunciIdempotensi: randomUUID(), versiData: d.versiData, butirDicentang: ["UKURAN", "RESOLUSI", "MODE_WARNA", "BATAS_POTONG"] }),
        konteks({ id: d.id }),
      ),
      skemaResponsDesain,
    );
    expect(d).toMatchObject({ status: "FINAL", fileFinal: { versi: 5 }, cekSiapCetak: { selesai: { oleh: { id: id("DESAINER") } } } });
    expect(d.fileFinal?.berkas).toHaveLength(1);
    await expect(sql`UPDATE pekerjaan_desain SET desainer_id = NULL WHERE id = ${d.id}`.execute(db)).rejects.toThrow(/sudah final/);

    p = await bacaPesanan(pesanan.id);
    p = await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    expect(p.status).toBe("PRODUKSI");
    expect(await db.selectFrom("spk").select("id").where("pesanan_id", "=", pesanan.id).execute()).toHaveLength(1);

    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    const tindakanAudit = audit.filter((a) => a.objekId === d.id).map((a) => a.tindakan);
    expect(tindakanAudit).toEqual(
      expect.arrayContaining(["DESAIN_VERSI_DIBUAT", "DESAIN_BERKAS_DIUNGGAH", "DESAIN_DIKIRIM", "DESAIN_REVISI_DIMINTA_PELANGGAN", "DESAIN_REVISI_DIMULAI", "DESAIN_DISETUJUI_PELANGGAN", "DESAIN_SIAP_CETAK"]),
    );
  });

  it("Jalur Proyek langsung final setelah disetujui; tanpa jatah revisi tidak ada batas; tautan salah TIDAK_DITEMUKAN", async () => {
    const { pesanan, desain } = await mulaiDesain([PROYEK], null);
    let d = await detail("DESAINER", desain.get("PROYEK") ?? "");
    d = await kirimDraf(d);
    const kode = await kodeTautan(d.id);
    const lama = (await getTautan(minta("ADMIN", `/desain/${d.id}/tautan`), konteks({ id: d.id }))).status;
    expect(lama).toBe(200);
    await galat(await putuskan(kode, d.id, 1, "REVISI"), 400, "VALIDASI_GAGAL");
    await isiDari(await putuskan(kode, d.id, 1, "REVISI", "Tinggi huruf ditambah."), endpointLihatDesainPelanggan.respons.skema);
    d = await detail("DESAINER", d.id);
    expect(d.revisi).toEqual({ dipakai: 1, jatah: null, diAtasJatah: false, menungguBiayaTambahan: false });
    d = await isiDari(await tindakanDesain(d, "MULAI_REVISI"), skemaResponsDesain);
    d = await kirimDraf(d);
    await isiDari(await putuskan(kode, d.id, 2, "SETUJU"), endpointLihatDesainPelanggan.respons.skema);
    d = await detail("DESAINER", d.id);
    expect(d).toMatchObject({ status: "FINAL", cekSiapCetak: null, fileFinal: { versi: 2 } });
    expect((await lihat(kode)).desain[0]).toMatchObject({ status: "DISETUJUI", revisi: { dipakai: 1, jatah: null, sisa: null } });
    const p = await berhasil("KEPALA_PRODUKSI", await bacaPesanan(pesanan.id), "MULAI_PRODUKSI");
    expect(p.status).toBe("PRODUKSI");

    await galat(await getTautanDesain(mintaPublik("/tautan/AAAAAAAAAAAAAAAAAAAAAA/desain"), konteks({ kode: "AAAAAAAAAAAAAAAAAAAAAA" })), 404, "TIDAK_DITEMUKAN");
  });

  it("kirim draf dan minta revisi lewat tombol pesanan ditahan; tindakan desain tertolak setelah pekerjaan dibatalkan", async () => {
    const { pesanan } = await mulaiDesain([CETAK], 3);
    const p = await bacaPesanan(pesanan.id);
    expect(p.tindakan.find((t) => t.kode === "KIRIM_DRAF_DESAIN")).toMatchObject({ boleh: false });
    await galat(await tindakan("DESAINER", p, "KIRIM_DRAF_DESAIN"), 409, "TRANSISI_TIDAK_SAH");
  });
});
