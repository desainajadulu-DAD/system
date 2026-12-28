import { describe, expect, it } from "vitest";
import { hitungBaris } from "./keranjang";
import { pilihanKeranjang, hitungPilihan, rekomendasi, rangkaiPesan, paketTersedia } from "./etalase";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import contoh from "@/kontrak/toko/contoh/katalog-berhasil.json";
import { skemaProdukToko } from "@/kontrak/toko/kontrak";
const dasar = skemaProdukToko.parse(contoh.produk[0]);
const produk: ProdukToko = {
  ...dasar,
  kode: "P03",
  nama: "Paper Cup",
  ringkasan: "Gelas minuman",
  deskripsi: "Kemasan minuman",
  opsi: [],
  bisaDibeli: false,
  hargaRp: null,
  demo: false,
  varian: [
    {
      nama: "Besar",
      id: "P03-V1",
      moq: 10,
      kelipatan: 5,
      tingkat: [
        { jumlahMin: 10, jumlahMaks: 49, hargaRp: 500 },
        { jumlahMin: 50, jumlahMaks: null, hargaRp: 400 },
      ],
    },
  ],
};
describe("pilihan etalase", () => {
  it("menghormati rentang, minimum, kelipatan dan harga kosong", () => {
    const v = produk.varian?.[0];
    expect(hitungPilihan(produk, v, {}, 5).masalah).toMatch(/Minimal/);
    expect(hitungPilihan(produk, v, {}, 12).masalah).toMatch(/kelipatan/);
    expect(hitungPilihan(produk, v, {}, 45).total).toBe(22500);
    expect(hitungPilihan(produk, v, {}, 50).total).toBe(20000);
    expect(hitungPilihan(produk, undefined, {}, 50).total).toBeNull();
  });
  it("tidak menebak biaya opsi", () => {
    const p = {
      ...produk,
      opsi: [{ kode: "A", nama: "Warna", wajib: true, pilihan: [{ kode: "B", nama: "Biru", tambahanRp: null }] }],
    };
    expect(hitungPilihan(p, p.varian?.[0], {}, 50).masalah).toMatch(/Warna/);
    expect(hitungPilihan(p, p.varian?.[0], { A: "B" }, 50).total).toBeNull();
  });
  it("mencocokkan kebutuhan hanya ke produk tersedia", () => {
    expect(rekomendasi([produk], "ingin buka kedai kopi")[0]?.kode).toBe("P03");
    expect(rekomendasi([produk], "sepatu")).toEqual([]);
    expect(paketTersedia([produk])).toEqual([]);
  });
  it("merangkum varian, jumlah dan galeri sekali", () => {
    const pesan = rangkaiPesan(produk, 50, "Besar", "Cetak logo");
    for (const bagian of ["50", "Paper Cup", "Besar", "Cetak logo", "/toko/produk/P03"])
      expect(pesan).toContain(bagian);
  });
});

it("memeriksa ulang pilihan tersimpan saat daftar varian berubah", () => {
  const baris = { id: "baris", kodeProduk: "P03", idVarian: "P03-V1", jumlah: 50, opsi: {}, catatan: "Dua warna" };
  const lama = pilihanKeranjang(hitungBaris(baris, produk));
  expect(lama.total).toBe(20000);
  expect(lama.rincian).toContain("Dua warna");
  expect(pilihanKeranjang(hitungBaris(baris, { ...produk, varian: [] })).masalah).toContain("berubah");
  expect(pilihanKeranjang(hitungBaris({ ...baris, jumlah: 12 }, produk)).masalah).toContain("kelipatan");
});
