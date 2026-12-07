import path from "node:path";
import { config as muatEnv } from "dotenv";
import { defineConfig } from "vitest/config";

// Di komputer pengembang, variabel tes dibaca dari `.env.test`.
// Di CI, variabel disediakan langsung oleh alur kerja sehingga berkas ini boleh tidak ada.
muatEnv({ path: ".env.test", quiet: true });

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tes/**/*.test.ts"],
    globalSetup: ["tes/persiapan-global.ts"],
    // Tes integrasi memakai satu basis data tes yang sama, jadi berkas dijalankan bergantian.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
