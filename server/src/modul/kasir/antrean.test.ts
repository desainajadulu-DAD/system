import { describe, expect, it } from "vitest";
import { AKSI_PER_TAHAP, TAHAP_SESUDAH, skemaAksiAntrean } from "@/kontrak/kasir/kontrak";
import { STATUS_ANTREAN, STATUS_SESUDAH, statusSetelahMutasiTerverifikasi, tahapDariStatus } from "./antrean";
import { statusAwalPesananKasir } from "./kasir";

describe("tahap antrean dari status pesanan (TASK-116)", () => {
  it("memetakan status PRD 5.2 ke tahap antrean", () => {
    expect(tahapDariStatus("MENUNGGU_PELUNASAN", false)).toBe("MENUNGGU_VERIFIKASI");
    expect(tahapDariStatus("PRODUKSI", false)).toBe("ANTRE");
    expect(tahapDariStatus("PRODUKSI", true)).toBe("DIKERJAKAN");
    expect(tahapDariStatus("QC", true)).toBe("DIPERIKSA");
    expect(tahapDariStatus("PERBAIKAN", true)).toBe("PERBAIKAN");
    expect(tahapDariStatus("SIAP_DISERAHKAN", false)).toBe("SIAP_DIAMBIL");
    expect(tahapDariStatus("SELESAI", false)).toBe("DISERAHKAN");
    expect(tahapDariStatus("DIBATALKAN", false)).toBeNull();
  });

  it("status sesudah setiap aksi menghasilkan tahap yang sama dengan kontrak", () => {
    for (const aksi of skemaAksiAntrean.options) {
      expect(tahapDariStatus(STATUS_SESUDAH[aksi], true)).toBe(TAHAP_SESUDAH[aksi]);
    }
  });

  it("setiap status antrean punya tahap, dan hanya yang sudah terverifikasi punya aksi", () => {
    for (const status of STATUS_ANTREAN) expect(tahapDariStatus(status, false)).not.toBeNull();
    expect(AKSI_PER_TAHAP[tahapDariStatus("MENUNGGU_PELUNASAN", false) ?? "ANTRE"]).toEqual([]);
  });
});

describe("status awal dan setelah verifikasi (N39, N42)", () => {
  it("tunai: antre bila perlu dikerjakan, selain itu selesai di tempat", () => {
    expect(statusAwalPesananKasir("TUNAI", true)).toBe("PRODUKSI");
    expect(statusAwalPesananKasir("TUNAI", false)).toBe("SELESAI");
  });

  it("QRIS dan transfer selalu menunggu verifikasi mutasi dulu", () => {
    for (const metode of ["QRIS", "TRANSFER"] as const) {
      expect(statusAwalPesananKasir(metode, true)).toBe("MENUNGGU_PELUNASAN");
      expect(statusAwalPesananKasir(metode, false)).toBe("MENUNGGU_PELUNASAN");
    }
  });

  it("setelah mutasi terverifikasi: perlu dikerjakan masuk antre, lainnya siap diambil", () => {
    expect(statusSetelahMutasiTerverifikasi(true)).toBe("PRODUKSI");
    expect(statusSetelahMutasiTerverifikasi(false)).toBe("SIAP_DISERAHKAN");
  });
});
