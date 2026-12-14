import { expect, test, type BrowserContext } from "@playwright/test";

// Laporan harian kasir (TASK-119), data contoh kontrak `laporan-kasir`. Peran dipilih lewat cookie peran contoh.

async function pakaiPeran(context: BrowserContext, peran: string): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

test("Owner melihat ringkasan, sesi, produk terlaris, dan non-tunai menunggu lalu mengunduh CSV", async ({ page, context, request }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/kasir?tanggal=2026-12-10");
  await expect(page.getByRole("heading", { level: 1, name: "Laporan harian kasir" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("DATA CONTOH");
  await expect(page.getByText("Rp 396.000")).toBeVisible();
  await expect(page.getByText("Kurang Rp 1.000").first()).toBeVisible();
  const sesi = page.getByRole("table", { name: "Sesi kasir 2026-12-10" });
  await expect(sesi.getByRole("row")).toHaveCount(3);
  await expect(page.getByRole("table", { name: /Lima produk/ }).getByRole("row").nth(1)).toContainText("Stempel Flash");
  await expect(page.getByRole("table", { name: /menunggu verifikasi/ }).getByRole("row")).toHaveCount(3);
  await page.screenshot({ path: "test-results/laporan-kasir-terang.png", fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: "test-results/laporan-kasir-gelap.png", fullPage: true });

  const csv = await request.get("/kasir/csv?tanggal=2026-12-10", { headers: { Cookie: "dad-peran-contoh=OWNER" } });
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(csv.headers()["content-disposition"]).toContain("laporan-kasir-2026-12-10.csv");
  expect(await csv.text()).toContain("KSR-CONTOH-20261210-02");
});

test("tanggal tanpa sesi menampilkan keadaan kosong, bukan angka contoh", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/kasir?tanggal=2026-12-11");
  await expect(page.getByText("Tidak ada sesi kasir pada tanggal ini")).toBeVisible();
  await expect(page.getByText("Rp 396.000")).toHaveCount(0);
  await page.getByLabel("Tanggal").fill("2026-12-10");
  await page.getByRole("button", { name: "Tampilkan" }).click();
  await expect(page).toHaveURL(/tanggal=2026-12-10/);
  await expect(page.getByText("Rp 396.000")).toBeVisible();
});

test("Admin tidak bisa membuka laporan atau mengunduh CSV; peran lain tidak punya menu kasir", async ({ page, context, request }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/kasir");
  await expect(page.getByRole("heading", { name: "Laporan kasir tidak bisa dibuka" })).toBeVisible();
  const csv = await request.get("/kasir/csv?tanggal=2026-12-10", { headers: { Cookie: "dad-peran-contoh=ADMIN" } });
  expect(csv.status()).toBe(403);
  await pakaiPeran(context, "DESAINER");
  await page.goto("/kasir");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
});

test("tombol kembali dari laporan ke beranda", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/beranda");
  await page.goto("/kasir?tanggal=2026-12-10");
  await page.goBack();
  await expect(page).toHaveURL(/\/beranda/);
});
