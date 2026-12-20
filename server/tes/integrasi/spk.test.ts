import { bacaAlur } from "@/modul/master/alur";
import { kelolaMaster } from "@/modul/master/operasional";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { GET as getAntrean } from "@/app/api/v1/spk/route";
import { GET as getDetail } from "@/app/api/v1/spk/[id]/route";
import { GET as getBerkasSpk } from "@/app/api/v1/spk/[id]/berkas/[berkasId]/route";
import { POST as postFoto } from "@/app/api/v1/spk/[id]/foto/route";
import { GET as getFoto } from "@/app/api/v1/spk/[id]/foto/[fotoId]/route";
import { POST as postKendala } from "@/app/api/v1/spk/[id]/kendala/route";
import { POST as postKlarifikasi } from "@/app/api/v1/spk/[id]/klarifikasi/route";
import { POST as postJawab } from "@/app/api/v1/spk/[id]/klarifikasi/jawab/route";
import { POST as postTahap } from "@/app/api/v1/spk/[id]/tahap/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { skemaResponsAntreanSpk, skemaResponsSpk, type DetailSpk } from "@/kontrak/spk/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";

/**
 * TASK-052: SPK dan antrean produksi lewat API (F-052; SPK-01 sampai SPK-04, SPK-06; U06; keputusan N70).
 * Setiap respons diperiksa dengan skema kontrak `spk` (KB-K). Angka uang di sini angka uji, bukan harga DAD.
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
  folder = await mkdtemp(join(tmpdir(), "dad-spk-uji-"));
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

async function buat(baris: readonly BarisUji[], tenggat: string | null = null): Promise<DetailPesanan> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris });
  const res = await postBuat(
    minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", { kunciIdempotensi: randomUUID(), judul: "Pesanan uji SPK", tenggat, penanggungJawabId: null, catatan: null }),
    konteks({ id: pw.penawaranId }),
  );
  expect(res.status).toBe(201);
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

/** DP terverifikasi sebesar total pesanan (dicatat Admin, diverifikasi Manager). */
async function lunasiDp(p: DetailPesanan): Promise<void> {
  const { total_rp } = await db.selectFrom("pesanan").select("total_rp").where("id", "=", p.id).executeTakeFirstOrThrow();
  await catatPembayaranUji(db, p.id, Number(total_rp), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
}

/** Pesanan satu jalur yang langsung masuk produksi (file final dari pelanggan). */
async function siapProduksi(baris: BarisUji, tenggat: string | null = null): Promise<{ pesanan: DetailPesanan; spkId: string }> {
  const p = await buat([baris], tenggat);
  await lunasiDp(p);
  const sesudah = await berhasil("ADMIN", p, "MULAI_PRODUKSI");
  const spk = await db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id).executeTakeFirstOrThrow();
  return { pesanan: sesudah, spkId: spk.id };
}

async function detail(peran: string, spkId: string): Promise<DetailSpk> {
  const res = await getDetail(minta(peran, `/spk/${spkId}`), konteks({ id: spkId }));
  if (res.status !== 200) throw new Error(`detail: ${String(res.status)} ${await res.text()}`);
  return skemaResponsSpk.parse(await res.json()).spk;
}

async function tahap(peran: string, s: DetailSpk, aksi: "MULAI" | "SELESAI", ubah: { tahapId?: string; versiData?: number } = {}): Promise<Response> {
  const aktif = s.tahap.find((t) => t.status !== "SELESAI");
  return postTahap(
    minta(peran, `/spk/${s.id}/tahap`, "POST", { kunciIdempotensi: randomUUID(), versiData: ubah.versiData ?? s.versiData, tahapId: ubah.tahapId ?? aktif?.id ?? "", aksi }),
    konteks({ id: s.id }),
  );
}

async function tahapOk(peran: string, s: DetailSpk, aksi: "MULAI" | "SELESAI"): Promise<DetailSpk> {
  const res = await tahap(peran, s, aksi);
  if (res.status !== 200) throw new Error(`tahap ${aksi}: ${String(res.status)} ${await res.text()}`);
  return skemaResponsSpk.parse(await res.json()).spk;
}

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7, 7, 1, 2, 3, 4]);
const PNG_LAIN = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9, 9, 1, 2, 3, 4]);
const PDF = new TextEncoder().encode("%PDF-1.4 uji");

