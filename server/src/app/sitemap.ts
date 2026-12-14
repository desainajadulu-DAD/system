import { jasa, situs } from "./layanan/data";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "toko",
    "toko/katalog",
    ...jasa.map((j) => "layanan/" + j.slug),
  ].map((jalur) => ({
    url: situs + jalur,
  }));
}
