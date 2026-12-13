import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import { skemaPengaturanToko, skemaProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import {
  detailProdukTokoStaf,
  pengaturanTokoStaf,
  produkTokoStaf,
  ubahPengaturanTokoStaf,
  ubahProdukTokoStaf,
} from "@/modul/toko/layanan-pengaturan-toko";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-134 backend: pengaturan toko dan produk toko di server. Aturan sama dengan layar data contoh
 * (`src/modul/toko/pengaturan-toko.ts`); di sini diuji penyimpanan, hak N31, idempotensi, riwayat append-only,
 * dan jejak audit.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
const orang = new Map<StafPelaku["peran"], StafPelaku>();
const owner = (): StafPelaku => orang.get("OWNER") as StafPelaku;
const manager = (): StafPelaku => orang.get("MANAGER") as StafPelaku;
const admin = (): StafPelaku => orang.get("ADMIN") as StafPelaku;

async function kodeGalat(janji: Promise<unknown>): Promise<string> {
  try {
    await janji;
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return galat.kode;
    throw galat;
  }
  throw new Error("Seharusnya galat.");
}

async function jumlahAudit(tindakan: string): Promise<number> {
  const { rows } = await sql<{ n: string }>`SELECT count(*)::text AS n FROM jejak_audit WHERE tindakan = ${tindakan}`.execute(db);
  return Number(rows[0].n);
}

const ambil = { ambilDiTempat: true, kirim: true };

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const o = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-134" });
  orang.set("OWNER", { id: o.id, nama: "Pemilik", peran: "OWNER" });
  let nomor = 90;
  for (const peran of ["MANAGER", "ADMIN"] as const) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${o.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${o.id} FROM peran WHERE kode = ${peran}`.execute(db);
    orang.set(peran, { id: rows[0].id, nama: `Uji ${peran}`, peran });
  }
  await sql`UPDATE produk SET status = 'AKTIF' WHERE kode = 'P01'`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await Promise.all([db.destroy(), dbMigrasi.destroy()]);
});

describe("pengaturan toko di server", () => {
  it("keadaan awal: nilai yang belum diberikan Owner kosong, checkout produksi tertutup, riwayat kosong", async () => {
    const data = await pengaturanTokoStaf(db, manager());
    expect(skemaPengaturanToko.safeParse(data.pengaturan).success).toBe(true);
    expect(data.pengaturan.pembayaran).toEqual({ transfer: null, qris: null, batasWaktuBayarJam: null });
    expect(data.pengaturan.identitasKontak.whatsapp).toBeNull();
    expect(data.pengaturan.checkout.mode).toBe("DEMO");
    expect(data.pengaturan.diubah).toBeNull();
    expect(data.riwayat).toEqual([]);
    expect(await kodeGalat(pengaturanTokoStaf(db, admin()))).toBe("AKSES_DITOLAK");
  });

  it("Manager mengubah pengambilan: tersimpan, beralasan, tercatat di riwayat dan jejak audit; kiriman ulang tidak dobel", async () => {
    const isi = {
      kunciIdempotensi: randomUUID(),
      perubahan: { bagian: "PENGAMBILAN", nilai: ambil },
      alasan: "Toko melayani pengiriman.",
    };
    const hasil = await ubahPengaturanTokoStaf(db, manager(), isi);
    expect(hasil.pengaturan.pengambilan).toEqual(ambil);
    expect(hasil.pengaturan.diubah?.oleh).toEqual(manager());
    expect(hasil.riwayat).toHaveLength(1);
    expect(hasil.riwayat[0]).toMatchObject({ bagian: "PENGAMBILAN", alasan: "Toko melayani pengiriman.", oleh: manager() });
    expect(hasil.riwayat[0].id).toMatch(/^RPT-\d+$/);

    const ulang = await ubahPengaturanTokoStaf(db, manager(), isi);
    expect(ulang.riwayat).toHaveLength(1);
    expect(await jumlahAudit("PENGATURAN_TOKO_DIUBAH")).toBe(1);

    const lain = { ...isi, alasan: "Alasan berbeda untuk kunci yang sama." };
    expect(await kodeGalat(ubahPengaturanTokoStaf(db, manager(), lain))).toBe("VALIDASI_GAGAL");
    expect((await pengaturanTokoStaf(db, owner())).pengaturan.pengambilan).toEqual(ambil);
  });

  it("pembayaran dan checkout hanya Owner (N31); Manager ditolak tanpa mengubah apa pun", async () => {
    const isi = {
      kunciIdempotensi: randomUUID(),
      perubahan: { bagian: "PEMBAYARAN", nilai: { transfer: null, qris: null, batasWaktuBayarJam: 24 } },
      alasan: "Coba ubah pembayaran.",
    };
    expect(await kodeGalat(ubahPengaturanTokoStaf(db, manager(), isi))).toBe("AKSES_DITOLAK");
    expect((await pengaturanTokoStaf(db, owner())).pengaturan.pembayaran.batasWaktuBayarJam).toBeNull();

    const hasil = await ubahPengaturanTokoStaf(db, owner(), { ...isi, kunciIdempotensi: randomUUID() });
    expect(hasil.pengaturan.pembayaran.batasWaktuBayarJam).toBe(24);
    expect(hasil.riwayat[0].ringkasan).toContain("rekening belum diatur");
  });

  it("checkout produksi tidak bisa dibuka sebelum syaratnya lengkap", async () => {
    const isi = {
      kunciIdempotensi: randomUUID(),
      perubahan: { bagian: "CHECKOUT", nilai: { mode: "PRODUKSI", dibuka: true } },
      alasan: "Buka toko sungguhan.",
    };
    expect(await kodeGalat(ubahPengaturanTokoStaf(db, owner(), isi))).toBe("CHECKOUT_TERTUTUP");
    const data = await pengaturanTokoStaf(db, owner());
    expect(data.pengaturan.checkout.mode).toBe("DEMO");
    expect(data.riwayat.every((r) => r.bagian !== "CHECKOUT")).toBe(true);
  });

  it("riwayat pengaturan toko tidak bisa diubah atau dihapus", async () => {
    await expect(sql`UPDATE riwayat_pengaturan_toko SET alasan = 'diubah diam-diam'`.execute(db)).rejects.toThrow(
      /tidak boleh diubah/,
    );
    await expect(sql`DELETE FROM riwayat_pengaturan_toko`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
  });
});

describe("produk toko di server", () => {
  const opsiFinishing = {
    kode: "FINISHING",
    nama: "Finishing",
    wajib: true,
    pilihan: [
      { kode: "NATURAL", nama: "Natural" },
      { kode: "DUCO", nama: "Duco" },
    ],
  };

  it("semua produk katalog muncul dengan keadaan awal belum diatur", async () => {
    const produk = await produkTokoStaf(db, manager());
    expect(produk).toHaveLength(18);
    for (const p of produk) expect(skemaProdukTokoStaf.safeParse(p).success).toBe(true);
    const w04 = produk.find((p) => p.kode === "W04");
    expect(w04).toMatchObject({ tampilDiToko: false, jenisJual: "PENAWARAN", aturanBayar: null, opsi: [], diubah: null });
    expect(w04?.alasanTidakBisaDibeli).toContain("Belum ditampilkan di toko.");
    expect(await kodeGalat(produkTokoStaf(db, admin()))).toBe("AKSES_DITOLAK");
  });

  it("Manager mengisi isi produk dan opsi tanpa harga; tidak bisa mengatur penjualan", async () => {
    const hasil = await ubahProdukTokoStaf(db, manager(), "W04", {
      kunciIdempotensi: randomUUID(),
      perubahan: {
        bagian: "ISI",
        tampilDiToko: false,
        ringkasan: "Meja dan kursi untuk cafe.",
        deskripsi: "Dibuat sesuai ukuran ruang.",
        foto: [{ url: "/berkas/w04-1.jpg", alt: "Meja cafe", izin: "Foto milik DAD." }],
        opsi: [opsiFinishing],
        kebutuhanBerkas: null,
      },
      alasan: "Isi awal produk.",
    });
    expect(hasil.opsi[0].pilihan.map((x) => x.tambahanRp)).toEqual([null, null]);
    expect(hasil.foto).toHaveLength(1);
    expect(hasil.diubah?.oleh).toEqual(manager());

    const penjualan = {
      kunciIdempotensi: randomUUID(),
      perubahan: { bagian: "PENJUALAN", jenisJual: "SIAP_BELI", aturanBayar: { jenis: "PENUH" }, hargaTambahan: [] },
      alasan: "Coba ubah cara jual.",
    };
    expect(await kodeGalat(ubahProdukTokoStaf(db, manager(), "W04", penjualan))).toBe("AKSES_DITOLAK");
    expect(await jumlahAudit("PRODUK_TOKO_ISI_DIUBAH")).toBe(1);
  });

  it("Owner mengatur penjualan: DP di bawah pengaturan sistem ditolak; harga tambahan tersimpan dan bertahan saat isi diubah", async () => {
    const dasar = { bagian: "PENJUALAN", jenisJual: "SIAP_BELI" } as const;
    const dpRendah = {
      kunciIdempotensi: randomUUID(),
      perubahan: { ...dasar, aturanBayar: { jenis: "DP", dpBp: 3000 }, hargaTambahan: [] },
      alasan: "DP rendah.",
    };
    expect(await kodeGalat(ubahProdukTokoStaf(db, owner(), "W04", dpRendah))).toBe("VALIDASI_GAGAL");

    const hasil = await ubahProdukTokoStaf(db, owner(), "W04", {
      kunciIdempotensi: randomUUID(),
      perubahan: {
        ...dasar,
        aturanBayar: { jenis: "DP", dpBp: 5000 },
        hargaTambahan: [{ kodeOpsi: "FINISHING", kodePilihan: "DUCO", tambahanRp: 250000 }],
      },
      alasan: "Harga finishing dari Owner.",
    });
    expect(hasil.aturanBayar).toEqual({ jenis: "DP", dpBp: 5000 });
    expect(hasil.opsi[0].pilihan.map((x) => x.tambahanRp)).toEqual([null, 250000]);
    expect(hasil.alasanTidakBisaDibeli).toContain("Ada pilihan opsi wajib tanpa harga.");

    const isiLagi = await ubahProdukTokoStaf(db, manager(), "W04", {
      kunciIdempotensi: randomUUID(),
      perubahan: {
        bagian: "ISI",
        tampilDiToko: false,
        ringkasan: "Meja dan kursi untuk cafe.",
        deskripsi: "Dibuat sesuai ukuran ruang dan tema.",
        foto: [],
        opsi: [{ ...opsiFinishing, pilihan: [...opsiFinishing.pilihan, { kode: "HPL", nama: "HPL" }] }],
        kebutuhanBerkas: "Denah ruang.",
      },
      alasan: "Tambah pilihan HPL.",
    });
    expect(isiLagi.opsi[0].pilihan.map((x) => [x.kode, x.tambahanRp])).toEqual([
      ["NATURAL", null],
      ["DUCO", 250000],
      ["HPL", null],
    ]);
    expect(isiLagi.foto).toEqual([]);
    expect(isiLagi.jenisJual).toBe("SIAP_BELI");
    const { rows } = await sql<{ n: string }>`SELECT count(*)::text AS n FROM foto_produk_toko`.execute(db);
    expect(rows[0].n).toBe("0");
  });

  it("produk yang belum aktif di katalog tidak bisa ditampilkan; produk aktif bisa", async () => {
    const isi = (kode: string) => ({
      kunciIdempotensi: randomUUID(),
      perubahan: {
        bagian: "ISI",
        tampilDiToko: true,
        ringkasan: null,
        deskripsi: null,
        foto: [],
        opsi: [],
        kebutuhanBerkas: null,
      },
      alasan: `Tampilkan ${kode}.`,
    });
    expect(await kodeGalat(ubahProdukTokoStaf(db, manager(), "W05", isi("W05")))).toBe("VALIDASI_GAGAL");
    const p01 = await ubahProdukTokoStaf(db, manager(), "P01", isi("P01"));
    expect(p01.tampilDiToko).toBe(true);
    expect((await detailProdukTokoStaf(db, owner(), "P01")).tampilDiToko).toBe(true);
    expect(await kodeGalat(detailProdukTokoStaf(db, owner(), "X99"))).toBe("TIDAK_DITEMUKAN");
  });

  it("basis data menolak aturan bayar DP tanpa persen dan harga tambahan negatif", async () => {
    await expect(sql`UPDATE produk_toko SET aturan_bayar = 'DP', dp_bp = NULL`.execute(db)).rejects.toThrow(
      /produk_toko_dp_lengkap/,
    );
    await expect(sql`UPDATE pilihan_opsi_produk_toko SET tambahan_rp = -1`.execute(db)).rejects.toThrow(/tambahan_valid/);
  });
});