describe("penerbitan SPK (SPK-01, SPK-02, U06)", () => {
  it("SPK tidak terbit sebelum DP terverifikasi; sesudahnya terbit otomatis bersama masuk produksi", async () => {
    const p = await buat([CETAK], "2026-01-10");
    await galat(await tindakan("ADMIN", p, "MULAI_PRODUKSI"), 409, "DP_BELUM_TERVERIFIKASI");
    expect(await db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id).execute()).toHaveLength(0);

    await lunasiDp(p);
    const penanda = await urutanAuditTerakhir(db);
    await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    const { id: spkId } = await db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id).executeTakeFirstOrThrow();
    const s = await detail("ADMIN", spkId);
    expect(s.nomor).toMatch(/^SPK-\d{4}-\d{4}$/);
    expect(s).toMatchObject({ jalur: "CETAK", status: "SIAP_DIKERJAKAN", tahapSelesai: 0, tahapTotal: 3, demo: false, lokasi: null, terlambat: true, tenggat: "2026-01-10" });
    expect(s.tahap.map((t) => t.nama)).toEqual(["Persiapan file dan bahan", "Cetak", "Finishing"]);
    expect(s.spesifikasi).toEqual([{ label: "Spanduk flexi 280 g", nilai: "2 lembar · 300 × 100 cm · Mata ayam 4 sudut" }]);
    expect(s.penanggungJawab.length).toBe(1);
    expect(s.tindakan.map((t) => t.kode)).toEqual(["MULAI_TAHAP", "UNGGAH_FOTO", "CATAT_KENDALA", "MINTA_KLARIFIKASI"]);
    // Pelaksana tidak melihat uang sama sekali.
    expect(JSON.stringify(s)).not.toMatch(/Rp"|150000|harga/i);
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(expect.arrayContaining(["PESANAN_TINDAKAN", "SPK_TERBIT"]));
  });

  it("salinan SPK terkunci: spesifikasi tidak bisa diubah dan SPK tidak bisa dihapus", async () => {
    const { spkId } = await siapProduksi(CETAK);
    await expect(sql`UPDATE spk SET spesifikasi = '[{"label":"x","nilai":"y"}]' WHERE id = ${spkId}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`DELETE FROM spk WHERE id = ${spkId}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });
});

describe("antrean per peran (SPK-03, N64 c)", () => {
  it("Desainer melihat cetak, Kepala produksi melihat proyek, Manager hanya melihat", async () => {
    const p = await buat([PROYEK, CETAK]);
    await lunasiDp(p);
    const cetak = p.pekerjaan.find((k) => k.jalur === "CETAK")?.id ?? "";
    const proyek = p.pekerjaan.find((k) => k.jalur === "PROYEK")?.id ?? "";
    const p2 = await berhasil("ADMIN", p, "MULAI_PRODUKSI", cetak);
    await berhasil("KEPALA_PRODUKSI", p2, "MULAI_PRODUKSI", proyek);

    const antrean = async (peran: string, kueri = "") => {
      const res = await getAntrean(minta(peran, `/spk${kueri}`));
      expect(res.status).toBe(200);
      return skemaResponsAntreanSpk.parse(await res.json());
    };
    const desainer = await antrean("DESAINER");
    expect(desainer).toMatchObject({ tab: "CETAK", tabTersedia: ["CETAK", "TERTAHAN"], jumlahPerTab: { CETAK: 1, TERTAHAN: 0 } });
    const kepala = await antrean("KEPALA_PRODUKSI");
    expect(kepala).toMatchObject({ tab: "PROYEK", tabTersedia: ["PROYEK", "TERTAHAN"] });
    expect(kepala.spk.map((s) => s.jalur)).toEqual(["PROYEK"]);
    const manajer = await antrean("MANAGER", "?tab=PROYEK");
    expect(manajer.tabTersedia).toEqual(["CETAK", "PROYEK", "TERTAHAN"]);
    await galat(await getAntrean(minta("DESAINER", "/spk?tab=PROYEK")), 403, "AKSES_DITOLAK");
    // Hanya pekerjaan saya: penanggung jawab SPK disalin dari penanggung jawab pesanan.
    const pj = await db.selectFrom("penanggung_jawab_spk").select("pengguna_id").execute();
    const [peranPj] = [...idAkun.entries()].find(([, v]) => v === pj[0].pengguna_id) ?? ["?"];
    expect(pj.every((x) => x.pengguna_id === pj[0].pengguna_id)).toBe(true);
    expect((await antrean(peranPj, "?tab=PROYEK&pelaksana=SAYA")).spk).toHaveLength(1);
    expect((await antrean("PRODUKSI", "?pelaksana=SAYA")).spk).toHaveLength(0);

    const spkProyek = kepala.spk[0].id;
    await galat(await getDetail(minta("DESAINER", `/spk/${spkProyek}`), konteks({ id: spkProyek })), 403, "AKSES_DITOLAK");
    const lihat = await detail("MANAGER", spkProyek);
    expect(lihat.tindakan).toEqual([]);
    await galat(await tahap("MANAGER", lihat, "MULAI"), 403, "AKSES_DITOLAK");
    await galat(await getDetail(minta("ADMIN", `/spk/${randomUUID()}`), konteks({ id: randomUUID() })), 404, "TIDAK_DITEMUKAN");
  });
});

