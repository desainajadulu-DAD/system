import { sumberDataDariEnv } from "@/contoh/sumber-data";

export const tokoPublik = sumberDataDariEnv() === "api";
export const peta = "https://goo.gl/maps/xfe6G7URBT4vQNRB8";
export const nomor = "6281234915936";

export function whatsapp(pesan: string): string {
  return (
    "https://wa.me/" +
    nomor +
    "?text=" +
    encodeURIComponent("Halo Desain Aja Dulu, " + pesan)
  );
}

export function penawaran(produk?: { nama: string; kode: string }): string {
  if (tokoPublik)
    return whatsapp(
      "saya ingin meminta penawaran" +
        (produk ? " untuk " + produk.nama + " (" + produk.kode + ")" : "") +
        ".",
    );
  return (
    "/toko/penawaran" +
    (produk ? "?produk=" + encodeURIComponent(produk.kode) : "")
  );
}
