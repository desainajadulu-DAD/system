import { describe, expect, it } from "vitest";
import { TRANSISI_PRD_5_2 } from "@/db/migrasi/0031_pesanan_dua_jalur";
import { TINDAKAN_SAH, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import type { KodeModul } from "@/modul/akses/izin";
import { ALASAN_DP_BELUM, ATURAN_TINDAKAN, statusGabungan, susunTindakan, terlambat, type KonteksTindakan } from "./mesin-status";

/** TASK-034: mesin status pesanan dua jalur (PSN-02 sampai PSN-05; PRD 5.2). */

const SEMUA_MODUL = new Set<KodeModul>(["PSN", "DSN", "SPK", "QC"]);
const panah = new Set(TRANSISI_PRD_5_2.map(([d, k]) => `${d}>${k}`));

describe("tabel transisi", () => {
  it("setiap tindakan dari setiap status asal sahnya menuju panah diagram PRD 5.2", () => {
    for (const kode of Object.keys(TINDAKAN_SAH) as KodeTindakanPesanan[]) {
      for (const asal of TINDAKAN_SAH[kode]) {
        for (const sisaRp of [0, 1]) {
          const tujuan = ATURAN_TINDAKAN[kode].tujuan({ sisaRp });
          expect(panah.has(`${asal}>${tujuan}`), `${kode}: ${asal} > ${tujuan}`).toBe(true);
        }
      }
    }
  });

  it("lulus QC menuju menunggu pelunasan bila masih ada sisa, siap diserahkan bila lunas", () => {
    expect(ATURAN_TINDAKAN.LULUS_QC.tujuan({ sisaRp: 1 })).toBe("MENUNGGU_PELUNASAN");
    expect(ATURAN_TINDAKAN.LULUS_QC.tujuan({ sisaRp: 0 })).toBe("SIAP_DISERAHKAN");
  });
});

describe("status gabungan (PSN-03)", () => {
  it("mengikuti pekerjaan yang paling belum maju", () => {
    expect(statusGabungan(["QC", "PRODUKSI"])).toBe("PRODUKSI");
    expect(statusGabungan(["SIAP_DISERAHKAN", "MENUNGGU_PELUNASAN"])).toBe("MENUNGGU_PELUNASAN");
    expect(statusGabungan(["PERBAIKAN", "QC"])).toBe("PERBAIKAN");
    expect(statusGabungan(["SELESAI", "SELESAI"])).toBe("SELESAI");
    expect(statusGabungan(["MENUNGGU_PERSETUJUAN_DESAIN"])).toBe("MENUNGGU_PERSETUJUAN_DESAIN");
  });

  it("dibatalkan hanya bila semua pekerjaan dibatalkan", () => {
    expect(statusGabungan(["DIBATALKAN", "DIBATALKAN"])).toBe("DIBATALKAN");
    expect(statusGabungan(["DIBATALKAN", "QC"])).toBe("QC");
  });
});

describe("terlambat (PSN-05)", () => {
  it("hanya bila tenggat lewat dan pesanan belum selesai atau batal", () => {
    expect(terlambat("2026-12-13", "PRODUKSI", "2026-12-14")).toBe(true);
    expect(terlambat("2026-12-14", "PRODUKSI", "2026-12-14")).toBe(false);
    expect(terlambat(null, "PRODUKSI", "2026-12-14")).toBe(false);
    expect(terlambat("2026-12-01", "SELESAI", "2026-12-14")).toBe(false);
    expect(terlambat("2026-12-01", "DIBATALKAN", "2026-12-14")).toBe(false);
  });
});

function konteks(ubah: Partial<KonteksTindakan> = {}): KonteksTindakan {
  return {
    status: "MENUNGGU_DP",
    pekerjaan: [{ id: "k1", jalur: "CETAK", status: "MENUNGGU_DP" }],
    modulKelola: SEMUA_MODUL,
    dpTerverifikasi: true,
    sisaRp: 100,
    ...ubah,
  };
}

describe("tindakan tersedia", () => {
  it("pesanan satu jalur: tindakan atas pesanan tanpa pekerjaanId", () => {
    const t = susunTindakan(konteks());
    expect(t.map((x) => x.kode)).toEqual(["MULAI_DESAIN", "MULAI_PRODUKSI", "AJUKAN_PEMBATALAN"]);
    expect(t.every((x) => x.pekerjaanId === null)).toBe(true);
    expect(t.find((x) => x.kode === "MULAI_PRODUKSI")?.label).toBe("Langsung produksi (file final dari pelanggan)");
  });

  it("DP belum terverifikasi menahan masuk desain dan produksi (PSN-04)", () => {
    const t = susunTindakan(konteks({ dpTerverifikasi: false }));
    for (const kode of ["MULAI_DESAIN", "MULAI_PRODUKSI"]) {
      const x = t.find((y) => y.kode === kode);
      expect(x?.boleh).toBe(false);
      expect(x?.alasanTidakBoleh).toBe(ALASAN_DP_BELUM);
    }
  });

  it("revisi desain menuju proses desain juga butuh DP terverifikasi", () => {
    const t = susunTindakan(konteks({ status: "MENUNGGU_PERSETUJUAN_DESAIN", dpTerverifikasi: false,
      pekerjaan: [{ id: "k1", jalur: "CETAK", status: "MENUNGGU_PERSETUJUAN_DESAIN" }] }));
    expect(t.find((x) => x.kode === "MINTA_REVISI_DESAIN")?.boleh).toBe(false);
  });

  it("tutup pesanan tampil tetapi ditahan (N53)", () => {
    const siap = susunTindakan(konteks({ status: "SIAP_DISERAHKAN", pekerjaan: [{ id: "k1", jalur: "CETAK", status: "SIAP_DISERAHKAN" }] }));
    expect(siap).toHaveLength(1);
    expect(siap[0]).toMatchObject({ kode: "TUTUP_PESANAN", boleh: false });
  });

  it("pembatalan bisa dibuka sampai produksi, kecuali pekerjaan gabungan yang sudah lewat produksi (PSN-07)", () => {
    const batal = susunTindakan(konteks()).find((x) => x.kode === "AJUKAN_PEMBATALAN");
    expect(batal).toMatchObject({ boleh: true, butuhAlasan: true, pekerjaanId: null });
    const gabungan = susunTindakan(
      konteks({
        status: "PRODUKSI",
        pekerjaan: [
          { id: "k1", jalur: "CETAK", status: "QC" },
          { id: "k2", jalur: "PROYEK", status: "PRODUKSI" },
        ],
      }),
    ).find((x) => x.kode === "AJUKAN_PEMBATALAN");
    expect(gabungan).toMatchObject({ boleh: false, alasanTidakBoleh: "Pekerjaan Cetak sudah di tahap QC. Pembatalan hanya bisa sampai tahap produksi." });
  });

  it("hanya tindakan yang hak modulnya dimiliki pelaku", () => {
    const desainer = new Set<KodeModul>(["DSN", "SPK"]);
    const t = susunTindakan(konteks({ modulKelola: desainer }));
    expect(t.map((x) => x.kode)).toEqual(["MULAI_DESAIN", "MULAI_PRODUKSI"]);
    expect(susunTindakan(konteks({ modulKelola: new Set() }))).toEqual([]);
  });

  it("pesanan gabungan: tindakan kerja per pekerjaan dengan nama jalur", () => {
    const t = susunTindakan(
      konteks({
        status: "PRODUKSI",
        pekerjaan: [
          { id: "c", jalur: "CETAK", status: "QC" },
          { id: "p", jalur: "PROYEK", status: "PRODUKSI" },
        ],
      }),
    );
    expect(t.map((x) => [x.kode, x.pekerjaanId])).toEqual([
      ["SELESAI_PRODUKSI", "p"],
      ["PERLU_PERBAIKAN", "c"],
      ["LULUS_QC", "c"],
      ["AJUKAN_PEMBATALAN", null],
    ]);
    expect(t.find((x) => x.kode === "LULUS_QC")?.label).toBe("Lulus QC · Cetak");
  });
});