describe("tahap berurutan dan selesai produksi (SPK-04)", () => {
  it("hanya tahap aktif yang bisa diubah; tahap terakhir selesai memindahkan pekerjaan ke QC", async () => {
    const { pesanan, spkId } = await siapProduksi(PROYEK);
    let s = await detail("PRODUKSI", spkId);
    // Tombol selesai produksi di pesanan ditolak selama tahap SPK belum selesai.
    const tolak = await tindakan("ADMIN", pesanan, "SELESAI_PRODUKSI");
    expect(await tolak.clone().text()).toContain("SPK");
    await galat(tolak, 409, "TRANSISI_TIDAK_SAH");
    await galat(await tahap("PRODUKSI", s, "MULAI", { tahapId: s.tahap[1].id }), 409, "TRANSISI_TIDAK_SAH");
    await galat(await tahap("PRODUKSI", s, "SELESAI"), 409, "TRANSISI_TIDAK_SAH");
    s = await tahapOk("PRODUKSI", s, "MULAI");
    expect(s).toMatchObject({ status: "DIKERJAKAN", tahapAktif: { urutan: 1 } });
    const simpan = (data: unknown) => kelolaMaster(db, { id:id("OWNER"),nama:"Pemilik",peran:"OWNER" }, { data, kunciIdempotensi: randomUUID() });
    const kode = "UJI-SPK";
    await simpan({aksi:"BAHAN", kode,nama:"Bahan produksi",satuan:"LBR"});
    await simpan({aksi:"PEMASOK",nama:"Mitra",nomor:null});
    const awal = await bacaAlur(db,true);
    await simpan({aksi:"MUTASI",kode,pemasok:awal.pemasok[0].id,jumlah:5000,harga:500,referensi:"Nota"});
    await simpan({aksi:"ALUR",isi:{jenis:"PAKAI",id:s.id,kode,jumlah:1500,harga:500}});
    const akhir = await bacaAlur(db,true);
    expect(akhir.stok.find(b=>b.kode===kode)?.stok).toBe(3500);
    expect(akhir.laba.some(x=>x.bahan===750)).toBe(true);
    expect(s.tahap[0]).toMatchObject({ status: "DIKERJAKAN", oleh: { id: id("PRODUKSI") } });
    await galat(await tahap("PRODUKSI", s, "SELESAI", { versiData: s.versiData - 1 }), 409, "SPK_SUDAH_DIUBAH");

    for (let i = 0; i < 3; i += 1) {
      if (s.tahap[i].status === "BELUM") s = await tahapOk("PRODUKSI", s, "MULAI");
      s = await tahapOk("PRODUKSI", s, "SELESAI");
    }
    expect(s).toMatchObject({ status: "SELESAI", tahapSelesai: 3, tahapAktif: null, tindakan: [] });
    const k = await db.selectFrom("pekerjaan").select("status").where("pesanan_id", "=", pesanan.id).executeTakeFirstOrThrow();
    expect(k.status).toBe("QC");
    const riwayat = await db.selectFrom("riwayat_status_pesanan").select(["tindakan", "ke_status"]).where("pesanan_id", "=", pesanan.id).orderBy("pada", "desc").executeTakeFirstOrThrow();
    expect(riwayat).toEqual({ tindakan: "SELESAI_PRODUKSI", ke_status: "QC" });
    const log = await db.selectFrom("log_produksi").select("jenis").where("spk_id", "=", spkId).execute();
    expect(log.filter((l) => l.jenis === "TAHAP_SELESAI")).toHaveLength(3);
    await galat(await tahap("PRODUKSI", s, "MULAI", { tahapId: s.tahap[2].id }), 409, "TRANSISI_TIDAK_SAH");
  });

  it("kirim ulang dengan kunci sama tidak mengulang perubahan", async () => {
    const { spkId } = await siapProduksi(CETAK);
    const s = await detail("DESAINER", spkId);
    const isi = { kunciIdempotensi: randomUUID(), versiData: s.versiData, tahapId: s.tahap[0].id, aksi: "MULAI" };
    const a = await postTahap(minta("DESAINER", `/spk/${spkId}/tahap`, "POST", isi), konteks({ id: spkId }));
    const b = await postTahap(minta("DESAINER", `/spk/${spkId}/tahap`, "POST", isi), konteks({ id: spkId }));
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await db.selectFrom("log_produksi").select("id").where("spk_id", "=", spkId).execute()).toHaveLength(1);
  });
});

