import { bacaAlur } from "@/modul/master/alur";
import { kelolaMaster } from "@/modul/master/operasional";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getDaftar } from "@/app/api/v1/persetujuan/route";
import { GET as getDetail } from "@/app/api/v1/persetujuan/[id]/route";
import { POST as postKeputusan } from "@/app/api/v1/persetujuan/[id]/keputusan/route";
import type * as ModulKoneksi from "@/db/koneksi";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import {
  skemaResponsDaftarPersetujuan,
  skemaResponsPersetujuan,
  type PermintaanPersetujuan,
} from "@/kontrak/persetujuan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { buatSesi } from "@/modul/akses/sesi";
import type * as ModulAudit from "@/modul/audit/layanan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { ajukanPersetujuan, type IsiPengajuan, type PemohonPersetujuan } from "@/modul/persetujuan/ajukan";
import { daftarPersetujuan, detailPersetujuan } from "@/modul/persetujuan/baca";
import { pastikanDisetujui } from "@/modul/persetujuan/periksa";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { GalatAplikasi, type KodeGalat } from "@/umum/galat";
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

/**
 * TASK-016: antrean persetujuan (F-016; APV-01, APV-02, R09, R10, R13).
 * Kriteria:
 * - Pemohon tidak bisa menyetujui permintaannya sendiri (APV-02, R09): diperiksa server dan `CHECK` basis data.
 * - Nilai di atas batas masuk antrean; di bawah batas tidak (APV-01). Batas dibaca dari pengaturan (A5).
 * - Pemanggil menunggu `DISETUJUI` sebelum lanjut; notifikasi ke Owner disiapkan sebagai kejadian.
 */

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const db = buatDbAplikasiTes();
const dbMigrasi = buatDbMigrasiTes();
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<typeof ModulKoneksi>()), ambilDb: () => db }));

/** Saklar untuk membuat `catatAudit()` gagal, agar terbukti keputusan ikut batal (R10). */
const auditGagal = vi.hoisted(() => ({ aktif: false }));
vi.mock("@/modul/audit/layanan", async (asli) => {
  const modul = await asli<typeof ModulAudit>();
  return {
    ...modul,
    catatAudit: (...argumen: Parameters<typeof modul.catatAudit>) =>
      auditGagal.aktif ? Promise.reject(new Error("Audit uji gagal.")) : modul.catatAudit(...argumen),
  };
});

const SANDI = "sandi-uji-panjang-1";
type PeranUji = "OWNER" | "MANAGER" | "ADMIN" | "KEPALA_PRODUKSI" | "DESAINER";
interface AkunUji extends PemohonPersetujuan {
  nama: string;
  token: string;
}
const akun = {} as Record<PeranUji, AkunUji>;
/** Admin kedua, untuk memastikan Admin hanya melihat permintaannya sendiri. */
let adminLain: AkunUji;

/** Waktu WIB tertentu, misalnya `wib("2027-01-01T09:00")`. */
const wib = (waktu: string): Date => new Date(`${waktu}:00+07:00`);

async function sesiUntuk(penggunaId: string): Promise<string> {
  return (await denganTransaksi(db, (trx) => buatSesi(trx, penggunaId, "Perangkat Uji"))).token;
}

