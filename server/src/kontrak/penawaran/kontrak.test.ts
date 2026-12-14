import { describe, expect, it } from "vitest";
import {
  skemaPenawaran,
  skemaPermintaanBuatInquiry,
  skemaPermintaanBuatPenawaran,
} from "@/kontrak/penawaran/kontrak";
import contohDetail from "./contoh/detail-berhasil.json";
import contohDisetujui from "./contoh/detail-disetujui-internal.json";
import contohInquiry from "./contoh/buat-inquiry-permintaan.json";
import contohBuat from "./contoh/buat-penawaran-permintaan.json";

/** Aturan khusus kontrak inquiry dan penawaran (TASK-039; PSN-10, PNW-01 sampai PNW-05) di luar tes contoh umum. */

// Data contoh diurai dulu dengan skemanya agar bertipe lengkap, lalu dirusak satu aturan per tes.
const inquiry = () => skemaPermintaanBuatInquiry.parse(contohInquiry);
const buat = () => skemaPermintaanBuatPenawaran.parse(contohBuat);
const detail = () => skemaPenawaran.parse(contohDetail.penawaran);
const disetujui = () => skemaPenawaran.parse(contohDisetujui.penawaran);

describe("kontrak inquiry", () => {
  it("menolak survei lokasi untuk inquiry Jalur Cetak saja", () => {
    const p = inquiry();
    p.jalur = ["CETAK"];
    p.item = p.item.filter((i) => i.jalur === "CETAK");
    expect(skemaPermintaanBuatInquiry.safeParse(p).success).toBe(false);
    expect(skemaPermintaanBuatInquiry.safeParse({ ...p, survei: null }).success).toBe(true);
  });

  it("menolak item yang jalurnya tidak termasuk jalur inquiry", () => {
    const p = inquiry();
    p.jalur = ["PROYEK"];
    expect(skemaPermintaanBuatInquiry.safeParse(p).success).toBe(false);
  });

  it("menolak produk katalog tanpa varian", () => {
    const p = inquiry();
    p.item[0] = { ...p.item[0], idVarian: null };
    expect(skemaPermintaanBuatInquiry.safeParse(p).success).toBe(false);
  });
});

describe("kontrak penawaran", () => {
  it("menolak termin yang jumlahnya bukan 100%", () => {
    const p = buat();
    p.isi.termin = p.isi.termin.map((t, i) => (i === 2 ? { ...t, persenBp: 1500 } : t));
    expect(skemaPermintaanBuatPenawaran.safeParse(p).success).toBe(false);
  });

  it("menolak diskon persen tanpa nilai basis poin", () => {
    const p = buat();
    p.isi.diskon = { jenis: "PERSEN", nilaiBp: null, nominalRp: 805000, alasan: "Langganan" };
    expect(skemaPermintaanBuatPenawaran.safeParse(p).success).toBe(false);
  });

  it("menolak total yang tidak sama dengan subtotal dikurangi diskon", () => {
    const p = detail();
    p.totalRp += 1;
    expect(skemaPenawaran.safeParse(p).success).toBe(false);
  });

  it("tidak boleh dikirim selama persetujuan masih menunggu", () => {
    const p = detail();
    expect(skemaPenawaran.safeParse({ ...p, bolehDikirim: true, alasanTidakBisaDikirim: null }).success).toBe(false);
  });

  it("status menunggu persetujuan internal harus cocok dengan antrean", () => {
    const p = disetujui();
    expect(skemaPenawaran.safeParse({ ...p, status: "MENUNGGU_PERSETUJUAN_INTERNAL" }).success).toBe(false);
  });

  it("penawaran tanpa masa berlaku belum bisa dikirim", () => {
    const p = disetujui();
    expect(skemaPenawaran.safeParse({ ...p, berlakuSampai: null }).success).toBe(false);
  });
});
