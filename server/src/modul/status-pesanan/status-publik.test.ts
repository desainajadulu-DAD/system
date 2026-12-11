import { describe, expect, it } from "vitest";
import contohCetak from "@/kontrak/status-pesanan/contoh/status-cetak-produksi.json";
import contohGabungan from "@/kontrak/status-pesanan/contoh/status-gabungan.json";
import contohProyek from "@/kontrak/status-pesanan/contoh/status-proyek-menunggu-dp.json";
import contohSelesai from "@/kontrak/status-pesanan/contoh/status-selesai.json";
import { skemaStatusPublik } from "@/kontrak/status-pesanan/kontrak";
import { akhiranCocok, LABEL_STATUS_PELANGGAN, langkahPelanggan, PembatasLaju } from "./status-publik";

const cetak = skemaStatusPublik.parse(contohCetak.status);
const proyek = skemaStatusPublik.parse(contohProyek.status);
const gabungan = skemaStatusPublik.parse(contohGabungan.status);
const selesai = skemaStatusPublik.parse(contohSelesai.status);

describe("garis waktu pelanggan (TTS-02)", () => {
  it("dua belas status internal diringkas menjadi tahap yang dimengerti pelanggan", () => {
    expect(langkahPelanggan(cetak).map((l) => [l.judul, l.keadaan])).toEqual([
      ["Pesanan diterima", "selesai"],
      ["Pembayaran DP", "selesai"],
      ["Desain", "selesai"],
      ["Produksi", "sekarang"],
      ["Siap diserahkan", "nanti"],
      ["Selesai", "nanti"],
    ]);
  });

  it("waktu tiap tahap diambil dari riwayat; tahap yang belum dilalui tanpa waktu", () => {
    const langkah = langkahPelanggan(cetak);
    expect(langkah[3]?.pada).toBe("2026-12-10T08:30:00.000Z");
    expect(langkah[4]?.pada).toBeNull();
  });

  it("menunggu DP menjadi tahap sekarang dengan ajakan membayar", () => {
    const langkah = langkahPelanggan(proyek);
    expect(langkah.find((l) => l.keadaan === "sekarang")?.judul).toBe("Pembayaran DP");
  });

  it("pesanan selesai: semua tahap selesai", () => {
    expect(langkahPelanggan(selesai).every((l) => l.keadaan === "selesai")).toBe(true);
  });

  it("pesanan dibatalkan hanya menampilkan tahap yang sudah dilalui dan tahap Dibatalkan", () => {
    const batal = {
      ...proyek,
      status: "DIBATALKAN" as const,
      riwayat: [...proyek.riwayat, { status: "DIBATALKAN" as const, pada: "2026-12-11T01:00:00.000Z" }],
    };
    expect(langkahPelanggan(batal).map((l) => [l.judul, l.keadaan])).toEqual([
      ["Pesanan diterima", "selesai"],
      ["Pembayaran DP", "selesai"],
      ["Dibatalkan", "sekarang"],
    ]);
  });

  it("label status per item memakai bahasa pelanggan", () => {
    expect(gabungan.item.map((i) => LABEL_STATUS_PELANGGAN[i.status])).toEqual(["Sedang diproduksi", "Pemeriksaan kualitas"]);
  });
});

describe("lacak dengan nomor dan 4 angka terakhir WhatsApp (TTS-06)", () => {
  it("cocok hanya bila 4 angka terakhir sama persis", () => {
    expect(akhiranCocok("081200000099", "0099")).toBe(true);
    expect(akhiranCocok("081200000099", "0098")).toBe(false);
    expect(akhiranCocok("081200000099", "099")).toBe(false);
  });

  it("pembatas laju: 5 percobaan gagal per 15 menit, lalu ditolak sampai jendela lewat", () => {
    let sekarang = 0;
    const batas = new PembatasLaju(5, 15 * 60_000, () => sekarang);
    for (let i = 0; i < 5; i += 1) {
      expect(batas.boleh("ip-1")).toBe(true);
      batas.catatGagal("ip-1");
    }
    expect(batas.boleh("ip-1")).toBe(false);
    expect(batas.boleh("ip-2")).toBe(true);
    sekarang = 15 * 60_000 + 1;
    expect(batas.boleh("ip-1")).toBe(true);
  });
});
