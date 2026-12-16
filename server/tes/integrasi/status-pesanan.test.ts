import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bacaStatusPesanan, lacakPesanan } from "@/app/(toko)/toko/_data/repositori-status";
import { POST as postBuat } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { GET as getTautan, POST as postTautan } from "@/app/api/v1/pesanan/[id]/tautan-status/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { POST as postFoto } from "@/app/api/v1/spk/[id]/foto/route";
import { GET as getStatus } from "@/app/api/v1/status/[kode]/route";
import { POST as postLacak } from "@/app/api/v1/status/lacak/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import {
  endpointLacakPesanan,
  endpointStatusPesanan,
  endpointTautanStatus,
  endpointTautanStatusBaru,
  type StatusPublik,
} from "@/kontrak/status-pesanan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { tanggalWib } from "@/umum/waktu";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, catatPembayaranUji, type BarisUji } from "../bantuan-pesanan";

/**
 * TASK-058 backend: tautan status pesanan dari basis data (F-055; TTS-01 sampai TTS-06; keputusan N73).
 * Setiap respons diperiksa dengan skema kontrak `status-pesanan` (KB-K). Angka uang di sini angka uji, bukan angka DAD.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);
vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const token = new Map<string, string>();
const idAkun = new Map<string, string>();
let folder = "";

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "dad-status-uji-"));
  aturPenyimpananBerkas(new PenyimpananDiskLokal(folder));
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
  const berlakuMulai = tanggalWib(new Date());
  await ubahPengaturan(db, { id: owner.id }, "kanal_whatsapp", { nilai: "+62 812-0000-0777", berlakuMulai, alasan: "Uji tautan status" });
  await ubahPengaturan(db, { id: owner.id }, "kanal_google_maps", { nilai: "https://maps.example.com/dad-uji", berlakuMulai, alasan: "Uji tautan status" });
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
const konteks = <P extends Record<string, string>>(p: P) => ({ params: Promise.resolve(p) });

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown, kepala: Record<string, string> = {}): Request {
  const biner = isi instanceof Uint8Array;
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": biner ? "application/octet-stream" : "application/json", ...kepala },
    body: isi === undefined ? undefined : biner ? (isi as Uint8Array<ArrayBuffer>) : JSON.stringify(isi),
  });
}

let ipUrut = 0;
/** Tiap permintaan publik memakai IP baru, kecuali diberi IP tetap untuk menguji pembatas laju. */
function mintaPublik(alamat: string, metode = "GET", isi?: unknown, ip?: string): Request {
  ipUrut += 1;
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip ?? `10.5.${String(Math.floor(ipUrut / 250))}.${String(ipUrut % 250)}`, "User-Agent": "HP Pelanggan Uji" },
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

const CETAK: BarisUji = { jalur: "CETAK", deskripsi: "Spanduk flexi 280 g", jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000 };
const PROYEK: BarisUji = { jalur: "PROYEK", deskripsi: "Neon box akrilik", jumlah: 1, satuan: "unit", hargaSatuanRp: 2_000_000 };
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7, 6, 5, 4, 3, 2]);

async function buat(baris: readonly BarisUji[], opsi: { jatahRevisi?: number | null; tenggat?: string | null } = {}): Promise<DetailPesanan> {
  const pw = await buatPenawaranUji(db, id("ADMIN"), { baris, jatahRevisi: opsi.jatahRevisi ?? null });
  return (
    await isiDari(
      await postBuat(
        minta("ADMIN", `/penawaran/${pw.penawaranId}/pesanan`, "POST", {
          kunciIdempotensi: randomUUID(),
          judul: "Pesanan uji tautan status",
          tenggat: opsi.tenggat ?? null,
          penanggungJawabId: null,
          catatan: null,
        }),
        konteks({ id: pw.penawaranId }),
      ),
      skemaResponsPesanan,
      201,
    )
  ).pesanan;
}

