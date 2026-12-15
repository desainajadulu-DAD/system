import { describe, expect, it } from "vitest";
import { skemaRingkasanPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import { alasanTidakBolehBatal, hitungRingkasanPembatalan, statusPembatalan, tentukanLangkah } from "./pembatalan-aturan";

describe("ringkasan pembatalan (PSN-07, U13)", () => {
  it("DP yang sudah masuk tidak dikembalikan; kelebihan di atas syarat DP dipisahkan", () => {
    const r = hitungRingkasanPembatalan({
      pekerjaan: [{ jalur: "PROYEK", status: "PRODUKSI" }],
      totalRp: 6_500_000,
      dpSyaratRp: 3_250_000,
      terverifikasiRp: 4_000_000,
      menungguVerifikasiRp: 0,
    });
    expect(r).toMatchObject({ dpTidakDikembalikanRp: 3_250_000, kelebihanDpRp: 750_000 });
    expect(skemaRingkasanPembatalan.safeParse(r).success).toBe(true);
  });

  it("dana di bawah syarat DP seluruhnya tertahan sebagai DP", () => {
    const r = hitungRingkasanPembatalan({
      pekerjaan: [{ jalur: "CETAK", status: "MENUNGGU_DP" }],
      totalRp: 450_000,
      dpSyaratRp: 225_000,
      terverifikasiRp: 100_000,
      menungguVerifikasiRp: 0,
    });
    expect(r).toMatchObject({ dpTidakDikembalikanRp: 100_000, kelebihanDpRp: 0 });
  });
});

describe("syarat pembatalan", () => {
  const satu = (status: "MENUNGGU_DP" | "PROSES_DESAIN" | "PRODUKSI" | "QC") => [{ jalur: "CETAK" as const, status }];

  it("boleh dari menunggu DP sampai produksi tanpa pembayaran yang menunggu", () => {
    for (const s of ["MENUNGGU_DP", "PROSES_DESAIN", "PRODUKSI"] as const) {
      expect(alasanTidakBolehBatal(s, satu(s), 0)).toBeNull();
    }
  });

  it("menolak pesanan yang sudah lewat produksi", () => {
    expect(alasanTidakBolehBatal("QC", satu("QC"), 0)).toContain("sampai tahap produksi");
  });

  it("menolak pesanan gabungan bila salah satu pekerjaan sudah lewat produksi", () => {
    const pekerjaan = [
      { jalur: "CETAK" as const, status: "QC" as const },
      { jalur: "PROYEK" as const, status: "PRODUKSI" as const },
    ];
    expect(alasanTidakBolehBatal("PRODUKSI", pekerjaan, 0)).toBe("Pekerjaan Cetak sudah di tahap QC. Pembatalan hanya bisa sampai tahap produksi.");
  });

  it("mengabaikan pekerjaan yang sudah dibatalkan", () => {
    const pekerjaan = [
      { jalur: "CETAK" as const, status: "DIBATALKAN" as const },
      { jalur: "PROYEK" as const, status: "PRODUKSI" as const },
    ];
    expect(alasanTidakBolehBatal("PRODUKSI", pekerjaan, 0)).toBeNull();
  });

  it("menahan pembatalan selama ada pembayaran yang menunggu verifikasi", () => {
    expect(alasanTidakBolehBatal("MENUNGGU_DP", satu("MENUNGGU_DP"), 225_000)).toBe(
      "Masih ada pembayaran Rp 225.000 yang menunggu verifikasi. Verifikasi atau tolak dulu agar ringkasan dana benar.",
    );
  });
});

describe("status dan langkah pembatalan", () => {
  it("status mengikuti persetujuan sampai dijalankan", () => {
    expect(statusPembatalan(false, "MENUNGGU")).toBe("MENUNGGU_PERSETUJUAN");
    expect(statusPembatalan(false, "DISETUJUI")).toBe("DISETUJUI");
    expect(statusPembatalan(false, "DITOLAK")).toBe("DITOLAK");
    expect(statusPembatalan(true, "DISETUJUI")).toBe("SELESAI");
    expect(statusPembatalan(true, null)).toBe("SELESAI");
  });

  it("menentukan langkah berikutnya", () => {
    expect(tentukanLangkah("PRODUKSI", null, null)).toEqual({ langkah: "AJUKAN", alasanTidakBoleh: null });
    expect(tentukanLangkah("PRODUKSI", "DITOLAK", null)).toEqual({ langkah: "AJUKAN", alasanTidakBoleh: null });
    expect(tentukanLangkah("PRODUKSI", "MENUNGGU_PERSETUJUAN", "apa saja")).toEqual({ langkah: "MENUNGGU_PERSETUJUAN", alasanTidakBoleh: null });
    expect(tentukanLangkah("PRODUKSI", "DISETUJUI", null)).toEqual({ langkah: "JALANKAN", alasanTidakBoleh: null });
    expect(tentukanLangkah("QC", "DISETUJUI", "Lewat produksi.")).toEqual({ langkah: "TIDAK_BOLEH", alasanTidakBoleh: "Lewat produksi." });
    expect(tentukanLangkah("QC", null, "Lewat produksi.")).toEqual({ langkah: "TIDAK_BOLEH", alasanTidakBoleh: "Lewat produksi." });
    expect(tentukanLangkah("DIBATALKAN", "SELESAI", null)).toEqual({ langkah: "SUDAH_DIBATALKAN", alasanTidakBoleh: null });
  });
});
