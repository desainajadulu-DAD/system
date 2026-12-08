import { describe, expect, it } from "vitest";
import { DAFTAR_STATUS_PESANAN, kelompokWarnaStatus, labelStatus } from "./status-pesanan";

// Setara StatusPesanan di Android: 12 status PRD 5.2 dalam 5 kelompok warna (keputusan terbuka I7, I8).
describe("status pesanan", () => {
  it("memuat 12 status PRD 5.2 dengan urutan yang sama", () => {
    expect(DAFTAR_STATUS_PESANAN).toEqual([
      "INQUIRY",
      "PENAWARAN_TERKIRIM",
      "MENUNGGU_DP",
      "PROSES_DESAIN",
      "MENUNGGU_PERSETUJUAN_DESAIN",
      "PRODUKSI",
      "QC",
      "PERBAIKAN",
      "MENUNGGU_PELUNASAN",
      "SIAP_DISERAHKAN",
      "SELESAI",
      "DIBATALKAN",
    ]);
  });

  it("memakai nama tampilan huruf kalimat seperti Android", () => {
    expect(labelStatus("MENUNGGU_PERSETUJUAN_DESAIN")).toBe("Menunggu persetujuan desain");
    expect(labelStatus("QC")).toBe("QC");
    expect(labelStatus("MENUNGGU_DP")).toBe("Menunggu DP");
  });

  it("memetakan status ke lima kelompok warna", () => {
    expect(kelompokWarnaStatus("INQUIRY")).toBe("draf");
    expect(kelompokWarnaStatus("DIBATALKAN")).toBe("draf");
    expect(kelompokWarnaStatus("MENUNGGU_PELUNASAN")).toBe("menunggu");
    expect(kelompokWarnaStatus("QC")).toBe("dikerjakan");
    expect(kelompokWarnaStatus("PERBAIKAN")).toBe("bermasalah");
    expect(kelompokWarnaStatus("SELESAI")).toBe("selesai");
    const kelompok = new Set(DAFTAR_STATUS_PESANAN.map(kelompokWarnaStatus));
    expect(kelompok.size).toBe(5);
  });
});
