import { describe, expect, it } from "vitest";
import { skemaDetailSpk, skemaResponsAntreanSpk } from "@/kontrak/spk/kontrak";
import contohAntreanCetak from "./contoh/antrean-cetak.json";
import contohAntrean from "./contoh/antrean-proyek.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohCetak from "./contoh/detail-cetak.json";
import contohTertahan from "./contoh/detail-tertahan.json";

/** Aturan khusus kontrak SPK (TASK-056; SPK-02 sampai SPK-06) di luar tes contoh umum. */

const detail = () => skemaDetailSpk.parse(contohDetail.spk);
const tertahan = () => skemaDetailSpk.parse(contohTertahan.spk);

describe("kontrak SPK", () => {
  it("tidak memuat data uang apa pun (pelaksana produksi tanpa harga dan pembayaran)", () => {
    const kunci = new Set<string>();
    const kumpulkan = (x: unknown): void => {
      if (Array.isArray(x)) x.forEach(kumpulkan);
      else if (typeof x === "object" && x !== null) {
        for (const [k, v] of Object.entries(x)) {
          kunci.add(k);
          kumpulkan(v);
        }
      }
    };
    kumpulkan([contohDetail, contohCetak, contohTertahan, contohAntrean, contohAntreanCetak]);
    expect([...kunci].filter((k) => /Rp$|^harga|^nominal|^pembayaran|^biaya|^hpp/i.test(k))).toEqual([]);
  });

  it("menolak tahap yang tidak berurutan (tahap 3 dikerjakan sebelum tahap 2 selesai)", () => {
    const d = detail();
    const tahap = d.tahap.map((t) => (t.urutan === 3 ? { ...t, status: "DIKERJAKAN" as const, mulaiPada: t.mulaiPada ?? "2026-12-15T01:00:00.000Z", oleh: d.penanggungJawab[0] ?? null } : t));
    expect(skemaDetailSpk.safeParse({ ...d, tahap }).success).toBe(false);
  });

  it("SPK tertahan bila dan hanya bila klarifikasi terbaru belum dijawab (SPK-06)", () => {
    const t = tertahan();
    expect(skemaDetailSpk.safeParse({ ...t, status: "DIKERJAKAN" }).success).toBe(false);
    expect(skemaDetailSpk.safeParse({ ...detail(), status: "TERTAHAN" }).success).toBe(false);
  });

  it("menolak tahap yang boleh dimulai atau diselesaikan selama SPK tertahan", () => {
    const t = tertahan();
    const boleh = t.tindakan.map((x) => (x.kode === "SELESAIKAN_TAHAP" ? { ...x, boleh: true, alasanTidakBoleh: null } : x));
    expect(skemaDetailSpk.safeParse({ ...t, tindakan: boleh }).success).toBe(false);
  });

  it("lokasi pemasangan hanya untuk Jalur Proyek", () => {
    const c = skemaDetailSpk.parse(contohCetak.spk);
    expect(c.lokasi).toBeNull();
    expect(skemaDetailSpk.safeParse({ ...c, lokasi: { alamat: "Jl. Contoh", lintang: null, bujur: null } }).success).toBe(false);
  });

  it("menolak isi antrean yang tidak sesuai tab dan jumlah untuk tab yang tidak tersedia", () => {
    const a = skemaResponsAntreanSpk.parse(contohAntrean);
    expect(skemaResponsAntreanSpk.safeParse({ ...a, tab: "TERTAHAN" }).success).toBe(false);
    expect(skemaResponsAntreanSpk.safeParse({ ...a, jumlahPerTab: { ...a.jumlahPerTab, CETAK: 0 } }).success).toBe(false);
    expect(skemaResponsAntreanSpk.safeParse({ ...a, tab: "CETAK" }).success).toBe(false);
  });
});
