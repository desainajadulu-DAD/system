import { describe, expect, it } from "vitest";
import {
  ALASAN_BELUM_SIAP,
  ALASAN_TERKUNCI,
  bacaKursorSerahTerima,
  buatKursorSerahTerima,
  jalurSerahTerimaUntukPeran,
  statusDariJumlah,
  susunTindakanSerahTerima,
  type KeadaanSerahTerima,
} from "./aturan";

const dasar: KeadaanSerahTerima = { status: "MENUNGGU", jalur: "CETAK", kelola: true, terkunci: false, statusPekerjaan: "SIAP_DISERAHKAN" };

describe("aturan serah terima (TASK-054)", () => {
  it("tim workshop hanya melihat Jalur Proyek; peran lain kedua jalur", () => {
    expect(jalurSerahTerimaUntukPeran("KEPALA_PRODUKSI")).toEqual(["PROYEK"]);
    expect(jalurSerahTerimaUntukPeran("PRODUKSI")).toEqual(["PROYEK"]);
    expect(jalurSerahTerimaUntukPeran("ADMIN")).toEqual(["CETAK", "PROYEK"]);
    expect(jalurSerahTerimaUntukPeran("MANAGER")).toEqual(["CETAK", "PROYEK"]);
  });

  it("serahkan boleh bila lunas dan pekerjaan siap diserahkan", () => {
    expect(susunTindakanSerahTerima(dasar)).toEqual([
      { kode: "UNGGAH_FOTO", label: "Ambil foto", boleh: true, alasanTidakBoleh: null },
      { kode: "SERAHKAN", label: "Serahkan ke pelanggan", boleh: true, alasanTidakBoleh: null },
    ]);
    expect(susunTindakanSerahTerima({ ...dasar, jalur: "PROYEK" })[1].label).toBe("Simpan serah terima");
  });

  it("U07: saldo belum nol mengunci serahkan, foto tetap boleh", () => {
    const t = susunTindakanSerahTerima({ ...dasar, terkunci: true, statusPekerjaan: "MENUNGGU_PELUNASAN" });
    expect(t[0].boleh).toBe(true);
    expect(t[1]).toMatchObject({ boleh: false, alasanTidakBoleh: ALASAN_TERKUNCI });
  });

  it("lunas tetapi pekerjaan belum pindah ke siap diserahkan tetap ditahan", () => {
    expect(susunTindakanSerahTerima({ ...dasar, statusPekerjaan: "MENUNGGU_PELUNASAN" })[1]).toMatchObject({ boleh: false, alasanTidakBoleh: ALASAN_BELUM_SIAP });
  });

  it("tanpa tindakan bila hanya melihat, selesai, atau pekerjaan dibatalkan", () => {
    expect(susunTindakanSerahTerima({ ...dasar, kelola: false })).toEqual([]);
    expect(susunTindakanSerahTerima({ ...dasar, status: "SELESAI" })).toEqual([]);
    expect(susunTindakanSerahTerima({ ...dasar, statusPekerjaan: "DIBATALKAN" })).toEqual([]);
  });

  it("status mengikuti jumlah yang sudah diserahkan (SRT-04)", () => {
    expect(statusDariJumlah([{ jumlahPesanan: 2, jumlahDiserahkan: 0 }])).toBe("MENUNGGU");
    expect(statusDariJumlah([{ jumlahPesanan: 2, jumlahDiserahkan: 1 }])).toBe("SEBAGIAN");
    expect(statusDariJumlah([{ jumlahPesanan: 2, jumlahDiserahkan: 2 }, { jumlahPesanan: 1, jumlahDiserahkan: 0 }])).toBe("SEBAGIAN");
    expect(statusDariJumlah([{ jumlahPesanan: 2, jumlahDiserahkan: 2 }, { jumlahPesanan: 1, jumlahDiserahkan: 1 }])).toBe("SELESAI");
  });

  it("kursor halaman", () => {
    expect(bacaKursorSerahTerima(undefined)).toBe(0);
    expect(bacaKursorSerahTerima(buatKursorSerahTerima(30))).toBe(30);
    expect(bacaKursorSerahTerima("x1")).toBeNull();
  });
});
