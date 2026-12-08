import { describe, expect, it } from "vitest";
import contoh from "@/kontrak/persetujuan/contoh/detail-berhasil.json";
import { skemaPermintaanKeputusan, skemaPermintaanPersetujuan } from "@/kontrak/persetujuan/kontrak";

/** Aturan khusus kontrak persetujuan (APV-01, APV-02) di luar tes data contoh umum. */

const permintaan = contoh.permintaan;
const langkahDiputus = (oleh: { id: string; nama: string }, status: "SETUJU" | "TOLAK", alasan: string | null) => ({
  urutan: 1,
  peranPenyetuju: "MANAGER",
  tindakan: "PERIKSA",
  status,
  oleh,
  waktu: "2026-12-08T10:00:00+07:00",
  alasan,
});

describe("keputusan", () => {
  it("setuju boleh tanpa alasan", () => {
    expect(skemaPermintaanKeputusan.safeParse({ keputusan: "SETUJU", alasan: null }).success).toBe(true);
  });

  it.each([null, "", "   "])("tolak wajib beralasan (%j ditolak)", (alasan) => {
    expect(skemaPermintaanKeputusan.safeParse({ keputusan: "TOLAK", alasan }).success).toBe(false);
  });
});

describe("permintaan persetujuan", () => {
  it("pemohon tidak boleh tercatat sebagai pemutus langkah (APV-02, R09)", () => {
    const langkah = [langkahDiputus({ id: permintaan.pemohon.id, nama: permintaan.pemohon.nama }, "SETUJU", null)];
    expect(skemaPermintaanPersetujuan.safeParse({ ...permintaan, langkah }).success).toBe(false);
  });

  it("langkah yang ditolak wajib beralasan", () => {
    const langkah = [langkahDiputus({ id: "usr-ananda", nama: "Ananda Syafira" }, "TOLAK", null)];
    expect(skemaPermintaanPersetujuan.safeParse({ ...permintaan, status: "DITOLAK", langkah }).success).toBe(false);
  });

  it("nominal wajib rupiah bulat", () => {
    expect(skemaPermintaanPersetujuan.safeParse({ ...permintaan, nominalRp: 50000.5 }).success).toBe(false);
  });
});