async function tambahAkun(peran: PeranUji, nama: string, nomorHp: string, idOwner: string): Promise<AkunUji> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES (${nama}, ${nomorHp}, ${await hashKataSandi(SANDI)}, ${idOwner}) RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = ${peran}`.execute(db);
  return { id: rows[0].id, peran, nama, token: await sesiUntuk(rows[0].id) };
}

async function harapGalat(janji: Promise<unknown>, kode: KodeGalat, pesan?: string | RegExp): Promise<void> {
  const galat = await janji.then(
    () => null,
    (g: unknown) => g,
  );
  expect(galat).toBeInstanceOf(GalatAplikasi);
  expect((galat as GalatAplikasi).kode).toBe(kode);
  if (pesan !== undefined) expect((galat as GalatAplikasi).pesan).toMatch(pesan);
}

/** Galat PostgreSQL dari kueri langsung (untuk menguji batasan basis data). */
async function galatDb(janji: Promise<unknown>): Promise<{ code?: string; message: string }> {
  const galat = await janji.then(
    () => null,
    (g: unknown) => g,
  );
  expect(galat, "kueri seharusnya ditolak basis data").toBeInstanceOf(Error);
  return galat as { code?: string; message: string };
}

const isiDiskon = (nominalRp: number | null, rujukanId: string = randomUUID()): IsiPengajuan => ({
  jenis: "DISKON",
  ringkasan: "Diskon penawaran spanduk Kafe Senja",
  nominalRp,
  rujukan: { jenis: "PENAWARAN", id: rujukanId, nomor: "PNW-UJI-0012" },
  rincian: [
    { label: "Pelanggan", nilai: "Kafe Senja" },
    { label: "Diskon diminta", nilai: "Rp50.000" },
  ],
  lampiran: [{ nama: "Percakapan WhatsApp pelanggan.png", url: "/lampiran/uji.png" }],
});

const isiVoid = (): IsiPengajuan => ({
  jenis: "VOID",
  ringkasan: "Void transaksi kasir stempel",
  nominalRp: 45_000,
  rujukan: { jenis: "TRANSAKSI_KASIR", id: randomUUID(), nomor: "KSR-UJI-0098" },
  rincian: [{ label: "Alasan pemohon", nilai: "Terinput dua kali" }],
  lampiran: [],
});

const ajukan = (pemohon: PemohonPersetujuan, isi: IsiPengajuan, sekarang?: Date) =>
  denganTransaksi(db, (trx) => ajukanPersetujuan(trx, pemohon, isi, { sekarang }));

/** Ajukan permintaan yang pasti masuk antrean; mengembalikan id dan nomornya. */
async function ajukanAntre(pemohon: PemohonPersetujuan, isi: IsiPengajuan = isiDiskon(50_000)) {
  const hasil = await ajukan(pemohon, isi);
  if (!hasil.perluPersetujuan) throw new Error("Permintaan uji seharusnya masuk antrean.");
  return hasil;
}

const putuskan = (pelaku: AkunUji, id: string, keputusan: "SETUJU" | "TOLAK", alasan: string | null = null) =>
  putuskanPersetujuan(db, pelaku, id, { keputusan, alasan });

function permintaanHttp(token: string, metode = "GET", isi?: unknown): Request {
  return new Request("http://localhost/api/v1/persetujuan", {
    method: metode,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const idOwner = (await buatAkunOwnerAwal(db, { nama: "Surya Uji", nomorHp: "081600000001", kataSandi: SANDI })).id;
  akun.OWNER = { id: idOwner, peran: "OWNER", nama: "Surya Uji", token: await sesiUntuk(idOwner) };
  akun.MANAGER = await tambahAkun("MANAGER", "Ananda Uji", "081600000002", idOwner);
  akun.ADMIN = await tambahAkun("ADMIN", "Ayura Uji", "081600000003", idOwner);
  akun.KEPALA_PRODUKSI = await tambahAkun("KEPALA_PRODUKSI", "Heru Uji", "081600000004", idOwner);
  akun.DESAINER = await tambahAkun("DESAINER", "Bima Uji", "081600000005", idOwner);
  adminLain = await tambahAkun("ADMIN", "Admin Lain Uji", "081600000006", idOwner);
});

beforeEach(async () => {
  auditGagal.aktif = false;
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataPersetujuan(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("batas nominal dari pengaturan (APV-01, A5)", () => {
  it("normal: diskon Rp50.000 masuk antrean Owner (U08)", async () => {
    const hasil = await ajukan(akun.ADMIN, isiDiskon(50_000));
    expect(hasil).toMatchObject({ perluPersetujuan: true, status: "MENUNGGU" });
  });

  it("batas: diskon tepat Rp30.000 tidak masuk antrean; Rp30.001 masuk", async () => {
    expect(await ajukan(akun.ADMIN, isiDiskon(30_000))).toEqual({ perluPersetujuan: false, sebab: "DI_BAWAH_BATAS" });
    expect(await ajukan(akun.ADMIN, isiDiskon(30_001))).toMatchObject({ perluPersetujuan: true });
  });

  it("di bawah batas tidak membuat baris persetujuan maupun kejadian", async () => {
    await ajukan(akun.ADMIN, isiDiskon(10_000));
    const jumlah = await sql<{ p: number; k: number }>`
      SELECT (SELECT count(*)::int FROM persetujuan) AS p, (SELECT count(*)::int FROM kejadian) AS k`.execute(db);
    expect(jumlah.rows[0]).toEqual({ p: 0, k: 0 });
  });

  it("batas dibaca dari pengaturan, tidak ditulis mati: setelah Owner menaikkan batas, Rp50.000 tidak lagi masuk", async () => {
    const sekarang = new Date();
    await ubahPengaturan(
      db,
      { id: akun.OWNER.id },
      "batas_persetujuan_owner",
      { nilai: 60_000, berlakuMulai: tanggalWib(sekarang), alasan: "Uji batas persetujuan" },
      { sekarang },
    );
    expect(await ajukan(akun.ADMIN, isiDiskon(50_000))).toEqual({ perluPersetujuan: false, sebab: "DI_BAWAH_BATAS" });
    expect(await ajukan(akun.ADMIN, isiDiskon(60_001))).toMatchObject({ perluPersetujuan: true });
  });

  it("kegiatan yang selalu wajib disetujui (void) masuk antrean walau nilainya kecil", async () => {
    expect(await ajukan(akun.ADMIN, { ...isiVoid(), nominalRp: 1_000 })).toMatchObject({ perluPersetujuan: true });
    expect(await ajukan(akun.ADMIN, { ...isiVoid(), nominalRp: null })).toMatchObject({ perluPersetujuan: true });
  });

  it("terlarang: kegiatan berbatas tanpa nominal, nominal pecahan, atau negatif ditolak VALIDASI_GAGAL", async () => {
    await harapGalat(ajukan(akun.ADMIN, isiDiskon(null)), "VALIDASI_GAGAL", /nominal/i);
    await harapGalat(ajukan(akun.ADMIN, isiDiskon(50_000.5)), "VALIDASI_GAGAL");
    await harapGalat(ajukan(akun.ADMIN, isiDiskon(-1)), "VALIDASI_GAGAL");
  });

  it("terlarang: ringkasan kosong atau jenis tak dikenal ditolak VALIDASI_GAGAL", async () => {
    await harapGalat(ajukan(akun.ADMIN, { ...isiDiskon(50_000), ringkasan: "  " }), "VALIDASI_GAGAL");
    await harapGalat(ajukan(akun.ADMIN, { ...isiDiskon(50_000), jenis: "LAINNYA" as never }), "VALIDASI_GAGAL");
  });

  it("Owner tidak menunggu persetujuan dirinya sendiri; tindakannya tetap tercatat di jejak audit modul pemanggil", async () => {
    expect(await ajukan(akun.OWNER, isiDiskon(500_000))).toEqual({ perluPersetujuan: false, sebab: "PEMOHON_OWNER" });
  });

  it("satu objek hanya punya satu permintaan menunggu per jenis (PERSETUJUAN_SUDAH_DIAJUKAN)", async () => {
    const rujukanId = randomUUID();
    const pertama = await ajukanAntre(akun.ADMIN, isiDiskon(50_000, rujukanId));
    await harapGalat(ajukan(akun.ADMIN, isiDiskon(70_000, rujukanId)), "PERSETUJUAN_SUDAH_DIAJUKAN", pertama.nomor);
    // Setelah diputuskan, permintaan baru untuk objek yang sama boleh diajukan lagi.
    await putuskan(akun.OWNER, pertama.id, "TOLAK", "Diskon terlalu besar");
    expect(await ajukan(akun.ADMIN, isiDiskon(40_000, rujukanId))).toMatchObject({ perluPersetujuan: true });
  });
});

describe("pengajuan: langkah, salinan, nomor, kejadian, dan jejak audit", () => {
  it("menyimpan salinan pemohon, rincian, lampiran, dan langkah Manager memeriksa lalu Owner menyetujui", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const p = await detailPersetujuan(db, akun.OWNER, id);
    expect(skemaResponsPersetujuan.parse({ permintaan: p })).toBeTruthy();
    expect(p).toMatchObject({
      jenis: "DISKON",
      nominalRp: 50_000,
      rujukan: { jenis: "PENAWARAN", nomor: "PNW-UJI-0012" },
      pemohon: { id: akun.ADMIN.id, nama: "Ayura Uji", peran: "ADMIN" },
      status: "MENUNGGU",
      rincian: isiDiskon(0).rincian,
      lampiran: isiDiskon(0).lampiran,
    });
    expect(p.langkah).toEqual([
      { urutan: 1, peranPenyetuju: "MANAGER", tindakan: "PERIKSA", status: "MENUNGGU", oleh: null, waktu: null, alasan: null },
      { urutan: 2, peranPenyetuju: "OWNER", tindakan: "SETUJUI", status: "MENUNGGU", oleh: null, waktu: null, alasan: null },
    ]);
  });

  it("salinan nama pemohon tidak berubah walau nama akunnya diganti kemudian", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    await db.updateTable("pengguna").set({ nama: "Ayura Ganti" }).where("id", "=", akun.ADMIN.id).execute();
    try {
      expect((await detailPersetujuan(db, akun.OWNER, id)).pemohon.nama).toBe("Ayura Uji");
    } finally {
      await db.updateTable("pengguna").set({ nama: "Ayura Uji" }).where("id", "=", akun.ADMIN.id).execute();
    }
  });

  it("nomor berurutan per tahun dan mulai lagi dari 0001 di tahun baru (R13)", async () => {
    const a = await ajukanAntre(akun.ADMIN);
    const b = await ajukanAntre(akun.ADMIN);
    expect([a.nomor, b.nomor]).toEqual([`APV-${tanggalWib(new Date()).slice(0, 4)}-0001`, `APV-${tanggalWib(new Date()).slice(0, 4)}-0002`]);
    const tahunDepan = await ajukan(akun.ADMIN, isiDiskon(50_000), wib("2027-01-01T00:30"));
    expect(tahunDepan).toMatchObject({ nomor: "APV-2027-0001" });
  });

  it("pengajuan bersamaan tidak menghasilkan nomor ganda (R13)", async () => {
    const hasil = await Promise.all(Array.from({ length: 8 }, () => ajukanAntre(akun.ADMIN)));
    expect(new Set(hasil.map((h) => h.nomor)).size).toBe(8);
  });

  it("menyiapkan kejadian PERSETUJUAN_DIBUTUHKAN untuk Owner di transaksi yang sama (workflow-tim bagian 7)", async () => {
    const { id, nomor } = await ajukanAntre(akun.ADMIN);
    const kejadian = await db.selectFrom("kejadian").selectAll().where("objek_id", "=", id).execute();
    expect(kejadian).toHaveLength(1);
    expect(kejadian[0]).toMatchObject({
      jenis: "PERSETUJUAN_DIBUTUHKAN",
      peran_tujuan: "OWNER",
      jenis_objek: "persetujuan",
      diproses_pada: null,
    });
    expect(kejadian[0].data).toMatchObject({ nomor, jenis: "DISKON", nominalRp: 50_000 });
  });

  it("pengajuan tercatat di jejak audit; bila audit gagal, permintaan dan kejadian ikut batal (R10)", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const { id } = await ajukanAntre(akun.ADMIN);
    expect(await bacaAuditSetelah(db, penanda)).toEqual([
      expect.objectContaining({ tindakan: "PERSETUJUAN_DIAJUKAN", pelakuId: akun.ADMIN.id, jenisObjek: "PERSETUJUAN", objekId: id }),
    ]);

    auditGagal.aktif = true;
    await expect(ajukan(akun.ADMIN, isiDiskon(50_000))).rejects.toThrow("Audit uji gagal.");
    const jumlah = await sql<{ p: number; k: number }>`
      SELECT (SELECT count(*)::int FROM persetujuan) AS p, (SELECT count(*)::int FROM kejadian) AS k`.execute(db);
    expect(jumlah.rows[0]).toEqual({ p: 1, k: 1 });
  });
});

describe("keputusan bertahap dan pemohon tidak menyetujui sendiri (APV-02, R09, N17)", () => {
  it("normal: Manager memeriksa lalu Owner menyetujui; status menjadi DISETUJUI", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const setelahManager = await putuskan(akun.MANAGER, id, "SETUJU");
    expect(setelahManager.status).toBe("MENUNGGU");
    expect(setelahManager.langkah[0]).toMatchObject({ status: "SETUJU", oleh: { id: akun.MANAGER.id, nama: "Ananda Uji" } });

    const akhir = await putuskan(akun.OWNER, id, "SETUJU", "Pelanggan langganan");
    expect(skemaResponsPersetujuan.parse({ permintaan: akhir })).toBeTruthy();
    expect(akhir.status).toBe("DISETUJUI");
    expect(akhir.langkah[1]).toMatchObject({ status: "SETUJU", oleh: { id: akun.OWNER.id }, alasan: "Pelanggan langganan" });
  });

  it("menolak di langkah pertama mengakhiri permintaan; langkah Owner menjadi DILEWATI", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const hasil = await putuskan(akun.MANAGER, id, "TOLAK", "Margin tidak cukup");
    expect(hasil.status).toBe("DITOLAK");
    expect(hasil.langkah.map((l) => l.status)).toEqual(["TOLAK", "DILEWATI"]);
  });

  it("terlarang: menolak tanpa alasan ditolak VALIDASI_GAGAL dan tidak mengubah apa pun", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    await harapGalat(putuskan(akun.MANAGER, id, "TOLAK", null), "VALIDASI_GAGAL", /alasan/i);
    expect((await detailPersetujuan(db, akun.OWNER, id)).langkah[0].status).toBe("MENUNGGU");
  });

  it("Owner boleh meneruskan langkah Manager saat Manager berhalangan, lalu menyetujui langkahnya sendiri (N17)", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    expect((await putuskan(akun.OWNER, id, "SETUJU")).langkah[0]).toMatchObject({ status: "SETUJU", oleh: { id: akun.OWNER.id } });
    expect((await putuskan(akun.OWNER, id, "SETUJU")).status).toBe("DISETUJUI");
  });

  it("terlarang: Manager tidak memutuskan langkah Owner (AKSES_DITOLAK)", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    await putuskan(akun.MANAGER, id, "SETUJU");
    await harapGalat(putuskan(akun.MANAGER, id, "SETUJU"), "AKSES_DITOLAK");
  });

  it("terlarang: Manager tidak bisa memutuskan permintaan yang ia ajukan sendiri (TIDAK_BOLEH_MENYETUJUI_SENDIRI)", async () => {
    const { id } = await ajukanAntre(akun.MANAGER, isiVoid());
    expect((await detailPersetujuan(db, akun.OWNER, id)).langkah).toHaveLength(1);
    await harapGalat(putuskan(akun.MANAGER, id, "SETUJU"), "TIDAK_BOLEH_MENYETUJUI_SENDIRI");
    expect((await putuskan(akun.OWNER, id, "SETUJU")).status).toBe("DISETUJUI");
  });

  it("terlarang: permintaan yang sudah diputuskan tidak bisa diputuskan lagi; pesannya menyebut nomornya", async () => {
    const { id, nomor } = await ajukanAntre(akun.MANAGER, isiVoid());
    await putuskan(akun.OWNER, id, "SETUJU");
    await harapGalat(putuskan(akun.OWNER, id, "TOLAK", "Berubah pikiran"), "PERSETUJUAN_SUDAH_DIPUTUSKAN", new RegExp(`${nomor}.*disetujui`));
  });

  it("terlarang: permintaan yang tidak ada atau id tidak sah dijawab TIDAK_DITEMUKAN", async () => {
    await harapGalat(putuskan(akun.OWNER, randomUUID(), "SETUJU"), "TIDAK_DITEMUKAN");
    await harapGalat(putuskan(akun.OWNER, "bukan-uuid", "SETUJU"), "TIDAK_DITEMUKAN");
  });

  it("keputusan tercatat di jejak audit; bila audit gagal, keputusan ikut batal (R10)", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const penanda = await urutanAuditTerakhir(db);
    await putuskan(akun.MANAGER, id, "SETUJU");
    expect(await bacaAuditSetelah(db, penanda)).toEqual([
      expect.objectContaining({
        tindakan: "PERSETUJUAN_DIPUTUSKAN",
        pelakuId: akun.MANAGER.id,
        jenisObjek: "PERSETUJUAN",
        objekId: id,
      }),
    ]);
    expect((await bacaAuditSetelah(db, penanda))[0].dataSesudah).toMatchObject({ urutan: 1, keputusan: "SETUJU", status: "MENUNGGU" });

    auditGagal.aktif = true;
    await expect(putuskan(akun.OWNER, id, "SETUJU")).rejects.toThrow("Audit uji gagal.");
    auditGagal.aktif = false;
    expect((await detailPersetujuan(db, akun.OWNER, id)).status).toBe("MENUNGGU");
  });

  it("dua keputusan bersamaan pada langkah yang sama: hanya satu yang tercatat", async () => {
    const { id } = await ajukanAntre(akun.MANAGER, isiVoid());
    const hasil = await Promise.allSettled([putuskan(akun.OWNER, id, "SETUJU"), putuskan(akun.OWNER, id, "TOLAK", "Ganda")]);
    expect(hasil.filter((h) => h.status === "fulfilled")).toHaveLength(1);
    const gagal = hasil.find((h) => h.status === "rejected");
    expect((gagal?.reason as GalatAplikasi).kode).toBe("PERSETUJUAN_SUDAH_DIPUTUSKAN");
  });
});

describe("pemanggil menunggu DISETUJUI sebelum lanjut", () => {
  const harapan = (isi: IsiPengajuan) => ({
    jenis: isi.jenis,
    rujukan: isi.rujukan ? { jenis: isi.rujukan.jenis, id: isi.rujukan.id } : null,
  });

  it("normal: lolos setelah DISETUJUI", async () => {
    const isi = isiDiskon(50_000);
    const { id } = await ajukanAntre(akun.ADMIN, isi);
    await putuskan(akun.MANAGER, id, "SETUJU");
    await putuskan(akun.OWNER, id, "SETUJU");
    await expect(pastikanDisetujui(db, id, harapan(isi))).resolves.toBeUndefined();
  });

  it("terlarang: masih menunggu atau ditolak menolak PERSETUJUAN_BELUM_DISETUJUI dengan pesan yang menyebut nomornya", async () => {
    const isi = isiDiskon(50_000);
    const { id, nomor } = await ajukanAntre(akun.ADMIN, isi);
    await harapGalat(pastikanDisetujui(db, id, harapan(isi)), "PERSETUJUAN_BELUM_DISETUJUI", new RegExp(`${nomor}.*menunggu`));
    await putuskan(akun.MANAGER, id, "TOLAK", "Tidak sesuai");
    await harapGalat(pastikanDisetujui(db, id, harapan(isi)), "PERSETUJUAN_BELUM_DISETUJUI", new RegExp(`${nomor}.*ditolak`));
  });

  it("terlarang: persetujuan untuk objek atau jenis lain tidak bisa dipakai", async () => {
    const isi = isiDiskon(50_000);
    const { id } = await ajukanAntre(akun.ADMIN, isi);
    await putuskan(akun.OWNER, id, "SETUJU");
    await putuskan(akun.OWNER, id, "SETUJU");
    await harapGalat(
      pastikanDisetujui(db, id, { jenis: "DISKON", rujukan: { jenis: "PENAWARAN", id: randomUUID() } }),
      "PERSETUJUAN_BELUM_DISETUJUI",
    );
    await harapGalat(pastikanDisetujui(db, id, { ...harapan(isi), jenis: "VOID" }), "PERSETUJUAN_BELUM_DISETUJUI");
    await harapGalat(pastikanDisetujui(db, randomUUID(), harapan(isi)), "PERSETUJUAN_BELUM_DISETUJUI");
  });
});

describe("siapa melihat apa (N16)", () => {
  it("Owner dan Manager melihat semua permintaan, terbaru di atas", async () => {
    const lama = await ajukan(akun.ADMIN, isiDiskon(50_000), wib("2026-12-10T08:00"));
    const baru = await ajukan(akun.KEPALA_PRODUKSI, isiVoid(), wib("2026-12-10T09:00"));
    for (const pelaku of [akun.OWNER, akun.MANAGER]) {
      const daftar = await daftarPersetujuan(db, pelaku);
      expect(daftar.map((p) => p.nomor)).toEqual([baru, lama].map((h) => (h.perluPersetujuan ? h.nomor : "")));
    }
  });

  it("Admin hanya melihat permintaan yang ia ajukan; permintaan orang lain dianggap tidak ada", async () => {
    const milikAdmin = await ajukanAntre(akun.ADMIN);
    const milikLain = await ajukanAntre(adminLain);
    expect((await daftarPersetujuan(db, akun.ADMIN)).map((p) => p.id)).toEqual([milikAdmin.id]);
    await harapGalat(detailPersetujuan(db, akun.ADMIN, milikLain.id), "TIDAK_DITEMUKAN");
  });
});

describe("endpoint /api/v1/persetujuan sesuai kontrak", () => {
  const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

  it("GET daftar dan detail lolos skema kontrak", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const daftar = await getDaftar(permintaanHttp(akun.MANAGER.token));
    expect(daftar.status).toBe(200);
    expect(daftar.headers.get("cache-control")).toBe("no-store");
    const isiDaftar = skemaResponsDaftarPersetujuan.parse(await daftar.json());
    expect(isiDaftar.permintaan.map((p) => p.id)).toEqual([id]);

    const detail = await getDetail(permintaanHttp(akun.ADMIN.token), konteks(id));
    expect(detail.status).toBe(200);
    expect(skemaResponsPersetujuan.parse(await detail.json()).permintaan.id).toBe(id);
  });

  it("POST keputusan lolos skema kontrak; Admin ditolak 403 AKSES_DITOLAK", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const admin = await postKeputusan(permintaanHttp(akun.ADMIN.token, "POST", { keputusan: "SETUJU", alasan: null }), konteks(id));
    expect(admin.status).toBe(403);
    expect(skemaGalatUntuk(["AKSES_DITOLAK"]).parse(await admin.json()).kode).toBe("AKSES_DITOLAK");

    const respons = await postKeputusan(permintaanHttp(akun.MANAGER.token, "POST", { keputusan: "SETUJU", alasan: null }), konteks(id));
    expect(respons.status).toBe(200);
    const isi: { permintaan: PermintaanPersetujuan } = skemaResponsPersetujuan.parse(await respons.json());
    expect(isi.permintaan.langkah[0].status).toBe("SETUJU");
  });

  it("POST keputusan oleh pemohon dijawab 403 TIDAK_BOLEH_MENYETUJUI_SENDIRI; isi salah 400", async () => {
    const { id } = await ajukanAntre(akun.MANAGER, isiVoid());
    const sendiri = await postKeputusan(permintaanHttp(akun.MANAGER.token, "POST", { keputusan: "SETUJU", alasan: null }), konteks(id));
    expect(sendiri.status).toBe(403);
    expect(((await sendiri.json()) as { kode: string }).kode).toBe("TIDAK_BOLEH_MENYETUJUI_SENDIRI");

    const salah = await postKeputusan(permintaanHttp(akun.OWNER.token, "POST", { keputusan: "TOLAK", alasan: null }), konteks(id));
    expect(salah.status).toBe(400);
    expect(((await salah.json()) as { kode: string }).kode).toBe("VALIDASI_GAGAL");
  });

  it("peran tanpa hak APV (Desainer) ditolak 403 di semua endpoint", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    expect((await getDaftar(permintaanHttp(akun.DESAINER.token))).status).toBe(403);
    expect((await getDetail(permintaanHttp(akun.DESAINER.token), konteks(id))).status).toBe(403);
    expect(
      (await postKeputusan(permintaanHttp(akun.DESAINER.token, "POST", { keputusan: "SETUJU", alasan: null }), konteks(id))).status,
    ).toBe(403);
  });

  it("id yang tidak ada dijawab 404 TIDAK_DITEMUKAN, bukan galat internal", async () => {
    const respons = await getDetail(permintaanHttp(akun.OWNER.token), konteks("bukan-uuid"));
    expect(respons.status).toBe(404);
    expect(((await respons.json()) as { kode: string }).kode).toBe("TIDAK_DITEMUKAN");
  });
});

describe("batasan basis data (R09, R02, dad-postgres bagian 4)", () => {
  it("CHECK menolak langkah yang diputuskan oleh pemohonnya sendiri, walau server dilewati", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const galat = await galatDb(
      sql`UPDATE langkah_persetujuan
          SET status = 'SETUJU', diputuskan_oleh = ${akun.ADMIN.id}, diputuskan_nama = 'Ayura Uji', diputuskan_pada = now()
          WHERE persetujuan_id = ${id} AND urutan = 1`.execute(db),
    );
    expect(galat.code).toBe("23514");
    expect(galat.message).toContain("langkah_persetujuan_pemohon_bukan_penyetuju");
  });

  it("salinan permintaan (nominal, pemohon, rincian) tidak bisa diubah", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    const galat = await galatDb(sql`UPDATE persetujuan SET nominal_rp = 1 WHERE id = ${id}`.execute(db));
    expect(galat.code).toBe("23001"); // restrict_violation
    expect(galat.message).toMatch(/tidak boleh diubah/);
  });

  it("status akhir tidak bisa dikembalikan ke MENUNGGU; langkah yang sudah diputuskan tidak bisa diubah", async () => {
    const { id } = await ajukanAntre(akun.MANAGER, isiVoid());
    await putuskan(akun.OWNER, id, "SETUJU");
    expect((await galatDb(sql`UPDATE persetujuan SET status = 'MENUNGGU' WHERE id = ${id}`.execute(db))).message).toMatch(
      /tidak boleh diubah/,
    );
    expect(
      (await galatDb(sql`UPDATE langkah_persetujuan SET status = 'TOLAK', alasan = 'x' WHERE persetujuan_id = ${id}`.execute(db)))
        .message,
    ).toMatch(/tidak boleh diubah/);
  });

  it("permintaan dan langkah tidak bisa dihapus", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    expect((await galatDb(sql`DELETE FROM langkah_persetujuan WHERE persetujuan_id = ${id}`.execute(db))).message).toMatch(
      /tidak boleh diubah atau dihapus/,
    );
    expect((await galatDb(sql`DELETE FROM persetujuan WHERE id = ${id}`.execute(db))).message).toMatch(
      /tidak boleh diubah atau dihapus/,
    );
  });

  it("uang BIGINT rupiah bulat dan tidak negatif", async () => {
    const { rows } = await sql<{ data_type: string }>`
      SELECT data_type FROM information_schema.columns WHERE table_name = 'persetujuan' AND column_name = 'nominal_rp'`.execute(db);
    expect(rows[0]?.data_type).toBe("bigint");
    const { id } = await ajukanAntre(akun.ADMIN);
    const galat = await galatDb(
      sql`INSERT INTO persetujuan (nomor, jenis, ringkasan, nominal_rp, pemohon_id, pemohon_nama, pemohon_peran)
          SELECT 'APV-UJI-1', jenis, ringkasan, -5, pemohon_id, pemohon_nama, pemohon_peran FROM persetujuan WHERE id = ${id}`.execute(db),
    );
    expect(galat.code).toBe("23514");
  });

  it("kejadian hanya boleh ditandai sudah diproses sekali; isinya tidak bisa diubah", async () => {
    const { id } = await ajukanAntre(akun.ADMIN);
    await sql`UPDATE kejadian SET diproses_pada = now() WHERE objek_id = ${id}`.execute(db);
    expect((await galatDb(sql`UPDATE kejadian SET diproses_pada = now() WHERE objek_id = ${id}`.execute(db))).message).toMatch(
      /tidak boleh diubah/,
    );
    expect((await galatDb(sql`UPDATE kejadian SET peran_tujuan = 'MANAGER' WHERE objek_id = ${id}`.execute(db))).message).toMatch(
      /tidak boleh diubah/,
    );
  });
});

it("menahan penerimaan PO Manager di atas batas sampai Owner menyetujui", async () => {
  const simpan = (data: unknown) => kelolaMaster(db, { id: akun.MANAGER.id, nama: akun.MANAGER.nama, peran: "MANAGER" }, { data, kunciIdempotensi: randomUUID() });
  const kode = "PO-UJI";
  await simpan({ aksi: "BAHAN", kode, nama: "Bahan PO", satuan: "LBR" });
  await simpan({ aksi: "PEMASOK", nama: "Mitra PO", nomor: null });
  const pemasok = (await bacaAlur(db, false)).pemasok[0].id;
  await simpan({ aksi: "ALUR", isi: { jenis: "PO", kode, pemasok, jumlah: 2000, harga: 80000 } });
  const [po] = (await bacaAlur(db, false)).po;
  expect(po.status).toBe("MENUNGGU");
  const terima = { aksi: "ALUR", isi: { jenis: "TERIMA", id: po.id, jumlah: 2000 } };
  await expect(simpan(terima)).rejects.toMatchObject({ kode: "VALIDASI_GAGAL" });
  const { rows } = await sql<{ id: string }>`SELECT persetujuan_id id FROM pesanan_pembelian WHERE id=${po.id}`.execute(db);
  await putuskan(akun.OWNER, rows[0].id, "SETUJU");
  await simpan(terima);
  expect((await bacaAlur(db, false)).po[0].sisa).toBe(0);
});
