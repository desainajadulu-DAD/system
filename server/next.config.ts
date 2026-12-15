import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects: () =>
    Promise.resolve([
      { source: "/jasa-percetakan-tebing-tinggi.html", destination: "/layanan/printshop", statusCode: 301 },
      {
        source: "/gerobak-custom-tebing-tinggi.html",
        destination: "/layanan/workshop#gerobak",
        statusCode: 301,
      },
      {
        source: "/neon-box-signage-tebing-tinggi.html",
        destination: "/layanan/workshop#neon-box",
        statusCode: 301,
      },
    ]),
  cacheComponents: true,
  partialPrefetching: true,
  // Huruf dan logo kop PDF dibaca dari berkas saat permintaan (TASK-032), jadi wajib ikut terbawa ke hasil build.
  outputFileTracingIncludes: {
    "/api/v1/penawaran/[id]/pdf": ["./src/modul/dokumen/aset/**"],
    "/api/v1/tautan/[kode]/penawaran/pdf": ["./src/modul/dokumen/aset/**"],
  },
};

export default nextConfig;
