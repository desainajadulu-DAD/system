import { describe, expect, it } from "vitest";
import {
  skemaDetailPelanggan,
  skemaKueriCekWhatsapp,
  skemaKueriDaftarPelanggan,
  skemaPermintaanBuatPelanggan,
  skemaPermintaanUbahPelanggan,
} from "@/kontrak/pelanggan/kontrak";

/** Aturan khusus kontrak pelanggan (PLG-01 sampai PLG-04, TASK-025a) di luar tes data contoh umum. */

const waktu = "2026-12-12T10:00:00+07:00";
const tautanLengkap = "https://www.google.com/maps/@3.3285,99.1625,17z";

const baru = {
  kunciIdempotensi: "6f1c1f3e-2a0b-4c8e-9d65-0d7a3b1e9a10",
  nama: "Rina Contoh",
  namaUsaha: null,
  whatsapp: "081200001099",
  jenis: "PERORANGAN",
  sumber: "IG",
  alamat: [{ label: "KIRIM", alamat: "Jl. Contoh No. 1, Tebing Tinggi", tautanMaps: tautanLengkap }],
  izin: { promosiWhatsapp: false, portofolio: true },
};

const izinKosong = { aktif: false, diubahPada: null, sumber: null };
const detail = {
  id: "plg-1",
  nama: "Rina Contoh",
  namaUsaha: null,
  whatsapp: "6281200001099",
  jenis: "PERORANGAN",
  sumber: "IG",
  jumlahPesanan: 0,
  saldoRp: 0,
  terakhirTransaksi: null,
  dibuat: waktu,
  diubah: waktu,
  alamat: [
    {
      id: "alm-1",
      label: "KIRIM",
      alamat: "Jl. Contoh No. 1",
      tautanMaps: tautanLengkap,
      titik: { lintang: 3.3285, bujur: 99.1625 },
    },
  ],
  izin: { promosiWhatsapp: izinKosong, portofolio: { aktif: true, diubahPada: waktu, sumber: "STAF" } },
  riwayat: [],
};

describe("buat pelanggan (PLG-01, PLG-03)", () => {
  it("menerima isian lengkap", () => {
    expect(skemaPermintaanBuatPelanggan.safeParse(baru).success).toBe(true);
  });

  it("menerima pelanggan tanpa alamat dan nama usaha", () => {
    expect(skemaPermintaanBuatPelanggan.safeParse({ ...baru, alamat: [] }).success).toBe(true);
  });

  it.each([
    ["nama kosong", { ...baru, nama: "  " }],
    ["nomor WhatsApp bukan nomor HP Indonesia", { ...baru, whatsapp: "0612345678" }],
    ["jenis pelanggan tidak dikenal", { ...baru, jenis: "GROSIR" }],
    ["sumber pelanggan tidak dikenal", { ...baru, sumber: "RADIO" }],
    ["tanpa kunci idempotensi", { ...baru, kunciIdempotensi: undefined }],
    ["alamat lebih dari 5", { ...baru, alamat: Array.from({ length: 6 }, () => baru.alamat[0]) }],
    ["tautan peta dari situs lain", { ...baru, alamat: [{ ...baru.alamat[0], tautanMaps: "https://evil.example/maps/@3,99" }] }],
    [
      "titik dikirim layar (titik dibaca server dari tautan)",
      { ...baru, alamat: [{ ...baru.alamat[0], titik: { lintang: 3, bujur: 99 } }] },
    ],
    ["izin sebagai teks", { ...baru, izin: { promosiWhatsapp: "ya", portofolio: false } }],
  ])("menolak %s", (_, isi) => {
    expect(skemaPermintaanBuatPelanggan.safeParse(isi).success).toBe(false);
  });

  it("tautan pendek Google Maps boleh disimpan walau titiknya belum terbaca", () => {
    const isi = { ...baru, alamat: [{ ...baru.alamat[0], tautanMaps: "https://maps.app.goo.gl/AbCdEf123" }] };
    expect(skemaPermintaanBuatPelanggan.safeParse(isi).success).toBe(true);
  });
});

describe("ubah pelanggan", () => {
  it("memakai isian formulir yang sama tanpa kunci idempotensi", () => {
    const isi: Partial<typeof baru> = { ...baru };
    delete isi.kunciIdempotensi;
    expect(skemaPermintaanUbahPelanggan.safeParse(isi).success).toBe(true);
    expect(skemaPermintaanUbahPelanggan.safeParse(baru).success).toBe(false);
  });
});

describe("detail pelanggan (PLG-03, PLG-04)", () => {
  it("menerima pelanggan yang konsisten", () => {
    expect(skemaDetailPelanggan.safeParse(detail).success).toBe(true);
  });

  it("titik lokasi hanya ada bila tautan peta ada", () => {
    const isi = { ...detail, alamat: [{ ...detail.alamat[0], tautanMaps: null }] };
    expect(skemaDetailPelanggan.safeParse(isi).success).toBe(false);
  });

  it("izin yang aktif wajib tercatat waktu dan sumbernya", () => {
    const isi = { ...detail, izin: { ...detail.izin, portofolio: { aktif: true, diubahPada: null, sumber: null } } };
    expect(skemaDetailPelanggan.safeParse(isi).success).toBe(false);
  });

  it.each([
    ["saldo negatif", { ...detail, saldoRp: -1 }],
    ["saldo pecahan (uang wajib bilangan bulat rupiah)", { ...detail, saldoRp: 1500.5 }],
    [
      "nilai riwayat pecahan",
      {
        ...detail,
        riwayat: [{ jenis: "PESANAN", nomor: "DEMO-PSN-1", waktu, ringkasan: "Banner", nilaiRp: 10.5, status: "Selesai" }],
      },
    ],
  ])("menolak %s", (_, isi) => {
    expect(skemaDetailPelanggan.safeParse(isi).success).toBe(false);
  });
});

describe("kueri", () => {
  it("pencarian dibatasi 100 karakter", () => {
    expect(skemaKueriDaftarPelanggan.safeParse({ cari: "a".repeat(101) }).success).toBe(false);
    expect(skemaKueriDaftarPelanggan.safeParse({ cari: "0812", jenis: "UMKM" }).success).toBe(true);
  });

  it("cek WhatsApp wajib membawa nomor yang sah", () => {
    expect(skemaKueriCekWhatsapp.safeParse({ nomor: "081200001001" }).success).toBe(true);
    expect(skemaKueriCekWhatsapp.safeParse({}).success).toBe(false);
  });
});
