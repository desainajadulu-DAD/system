import { describe, expect, it } from "vitest";
import { skemaHariIniAbsensi, skemaResponsRiwayatAbsensi } from "@/kontrak/absensi/kontrak";
import contohBelumSetuju from "./contoh/hari-ini-belum-setuju.json";
import contohSudahMasuk from "./contoh/hari-ini-sudah-masuk.json";
import contohRiwayat from "./contoh/riwayat-berhasil.json";

/** Aturan khusus kontrak absensi (TASK-074; ABS-01 sampai ABS-04) di luar tes contoh umum. */

function kunciSemua(x: unknown, kumpulan = new Set<string>()): Set<string> {
  if (Array.isArray(x)) x.forEach((v) => kunciSemua(v, kumpulan));
  else if (typeof x === "object" && x !== null) {
    for (const [k, v] of Object.entries(x)) {
      kumpulan.add(k);
      kunciSemua(v, kumpulan);
    }
  }
  return kumpulan;
}

describe("kontrak absensi", () => {
  it("respons untuk karyawan tidak memuat swafoto, koordinat, atau radius (ABS-03, N3)", () => {
    const kunci = kunciSemua([contohBelumSetuju, contohSudahMasuk, contohRiwayat]);
    expect([...kunci].filter((k) => /swafoto|foto|lintang|bujur|radius|koordinat/i.test(k))).toEqual([]);
  });

  it("absen terkunci sampai pemberitahuan privasi disetujui (ABS-04)", () => {
    const h = skemaHariIniAbsensi.parse(contohBelumSetuju.absensi);
    expect(h.tindakan.every((t) => !t.boleh)).toBe(true);
    const terbuka = { ...h, tindakan: h.tindakan.map((t) => ({ ...t, boleh: true, alasanTidakBoleh: null })) };
    expect(skemaHariIniAbsensi.safeParse(terbuka).success).toBe(false);
  });

  it("absen pulang tidak boleh tanpa absen masuk", () => {
    const h = skemaHariIniAbsensi.parse(contohSudahMasuk.absensi);
    expect(skemaHariIniAbsensi.safeParse({ ...h, masuk: null, pulang: { ...h.masuk, terlambatMenit: null } }).success).toBe(false);
  });

  it("riwayat: terlambat wajib menit, hadir tidak lebih kecil dari terlambat", () => {
    const r = skemaResponsRiwayatAbsensi.parse(contohRiwayat);
    const terlambat = r.hari.find((h) => h.status === "TERLAMBAT");
    expect(terlambat?.terlambatMenit).toBeGreaterThan(0);
    const rusak = { ...r, hari: r.hari.map((h) => (h.status === "TERLAMBAT" ? { ...h, terlambatMenit: null } : h)) };
    expect(skemaResponsRiwayatAbsensi.safeParse(rusak).success).toBe(false);
    expect(skemaResponsRiwayatAbsensi.safeParse({ ...r, ringkasan: { ...r.ringkasan, terlambat: r.ringkasan.hadir + 1 } }).success).toBe(false);
  });
});
