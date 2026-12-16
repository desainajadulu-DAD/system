import { describe, expect, it } from "vitest";
import { waktuWib } from "@/umum/waktu";
import { nomorWhatsAppKanal, rapikanRiwayat, ringkasDesain, ringkasSerahTerima } from "./layanan";

const t = (jam: number): Date => new Date(Date.UTC(2026, 11, 15, jam));

describe("rapikanRiwayat", () => {
  it("membuang ulangan berturut-turut dan status yang tidak dikenal", () => {
    const hasil = rapikanRiwayat(
      [
        { status: "MENUNGGU_DP", pada: t(1) },
        { status: "MENUNGGU_DP", pada: t(2) },
        { status: "BUKAN_STATUS", pada: t(3) },
        { status: "PRODUKSI", pada: t(4) },
      ],
      { status: "PRODUKSI", pada: t(5) },
    );
    expect(hasil.map((r) => r.status)).toEqual(["MENUNGGU_DP", "PRODUKSI"]);
  });

  it("menambahkan status sekarang bila belum menjadi baris terakhir", () => {
    expect(rapikanRiwayat([], { status: "MENUNGGU_DP", pada: t(1) })).toHaveLength(1);
    const hasil = rapikanRiwayat([{ status: "MENUNGGU_DP", pada: t(1) }], { status: "PROSES_DESAIN", pada: t(2) });
    expect(hasil.map((r) => r.status)).toEqual(["MENUNGGU_DP", "PROSES_DESAIN"]);
  });
});

describe("ringkasDesain", () => {
  it("kosong bila pesanan belum punya pekerjaan desain", () => {
    expect(ringkasDesain([], 2)).toBeNull();
  });

  it("menunggu bila salah satu draf menunggu; disetujui hanya bila semuanya disetujui", () => {
    expect(ringkasDesain([{ status: "FINAL", revisiDipakai: 0 }, { status: "MENUNGGU_PERSETUJUAN", revisiDipakai: 1 }], 2)?.status).toBe("MENUNGGU_PERSETUJUAN");
    expect(ringkasDesain([{ status: "FINAL", revisiDipakai: 0 }, { status: "DISETUJUI", revisiDipakai: 0 }], 2)?.status).toBe("DISETUJUI");
    expect(ringkasDesain([{ status: "FINAL", revisiDipakai: 0 }, { status: "REVISI_DIMINTA", revisiDipakai: 1 }], 2)?.status).toBe("BELUM_ADA");
  });

  it("sisa revisi paling sedikit, tidak pernah negatif, dan kosong bila jatah belum diatur", () => {
    expect(ringkasDesain([{ status: "DIKERJAKAN", revisiDipakai: 1 }, { status: "DIKERJAKAN", revisiDipakai: 3 }], 2)?.sisaRevisi).toBe(0);
    expect(ringkasDesain([{ status: "DIKERJAKAN", revisiDipakai: 1 }], 3)?.sisaRevisi).toBe(2);
    expect(ringkasDesain([{ status: "DIKERJAKAN", revisiDipakai: 1 }], null)?.sisaRevisi).toBeNull();
  });
});

describe("nomorWhatsAppKanal", () => {
  it("membuang spasi, tanda hubung, dan tanda tambah", () => {
    expect(nomorWhatsAppKanal("+62 812-0000-0777")).toBe("6281200000777");
    expect(nomorWhatsAppKanal("0812 0000 0777")).toBe("081200000777");
  });

  it("format yang tidak dikenal tidak ditampilkan", () => {
    expect(nomorWhatsAppKanal(null)).toBeNull();
    expect(nomorWhatsAppKanal("Belum ada")).toBeNull();
    expect(nomorWhatsAppKanal("021 1234")).toBeNull();
  });
});

describe("ringkasSerahTerima (TASK-054)", () => {
  it("kosong bila belum ada penyerahan maupun jadwal instalasi", () => {
    expect(ringkasSerahTerima([])).toBeNull();
    expect(ringkasSerahTerima([{ jadwal_instalasi: null, cara: null, nomor_resi: null, pada: null }])).toBeNull();
  });

  it("jadwal instalasi tampil sebelum ada penyerahan", () => {
    expect(ringkasSerahTerima([{ jadwal_instalasi: t(3), cara: null, nomor_resi: null, pada: null }])).toEqual({ cara: "PASANG", jadwal: waktuWib(t(3)), resi: null });
  });

  it("penyerahan terakhir menang: ekspedisi membawa resi", () => {
    const hasil = ringkasSerahTerima([
      { jadwal_instalasi: null, cara: "AMBIL_DI_TOKO", nomor_resi: null, pada: t(1) },
      { jadwal_instalasi: null, cara: "EKSPEDISI", nomor_resi: "JNE123", pada: t(2) },
    ]);
    expect(hasil).toEqual({ cara: "KIRIM", jadwal: null, resi: "JNE123" });
  });
});