async function berhasil(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan, pekerjaanId: string | null = null): Promise<DetailPesanan> {
  const res = await postTindakan(
    minta(peran, `/pesanan/${p.id}/tindakan`, "POST", { kunciIdempotensi: randomUUID(), versiData: p.versiData, kode, pekerjaanId, alasan: null }),
    konteks({ id: p.id }),
  );
  if (res.status !== 200) throw new Error(`${kode}: ${String(res.status)} ${await res.text()}`);
  return skemaResponsPesanan.parse(await res.json()).pesanan;
}

async function totalPesanan(p: DetailPesanan): Promise<number> {
  const { total_rp } = await db.selectFrom("pesanan").select("total_rp").where("id", "=", p.id).executeTakeFirstOrThrow();
  return Number(total_rp);
}

/** Tautan status baru dari Admin; mengembalikan kodenya. */
async function kodeBaru(p: DetailPesanan, peran = "ADMIN"): Promise<string> {
  const hasil = await isiDari(await postTautan(minta(peran, `/pesanan/${p.id}/tautan-status`, "POST"), konteks({ id: p.id })), endpointTautanStatusBaru.respons.skema, 201);
  expect(hasil.tautanStatus.url).toMatch(/\/s\/[A-Za-z0-9_-]{22}$/);
  return hasil.tautanStatus.url.slice(-22);
}

async function status(kode: string): Promise<StatusPublik> {
  return (await isiDari(await getStatus(mintaPublik(`/status/${kode}`), konteks({ kode })), endpointStatusPesanan.respons.skema)).status;
}

function lacak(isi: unknown, ip?: string): Promise<Response> {
  return postLacak(mintaPublik("/status/lacak", "POST", isi, ip));
}

describe("tautan status staf (TTS-01)", () => {
  it("Admin membuat tautan; tautan yang sama bisa dibaca ulang; tautan baru mencabut yang lama dan tercatat di audit", async () => {
    const p = await buat([CETAK]);
    const kosong = await isiDari(await getTautan(minta("ADMIN", `/pesanan/${p.id}/tautan-status`), konteks({ id: p.id })), endpointTautanStatus.respons.skema);
    expect(kosong.tautanStatus).toBeNull();

    const awal = await urutanAuditTerakhir(db);
    const kode1 = await kodeBaru(p);
    const baca = await isiDari(await getTautan(minta("MANAGER", `/pesanan/${p.id}/tautan-status`), konteks({ id: p.id })), endpointTautanStatus.respons.skema);
    expect(baca.tautanStatus?.url).toMatch(new RegExp(`/s/${kode1}$`));
    expect((await status(kode1)).nomor).toBe(p.nomor);

    const kode2 = await kodeBaru(p, "OWNER");
    expect(kode2).not.toBe(kode1);
    await galat(await getStatus(mintaPublik(`/status/${kode1}`), konteks({ kode: kode1 })), 404, "TIDAK_DITEMUKAN");
    expect((await status(kode2)).nomor).toBe(p.nomor);

    const audit = (await bacaAuditSetelah(db, awal)).filter((a) => a.tindakan === "TAUTAN_STATUS_DIBUAT");
    expect(audit.map((a) => a.pelakuId)).toEqual([id("ADMIN"), id("OWNER")]);
    expect(audit[1].dataSebelum).toMatchObject({ tautanDicabut: [expect.any(String)] });
  });

  it("peran tanpa hak kelola pesanan ditolak, karena halaman status memuat angka uang", async () => {
    const p = await buat([CETAK]);
    for (const peran of ["DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"]) {
      await galat(await getTautan(minta(peran, `/pesanan/${p.id}/tautan-status`), konteks({ id: p.id })), 403, "AKSES_DITOLAK");
      await galat(await postTautan(minta(peran, `/pesanan/${p.id}/tautan-status`, "POST"), konteks({ id: p.id })), 403, "AKSES_DITOLAK");
    }
  });

  it("pesanan yang tidak ada menjawab tidak ditemukan", async () => {
    const lain = randomUUID();
    await galat(await postTautan(minta("ADMIN", `/pesanan/${lain}/tautan-status`, "POST"), konteks({ id: lain })), 404, "TIDAK_DITEMUKAN");
    await galat(await getTautan(minta("ADMIN", "/pesanan/bukan-uuid/tautan-status"), konteks({ id: "bukan-uuid" })), 404, "TIDAK_DITEMUKAN");
  });

  it("tanpa kunci server, url tautan aktif kosong dan staf membuat tautan baru", async () => {
    const p = await buat([CETAK]);
    vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", "");
    try {
      await kodeBaru(p);
      const baca = await isiDari(await getTautan(minta("ADMIN", `/pesanan/${p.id}/tautan-status`), konteks({ id: p.id })), endpointTautanStatus.respons.skema);
      expect(baca.tautanStatus).toMatchObject({ url: null });
    } finally {
      vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));
    }
  });
});

