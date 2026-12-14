import { describe, expect, it } from "vitest";
import type { UsulanHarga } from "@/kontrak/master/kontrak";
import { hargaSatuanTunggal, kodeKategori } from "./katalog-publik";

const usulan = (tingkat: UsulanHarga["tingkat"]): UsulanHarga => ({ tingkat }) as unknown as UsulanHarga;

describe("katalog publik: aturan murni", () => {
  it("harga satuan tunggal hanya dari satu tingkat untuk semua jumlah", () => {
    expect(hargaSatuanTunggal(null)).toBeNull();
    expect(hargaSatuanTunggal(usulan([{ idVarian: "P01-V1", jumlahMin: 1, jumlahMaks: null, hargaRp: 1000 }]))).toBe(1000);
    expect(hargaSatuanTunggal(usulan([{ idVarian: "P01-V1", jumlahMin: 100, jumlahMaks: null, hargaRp: 1000 }]))).toBeNull();
    expect(
      hargaSatuanTunggal(
        usulan([
          { idVarian: "P01-V1", jumlahMin: 1, jumlahMaks: 9, hargaRp: 1000 },
          { idVarian: "P01-V1", jumlahMin: 10, jumlahMaks: null, hargaRp: 900 },
        ]),
      ),
    ).toBeNull();
  });

  it("kode kategori dari nama kategori", () => {
    expect(kodeKategori("Produk Fabrikasi")).toBe("PRODUK_FABRIKASI");
    expect(kodeKategori("Tas & Apparel")).toBe("TAS_APPAREL");
    expect(kodeKategori("  ")).toBe("LAINNYA");
  });
});
