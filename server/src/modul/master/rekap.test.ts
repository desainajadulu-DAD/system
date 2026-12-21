import { describe, expect, it } from "vitest";
import { cekBahan, csv, type StokMaster } from "./rekap";
import type { Biaya } from "./biaya";

const kertas: StokMaster = { kode: "A1", nama: "Kertas", satuan: "LBR", stok: 1500, harga: 1100, tercatat: true };
const baris: Biaya["baris"][number] = {
  jenis: "Bahan", nama: "A1 · Kertas", satuan: "LBR", jumlahMili: 1000, tarifRp: 1100,
};

describe("pemeriksaan master Owner", () => {
  it("menggabungkan pemakaian bahan yang sama satu kali per batch, tanpa mengurangi saldo", () => {
    expect(cekBahan([baris, { ...baris, nama: "Kertas" }], [kertas])).toContain("A1 kurang 0,5 LBR");
    expect(cekBahan([baris, { ...baris, jumlahMili: 500 }], [kertas])).toEqual([]);
    expect(kertas.stok).toBe(1500);
  });
  it("membedakan belum tercatat, stok habis dan tarif bahan yang berubah", () => {
    expect(cekBahan([baris], [{ ...kertas, stok: 0, tercatat: false }])).toContain("A1 belum tercatat");
    expect(cekBahan([baris], [{ ...kertas, stok: 0 }])).toContain("A1 kurang 1 LBR");
    expect(cekBahan([baris], [{ ...kertas, harga: 2200 }])).toContain("A1 tarif berbeda dari pembelian terakhir");
  });
  it("tidak menebak konversi atau memilih nama ganda", () => {
    expect(cekBahan([{ ...baris, satuan: "M2" }], [kertas])).toContain("A1 satuan berbeda");
    expect(cekBahan([{ ...baris, nama: "Kertas" }], [kertas, { ...kertas, kode: "A2" }])).toContain("Kertas belum terhubung");
    expect(cekBahan([], [kertas])).toEqual(["Tanpa komponen bahan"]);
  });
  it("melindungi sel teks dari formula, mempertahankan angka negatif dan sel kosong", () => {
    const isi = csv([["=2+2", "  @teks", null, -350, "Kertas, putih"]]);
    expect(isi).toContain("'=2+2");
    expect(isi).toContain("'  @teks");
    expect(isi).toContain(',,-350,"Kertas, putih"');
  });
});
