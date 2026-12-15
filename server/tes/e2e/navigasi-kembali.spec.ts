import { expect, test, type Page } from "@playwright/test";

// Uji navigasi kembali `docs/desain/komponen-dan-navigasi.md` bagian 3.3 untuk web (WEB-02, WEB-03).

const formSaring = (page: Page) => page.getByRole("search", { name: "Saring pesanan" });

// Data contoh kontrak pesanan (TASK-042a): delapan pesanan PSN-DEMO-000x, enam di antaranya punya pekerjaan Cetak.
async function bukaPesananTersaring(page: Page): Promise<void> {
  await page.goto("/pesanan");
  await formSaring(page).getByLabel("Jalur").selectOption("CETAK");
  await expect(page).toHaveURL(/\/pesanan\?jalur=CETAK$/);
  await expect(page.getByTestId("sel-jalur").first()).toBeVisible();
}

async function pastikanSaringanUtuh(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/pesanan\?jalur=CETAK$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pesanan" })).toBeVisible();
  await expect(formSaring(page).getByLabel("Jalur")).toHaveValue("CETAK");
  // Saringan Cetak juga mencakup pesanan gabungan yang punya pekerjaan Cetak.
  for (const jalur of await page.getByTestId("sel-jalur").allTextContents()) {
    expect(["Cetak", "Gabungan"]).toContain(jalur);
  }
}

test("daftar → detail → kembali: saringan tabel tetap", async ({ page }) => {
  await bukaPesananTersaring(page);
  const nomor = (await page.getByTestId("tautan-detail").first().textContent()) ?? "";
  await page.getByTestId("tautan-detail").first().click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(`^Pesanan ${nomor}`) })).toBeVisible();

  await page.goBack();
  await pastikanSaringanUtuh(page);

  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(`^Pesanan ${nomor}`) })).toBeVisible();
});

test("muat ulang browser tetap di layar dan saringan yang sama", async ({ page }) => {
  await bukaPesananTersaring(page);
  await page.reload();
  await pastikanSaringanUtuh(page);

  await page.getByTestId("tautan-detail").first().click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-\d+$/);
  const url = page.url();
  await page.reload();
  expect(page.url()).toBe(url);
  await expect(page.getByRole("heading", { level: 1, name: /^Pesanan PSN-DEMO-/ })).toBeVisible();
});

test("kata pencarian dan tanda terlambat dipulihkan setelah kembali", async ({ page }) => {
  await page.goto("/pesanan");
  const cari = formSaring(page).getByLabel("Cari");
  await cari.fill("dewi");
  await cari.press("Enter");
  await expect(page).toHaveURL(/\/pesanan\?cari=dewi$/);
  await formSaring(page).getByLabel("Hanya terlambat").check();
  await expect(page).toHaveURL(/\/pesanan\?terlambat=ya&cari=dewi$/);
  await expect(page.getByTestId("tautan-detail")).toHaveText(["PSN-DEMO-0001"]);

  await page.getByTestId("tautan-detail").first().click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-0001$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pesanan\?terlambat=ya&cari=dewi$/);
  await expect(formSaring(page).getByLabel("Cari")).toHaveValue("dewi");
  await expect(formSaring(page).getByLabel("Hanya terlambat")).toBeChecked();
});

test("posisi gulir daftar dipulihkan setelah kembali dari detail", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto("/pesanan");
  const terakhir = page.getByTestId("tautan-detail").last();
  await terakhir.scrollIntoViewIfNeeded();
  const gulirAwal = await page.evaluate(() => window.scrollY);
  expect(gulirAwal).toBeGreaterThan(100);

  await terakhir.click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pesanan$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(gulirAwal - 40);
});

test("side sheet: tombol kembali hanya menutup lembar, tetap di daftar yang sama", async ({ page }) => {
  await bukaPesananTersaring(page);
  await page.getByRole("link", { name: /^Lihat cepat PSN-DEMO-/ }).first().click();
  const lembar = page.getByRole("dialog", { name: /^Ringkasan pesanan PSN-DEMO-/ });
  await expect(lembar).toBeVisible();
  await expect(page).toHaveURL(/lembar=psn-demo-/);

  await page.goBack();
  await expect(lembar).toBeHidden();
  await pastikanSaringanUtuh(page);

  // Tombol Esc juga menutup lembar tanpa meninggalkan riwayat ganda.
  await page.getByRole("link", { name: /^Lihat cepat PSN-DEMO-/ }).first().click();
  await expect(lembar).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lembar).toBeHidden();
  await pastikanSaringanUtuh(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/pesanan$/);
});

test("pindah menu lain lalu kembali: layar terakhir di menu awal masih sama", async ({ page }) => {
  await bukaPesananTersaring(page);
  await page.getByRole("navigation", { name: "Menu utama" }).getByRole("link", { name: "Pelanggan" }).click();
  await expect(page).toHaveURL(/\/pelanggan$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pelanggan" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Menu utama" }).getByRole("link", { name: "Pelanggan" }),
  ).toHaveAttribute("aria-current", "page");

  await page.goBack();
  await pastikanSaringanUtuh(page);
});

test("dibuka dari tautan langsung: jejak lokasi membawa ke layar induk", async ({ page }) => {
  await page.goto("/pesanan/psn-demo-0003");
  await expect(page.getByRole("heading", { level: 1, name: /^Pesanan PSN-DEMO-0003/ })).toBeVisible();
  await page.getByRole("navigation", { name: "Jejak lokasi" }).getByRole("link", { name: "Pesanan" }).click();
  await expect(page).toHaveURL(/\/pesanan$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pesanan" })).toBeVisible();
});

test("halaman publik menyediakan akses toko dan Office", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Teknologi");
  await expect(page.locator('header a[href="/masuk"]').first()).toBeVisible();
  await expect(page.locator('header a[href="/toko"]').first()).toBeVisible();
  await page.getByRole("button", { name: "Office", exact: true }).click();
  await expect(page.getByRole("img", { name: "Daftar pesanan Office" })).toBeVisible();
});

test("alamat pesanan tak dikenal memberi layar tidak ditemukan", async ({ page }) => {
  await page.goto("/pesanan/BUKAN-NOMOR");
  await expect(page.getByRole("heading", { name: "Pesanan tidak ditemukan" })).toBeVisible();
});

test("bilah samping mengikuti peran dan peran bertahan setelah muat ulang", async ({ page }) => {
  await page.goto("/beranda");
  const menu = page.getByRole("navigation", { name: "Menu utama" });
  await expect(menu.getByRole("link", { name: "Pembayaran" })).toBeVisible();

  await page.getByLabel("Peran contoh").selectOption("DESAINER");
  await expect(menu.getByRole("link", { name: "Pembayaran" })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "Kasir" })).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel("Peran contoh")).toHaveValue("DESAINER");
  await expect(menu.getByRole("link", { name: "Pembayaran" })).toHaveCount(0);

  await page.goto("/pembayaran");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
});
