import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getDaftar } from "@/app/api/v1/pengaturan/route";
import { PUT as putUbah } from "@/app/api/v1/pengaturan/[kunci]/route";
import { GET as getRiwayat } from "@/app/api/v1/pengaturan/riwayat/route";
import type * as ModulKoneksi from "@/db/koneksi";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaResponsDaftarPengaturan,
  skemaResponsPengaturan,
  skemaResponsRiwayatPengaturan,
  type KunciPengaturan,
} from "@/kontrak/pengaturan/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import type * as ModulAudit from "@/modul/audit/catat";
import { buatSesiBaru } from "@/modul/akses/sesi";
import {
  ambilPengaturan,
  daftarPengaturan,
  daftarPengaturanKosong,
  JENIS_PER_KUNCI,
  riwayatPengaturan,
  wajibPengaturan,
} from "@/modul/pengaturan/baca";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { GalatAplikasi, type KodeGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  kosongkanRiwayatPengaturan,
  urutanAuditTerakhir,
} from "../bantuan";

/**
 * TASK-015: pengaturan sistem dengan riwayat (F-015; PGT-01, PGT-02, PGT-03, R18).
 * Kriteria:
 * - Transaksi lama tetap memakai nilai lama setelah pengaturan diubah (PGT-02).
 * - Fitur yang membutuhkan pengaturan kosong menolak dengan pesan yang menyebut pengaturannya (PGT-03).
 * - `riwayat_pengaturan` append-only; perubahan tercatat di jejak audit dalam transaksi yang sama.
 */

// `connection()` hanya berlaku di dalam permintaan Next.js; di tes cukup diganti fungsi kosong.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

const db = buatDbAplikasiTes();
const dbMigrasi = buatDbMigrasiTes();
vi.mock("@/db/koneksi", async (asli) => ({ ...(await asli<typeof ModulKoneksi>()), ambilDb: () => db }));

/** Saklar untuk membuat `catatAudit()` gagal, agar terbukti perubahan ikut batal (R10). */
const auditGagal = vi.hoisted(() => ({ aktif: false }));
vi.mock("@/modul/audit/catat", async (asli) => {
  const modul = await asli<typeof ModulAudit>();
  return {
    ...modul,
    catatAudit: (...argumen: Parameters<typeof modul.catatAudit>) =>
      auditGagal.aktif ? Promise.reject(new Error("Audit uji gagal.")) : modul.catatAudit(...argumen),
  };
});

const SANDI = "sandi-uji-panjang-1";
let idOwner: string;
let tokenOwner: string;
let tokenManager: string;

/** Waktu WIB tertentu, misalnya `wib("2026-12-10T09:00")`. */
const wib = (waktu: string): Date => new Date(`${waktu}:00+07:00`);

async function sesiUntuk(penggunaId: string): Promise<string> {
  return (await denganTransaksi(db, (trx) => buatSesiBaru(trx, penggunaId, "Perangkat Uji", 30))).token;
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

const ubah = (kunci: string, nilai: unknown, berlakuMulai: string, sekarang: Date, alasan = "Uji perubahan") =>
  ubahPengaturan(db, { id: idOwner }, kunci, { nilai, berlakuMulai, alasan }, { sekarang });

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Surya Uji", nomorHp: "081500000001", kataSandi: SANDI })).id;
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES ('Manager Uji', '081500000002', ${await hashKataSandi(SANDI)}, ${idOwner}) RETURNING id`.execute(db);
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${rows[0].id}, id, ${idOwner} FROM peran WHERE kode = 'MANAGER'`.execute(db);
  tokenOwner = await sesiUntuk(idOwner);
  tokenManager = await sesiUntuk(rows[0].id);
});

