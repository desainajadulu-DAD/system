import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "toko", "toko/katalog"].map((jalur) => ({
    url: "https://www.desainajadulu.com/" + jalur,
  }));
}