describe("isi halaman status (TTS-02, TTS-03)", () => {
  it("menunggu DP: ringkasan, garis waktu, pembayaran hanya dari dana terverifikasi, tanpa data pribadi", async () => {
    const p = await buat([CETAK], { tenggat: "2026-12-30" });
    const kode = await kodeBaru(p);
    const total = await totalPesanan(p);
    let s = await status(kode);
    expect(s).toMatchObject({
      kode,
      nomor: p.nomor,
      demo: false,
      jalur: "CETAK",
      judul: "Pesanan uji tautan status",
      perkiraanSelesai: "2026-12-30",
      status: "MENUNGGU_DP",
      item: [{ nama: "Spanduk flexi 280 g", jumlah: "2 lembar", jalur: "CETAK", status: "MENUNGGU_DP" }],
      desain: null,
      fotoProgres: [],
      pembayaran: { totalRp: total, terverifikasiRp: 0, sisaRp: total, menungguVerifikasi: false },
      serahTerima: null,
      kontak: { whatsapp: "6281200000777", tautanPeta: "https://maps.example.com/dad-uji" },
    });
    expect(s.riwayat.at(-1)?.status).toBe("MENUNGGU_DP");

    // Bukti yang belum dicocokkan tidak pernah dihitung sebagai diterima.
    await catatPembayaranUji(db, p.id, 100_000, "MENUNGGU_VERIFIKASI", id("ADMIN"), id("MANAGER"));
    s = await status(kode);
    expect(s.pembayaran).toEqual({ totalRp: total, terverifikasiRp: 0, sisaRp: total, menungguVerifikasi: true });

    const teks = JSON.stringify(s);
    const pl = await db
      .selectFrom("pesanan as x")
      .innerJoin("pelanggan as y", "y.id", "x.pelanggan_id")
      .select(["y.nama", "y.whatsapp"])
      .where("x.id", "=", p.id)
      .executeTakeFirstOrThrow();
    expect(teks).not.toContain(pl.nama);
    if (pl.whatsapp !== null) expect(teks).not.toContain(pl.whatsapp);
  });

  it("dana terverifikasi mengurangi sisa; pesanan lunas menampilkan sisa nol", async () => {
    const p = await buat([CETAK]);
    const kode = await kodeBaru(p);
    const total = await totalPesanan(p);
    await catatPembayaranUji(db, p.id, total, "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
    expect((await status(kode)).pembayaran).toEqual({ totalRp: total, terverifikasiRp: total, sisaRp: 0, menungguVerifikasi: false });
  });

  it("pesanan gabungan: status per item mengikuti pekerjaannya", async () => {
    const p = await buat([CETAK, PROYEK]);
    const kode = await kodeBaru(p);
    await catatPembayaranUji(db, p.id, await totalPesanan(p), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
    const cetak = p.pekerjaan.find((k) => k.jalur === "CETAK")?.id ?? "";
    await berhasil("ADMIN", p, "MULAI_PRODUKSI", cetak);
    const s = await status(kode);
    expect(s.jalur).toBe("GABUNGAN");
    expect(s.item).toEqual([
      { nama: "Spanduk flexi 280 g", jumlah: "2 lembar", jalur: "CETAK", status: "PRODUKSI" },
      { nama: "Neon box akrilik", jumlah: "1 unit", jalur: "PROYEK", status: "MENUNGGU_DP" },
    ]);
    expect(s.riwayat.at(-1)?.status).toBe(s.status);
  });

  it("desain: belum ada draf dengan sisa jatah revisi dari penawaran", async () => {
    const p = await buat([PROYEK], { jatahRevisi: 2 });
    const kode = await kodeBaru(p);
    await catatPembayaranUji(db, p.id, await totalPesanan(p), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
    await berhasil("ADMIN", p, "MULAI_DESAIN");
    const s = await status(kode);
    expect(s.status).toBe("PROSES_DESAIN");
    expect(s.desain).toEqual({ status: "BELUM_ADA", sisaRevisi: 2 });
    expect(s.riwayat.map((r) => r.status).slice(-2)).toEqual(["MENUNGGU_DP", "PROSES_DESAIN"]);
  });

  it("foto progres SPK tampil dengan alamat unduh bertanda dan nama tahapnya", async () => {
    const p = await buat([PROYEK]);
    const kode = await kodeBaru(p);
    await catatPembayaranUji(db, p.id, await totalPesanan(p), "TERVERIFIKASI", id("ADMIN"), id("MANAGER"));
    await berhasil("ADMIN", p, "MULAI_PRODUKSI");
    const spk = await db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id).executeTakeFirstOrThrow();
    const tahap = await db.selectFrom("tahap_spk").select(["id", "nama"]).where("spk_id", "=", spk.id).orderBy("urutan").executeTakeFirstOrThrow();
    const res = await postFoto(minta("PRODUKSI", `/spk/${spk.id}/foto`, "POST", PNG, { "X-Tahap-Id": tahap.id }), konteks({ id: spk.id }));
    expect(res.status).toBe(200);
    const s = await status(kode);
    expect(s.fotoProgres).toHaveLength(1);
    expect(s.fotoProgres[0].url).toMatch(/^\/api\/v1\/berkas\/unduh\?t=/);
    expect(s.fotoProgres[0].keterangan).toBe(`Foto progres: ${tahap.nama}`);
  });
});

describe("kode salah dan pembatas laju (TTS-06)", () => {
  it("kode salah, bentuk salah, atau dicabut selalu tidak ditemukan; setelah 10 gagal IP itu ditolak sementara", async () => {
    const p = await buat([CETAK]);
    const kode = await kodeBaru(p);
    const ip = "10.9.9.9";
    const salah = ["A".repeat(22), "terlalu-pendek", "DEMOdemoDEMOdemo0000st"];
    for (let i = 0; i < 10; i += 1) {
      const k = salah[i % salah.length];
      await galat(await getStatus(mintaPublik(`/status/${k}`, "GET", undefined, ip), konteks({ kode: k })), 404, "TIDAK_DITEMUKAN");
    }
    await galat(await getStatus(mintaPublik(`/status/${kode}`, "GET", undefined, ip), konteks({ kode })), 429, "TERLALU_BANYAK_PERMINTAAN");
    expect((await status(kode)).nomor).toBe(p.nomor);
  });
});

describe("lacak dengan nomor pesanan dan 4 angka WhatsApp (TTS-06)", () => {
  async function akhiran(p: DetailPesanan): Promise<string> {
    const { whatsapp } = await db
      .selectFrom("pesanan as x")
      .leftJoin("pelanggan as y", "y.id", "x.pelanggan_id")
      .select(sql<string>`coalesce(x.whatsapp_pelanggan, y.whatsapp)`.as("whatsapp"))
      .where("x.id", "=", p.id)
      .executeTakeFirstOrThrow();
    return whatsapp.replace(/\D/g, "").slice(-4);
  }

  it("cocok: mengembalikan tautan aktif yang sama; belum ada tautan: sistem membuatnya dan mencatat audit", async () => {
    const p = await buat([CETAK]);
    const empat = await akhiran(p);
    const awal = await urutanAuditTerakhir(db);
    const pertama = await isiDari(await lacak({ nomor: p.nomor.toLowerCase(), akhiranWhatsapp: empat }), endpointLacakPesanan.respons.skema);
    expect((await status(pertama.kode)).nomor).toBe(p.nomor);
    const audit = (await bacaAuditSetelah(db, awal)).filter((a) => a.tindakan === "TAUTAN_STATUS_DIBUAT");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ pelakuId: null, dataSesudah: { sumber: "LACAK_PELANGGAN" } });

    const kedua = await isiDari(await lacak({ nomor: p.nomor, akhiranWhatsapp: empat }), endpointLacakPesanan.respons.skema);
    expect(kedua.kode).toBe(pertama.kode);
  });

  it("tanpa kunci server, lacak mengganti tautan lama dengan tautan baru", async () => {
    const p = await buat([CETAK]);
    const empat = await akhiran(p);
    vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", "");
    try {
      const a = await isiDari(await lacak({ nomor: p.nomor, akhiranWhatsapp: empat }), endpointLacakPesanan.respons.skema);
      const b = await isiDari(await lacak({ nomor: p.nomor, akhiranWhatsapp: empat }), endpointLacakPesanan.respons.skema);
      expect(b.kode).not.toBe(a.kode);
      await galat(await getStatus(mintaPublik(`/status/${a.kode}`), konteks({ kode: a.kode })), 404, "TIDAK_DITEMUKAN");
      expect((await status(b.kode)).nomor).toBe(p.nomor);
    } finally {
      vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));
    }
  });

  it("nomor salah dan 4 angka salah memberi jawaban yang sama; isian tidak sah ditolak validasi", async () => {
    const p = await buat([CETAK]);
    const empat = await akhiran(p);
    const lain = empat === "0000" ? "1111" : "0000";
    const a = await galat(await lacak({ nomor: p.nomor, akhiranWhatsapp: lain }), 404, "TIDAK_DITEMUKAN");
    const b = await galat(await lacak({ nomor: "PSN-1999-9999", akhiranWhatsapp: empat }), 404, "TIDAK_DITEMUKAN");
    expect(a).toBe(b);
    await galat(await lacak({ nomor: p.nomor, akhiranWhatsapp: "12" }), 400, "VALIDASI_GAGAL");
  });

  it("setelah 5 percobaan gagal dari satu IP, lacak yang benar pun ditolak sementara", async () => {
    const p = await buat([CETAK]);
    const empat = await akhiran(p);
    const ip = "10.8.8.8";
    for (let i = 0; i < 5; i += 1) await galat(await lacak({ nomor: "PSN-1999-0000", akhiranWhatsapp: "0000" }, ip), 404, "TIDAK_DITEMUKAN");
    await galat(await lacak({ nomor: p.nomor, akhiranWhatsapp: empat }, ip), 429, "TERLALU_BANYAK_PERMINTAAN");
    await isiDari(await lacak({ nomor: p.nomor, akhiranWhatsapp: empat }), endpointLacakPesanan.respons.skema);
  });
});