beforeEach(async () => {
  await kosongkanRiwayatPengaturan(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("data awal pengaturan dari keputusan Owner (PGT-01, R18)", () => {
  const SETELAH_KEPUTUSAN = wib("2026-12-08T09:00");

  it("nilai awal: DP 5000 bp, batas persetujuan Rp30.000, tindak lanjut 1 hari, revisi 3 dan 2", async () => {
    expect(await ambilPengaturan(db, "dp_persen", SETELAH_KEPUTUSAN)).toBe(5000);
    expect(await ambilPengaturan(db, "batas_persetujuan_owner", SETELAH_KEPUTUSAN)).toBe(30_000);
    expect(await ambilPengaturan(db, "tindak_lanjut_penawaran", SETELAH_KEPUTUSAN)).toBe(1);
    expect(await ambilPengaturan(db, "revisi_gratis_printshop", SETELAH_KEPUTUSAN)).toBe(3);
    expect(await ambilPengaturan(db, "revisi_gratis_desain_3d", SETELAH_KEPUTUSAN)).toBe(2);
  });

  it("pengaturan yang belum diputuskan Owner dibiarkan kosong", async () => {
    for (const kunci of ["rekening_resmi", "lokasi_absensi", "radius_absensi", "jam_kerja"] as const) {
      expect(await ambilPengaturan(db, kunci, SETELAH_KEPUTUSAN)).toBeNull();
    }
  });

  it("nilai awal berlaku sejak tanggal keputusan Owner (6 Desember 2026), bukan sebelumnya", async () => {
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-06T00:00"))).toBe(5000);
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-05T23:59"))).toBeNull();
  });

  it("jenis setiap pengaturan di basis data sama dengan JENIS_PER_KUNCI di kode", async () => {
    const baris = await db.selectFrom("pengaturan").select(["kunci", "jenis"]).orderBy("urutan").execute();
    expect(Object.fromEntries(baris.map((b) => [b.kunci, b.jenis]))).toEqual(JENIS_PER_KUNCI);
  });

  it("kunci yang tidak dikenal ditolak TIDAK_DITEMUKAN", async () => {
    await harapGalat(ambilPengaturan(db, "tidak_ada" as KunciPengaturan, SETELAH_KEPUTUSAN), "TIDAK_DITEMUKAN");
  });
});

describe("transaksi lama tetap memakai nilai lama (PGT-02)", () => {
  it("perubahan yang langsung berlaku tidak mengubah nilai untuk waktu sebelum perubahan, termasuk pagi hari yang sama", async () => {
    await ubah("dp_persen", 6000, "2026-12-10", wib("2026-12-10T14:00"));

    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-09T15:00"))).toBe(5000);
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-10T09:00"))).toBe(5000);
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-10T14:00"))).toBe(6000);
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-11T09:00"))).toBe(6000);
  });

  it("perubahan terjadwal baru berlaku mulai tanggalnya", async () => {
    await ubah("batas_persetujuan_owner", 35_000, "2026-12-15", wib("2026-12-10T10:00"));

    expect(await ambilPengaturan(db, "batas_persetujuan_owner", wib("2026-12-14T23:59"))).toBe(30_000);
    expect(await ambilPengaturan(db, "batas_persetujuan_owner", wib("2026-12-15T00:00"))).toBe(35_000);
  });

  it("jadwal baru menggantikan jadwal yang belum berlaku; perubahan langsung tidak menghapus jadwal", async () => {
    await ubah("batas_persetujuan_owner", 35_000, "2026-12-15", wib("2026-12-10T10:00"));
    await ubah("batas_persetujuan_owner", 32_000, "2026-12-11", wib("2026-12-10T11:00"));
    await ubah("batas_persetujuan_owner", 40_000, "2026-12-20", wib("2026-12-12T09:00"));

    expect(await ambilPengaturan(db, "batas_persetujuan_owner", wib("2026-12-16T09:00"))).toBe(32_000);
    expect(await ambilPengaturan(db, "batas_persetujuan_owner", wib("2026-12-20T09:00"))).toBe(40_000);

    // Jadwal 35.000 sudah digantikan jadwal 32.000, jadi tidak pernah berlaku.
    const daftar = await daftarPengaturan(db, wib("2026-12-12T10:00"));
    const batas = daftar.find((p) => p.kunci === "batas_persetujuan_owner");
    expect(batas).toMatchObject({
      nilai: 32_000,
      berlakuSejak: "2026-12-11",
      diubahOleh: { id: idOwner, nama: "Surya Uji" },
      terjadwal: { nilai: 40_000, berlakuMulai: "2026-12-20", diubahOleh: { id: idOwner, nama: "Surya Uji" } },
    });
  });

  it("riwayat menyimpan nilai lama, nilai baru, pengubah, waktu, tanggal berlaku, dan alasan; terbaru di atas", async () => {
    await ubah("revisi_gratis_printshop", 4, "2026-12-10", wib("2026-12-10T08:00"), "Evaluasi minggu pertama");
    await ubah("revisi_gratis_printshop", 5, "2026-12-10", wib("2026-12-10T09:00"));

    const riwayat = await riwayatPengaturan(db);
    expect(skemaResponsRiwayatPengaturan.parse({ riwayat }).riwayat).toHaveLength(2);
    expect(riwayat[1]).toMatchObject({
      kunci: "revisi_gratis_printshop",
      label: "Revisi gratis printshop",
      jenis: "kali",
      nilaiLama: 3,
      nilaiBaru: 4,
      pengubah: { id: idOwner, nama: "Surya Uji" },
      waktu: "2026-12-10T08:00:00+07:00",
      berlakuMulai: "2026-12-10",
      alasan: "Evaluasi minggu pertama",
    });
    expect(riwayat[0]).toMatchObject({ nilaiLama: 4, nilaiBaru: 5 });
  });
});

describe("ubahPengaturan: validasi (kasus normal, batas, terlarang)", () => {
  const PAGI = wib("2026-12-10T09:00");

  it("batas persentase 0% dan 100% diterima", async () => {
    await ubah("dp_persen", 0, "2026-12-10", PAGI);
    await ubah("dp_persen", 10_000, "2026-12-10", wib("2026-12-10T09:01"));
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-10T10:00"))).toBe(10_000);
  });

  it("persentase di atas 100% ditolak dengan pesan yang menyebut pengaturannya", async () => {
    await harapGalat(ubah("dp_persen", 10_001, "2026-12-10", PAGI), "VALIDASI_GAGAL", "Persentase DP harus antara 0% dan 100%.");
  });

  it("nilai yang tidak sesuai jenis ditolak: teks untuk rupiah, pecahan, negatif, radius 0 meter", async () => {
    await harapGalat(ubah("batas_persetujuan_owner", "tiga puluh ribu", "2026-12-10", PAGI), "VALIDASI_GAGAL", /Batas persetujuan Owner/);
    await harapGalat(ubah("batas_persetujuan_owner", 30_000.5, "2026-12-10", PAGI), "VALIDASI_GAGAL");
    await harapGalat(ubah("revisi_gratis_printshop", -1, "2026-12-10", PAGI), "VALIDASI_GAGAL", /Revisi gratis printshop/);
    await harapGalat(ubah("radius_absensi", 0, "2026-12-10", PAGI), "VALIDASI_GAGAL", /Radius absensi/);
    await harapGalat(ubah("rekening_resmi", 123, "2026-12-10", PAGI), "VALIDASI_GAGAL", /Rekening dan e-wallet resmi/);
  });

  it("tanggal berlaku sebelum hari ini ditolak; hari ini diterima", async () => {
    await harapGalat(
      ubah("dp_persen", 6000, "2026-12-09", PAGI),
      "VALIDASI_GAGAL",
      "Tanggal berlaku tidak boleh sebelum hari ini.",
    );
    await expect(ubah("dp_persen", 6000, "2026-12-10", PAGI)).resolves.toMatchObject({ nilai: 6000 });
  });

  it("alasan kosong ditolak; kunci tidak dikenal ditolak TIDAK_DITEMUKAN", async () => {
    await harapGalat(ubah("dp_persen", 6000, "2026-12-10", PAGI, "   "), "VALIDASI_GAGAL", /Alasan wajib diisi/);
    await harapGalat(ubah("tidak_ada", 1, "2026-12-10", PAGI), "TIDAK_DITEMUKAN", "Pengaturan tidak dikenal.");
  });

  it("perubahan yang ditolak tidak meninggalkan riwayat maupun jejak audit", async () => {
    const penanda = await urutanAuditTerakhir(db);
    await harapGalat(ubah("dp_persen", 10_001, "2026-12-10", PAGI), "VALIDASI_GAGAL");
    expect(await riwayatPengaturan(db)).toEqual([]);
    expect(await bacaAuditSetelah(db, penanda)).toEqual([]);
  });

  it("teks dipangkas sebelum disimpan", async () => {
    await ubah("rekening_resmi", "  BCA 123 a.n. DAD  ", "2026-12-10", PAGI);
    expect(await ambilPengaturan(db, "rekening_resmi", wib("2026-12-10T10:00"))).toBe("BCA 123 a.n. DAD");
  });
});

describe("jejak audit perubahan pengaturan (R10)", () => {
  it("setiap perubahan tercatat PENGATURAN_DIUBAH dengan nilai sebelum dan sesudah serta alasan", async () => {
    const penanda = await urutanAuditTerakhir(db);
    await ubah("tindak_lanjut_penawaran", 2, "2026-12-12", wib("2026-12-10T09:00"), "Tim sedang sibuk");
    const { id } = await db.selectFrom("pengaturan").select("id").where("kunci", "=", "tindak_lanjut_penawaran").executeTakeFirstOrThrow();

    expect(await bacaAuditSetelah(db, penanda)).toEqual([
      {
        tindakan: "PENGATURAN_DIUBAH",
        pelakuId: idOwner,
        jenisObjek: "pengaturan",
        objekId: id,
        dataSebelum: { kunci: "tindak_lanjut_penawaran", nilai: 1, terjadwal: null },
        dataSesudah: { kunci: "tindak_lanjut_penawaran", nilai: 2, berlakuMulai: "2026-12-12" },
        alasan: "Tim sedang sibuk",
        namaPerangkat: null,
      },
    ]);
  });

  it("bila jejak audit gagal ditulis, perubahan pengaturan ikut batal (satu transaksi)", async () => {
    auditGagal.aktif = true;
    try {
      await expect(ubah("dp_persen", 6000, "2026-12-10", wib("2026-12-10T09:00"))).rejects.toThrow("Audit uji gagal.");
    } finally {
      auditGagal.aktif = false;
    }
    expect(await riwayatPengaturan(db)).toEqual([]);
    expect(await ambilPengaturan(db, "dp_persen", wib("2026-12-10T10:00"))).toBe(5000);
  });
});

describe("pengaturan kosong (PGT-03)", () => {
  const SEKARANG = wib("2026-12-10T09:00");

  it("fitur yang membutuhkan pengaturan kosong ditolak PENGATURAN_KOSONG dengan nama pengaturannya", async () => {
    await harapGalat(
      wajibPengaturan(db, "rekening_resmi", SEKARANG),
      "PENGATURAN_KOSONG",
      'Pengaturan "Rekening dan e-wallet resmi" belum diisi Owner. Isi dulu di menu Pengaturan.',
    );
  });

  it("pengaturan yang sudah terisi dikembalikan nilainya", async () => {
    expect(await wajibPengaturan(db, "dp_persen", SEKARANG)).toBe(5000);
  });

  it("pengaturan yang baru terjadwal tetap dianggap kosong sampai tanggal berlakunya", async () => {
    await ubah("radius_absensi", 50, "2026-12-12", SEKARANG);
    await harapGalat(wajibPengaturan(db, "radius_absensi", wib("2026-12-11T09:00")), "PENGATURAN_KOSONG", /Radius absensi/);
    expect(await wajibPengaturan(db, "radius_absensi", wib("2026-12-12T09:00"))).toBe(50);
  });

  it("daftar pengaturan kosong untuk ringkasan Owner berkurang setelah diisi", async () => {
    expect(await daftarPengaturanKosong(db, SEKARANG)).toEqual([
      { kunci: "rekening_resmi", label: "Rekening dan e-wallet resmi" },
      { kunci: "lokasi_absensi", label: "Titik lokasi absensi" },
      { kunci: "radius_absensi", label: "Radius absensi" },
      { kunci: "jam_kerja", label: "Jam kerja" },
    ]);
    await ubah("jam_kerja", "Senin–Sabtu 08.00–17.00", "2026-12-10", SEKARANG);
    expect((await daftarPengaturanKosong(db, wib("2026-12-10T10:00"))).map((p) => p.kunci)).toEqual([
      "rekening_resmi",
      "lokasi_absensi",
      "radius_absensi",
    ]);
  });
});

describe("basis data menjaga riwayat dan nilai pengaturan (R02)", () => {
  beforeEach(async () => {
    await ubah("dp_persen", 6000, "2026-12-10", wib("2026-12-10T09:00"));
  });

  it("UPDATE, DELETE, dan TRUNCATE riwayat_pengaturan ditolak, juga untuk role migrasi", async () => {
    for (const koneksi of [db, dbMigrasi]) {
      await expect(sql`UPDATE riwayat_pengaturan SET alasan = 'diubah'`.execute(koneksi)).rejects.toMatchObject({
        code: "23001",
        message: "Data riwayat_pengaturan tidak boleh diubah atau dihapus. Gunakan transaksi pembalik.",
      });
      await expect(sql`DELETE FROM riwayat_pengaturan`.execute(koneksi)).rejects.toMatchObject({ code: "23001" });
    }
    await expect(sql`TRUNCATE riwayat_pengaturan`.execute(dbMigrasi)).rejects.toMatchObject({ code: "23001" });
  });

  it("nilai awal, kunci, dan jenis pengaturan tidak bisa diubah langsung (sejarah PGT-02 terjaga)", async () => {
    await expect(
      sql`UPDATE pengaturan SET nilai_awal_angka = 4000 WHERE kunci = 'dp_persen'`.execute(db),
    ).rejects.toMatchObject({ code: "23001" });
    await expect(sql`UPDATE pengaturan SET jenis = 'rupiah' WHERE kunci = 'dp_persen'`.execute(db)).rejects.toMatchObject({
      code: "23001",
    });
    await expect(
      sql`UPDATE pengaturan SET keterangan = 'Keterangan baru' WHERE kunci = 'dp_persen'`.execute(db),
    ).resolves.toBeDefined();
  });

  it("pengaturan yang sudah punya riwayat tidak bisa dihapus (foreign key)", async () => {
    // ON DELETE RESTRICT menjawab restrict_violation (23001), bukan foreign_key_violation.
    await expect(sql`DELETE FROM pengaturan WHERE kunci = 'dp_persen'`.execute(db)).rejects.toMatchObject({
      code: "23001",
      message: expect.stringContaining("riwayat_pengaturan_pengaturan_fk") as unknown,
    });
  });

  it("CHECK menolak nilai di luar jenis, tanggal berlaku lampau, dan pembatalan lintas pengaturan", async () => {
    const dp = await db.selectFrom("pengaturan").select("id").where("kunci", "=", "dp_persen").executeTakeFirstOrThrow();
    const rp = await db.selectFrom("pengaturan").select("id").where("kunci", "=", "batas_persetujuan_owner").executeTakeFirstOrThrow();
    const sisip = (pengaturanId: string, jenis: string, angka: number | null, teks: string | null, berlaku: string, batal: string | null = null) =>
      sql`INSERT INTO riwayat_pengaturan
            (pengaturan_id, jenis, nilai_baru_angka, nilai_baru_teks, berlaku_mulai, alasan, membatalkan_id, dibuat_oleh, dibuat_pada)
          VALUES (${pengaturanId}, ${jenis}, ${angka}, ${teks}, ${berlaku}, 'Uji', ${batal}, ${idOwner}, '2026-12-10T09:00:00+07:00')`.execute(db);

    await expect(sisip(dp.id, "persen_bp", 10_001, null, "2026-12-10")).rejects.toMatchObject({ code: "23514" });
    await expect(sisip(dp.id, "persen_bp", null, "50%", "2026-12-10")).rejects.toMatchObject({ code: "23514" });
    await expect(sisip(dp.id, "rupiah", 5000, null, "2026-12-10")).rejects.toMatchObject({ code: "23503" });
    await expect(sisip(dp.id, "persen_bp", 5000, null, "2026-12-09")).rejects.toMatchObject({ code: "23514" });

    const asal = await db.selectFrom("riwayat_pengaturan").select("id").executeTakeFirstOrThrow();
    await expect(sisip(rp.id, "rupiah", 31_000, null, "2026-12-20", asal.id)).rejects.toMatchObject({ code: "23503" });
  });
});

describe("endpoint /api/v1/pengaturan (kontrak pengaturan; hanya Owner, N16)", () => {
  const permintaan = (metode: string, token: string, isi?: unknown) =>
    new Request("http://localhost/api/v1/pengaturan", {
      method: metode,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: isi === undefined ? undefined : JSON.stringify(isi),
    });
  const tanpaParam = { params: Promise.resolve({}) };
  const hariIni = () => tanggalWib(new Date());

  it("GET daftar sesuai kontrak dan memuat 9 pengaturan", async () => {
    const respons = await getDaftar(permintaan("GET", tokenOwner), tanpaParam);
    expect(respons.status).toBe(200);
    const isi = skemaResponsDaftarPengaturan.parse(await respons.json());
    expect(isi.pengaturan.map((p) => p.kunci)).toEqual(Object.keys(JENIS_PER_KUNCI));
    expect(isi.pengaturan.find((p) => p.kunci === "dp_persen")).toMatchObject({
      nilai: 5000,
      sumber: "SOP operasional",
      berlakuSejak: "2026-12-06",
      diubahOleh: null,
      terjadwal: null,
    });
  });

  it("PUT mengubah nilai hari ini; GET riwayat menampilkan perubahannya", async () => {
    const respons = await putUbah(
      permintaan("PUT", tokenOwner, { nilai: 35_000, berlakuMulai: hariIni(), alasan: "Penyesuaian" }),
      { params: Promise.resolve({ kunci: "batas_persetujuan_owner" }) },
    );
    expect(respons.status).toBe(200);
    expect(skemaResponsPengaturan.parse(await respons.json()).pengaturan).toMatchObject({
      nilai: 35_000,
      berlakuSejak: hariIni(),
      diubahOleh: { id: idOwner, nama: "Surya Uji" },
    });

    const riwayat = await getRiwayat(permintaan("GET", tokenOwner), tanpaParam);
    expect(riwayat.status).toBe(200);
    expect(skemaResponsRiwayatPengaturan.parse(await riwayat.json()).riwayat[0]).toMatchObject({
      kunci: "batas_persetujuan_owner",
      nilaiLama: 30_000,
      nilaiBaru: 35_000,
    });
  });

  it("PUT nilai salah dijawab 400 VALIDASI_GAGAL; kunci tidak dikenal 404 TIDAK_DITEMUKAN", async () => {
    const salah = await putUbah(permintaan("PUT", tokenOwner, { nilai: 10_001, berlakuMulai: hariIni(), alasan: "Uji" }), {
      params: Promise.resolve({ kunci: "dp_persen" }),
    });
    expect(salah.status).toBe(400);
    expect(skemaGalatUntuk().parse(await salah.json())).toEqual({
      kode: "VALIDASI_GAGAL",
      pesan: "Persentase DP harus antara 0% dan 100%.",
    });

    const tidakAda = await putUbah(permintaan("PUT", tokenOwner, { nilai: 1, berlakuMulai: hariIni(), alasan: "Uji" }), {
      params: Promise.resolve({ kunci: "tidak_ada" }),
    });
    expect(tidakAda.status).toBe(404);
    expect(await tidakAda.json()).toEqual({ kode: "TIDAK_DITEMUKAN", pesan: "Pengaturan tidak dikenal." });
  });

  it("Manager ditolak 403 AKSES_DITOLAK untuk ketiga endpoint", async () => {
    const hasil = await Promise.all([
      getDaftar(permintaan("GET", tokenManager), tanpaParam),
      putUbah(permintaan("PUT", tokenManager, { nilai: 1, berlakuMulai: hariIni(), alasan: "Uji" }), {
        params: Promise.resolve({ kunci: "dp_persen" }),
      }),
      getRiwayat(permintaan("GET", tokenManager), tanpaParam),
    ]);
    for (const respons of hasil) {
      expect(respons.status).toBe(403);
      expect(((await respons.json()) as { kode: string }).kode).toBe("AKSES_DITOLAK");
    }
    expect(await riwayatPengaturan(db)).toEqual([]);
  });
});
