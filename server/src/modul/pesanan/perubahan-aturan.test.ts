import { describe, expect, it } from "vitest";
import { alasanPesananTidakBolehUbah, nominalTerminSetelahPerubahan, statusPerubahan, tindakanPerubahan, type KeadaanPerubahan } from "./perubahan-aturan";

const dasar: KeadaanPerubahan = { dibatalkan: false, diterapkan: false, dinilai: false, statusVersi: null, statusPersetujuan: null };
const ADMIN = { kelola: true, menilai: true, owner: false };
const OWNER = { kelola: true, menilai: true, owner: true };
const DESAINER = { kelola: false, menilai: true, owner: false };

describe("statusPerubahan", () => {
  it("mengikuti tahap: catat, nilai, revisi, pelanggan, Owner, terapkan", () => {
    expect(statusPerubahan(dasar)).toBe("DICATAT");
    expect(statusPerubahan({ ...dasar, dinilai: true })).toBe("DINILAI");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DRAF" })).toBe("MENYIAPKAN_REVISI");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "TERKIRIM" })).toBe("MENUNGGU_PELANGGAN");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DITOLAK" })).toBe("DITOLAK_PELANGGAN");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "KEDALUWARSA" })).toBe("KEDALUWARSA");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DISETUJUI" })).toBe("DISETUJUI_PELANGGAN");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DISETUJUI", statusPersetujuan: "MENUNGGU" })).toBe("MENUNGGU_OWNER");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DISETUJUI", statusPersetujuan: "DITOLAK" })).toBe("DITOLAK_OWNER");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DISETUJUI", statusPersetujuan: "DISETUJUI" })).toBe("SIAP_DITERAPKAN");
    expect(statusPerubahan({ ...dasar, dinilai: true, statusVersi: "DISETUJUI", diterapkan: true })).toBe("DITERAPKAN");
    expect(statusPerubahan({ ...dasar, dibatalkan: true, statusVersi: "TERKIRIM" })).toBe("DIBATALKAN");
  });
});

describe("tindakanPerubahan", () => {
  it("penilai tanpa hak kelola hanya menilai dampak", () => {
    expect(tindakanPerubahan("DICATAT", DESAINER, null).tindakan).toEqual(["NILAI_DAMPAK"]);
    expect(tindakanPerubahan("DINILAI", DESAINER, null).tindakan).toEqual([]);
  });

  it("Admin mengajukan ke Owner; terapkan tertahan sampai Owner menyetujui", () => {
    const t = tindakanPerubahan("DISETUJUI_PELANGGAN", ADMIN, null);
    expect(t.tindakan).toEqual(["AJUKAN_OWNER", "BATALKAN"]);
    expect(t.tindakanTertahan.map((x) => x.tindakan)).toEqual(["TERAPKAN"]);
    expect(tindakanPerubahan("SIAP_DITERAPKAN", ADMIN, null).tindakan).toEqual(["TERAPKAN", "BATALKAN"]);
  });

  it("Owner langsung menerapkan setelah pelanggan setuju (N67, N29)", () => {
    expect(tindakanPerubahan("DISETUJUI_PELANGGAN", OWNER, null).tindakan).toEqual(["TERAPKAN", "BATALKAN"]);
  });

  it("selama menunggu Owner tidak ada tindakan, hanya alasan", () => {
    const t = tindakanPerubahan("MENUNGGU_OWNER", ADMIN, null);
    expect(t.tindakan).toEqual([]);
    expect(t.tindakanTertahan.map((x) => x.tindakan)).toEqual(["TERAPKAN", "BATALKAN"]);
  });

  it("revisi baru boleh setelah dinilai, ditolak pelanggan, atau kedaluwarsa", () => {
    for (const s of ["DINILAI", "DITOLAK_PELANGGAN", "KEDALUWARSA"] as const) expect(tindakanPerubahan(s, ADMIN, null).tindakan).toContain("BUAT_REVISI");
    expect(tindakanPerubahan("MENUNGGU_PELANGGAN", ADMIN, null).tindakan).toEqual(["BATALKAN"]);
  });

  it("pesanan yang lewat produksi hanya bisa dibatalkan permintaannya", () => {
    const t = tindakanPerubahan("SIAP_DITERAPKAN", ADMIN, "Sudah QC.");
    expect(t.tindakan).toEqual(["BATALKAN"]);
    expect(t.tindakanTertahan).toEqual([{ tindakan: "TERAPKAN", alasan: "Sudah QC." }]);
  });

  it("permintaan yang ditutup tidak punya tindakan", () => {
    expect(tindakanPerubahan("DITERAPKAN", OWNER, null)).toEqual({ tindakan: [], tindakanTertahan: [] });
    expect(tindakanPerubahan("DIBATALKAN", OWNER, null)).toEqual({ tindakan: [], tindakanTertahan: [] });
  });
});

describe("alasanPesananTidakBolehUbah", () => {
  it("menerima sampai produksi, menolak QC dan pekerjaan gabungan yang lewat", () => {
    expect(alasanPesananTidakBolehUbah("PRODUKSI", [{ jalur: "PROYEK", status: "PRODUKSI" }])).toBeNull();
    expect(alasanPesananTidakBolehUbah("QC", [{ jalur: "CETAK", status: "QC" }])).toMatch(/hanya sampai tahap produksi/);
    expect(
      alasanPesananTidakBolehUbah("PRODUKSI", [
        { jalur: "CETAK", status: "QC" },
        { jalur: "PROYEK", status: "PRODUKSI" },
      ]),
    ).toMatch(/Pekerjaan Cetak/);
  });
});

describe("nominalTerminSetelahPerubahan", () => {
  it("harga naik: DP ditagih selisihnya, pelunasan sisanya", () => {
    const terminRp = [600_000, 600_000];
    expect(nominalTerminSetelahPerubahan({ terminRp, urutan: 1, invoiceVersiLamaRp: 500_000, invoiceTerminSebelumnyaRp: 0 })).toEqual({
      nominalRp: 100_000,
      sebelumnyaRp: 500_000,
    });
    expect(nominalTerminSetelahPerubahan({ terminRp, urutan: 2, invoiceVersiLamaRp: 500_000, invoiceTerminSebelumnyaRp: 100_000 })).toEqual({
      nominalRp: 600_000,
      sebelumnyaRp: 600_000,
    });
  });

  it("harga turun di bawah yang sudah ditagih: tidak ada invoice baru", () => {
    expect(nominalTerminSetelahPerubahan({ terminRp: [400_000, 400_000], urutan: 1, invoiceVersiLamaRp: 500_000, invoiceTerminSebelumnyaRp: 0 }).nominalRp).toBe(0);
    expect(nominalTerminSetelahPerubahan({ terminRp: [400_000, 400_000], urutan: 2, invoiceVersiLamaRp: 500_000, invoiceTerminSebelumnyaRp: 0 }).nominalRp).toBe(300_000);
  });
});