describe("halaman status memakai basis data saat sumber data api", () => {
  it("membaca status dan melacak lewat layanan yang sama; kode salah menjadi halaman tidak ditemukan", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", "api");
    try {
      const p = await buat([CETAK]);
      const kode = await kodeBaru(p);
      const klien = { ip: "10.7.0.1", perangkat: "HP Pelanggan Uji" };
      expect((await bacaStatusPesanan(kode, klien))?.nomor).toBe(p.nomor);
      expect(await bacaStatusPesanan("A".repeat(22), klien)).toBeUndefined();
      const { whatsapp } = await db
        .selectFrom("pesanan as x")
        .leftJoin("pelanggan as y", "y.id", "x.pelanggan_id")
        .select(sql<string>`coalesce(x.whatsapp_pelanggan, y.whatsapp)`.as("whatsapp"))
        .where("x.id", "=", p.id)
        .executeTakeFirstOrThrow();
      const hasil = await lacakPesanan({ nomor: p.nomor, akhiranWhatsapp: whatsapp.replace(/\D/g, "").slice(-4) }, { ip: "10.7.0.2", perangkat: null });
      expect(hasil).toEqual({ ok: true, status: 200, data: { kode } });
      const salah = await lacakPesanan({ nomor: "PSN-1999-0001", akhiranWhatsapp: "0000" }, { ip: "10.7.0.3", perangkat: null });
      expect(salah).toMatchObject({ ok: false, galat: { kode: "TIDAK_DITEMUKAN" } });
    } finally {
      vi.stubEnv("NEXT_PUBLIC_SUMBER_DATA", "contoh");
    }
  });
});
