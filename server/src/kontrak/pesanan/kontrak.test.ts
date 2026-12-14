import { describe, expect, it } from "vitest";
import {
  skemaDetailPesanan,
  skemaKueriDaftarPesanan,
  skemaRingkasPesanan,
  TINDAKAN_SAH,
} from "@/kontrak/pesanan/kontrak";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import contohDaftar from "./contoh/daftar-berhasil.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohDesainer from "./contoh/detail-desainer.json";

/** Aturan khusus kontrak pesanan (TASK-040; PSN-02 sampai PSN-05, PSN-09) di luar tes contoh umum. */

const detail = () => skemaDetailPesanan.parse(contohDetail.pesanan);
const ringkas = () => skemaRingkasPesanan.parse(contohDaftar.pesanan[0]);

describe("kontrak pesanan", () => {
  it("menolak pesanan gabungan yang hanya punya satu pekerjaan (PSN-03)", () => {
    const p = ringkas();
    expect(p.jalur).toBe("GABUNGAN");
    expect(skemaRingkasPesanan.safeParse({ ...p, pekerjaan: [p.pekerjaan[0]] }).success).toBe(false);
    expect(skemaRingkasPesanan.safeParse({ ...p, jalur: "CETAK" }).success).toBe(false);
  });

  it("menolak tanda terlambat tanpa tenggat (PSN-05)", () => {
    const p = ringkas();
    expect(skemaRingkasPesanan.safeParse({ ...p, tenggat: null, terlambat: true }).success).toBe(false);
  });

  it("menolak tindakan yang bukan transisi sah dari status pekerjaannya (PSN-02)", () => {
    const p = detail();
    const salah = { ...p.tindakan[0], kode: "TUTUP_PESANAN" as const, label: "Tutup pesanan" };
    expect(skemaDetailPesanan.safeParse({ ...p, tindakan: [salah] }).success).toBe(false);
    const tanpaPekerjaan = { ...p.tindakan[0], pekerjaanId: "pkj-tidak-ada" };
    expect(skemaDetailPesanan.safeParse({ ...p, tindakan: [tanpaPekerjaan] }).success).toBe(false);
  });

  it("mewajibkan alasan bila tindakan belum boleh", () => {
    const p = detail();
    const t = { ...p.tindakan[0], boleh: false };
    expect(skemaDetailPesanan.safeParse({ ...p, tindakan: [t] }).success).toBe(false);
  });

  it("menghitung DP dan sisa hanya dari dana terverifikasi", () => {
    const p = detail();
    const bayar = p.pembayaran;
    if (bayar === null) throw new Error("contoh Admin wajib memuat pembayaran");
    expect(bayar.sisaRp).toBe(bayar.totalRp - bayar.terverifikasiRp);
    const dihitungMenunggu = { ...bayar, sisaRp: bayar.totalRp - bayar.terverifikasiRp - bayar.menungguVerifikasiRp };
    expect(skemaDetailPesanan.safeParse({ ...p, pembayaran: dihitungMenunggu }).success).toBe(false);
  });

  it("menyembunyikan semua angka uang untuk peran tanpa hak pembayaran", () => {
    const p = skemaDetailPesanan.parse(contohDesainer.pesanan);
    expect(p.pembayaran).toBeNull();
    expect(p.pekerjaan.flatMap((k) => k.item).every((i) => i.subtotalRp === null)).toBe(true);
    expect(p.tindakan).toEqual([]);
    const bocor = { ...p, pekerjaan: [{ ...p.pekerjaan[0], item: [{ ...p.pekerjaan[0].item[0], subtotalRp: 250000 }] }, p.pekerjaan[1]] };
    expect(skemaDetailPesanan.safeParse(bocor).success).toBe(false);
  });

  it("menolak saringan yang tidak dikenal", () => {
    expect(skemaKueriDaftarPesanan.safeParse({ terlambat: "tidak" }).success).toBe(false);
    expect(skemaKueriDaftarPesanan.safeParse({ urut: "nama" }).success).toBe(false);
    expect(skemaKueriDaftarPesanan.safeParse({ tenggat: "TUJUH_HARI", jalur: "PROYEK" }).success).toBe(true);
  });

  it("hanya memakai status asal dari 12 status PRD 5.2, tanpa SELESAI atau DIBATALKAN", () => {
    const semua = Object.values(TINDAKAN_SAH).flat();
    expect(semua.every((s) => DAFTAR_STATUS_PESANAN.includes(s))).toBe(true);
    expect(semua).not.toContain("SELESAI");
    expect(semua).not.toContain("DIBATALKAN");
  });
});
