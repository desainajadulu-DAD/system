import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/toko/akun", "/toko/checkout", "/toko/keranjang", "/s/"] },
    sitemap: "https://www.desainajadulu.com/sitemap.xml",
  };
}
