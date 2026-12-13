import { describe, expect, it } from "vitest";
import type { PengaturanToko, PermintaanUbahPengaturanToko, ProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import { buatProdukAwal } from "@/modul/master/data-awal";
import { GalatToko } from "./galat";
import {
  alasanProdukTidakBisaDibeli,
  bolehLihatPengaturanToko,
  buatPengaturanTokoAwal,
  buatProdukTokoAwal,
  ringkasanBagian,
  samarkanRekening,
  ubahPengaturanToko,
  ubahProdukToko,
} from "./pengaturan-toko";

// Nilai rekening, nomor WhatsApp, dan harga di tes ini fiktif khusus pengujian, bukan data DAD.
const OWNER: StafPelaku = { id: "usr-o", nama: "Uji Owner", peran: "OWNER" };
const MANAGER: StafPelaku = {
  id: "usr-m",
  nama: "Uji Manager",
  peran: "MANAGER",
};
const ADMIN: StafPelaku = { id: "usr-a", nama: "Uji Admin", peran: "ADMIN" };
const WAKTU = "2026-12-13T10:00:00+07:00";
const KUNCI = "7b0c6d0e-5a1f-4c39-9d64-3f1e2b8a9c01";

function minta(perubahan: PermintaanUbahPengaturanToko["perubahan"]): PermintaanUbahPengaturanToko {
  return { kunciIdempotensi: KUNCI, perubahan, alasan: "Uji perubahan." };
}

function galat(fn: () => unknown): GalatToko {
  try {
    fn();
  } catch (e) {
    if (e instanceof GalatToko) return e;
    throw e;
  }
  throw new Error("Seharusnya ditolak.");
}

function siapProduksi(): PengaturanToko {
  const awal = buatPengaturanTokoAwal(true);
  return {
    ...awal,
    identitasKontak: {
      ...awal.identitasKontak,
      whatsapp: "081200000000",
      alamat: "Alamat uji",
    },
    pembayaran: {
      transfer: {
        bank: "Bank Uji",
        nomorRekening: "1234567890",
        atasNama: "Uji",
      },
      qris: null,
      batasWaktuBayarJam: 24,
    },
  };
}

describe("pengaturan toko", () => {
  it("keadaan awal: semua nilai Owner kosong, checkout DEMO terbuka", () => {
    const awal = buatPengaturanTokoAwal(false);
    expect(awal.pembayaran).toEqual({
      transfer: null,
      qris: null,
      batasWaktuBayarJam: null,
    });
    expect(awal.identitasKontak.whatsapp).toBeNull();
    expect(awal.checkout.mode).toBe("DEMO");
    expect(awal.checkoutTerbuka).toBe(true);
  });

  it("hanya Owner dan Manager yang boleh membuka pengaturan", () => {
    expect(bolehLihatPengaturanToko("OWNER")).toBe(true);
    expect(bolehLihatPengaturanToko("MANAGER")).toBe(true);
    expect(bolehLihatPengaturanToko("ADMIN")).toBe(false);
    const awal = buatPengaturanTokoAwal(false);
    const p = minta({
      bagian: "PENGAMBILAN",
      nilai: { ambilDiTempat: true, kirim: false },
    });
    expect(galat(() => ubahPengaturanToko(awal, [], p, ADMIN, WAKTU, false)).kode).toBe("AKSES_DITOLAK");
  });

  it("Manager boleh mengubah kontak, tetapi pembayaran dan checkout hanya Owner (N31)", () => {
    const awal = buatPengaturanTokoAwal(false);
    const kontak = minta({
      bagian: "IDENTITAS_KONTAK",
      nilai: { ...awal.identitasKontak, whatsapp: "081200000000" },
    });
    const hasil = ubahPengaturanToko(awal, [], kontak, MANAGER, WAKTU, false);
    expect(hasil.pengaturan.identitasKontak.whatsapp).toBe("081200000000");
    expect(hasil.entri).toMatchObject({
      id: "RPT-1",
      bagian: "IDENTITAS_KONTAK",
      oleh: MANAGER,
    });

    const bayar = minta({
      bagian: "PEMBAYARAN",
      nilai: { transfer: null, qris: null, batasWaktuBayarJam: 24 },
    });
    expect(galat(() => ubahPengaturanToko(awal, [], bayar, MANAGER, WAKTU, false)).message).toBe(
      "Pembayaran hanya boleh diubah Owner.",
    );
    const tutup = minta({
      bagian: "CHECKOUT",
      nilai: { mode: "DEMO", dibuka: false },
    });
    expect(galat(() => ubahPengaturanToko(awal, [], tutup, MANAGER, WAKTU, false)).kode).toBe("AKSES_DITOLAK");
    expect(ubahPengaturanToko(awal, [], tutup, OWNER, WAKTU, false).pengaturan.alasanCheckoutTertutup).toEqual([
      "Checkout ditutup Owner.",
    ]);
  });

  it("checkout produksi ditolak sampai semua syarat lengkap, dengan alasan", () => {
    const awal = buatPengaturanTokoAwal(false);
    const buka = minta({
      bagian: "CHECKOUT",
      nilai: { mode: "PRODUKSI", dibuka: true },
    });
    const g = galat(() => ubahPengaturanToko(awal, [], buka, OWNER, WAKTU, false));
    expect(g.kode).toBe("CHECKOUT_TERTUTUP");
    for (const teks of [
      "Rekening bank atau QRIS resmi belum diatur.",
      "WhatsApp resmi toko belum diatur.",
      "Alamat pengambilan belum diatur.",
      "Batas waktu bayar belum diatur.",
      "Teks syarat, pembatalan, dan refund belum diatur.",
    ]) {
      expect(g.message).toContain(teks);
    }
    const hasil = ubahPengaturanToko(siapProduksi(), [], buka, OWNER, WAKTU, true);
    expect(hasil.pengaturan.checkoutTerbuka).toBe(true);
    expect(hasil.pengaturan.alasanCheckoutTertutup).toEqual([]);
  });

  it("riwayat tidak memuat nomor rekening utuh", () => {
    expect(samarkanRekening("1234567890")).toBe("••••7890");
    const ringkasan = ringkasanBagian({ ...siapProduksi(), checkoutTerbuka: true, alasanCheckoutTertutup: [] }, "PEMBAYARAN");
    expect(ringkasan).toContain("••••7890");
    expect(ringkasan).not.toContain("1234567890");
  });
});

describe("produk toko", () => {
  const konteks = { checkoutTerbuka: true, dpMinimalBp: 5000 };
  const daftar = buatProdukTokoAwal(buatProdukAwal(), () => "PENAWARAN", konteks);
  const w04 = daftar.find((p) => p.kode === "W04") as ProdukTokoStaf;
  const aktif: ProdukTokoStaf = { ...w04, statusKatalog: "AKTIF" };

  it("produk awal belum tampil dan tidak bisa dibeli, dengan alasan", () => {
    expect(daftar).toHaveLength(18);
    expect(daftar.every((p) => !p.tampilDiToko && p.jenisJual === "PENAWARAN" && p.aturanBayar === null)).toBe(true);
    expect(w04.alasanTidakBisaDibeli).toContain("Produk belum aktif di katalog.");
  });

  const isi = (
    opsi: {
      kode: string;
      nama: string;
      wajib: boolean;
      pilihan: { kode: string; nama: string }[];
    }[],
    tampil = false,
  ) => ({
    kunciIdempotensi: KUNCI,
    perubahan: {
      bagian: "ISI" as const,
      tampilDiToko: tampil,
      ringkasan: "Ringkasan uji",
      deskripsi: "Deskripsi uji",
      foto: [],
      opsi,
      kebutuhanBerkas: null,
    },
    alasan: "Uji isi.",
  });
  const finishing = [
    {
      kode: "FINISHING",
      nama: "Finishing",
      wajib: true,
      pilihan: [{ kode: "HPL", nama: "HPL" }],
    },
  ];

  it("Manager mengisi isi produk; harga pilihan baru belum diatur", () => {
    const hasil = ubahProdukToko(aktif, isi(finishing, true), MANAGER, WAKTU, konteks);
    expect(hasil.tampilDiToko).toBe(true);
    expect(hasil.opsi[0]?.pilihan[0]?.tambahanRp).toBeNull();
    expect(hasil.alasanTidakBisaDibeli).toContain("Ada pilihan opsi wajib tanpa harga.");
  });

  it("produk yang belum aktif tidak boleh tampil; kode opsi tidak boleh ganda", () => {
    expect(galat(() => ubahProdukToko(w04, isi(finishing, true), MANAGER, WAKTU, konteks)).kode).toBe("VALIDASI_GAGAL");
    expect(galat(() => ubahProdukToko(aktif, isi([...finishing, ...finishing]), MANAGER, WAKTU, konteks)).message).toBe(
      "Kode opsi tidak boleh sama.",
    );
  });

  it("penjualan hanya Owner; DP tidak boleh di bawah pengaturan; harga opsi tetap saat isi diubah", () => {
    const berisi = ubahProdukToko(aktif, isi(finishing, true), MANAGER, WAKTU, konteks);
    const jual = (dpBp: number) => ({
      kunciIdempotensi: KUNCI,
      perubahan: {
        bagian: "PENJUALAN" as const,
        jenisJual: "SIAP_BELI" as const,
        aturanBayar: { jenis: "DP" as const, dpBp },
        hargaTambahan: [{ kodeOpsi: "FINISHING", kodePilihan: "HPL", tambahanRp: 15000 }],
      },
      alasan: "Uji penjualan.",
    });
    expect(galat(() => ubahProdukToko(berisi, jual(5000), MANAGER, WAKTU, konteks)).kode).toBe("AKSES_DITOLAK");
    expect(galat(() => ubahProdukToko(berisi, jual(3000), OWNER, WAKTU, konteks)).message).toBe(
      "DP tidak boleh kurang dari 50% (pengaturan sistem).",
    );
    const dijual = ubahProdukToko(berisi, jual(5000), OWNER, WAKTU, konteks);
    expect(dijual.opsi[0]?.pilihan[0]?.tambahanRp).toBe(15000);
    const diubahLagi = ubahProdukToko(dijual, isi(finishing, true), MANAGER, WAKTU, konteks);
    expect(diubahLagi.opsi[0]?.pilihan[0]?.tambahanRp).toBe(15000);
    expect(alasanProdukTidakBisaDibeli({ ...diubahLagi, hargaKatalog: "BERLAKU" }, konteks)).toEqual([]);
    expect(
      alasanProdukTidakBisaDibeli({ ...diubahLagi, hargaKatalog: "BERLAKU" }, { ...konteks, checkoutTerbuka: false }),
    ).toEqual(["Checkout toko sedang tertutup."]);
  });

  it("harga tambahan untuk pilihan yang tidak dikenal ditolak", () => {
    const g = galat(() =>
      ubahProdukToko(
        aktif,
        {
          kunciIdempotensi: KUNCI,
          perubahan: {
            bagian: "PENJUALAN",
            jenisJual: "PENAWARAN",
            aturanBayar: null,
            hargaTambahan: [{ kodeOpsi: "X", kodePilihan: "Y", tambahanRp: 1 }],
          },
          alasan: "Uji.",
        },
        OWNER,
        WAKTU,
        konteks,
      ),
    );
    expect(g.message).toBe("Pilihan X/Y tidak dikenal.");
  });
});
