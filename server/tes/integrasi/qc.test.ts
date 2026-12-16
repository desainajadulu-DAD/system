import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { POST as postKeputusan } from "@/app/api/v1/persetujuan/[id]/keputusan/route";
import { GET as getPesanan } from "@/app/api/v1/pesanan/[id]/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { GET as getAntrean } from "@/app/api/v1/qc/route";
import { GET as getDetail } from "@/app/api/v1/qc/[id]/route";
import { POST as postFoto } from "@/app/api/v1/qc/[id]/foto/route";
import { GET as getFoto } from "@/app/api/v1/qc/[id]/foto/[fotoId]/route";
import { POST as postHasil } from "@/app/api/v1/qc/[id]/hasil/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { skemaResponsAntreanQc, skemaResponsQc, type DetailQc } from "@/kontrak/qc/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { detailSpk } from "@/modul/produksi/baca";
import { perbaruiTahapSpk } from "@/modul/produksi/simpan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";
import { fotoUji } from "../bantuan-qc";

/**
 * TASK-053: QC dengan checklist dan foto bukti lewat API (F-053; QC-01 sampai QC-04; U12; keputusan N72).
 * Setiap respons diperiksa dengan skema kontrak `qc` (KB-K). Angka uang di sini angka uji, bukan harga DAD.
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
  folder = await mkdtemp(join(tmpdir(), "dad-qc-uji-"));
  aturPenyimpananBerkas(new PenyimpananDiskLokal(folder));
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 60;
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

const CETAK: BarisUji = { jalur: "CETAK", deskripsi: "Spanduk flexi 280 g", jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000, spesifikasi: "Mata ayam 4 sudut", ukuran: { lebarCm: 300, tinggiCm: 100 } };
const PROYEK: BarisUji = { jalur: "PROYEK", deskripsi: "Neon box akrilik", jumlah: 1, satuan: "unit", hargaSatuanRp: 2_000_000 };

async function buat(baris: readonly BarisUji[]): Promise<DetailPesanan> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris });
  const res = await postBuat(
    minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", { kunciIdempotensi: randomUUID(), judul: "Pesanan uji QC", tenggat: null, penanggungJawabId: null, catatan: null }),
    konteks({ id: pw.penawaranId }),
  );
  expect(res.status).toBe(201);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

async function pesanan(peran: string, pesananId: string): Promise<DetailPesanan> {
  const res = await getPesanan(minta(peran, `/pesanan/${pesananId}`), konteks({ id: pesananId }));
  expect(res.status).toBe(200);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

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

/**
 * Pesanan satu jalur sampai QC: dibayar `bayarBp` dari total (basis poin), langsung produksi (file final), lalu semua
 * tahap SPK diselesaikan sehingga pemeriksaan QC terbit.
 */
