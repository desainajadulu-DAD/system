import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { skemaProdukToko, skemaProfilToko } from "@/kontrak/toko/kontrak";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { ajukanHargaProduk } from "@/modul/master/harga";
import { ALASAN_PUBLIK } from "@/modul/toko/katalog-publik";
import { detailProdukTokoPublik, katalogTokoPublik, profilTokoPublik } from "@/modul/toko/layanan-katalog-publik";
import { ubahProdukTokoStaf } from "@/modul/toko/layanan-pengaturan-toko";
import { tanggalWib } from "@/umum/waktu";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-134 backend bagian 2: katalog dan profil toko untuk pelanggan dari basis data. Harga dan angka di sini
 * hanya data uji, bukan harga DAD.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let owner: StafPelaku;

async function isi(kode: string, tampil: boolean): Promise<void> {
  await ubahProdukTokoStaf(db, owner, kode, {
    kunciIdempotensi: randomUUID(),
    perubahan: {
      bagian: "ISI",
      tampilDiToko: tampil,
      ringkasan: `Ringkasan uji ${kode}.`,
      deskripsi: `Deskripsi uji ${kode}.`,
      foto: [{ url: `/berkas/${kode}.jpg`, alt: `Foto ${kode}`, izin: "Catatan izin internal." }],
      opsi: [],
      kebutuhanBerkas: null,
    },
    alasan: "Data uji katalog publik.",
  });
}

async function jual(kode: string): Promise<void> {
  await ubahProdukTokoStaf(db, owner, kode, {
    kunciIdempotensi: randomUUID(),
    perubahan: { bagian: "PENJUALAN", jenisJual: "SIAP_BELI", aturanBayar: { jenis: "PENUH" }, hargaTambahan: [] },
    alasan: "Data uji cara jual.",
  });
}

async function harga(
  kode: string,
  tingkat: { jumlahMin: number; jumlahMaks: number | null; hargaRp: number }[],
): Promise<void> {
  await ajukanHargaProduk(db, owner, kode, {
    kunciIdempotensi: randomUUID(),
    tingkat: tingkat.map((t) => ({ idVarian: `${kode}-V1`, ...t })),
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Harga uji, bukan harga DAD.",
  });
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const o = await buatAkunOwnerAwal(db, {
    nama: "Pemilik",
    nomorHp: "081200000001",
    kataSandi: "sandi-owner-uji-134b",
  });
  owner = { id: o.id, nama: "Pemilik", peran: "OWNER" };
  await sql`UPDATE produk SET status = 'AKTIF' WHERE kode IN ('P01', 'P03', 'P06', 'P10', 'W01')`.execute(dbMigrasi);
  await harga("P06", [{ jumlahMin: 1, jumlahMaks: null, hargaRp: 1000 }]);
  await harga("P10", [
    { jumlahMin: 1, jumlahMaks: 99, hargaRp: 2000 },
    { jumlahMin: 100, jumlahMaks: null, hargaRp: 1500 },
  ]);
  await harga("P01", [{ jumlahMin: 100, jumlahMaks: null, hargaRp: 900 }]);
  for (const kode of ["P01", "P03", "P06", "P10"]) await isi(kode, true);
  await isi("W01", false);
  for (const kode of ["P01", "P06", "P10"]) await jual(kode);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await Promise.all([db.destroy(), dbMigrasi.destroy()]);
});

describe("katalog toko publik dari basis data", () => {
  it("hanya produk aktif yang ditampilkan staf; data internal tidak ikut keluar", async () => {
    const { kategori, produk } = await katalogTokoPublik(db);
    expect(produk.map((p) => p.kode)).toEqual(["P01", "P03", "P06", "P10"]);
    for (const p of produk) expect(skemaProdukToko.safeParse(p).success).toBe(true);
    expect(kategori.map((k) => k.kode).sort()).toEqual(["IDENTITAS_ADMINISTRASI", "KEMASAN", "LABEL_STICKER"]);
    expect(JSON.stringify(produk)).not.toContain("Catatan izin internal.");
    expect(produk[0].foto).toEqual([{ url: "/berkas/P01.jpg", alt: "Foto P01" }]);
  });

  it("harga satuan hanya dari satu tingkat harga disetujui; harga bertingkat tidak dijadikan satu angka", async () => {
    const { produk } = await katalogTokoPublik(db);
    const [p01, p03, p06, p10] = produk;
    expect(p06).toMatchObject({ hargaRp: 1000, satuan: "pcs", jenisJual: "SIAP_BELI", demo: true });
    expect(p06.alasanTidakBisaDibeli).toEqual([]);
    expect(p06.bisaDibeli).toBe(true);
    expect(p10.varian?.[0].tingkat.map((t) => t.hargaRp)).toHaveLength(2);
    expect(p03.varian?.[0].tingkat).toEqual([]);
    expect(Object.keys(p01.varian?.[0] ?? {}).sort()).toEqual(["id", "kelipatan", "moq", "nama", "tingkat"]);
    expect(p10.hargaRp).toBeNull();
    expect(p10.alasanTidakBisaDibeli).toEqual([ALASAN_PUBLIK.hargaBertingkat]);
    expect(p01.hargaRp).toBeNull();
    expect(p01.alasanTidakBisaDibeli).toEqual([ALASAN_PUBLIK.minimalPesan]);
    expect(p03.jenisJual).toBe("PENAWARAN");
    expect(p03.alasanTidakBisaDibeli).toEqual([ALASAN_PUBLIK.penawaran]);
  });

  it("detail produk yang tidak tampil sama dengan tidak ditemukan", async () => {
    expect((await detailProdukTokoPublik(db, "P01")).kode).toBe("P01");
    for (const kode of ["W01", "W04", "P02", "X99"]) {
      await expect(detailProdukTokoPublik(db, kode)).rejects.toSatisfy(
        (g) => g instanceof GalatAplikasi && g.kode === "TIDAK_DITEMUKAN",
      );
    }
  });

  it("profil publik: nilai yang belum diatur tetap kosong dan mode DEMO", async () => {
    const profil = await profilTokoPublik(db);
    expect(skemaProfilToko.safeParse(profil).success).toBe(true);
    expect(profil).toMatchObject({
      mode: "DEMO",
      transfer: null,
      qris: null,
      kebijakanTersedia: false,
      batasWaktuBayarJam: null,
    });
    expect(profil.kontak.whatsapp).toBeNull();
  });
});
