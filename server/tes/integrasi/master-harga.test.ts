import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getDaftar } from "@/app/api/v1/master/produk/route";
import { GET as getDetail, PUT as putProduk } from "@/app/api/v1/master/produk/[kode]/route";
import { POST as postKonfirmasi } from "@/app/api/v1/master/produk/[kode]/konfirmasi/route";
import { POST as postStatus } from "@/app/api/v1/master/produk/[kode]/status/route";
import { POST as postHarga } from "@/app/api/v1/master/produk/[kode]/harga/route";
import { POST as postKeputusan } from "@/app/api/v1/master/harga/[id]/keputusan/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  endpointDaftarProduk,
  endpointKeputusanHarga,
  endpointUsulanHarga,
  skemaDetailProduk,
  type PermintaanUbahProduk,
  type Produk,
} from "@/kontrak/master/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { tanggalWib } from "@/umum/waktu";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-021: daftar harga dengan persetujuan Owner dan riwayat (F-019; MST-05, MST-08, APV-02; keputusan N30).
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

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 60;
  for (const peran of ["MANAGER", "ADMIN", "PERIKLANAN", "DESAINER"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/master${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (kode: string) => ({ params: Promise.resolve({ kode }) });

async function detail(kode: string, peran = "OWNER") {
  const res = await getDetail(minta(peran, `/produk/${kode}`), konteks(kode));
  expect(res.status).toBe(200);
  return skemaDetailProduk.parse(await res.json());
}

/** Permintaan ubah yang menyalin isi produk saat ini, untuk diubah sebagian di tiap tes. */
function permintaanDari(p: Produk, ubah: Partial<PermintaanUbahProduk> = {}): PermintaanUbahProduk {
  return {
    kunciIdempotensi: randomUUID(),
    nama: p.nama,
    kategori: p.kategori,
    subkategori: p.subkategori,
    satuanJual: p.satuanJual,
    satuanProduksi: p.satuanProduksi,
    satuanPembelian: p.satuanPembelian,
    estimasi: p.estimasi,
    bolehKasir: p.bolehKasir,
    wajibCatatanKasir: p.wajibCatatanKasir,
    perluDikerjakanKasir: p.perluDikerjakanKasir,
    varian: p.varian.map((v) => ({ ...v })),
    ...ubah,
  };
}

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

const HARI_INI = tanggalWib(new Date());

function usulan(kode: string, peran: string, tingkat: unknown[], ubah: Record<string, unknown> = {}): Promise<Response> {
  return postHarga(
    minta(peran, `/produk/${kode}/harga`, "POST", {
      kunciIdempotensi: randomUUID(),
      tingkat,
      berlakuMulai: HARI_INI,
      alasan: "Harga uji fiktif",
      ...ubah,
    }),
    konteks(kode),
  );
}

function putuskan(id: string, peran: string, keputusan: "SETUJUI" | "TOLAK", catatan: string | null = null): Promise<Response> {
  return postKeputusan(minta(peran, `/harga/${id}/keputusan`, "POST", { kunciIdempotensi: randomUUID(), keputusan, catatan }), {
    params: Promise.resolve({ id }),
  });
}

const TINGKAT_P06 = [{ idVarian: "P06-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 45_000 }];

describe("usulan harga Manager dan keputusan Owner (MST-05)", () => {
  it("usulan Manager menunggu Owner, tidak berlaku sebelum disetujui; hanya satu usulan menunggu", async () => {
    const res = await usulan("P06", "MANAGER", TINGKAT_P06);
    expect(res.status).toBe(201);
    const { usulan: u } = endpointUsulanHarga.respons.skema.parse(await res.json());
    expect(u).toMatchObject({ id: "HRG-P06-1", status: "MENUNGGU_PERSETUJUAN", keputusan: null });

    const d = await detail("P06");
    expect(d.hargaBerlaku).toBeNull();
    expect(d.riwayatHarga.map((x) => x.id)).toEqual(["HRG-P06-1"]);
    const daftar = endpointDaftarProduk.respons.skema.parse(
      await (await getDaftar(minta("ADMIN", "/produk"), { params: Promise.resolve({}) })).json(),
    );
    expect(daftar.usulanMenunggu.map((x) => x.id)).toEqual(["HRG-P06-1"]);
    expect(daftar.produk.find((r) => r.produk.kode === "P06")?.harga).toBe("MENUNGGU");

    expect(await galat(await usulan("P06", "MANAGER", TINGKAT_P06))).toMatchObject({ status: 409, kode: "USULAN_HARGA_MASIH_MENUNGGU" });
  });

  it("Manager tidak memutuskan; Owner menolak wajib beralasan; Owner menyetujui usulan berikutnya", async () => {
    expect(await galat(await putuskan("HRG-P06-1", "MANAGER", "SETUJUI"))).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
    expect((await putuskan("HRG-P06-1", "OWNER", "TOLAK", null)).status).toBe(400);

    const tolak = await putuskan("HRG-P06-1", "OWNER", "TOLAK", "Terlalu murah");
    expect(tolak.status).toBe(200);
    expect(endpointKeputusanHarga.respons.skema.parse(await tolak.json()).usulan.status).toBe("DITOLAK");
    expect(await galat(await putuskan("HRG-P06-1", "OWNER", "SETUJUI"))).toMatchObject({
      status: 409,
      kode: "PERSETUJUAN_SUDAH_DIPUTUSKAN",
    });

    await usulan("P06", "MANAGER", [{ ...TINGKAT_P06[0], hargaRp: 50_000 }]);
    const penanda = await urutanAuditTerakhir(db);
    const setuju = await putuskan("HRG-P06-2", "OWNER", "SETUJUI");
    expect(endpointKeputusanHarga.respons.skema.parse(await setuju.json()).usulan).toMatchObject({
      status: "DISETUJUI",
      keputusan: { oleh: { nama: "Pemilik", peran: "OWNER" } },
    });
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["HARGA_DISETUJUI"]);

    const d = await detail("P06");
    expect(d.hargaBerlaku?.id).toBe("HRG-P06-2");
    expect(d.checklist.find((b) => b.butir === "HARGA")?.terpenuhi).toBe(true);
    expect(d.riwayatHarga.map((x) => [x.id, x.status])).toEqual([
      ["HRG-P06-2", "DISETUJUI"],
      ["HRG-P06-1", "DITOLAK"],
    ]);
  });

  it("harga dari Owner langsung tercatat disetujui Owner (N30 butir d) dan menggantikan harga lama", async () => {
    const res = await usulan("P06", "OWNER", [{ ...TINGKAT_P06[0], hargaRp: 55_000 }]);
    const { usulan: u } = endpointUsulanHarga.respons.skema.parse(await res.json());
    expect(u).toMatchObject({ id: "HRG-P06-3", status: "DISETUJUI", keputusan: { catatan: "Diisi langsung oleh Owner." } });
    const d = await detail("P06");
    expect(d.hargaBerlaku?.tingkat[0].hargaRp).toBe(55_000);
    expect(d.riwayatHarga).toHaveLength(3);
  });

  it("rentang harga harus mulai dari MOQ dan menutup semua varian aktif", async () => {
    const res = await usulan("P04", "MANAGER", [{ idVarian: "P04-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 80_000 }]);
    expect(await galat(res)).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    const tanggalLampau = await usulan("P04", "MANAGER", [], { berlakuMulai: "2020-01-01" });
    expect(tanggalLampau.status).toBe(400);
  });
});

describe("aktivasi lengkap (MST-03)", () => {
  it("setelah checklist lengkap dan harga disetujui, Owner mengaktifkan; produk aktif hanya diubah Owner", async () => {
    const awal = (await detail("P06")).produk;
    const ubah = await putProduk(
      minta(
        "MANAGER",
        "/produk/P06",
        "PUT",
        permintaanDari(awal, {
          subkategori: "Stempel otomatis",
          satuanPembelian: "PCS",
          estimasi: { min: 1, maks: 2, satuan: "HARI_KERJA" },
          varian: [{ ...awal.varian[0], spesifikasi: "Uji", kelipatan: 1 }],
        }),
      ),
      konteks("P06"),
    );
    expect(ubah.status).toBe(200);
    for (const butir of ["KONVERSI", "BOM", "HPP", "UJI_DOKUMEN"]) {
      const res = await postKonfirmasi(
        minta("OWNER", "/produk/P06/konfirmasi", "POST", { kunciIdempotensi: randomUUID(), butir, terpenuhi: true }),
        konteks("P06"),
      );
      expect(res.status, butir).toBe(200);
    }
    expect((await detail("P06")).checklist.every((b) => b.terpenuhi)).toBe(true);

    const aktif = await postStatus(
      minta("OWNER", "/produk/P06/status", "POST", { kunciIdempotensi: randomUUID(), status: "AKTIF", alasan: "Checklist lengkap" }),
      konteks("P06"),
    );
    expect(aktif.status).toBe(200);
    const produkAktif = skemaDetailProduk.parse(await aktif.json()).produk;
    expect(produkAktif.status).toBe("AKTIF");

    const manager = await putProduk(minta("MANAGER", "/produk/P06", "PUT", permintaanDari(produkAktif)), konteks("P06"));
    expect(await galat(manager)).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
  });
});

describe("batasan basis data daftar harga", () => {
  it("riwayat harga tidak bisa dihapus; isi yang sudah diputuskan tidak bisa diubah; rentang append-only", async () => {
    await expect(sql`DELETE FROM daftar_harga WHERE kode = 'HRG-P06-1'`.execute(db)).rejects.toMatchObject({ code: "23001" });
    await expect(sql`UPDATE daftar_harga SET status = 'DISETUJUI' WHERE kode = 'HRG-P06-1'`.execute(db)).rejects.toMatchObject({
      code: "23001",
    });
    await expect(sql`UPDATE item_daftar_harga SET harga_rp = 1`.execute(db)).rejects.toMatchObject({ code: "23001" });
  });

  it("pemohon tidak bisa memutuskan usulannya sendiri kecuali harga langsung dari Owner", async () => {
    const { rows } = await sql<{ id: string }>`SELECT id FROM pengguna WHERE nama = 'Uji MANAGER'`.execute(db);
    const manager = rows[0].id;
    await expect(
      sql`INSERT INTO daftar_harga (kode, produk_id, nomor, status, berlaku_mulai, alasan, diajukan_oleh, diajukan_pada,
            diputuskan_oleh, diputuskan_pada)
          SELECT 'HRG-P09-1', id, 1, 'DISETUJUI', CURRENT_DATE, 'Uji', ${manager}, now(), ${manager}, now()
          FROM produk WHERE kode = 'P09'`.execute(db),
    ).rejects.toMatchObject({ constraint: "daftar_harga_pemohon_bukan_penyetuju" });
  });
});
