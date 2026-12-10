import { defineConfig, devices } from "@playwright/test";
import { config as muatEnv } from "dotenv";

// Basis data tes (`dad_tes`, sudah dimigrasi) untuk sesi Owner di tes asisten.
muatEnv({ path: ".env.test", quiet: true });

// Tes ujung ke ujung web manajemen (TASK-008): tombol kembali dan muat ulang browser.
// Jalankan dengan `npm run tes:e2e`. Server dev dinyalakan otomatis di port 3100.
const PORT = 3100;
const PORT_GATEWAY_TIRUAN = 4010;

export default defineConfig({
  testDir: "tes/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    locale: "id-ID",
    trace: "retain-on-failure",
    // Opsional: pakai browser Chromium yang sudah terpasang di mesin (mis. container cloud) bila versinya berbeda.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Gateway OpenUI tiruan untuk tes asisten; tanpa internet dan tanpa kunci asli.
      command: `node tes/e2e/gateway-tiruan.mjs`,
      url: `http://127.0.0.1:${String(PORT_GATEWAY_TIRUAN)}`,
      env: { PORT_GATEWAY_TIRUAN: String(PORT_GATEWAY_TIRUAN) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx next dev --port ${String(PORT)}`,
      url: `http://localhost:${String(PORT)}/beranda`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        DATABASE_URL: process.env.DATABASE_URL ?? "",
        ASISTEN_AI_AKTIF: "1",
        THESYS_API_KEY: "kunci-tiruan-bukan-rahasia",
        ASISTEN_AI_MODEL: "tiruan/model-tes",
        ASISTEN_AI_ALAMAT_TIRUAN: `http://127.0.0.1:${String(PORT_GATEWAY_TIRUAN)}/v1`,
      },
    },
  ],
});
