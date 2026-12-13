import { describe, expect, it } from "vitest";
import type { OpsiProdukToko } from "@/kontrak/toko-pengaturan/kontrak";
import { atauNull, isianDariOpsi, kodeDariNama, opsiDariIsian } from "./bentuk-produk-toko";

const LAMA: OpsiProdukToko[] = [
  {
    kode: "FINISHING",
    nama: "Finishing",
    wajib: true,
    pilihan: [{ kode: "HPL", nama: "HPL", tambahanRp: 1000 }],
  },
];

describe("bentuk produk toko", () => {
  it("membuat kode dari nama", () => {
    expect(kodeDariNama("Mata ayam (4 sudut)")).toBe("MATA_AYAM_4_SUDUT");
    expect(kodeDariNama("3 warna")).toBe("WARNA");
    expect(kodeDariNama("—")).toBe("OPSI");
  });

  it("memakai ulang kode lama bila nama sama dan membuat kode unik untuk nama baru", () => {
    const isian = isianDariOpsi(LAMA);
    isian[0] = {
      ...isian[0],
      kunci: "FINISHING",
      nama: "Finishing",
      wajib: true,
      pilihan: "hpl\nDuco\nduco!\n\n",
    };
    expect(opsiDariIsian(isian, LAMA)).toEqual([
      {
        kode: "FINISHING",
        nama: "Finishing",
        wajib: true,
        pilihan: [
          { kode: "HPL", nama: "hpl" },
          { kode: "DUCO", nama: "Duco" },
          { kode: "DUCO_2", nama: "duco!" },
        ],
      },
    ]);
  });

  it("opsi tanpa nama diabaikan; teks kosong menjadi null", () => {
    expect(opsiDariIsian([{ kunci: "x", nama: "  ", wajib: false, pilihan: "A" }], [])).toEqual([]);
    expect(atauNull("  ")).toBeNull();
    expect(atauNull(" a ")).toBe("a");
  });
});
