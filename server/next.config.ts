import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Huruf dan logo kop PDF dibaca dari berkas saat permintaan (TASK-032), jadi wajib ikut terbawa ke hasil build.
  outputFileTracingIncludes: {
    "/api/v1/penawaran/[id]/pdf": ["./src/modul/dokumen/aset/**"],
    "/api/v1/tautan/[kode]/penawaran/pdf": ["./src/modul/dokumen/aset/**"],
  },
};

export default nextConfig;