describe("kendala dan klarifikasi (SPK-04, SPK-06)", () => {
  it("klarifikasi menahan SPK sampai dijawab Owner, Admin, atau Kepala produksi; kendala tetap bisa dicatat", async () => {
    const { spkId } = await siapProduksi(PROYEK);
    let s = await tahapOk("PRODUKSI", await detail("PRODUKSI", spkId), "MULAI");
    const res = await postKlarifikasi(
      minta("PRODUKSI", `/spk/${spkId}/klarifikasi`, "POST", { kunciIdempotensi: randomUUID(), versiData: s.versiData, alasan: "Ukuran rangka di gambar beda dengan lokasi." }),
      konteks({ id: spkId }),
    );
    expect(res.status).toBe(201);
    s = skemaResponsSpk.parse(await res.json()).spk;
    expect(s.status).toBe("TERTAHAN");
    expect(s.tindakan.find((t) => t.kode === "JAWAB_KLARIFIKASI")).toMatchObject({ boleh: false });
    await galat(await tahap("PRODUKSI", s, "SELESAI"), 409, "SPK_TERTAHAN");

    const kendala = await postKendala(minta("PRODUKSI", `/spk/${spkId}/kendala`, "POST", { kunciIdempotensi: randomUUID(), catatan: "Bahan akrilik telat datang." }), konteks({ id: spkId }));
    expect(kendala.status).toBe(201);
    s = skemaResponsSpk.parse(await kendala.json()).spk;
    expect(s.kendala.map((k) => k.catatan)).toEqual(["Bahan akrilik telat datang."]);

    const jawab = (peran: string) =>
      postJawab(minta(peran, `/spk/${spkId}/klarifikasi/jawab`, "POST", { kunciIdempotensi: randomUUID(), versiData: s.versiData, jawaban: "Pakai ukuran lokasi, 120 cm." }), konteks({ id: spkId }));
    await galat(await jawab("PRODUKSI"), 403, "AKSES_DITOLAK");
    const ok = await jawab("KEPALA_PRODUKSI");
    expect(ok.status).toBe(200);
    s = skemaResponsSpk.parse(await ok.json()).spk;
    expect(s.status).toBe("DIKERJAKAN");
    expect(s.klarifikasi[0]).toMatchObject({ jawaban: "Pakai ukuran lokasi, 120 cm.", dijawabOleh: { id: id("KEPALA_PRODUKSI") } });
    await expect(sql`UPDATE log_produksi SET catatan = 'diubah sekali' WHERE spk_id = ${spkId}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
  });
});

describe("foto progres (SPK-04, N64 f)", () => {
  it("foto tersimpan sekali walau dikirim ulang, terbuka untuk Produksi tanpa hak desain", async () => {
    const { spkId } = await siapProduksi(PROYEK);
    const s = await detail("PRODUKSI", spkId);
    const kirim = (isi: Uint8Array, tahapId = s.tahap[0].id) => postFoto(minta("PRODUKSI", `/spk/${spkId}/foto`, "POST", isi, { "X-Tahap-Id": tahapId }), konteks({ id: spkId }));
    const a = await kirim(PNG);
    expect(a.status).toBe(200);
    const sesudah = skemaResponsSpk.parse(await a.json()).spk;
    expect(sesudah.foto).toHaveLength(1);
    expect(sesudah.foto[0]).toMatchObject({ tipe: "image/png", tahapId: s.tahap[0].id, oleh: { id: id("PRODUKSI") } });
    expect(sesudah.versiData).toBe(s.versiData);
    const b = await kirim(PNG);
    expect(skemaResponsSpk.parse(await b.json()).spk.foto).toHaveLength(1);
    await galat(await kirim(PDF), 415, "BERKAS_TIDAK_DIDUKUNG");
    await galat(await kirim(PNG_LAIN, randomUUID()), 409, "TRANSISI_TIDAK_SAH");

    const fotoId = sesudah.foto[0].id;
    const isi = await getFoto(minta("PRODUKSI", sesudah.foto[0].url.replace("/api/v1", "")), konteks({ id: spkId, fotoId }));
    expect(isi.status).toBe(200);
    expect(isi.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await isi.arrayBuffer())).toEqual(PNG);
    // File final hanya berkas pesanan SPK ini; foto tidak bisa dibuka lewat jalur file final.
    const foto = await db.selectFrom("foto_progres").select("berkas_id").where("id", "=", fotoId).executeTakeFirstOrThrow();
    await galat(await getBerkasSpk(minta("PRODUKSI", `/spk/${spkId}/berkas/${foto.berkas_id}`), konteks({ id: spkId, berkasId: foto.berkas_id })), 404, "TIDAK_DITEMUKAN");
    await galat(await getFoto(minta("DESAINER", `/spk/${spkId}/foto/${fotoId}`), konteks({ id: spkId, fotoId })), 403, "AKSES_DITOLAK");
  });
});
