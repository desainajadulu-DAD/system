import { describe, expect, it } from "vitest";
import { skemaDetailDesain, skemaResponsAntreanDesain } from "@/kontrak/desain/kontrak";
import contohAntrean from "./contoh/antrean-berhasil.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohMelebihi from "./contoh/detail-melebihi-jatah.json";
import contohSiapCetak from "./contoh/detail-siap-cetak.json";

/** Aturan khusus kontrak desain (TASK-055; DSN-02 sampai DSN-05) di luar tes contoh umum. */

const detail = () => skemaDetailDesain.parse(contohDetail.desain);
const melebihi = () => skemaDetailDesain.parse(contohMelebihi.desain);
const siapCetak = () => skemaDetailDesain.parse(contohSiapCetak.desain);

describe("kontrak desain", () => {
  it("tidak memuat data uang apa pun (desainer tanpa data pembayaran)", () => {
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
    kumpulkan([contohDetail, contohMelebihi, contohSiapCetak, contohAntrean]);
    expect([...kunci].filter((k) => /Rp$|^harga|^nominal|^pembayaran|^biaya/i.test(k))).toEqual([]);
  });

  it("menolak jumlah revisi yang tidak sama dengan versi yang diminta direvisi (DSN-03)", () => {
    const d = detail();
    expect(skemaDetailDesain.safeParse({ ...d, revisi: { ...d.revisi, dipakai: 2 } }).success).toBe(false);
  });

  it("menolak revisi di atas jatah yang boleh dimulai sebelum biaya tambahan disetujui (DSN-03)", () => {
    const d = melebihi();
    expect(d.revisi.menungguBiayaTambahan).toBe(true);
    const boleh = d.tindakan.map((t) => ({ ...t, boleh: true, alasanTidakBoleh: null }));
    expect(skemaDetailDesain.safeParse({ ...d, tindakan: boleh }).success).toBe(false);
    expect(skemaDetailDesain.safeParse({ ...d, revisi: { ...d.revisi, diAtasJatah: false } }).success).toBe(false);
  });

  it("hanya Jalur Cetak yang punya cek siap cetak, dan final bila semua dicentang (DSN-05)", () => {
    const d = siapCetak();
    expect(skemaDetailDesain.safeParse({ ...d, jalur: "PROYEK" }).success).toBe(false);
    expect(skemaDetailDesain.safeParse({ ...d, cekSiapCetak: null }).success).toBe(false);
    const cek = d.cekSiapCetak;
    if (cek === null) throw new Error("contoh siap cetak wajib punya cek");
    const selesaiBelumLengkap = { ...cek, selesai: { oleh: { id: "x", nama: "X" }, pada: "2026-12-14T03:00:00.000Z" } };
    expect(skemaDetailDesain.safeParse({ ...d, cekSiapCetak: selesaiBelumLengkap }).success).toBe(false);
  });

  it("menolak status yang tidak sesuai versi terbaru dan tindakan yang tidak sesuai status", () => {
    const d = detail();
    expect(skemaDetailDesain.safeParse({ ...d, status: "MENUNGGU_PERSETUJUAN" }).success).toBe(false);
    const salah = { kode: "TANDAI_SIAP_CETAK" as const, label: "Tandai", boleh: true, alasanTidakBoleh: null };
    expect(skemaDetailDesain.safeParse({ ...d, tindakan: [salah] }).success).toBe(false);
  });

  it("menolak isi antrean yang tidak sesuai tabnya", () => {
    const a = skemaResponsAntreanDesain.parse(contohAntrean);
    expect(skemaResponsAntreanDesain.safeParse({ ...a, tab: "REVISI_MASUK" }).success).toBe(false);
  });
});