async function sampaiQc(baris: BarisUji, bayarBp = 10_000): Promise<{ p: DetailPesanan; qcId: string; totalRp: number }> {
  const awal = await buat([baris]);
  const { total_rp } = await db.selectFrom("pesanan").select("total_rp").where("id", "=", awal.id).executeTakeFirstOrThrow();
  const totalRp = Number(total_rp);
  await catatPembayaranUji(db, awal.id, Math.floor((totalRp * bayarBp) / 10_000), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
  const peran = baris.jalur === "CETAK" ? "ADMIN" : "KEPALA_PRODUKSI";
  await berhasil(peran, awal, "MULAI_PRODUKSI");
  await selesaikanSpk(peran, awal.id);
  const { id: qcId } = await db.selectFrom("pemeriksaan_qc").select("id").where("pesanan_id", "=", awal.id).executeTakeFirstOrThrow();
  return { p: await pesanan(peran, awal.id), qcId, totalRp };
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

async function detail(peran: string, qcId: string): Promise<DetailQc> {
  const res = await getDetail(minta(peran, `/qc/${qcId}`), konteks({ id: qcId }));
  if (res.status !== 200) throw new Error(`detail: ${String(res.status)} ${await res.text()}`);
  return skemaResponsQc.parse(await res.json()).qc;
}

async function antrean(peran: string): Promise<string[]> {
  const res = await getAntrean(minta(peran, "/qc"));
  if (res.status !== 200) throw new Error(`antrean: ${String(res.status)} ${await res.text()}`);
  return skemaResponsAntreanQc.parse(await res.json()).qc.map((q) => q.id);
}

async function foto(peran: string, qcId: string, isi: Uint8Array = fotoUji()): Promise<Response> {
  return postFoto(minta(peran, `/qc/${qcId}/foto`, "POST", isi), konteks({ id: qcId }));
}

interface UbahHasil {
  hasil: "LULUS" | "PERBAIKAN" | "TOLAK";
  alasan?: string | null;
  penanggungJawabId?: string | null;
  versiData?: number;
  semuaSesuai?: boolean;
}

async function hasil(peran: string, q: DetailQc, u: UbahHasil): Promise<Response> {
  const sesuai = u.semuaSesuai ?? u.hasil === "LULUS";
  return postHasil(
    minta(peran, `/qc/${q.id}/hasil`, "POST", {
      kunciIdempotensi: randomUUID(),
      versiData: u.versiData ?? q.versiData,
      butir: q.butir.map((b, i) => ({ butirId: b.id, sesuai: sesuai || i > 0, catatan: sesuai || i > 0 ? null : "Ukuran kurang 2 cm" })),
      hasil: u.hasil,
      alasan: u.alasan ?? (u.hasil === "LULUS" ? null : "Ukuran tidak sesuai SPK"),
      penanggungJawabId: u.penanggungJawabId ?? null,
    }),
    konteks({ id: q.id }),
  );
}

async function hasilOk(peran: string, q: DetailQc, u: UbahHasil): Promise<DetailQc> {
  const res = await hasil(peran, q, u);
  if (res.status !== 200) throw new Error(`hasil: ${String(res.status)} ${await res.text()}`);
  return skemaResponsQc.parse(await res.json()).qc;
}

describe("pemeriksaan QC terbit dari SPK (QC-01, U12)", () => {
  it("QC terbit saat tahap SPK terakhir selesai, dengan checklist dari templat dan acuan dari SPK", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const { p, qcId } = await sampaiQc(CETAK);
    expect(p.status).toBe("QC");
    const q = await detail("ADMIN", qcId);
    expect(q).toMatchObject({ jalur: "CETAK", status: "MENUNGGU", putaran: 1, fotoWajib: true, pemeriksa: { id: id("ADMIN") } });
    expect(q.butir.length).toBeGreaterThan(0);
    expect(q.butir.every((b) => b.acuan.length > 0)).toBe(true);
    expect(q.tindakan).toEqual([
      expect.objectContaining({ kode: "UNGGAH_FOTO", boleh: true }),
      expect.objectContaining({ kode: "SIMPAN_HASIL", boleh: false }),
    ]);
    expect(await antrean("ADMIN")).toContain(qcId);
    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    expect(audit.filter((a) => a.objekId === qcId).map((a) => a.tindakan)).toContain("QC_DIBUAT");
  });

  it("tombol pesanan LULUS_QC dan PERLU_PERBAIKAN ditahan; hasil hanya dari menu QC", async () => {
    const { p } = await sampaiQc(CETAK);
    expect(await galatKode(await tindakan("ADMIN", p, "LULUS_QC"))).toBe("TRANSISI_TIDAK_SAH");
    expect(await galatKode(await tindakan("ADMIN", p, "PERLU_PERBAIKAN"))).toBe("TRANSISI_TIDAK_SAH");
  });
});

async function galatKode(res: Response): Promise<string> {
  expect(res.status).toBeGreaterThanOrEqual(400);
  return skemaGalatUntuk().parse(await res.json()).kode;
}

describe("foto bukti wajib (QC-04)", () => {
  it("Jalur Proyek ditolak tanpa foto; foto sama tidak berlipat; foto bisa dibuka lagi", async () => {
    const { qcId } = await sampaiQc(PROYEK);
    let q = await detail("KEPALA_PRODUKSI", qcId);
    expect(q.fotoWajib).toBe(true);
    await galat(await hasil("KEPALA_PRODUKSI", q, { hasil: "LULUS" }), 422, "QC_FOTO_WAJIB");

    const isi = fotoUji();
    const r1 = await foto("KEPALA_PRODUKSI", qcId, isi);
    expect(r1.status).toBe(200);
    q = skemaResponsQc.parse(await r1.json()).qc;
    const r2 = await foto("KEPALA_PRODUKSI", qcId, isi);
    expect(skemaResponsQc.parse(await r2.json()).qc.foto).toHaveLength(1);
    expect(q.tindakan.find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(true);

    const f = q.foto[0];
    const unduh = await getFoto(minta("KEPALA_PRODUKSI", f.url.replace("/api/v1", "")), konteks({ id: qcId, fotoId: f.id }));
    expect(unduh.status).toBe(200);
    expect(new Uint8Array(await unduh.arrayBuffer())).toEqual(isi);
    const tidakAda = await getFoto(minta("KEPALA_PRODUKSI", `/qc/${qcId}/foto/${randomUUID()}`), konteks({ id: qcId, fotoId: randomUUID() }));
    expect(tidakAda.status).toBe(404);
    await galat(await foto("KEPALA_PRODUKSI", qcId, new TextEncoder().encode("bukan gambar")), 415, "BERKAS_TIDAK_DIDUKUNG");
  });
});

describe("hasil QC (QC-02, QC-03, U12)", () => {
  it("perbaikan memindahkan pekerjaan ke PERBAIKAN; selesai perbaikan membuka putaran 2", async () => {
    const { p, qcId } = await sampaiQc(CETAK);
    await foto("ADMIN", qcId);
    let q = await detail("ADMIN", qcId);
    expect(q.pilihanPenanggungJawab.map((o) => o.id)).toEqual(expect.arrayContaining([id("ADMIN"), id("DESAINER")]));
    await galat(await hasil("ADMIN", q, { hasil: "PERBAIKAN", penanggungJawabId: id("PRODUKSI") }), 400, "VALIDASI_GAGAL");
    await galat(await hasil("ADMIN", q, { hasil: "PERBAIKAN", penanggungJawabId: id("DESAINER"), versiData: q.versiData + 5 }), 409, "QC_SUDAH_DIUBAH");
    q = await hasilOk("ADMIN", q, { hasil: "PERBAIKAN", penanggungJawabId: id("DESAINER") });
    expect(q).toMatchObject({ status: "PERBAIKAN", tindakan: [] });
    expect(q.riwayat[0]).toMatchObject({ putaran: 1, hasil: "PERBAIKAN", alasan: "Ukuran tidak sesuai SPK" });
    let ps = await pesanan("ADMIN", p.id);
    expect(ps.status).toBe("PERBAIKAN");
    expect(await antrean("ADMIN")).toContain(qcId);

    ps = await berhasil("DESAINER", await pesanan("DESAINER", p.id), "SELESAI_PERBAIKAN");
    expect(ps.status).toBe("QC");
    q = await detail("ADMIN", qcId);
    expect(q).toMatchObject({ status: "MENUNGGU", putaran: 2 });
    // Foto putaran 1 tidak berlaku untuk putaran 2.
    expect(q.tindakan.find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(false);
    await galat(await hasil("ADMIN", q, { hasil: "LULUS" }), 422, "QC_FOTO_WAJIB");
  });

  it("lulus dengan sisa tagihan: pesanan menunggu pelunasan dan invoice pelunasan dibuat otomatis", async () => {
    const { p, qcId, totalRp } = await sampaiQc(CETAK, 5_000);
    await foto("ADMIN", qcId);
    const q = await hasilOk("ADMIN", await detail("ADMIN", qcId), { hasil: "LULUS" });
    expect(q).toMatchObject({ status: "LULUS", tindakan: [] });
    expect((await pesanan("ADMIN", p.id)).status).toBe("MENUNGGU_PELUNASAN");
    const inv = await db
      .selectFrom("invoice as v")
      .innerJoin("pesanan as s", "s.penawaran_id", "v.penawaran_id")
      .select(["v.jenis", "v.nominal_rp", "v.status"])
      .where("s.id", "=", p.id)
      .where("v.status", "!=", "VOID")
      .execute();
    expect(inv.map((v) => [v.jenis, Number(v.nominal_rp)])).toContainEqual([expect.stringMatching(/^(PELUNASAN|TERMIN)$/), totalRp - Math.floor(totalRp / 2)]);
    expect(await antrean("ADMIN")).not.toContain(qcId);
    // Hasil lulus terkunci.
    await galat(await hasil("ADMIN", q, { hasil: "LULUS" }), 409, "TRANSISI_TIDAK_SAH");
  });

  it("lulus tanpa sisa tagihan: pesanan siap diserahkan tanpa invoice baru", async () => {
    const { p, qcId } = await sampaiQc(CETAK);
    await foto("ADMIN", qcId);
    await hasilOk("ADMIN", await detail("ADMIN", qcId), { hasil: "LULUS" });
    expect((await pesanan("ADMIN", p.id)).status).toBe("SIAP_DISERAHKAN");
  });

  it("tolak membuat permintaan persetujuan; menunggu keputusan lalu ditolak setelah Manager memutuskan", async () => {
    const { p, qcId } = await sampaiQc(CETAK);
    await foto("ADMIN", qcId);
    let q = await hasilOk("ADMIN", await detail("ADMIN", qcId), { hasil: "TOLAK", semuaSesuai: false });
    expect(q.status).toBe("MENUNGGU_KEPUTUSAN");
    expect((await pesanan("ADMIN", p.id)).status).toBe("QC");
    const apv = await db.selectFrom("persetujuan").select(["id", "jenis", "status"]).where("jenis", "=", "QC_TOLAK").orderBy("dibuat_pada", "desc").executeTakeFirstOrThrow();
    expect(apv.status).toBe("MENUNGGU");
    const { persetujuan_id } = await db.selectFrom("hasil_qc").select("persetujuan_id").where("qc_id", "=", qcId).executeTakeFirstOrThrow();
    expect(persetujuan_id).toBe(apv.id);

    const res = await postKeputusan(minta("MANAGER", `/persetujuan/${apv.id}/keputusan`, "POST", { keputusan: "SETUJU", alasan: null }), konteks({ id: apv.id }));
    expect(res.status, await res.clone().text()).toBe(200);
    q = await detail("ADMIN", qcId);
    expect(q).toMatchObject({ status: "DITOLAK", tindakan: [] });
    expect(await antrean("ADMIN")).not.toContain(qcId);
  });
});

describe("hak akses QC", () => {
  it("Manager hanya melihat; Kepala produksi hanya Jalur Proyek; Desainer ditolak", async () => {
    const cetak = await sampaiQc(CETAK);
    const proyek = await sampaiQc(PROYEK);

    const lihat = await detail("MANAGER", cetak.qcId);
    expect(lihat.tindakan).toEqual([]);
    await galat(await foto("MANAGER", cetak.qcId), 403, "AKSES_DITOLAK");
    await galat(await hasil("MANAGER", lihat, { hasil: "LULUS" }), 403, "AKSES_DITOLAK");
    expect(await antrean("MANAGER")).toEqual(expect.arrayContaining([cetak.qcId, proyek.qcId]));

    const kp = await antrean("KEPALA_PRODUKSI");
    expect(kp).toContain(proyek.qcId);
    expect(kp).not.toContain(cetak.qcId);
    await galat(await getDetail(minta("KEPALA_PRODUKSI", `/qc/${cetak.qcId}`), konteks({ id: cetak.qcId })), 403, "AKSES_DITOLAK");

    await galat(await getAntrean(minta("DESAINER", "/qc")), 403, "AKSES_DITOLAK");
    await galat(await getDetail(minta("DESAINER", `/qc/${cetak.qcId}`), konteks({ id: cetak.qcId })), 403, "AKSES_DITOLAK");
    await galat(await getDetail(minta("ADMIN", `/qc/bukan-uuid`), konteks({ id: "bukan-uuid" })), 404, "TIDAK_DITEMUKAN");
  });
});

describe("data QC tidak bisa diubah diam-diam", () => {
  it("hasil, butir, dan foto append-only; pemeriksaan tidak bisa dihapus dan putaran tidak mundur", async () => {
    const { qcId } = await sampaiQc(CETAK);
    await foto("ADMIN", qcId);
    await hasilOk("ADMIN", await detail("ADMIN", qcId), { hasil: "PERBAIKAN", penanggungJawabId: id("DESAINER") });
    for (const tabel of ["hasil_qc", "butir_qc", "foto_qc"]) {
      await expect(sql`UPDATE ${sql.table(tabel)} SET qc_id = qc_id WHERE qc_id = ${qcId}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
      await expect(sql`DELETE FROM ${sql.table(tabel)} WHERE qc_id = ${qcId}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
    }
    await expect(sql`DELETE FROM pemeriksaan_qc WHERE id = ${qcId}`.execute(dbMigrasi)).rejects.toThrow();
    await expect(sql`UPDATE pemeriksaan_qc SET putaran = 0 WHERE id = ${qcId}`.execute(dbMigrasi)).rejects.toThrow();
  });
});
