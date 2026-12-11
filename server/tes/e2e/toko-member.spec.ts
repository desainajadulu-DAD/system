import { expect, test } from "@playwright/test";

// Toko online: persetujuan penawaran, akun member, dan Bantuan (TASK-131, docs/toko-online.md).
// Data contoh DEMO; keputusan dan pilihan komunikasi disimpan di browser.

test.use({ viewport: { width: 412, height: 915 } });

test("setujui penawaran membentuk pesanan menunggu DP, tidak lunas", async ({ page }) => {
  await page.goto("/toko/pesanan");
  await page.getByRole("link", { name: "DEMO-PNW-0001" }).click();
  await page.waitForURL("**/toko/penawaran/DEMO-PNW-0001");
  await expect(page.getByRole("status").filter({ hasText: "Menunggu Persetujuan Anda" })).toBeVisible();
  await expect(page.getByText(/Rp\s?10\.000\.000/).first()).toBeVisible();
  // Revisi belum diatur staf: tampil "Belum diatur", bukan angka karangan.
  await expect(page.getByText("Belum diatur").first()).toBeVisible();

  await page.getByRole("button", { name: "Setujui penawaran" }).click();
  await expect(page.getByText("Pilih metode bayar terlebih dahulu.")).toBeVisible();
  await page.getByLabel("Transfer bank").check();
  await page.getByRole("button", { name: "Setujui penawaran" }).click();
  await expect(page.getByText("Centang persetujuan ketentuan penawaran terlebih dahulu.")).toBeVisible();
  await page.getByLabel(/Saya sudah membaca rincian/).check();
  await page.getByRole("button", { name: "Setujui penawaran" }).click();
  await page.getByRole("button", { name: "Ya, setujui" }).click();

  await page.waitForURL("**/toko/pesanan/DEMO-PR-*");
  await expect(page.locator("[data-status]").first()).toHaveText("Menunggu Pembayaran");
  await expect(page.getByRole("heading", { name: "DP yang harus dibayar" })).toBeVisible();
  await expect(page.getByText(/Rp\s?5\.000\.000/).first()).toBeVisible();

  await page.goBack();
  await page.waitForURL("**/toko/penawaran/DEMO-PNW-0001");
  await expect(page.getByRole("status").filter({ hasText: "Disetujui" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Setujui penawaran" })).toHaveCount(0);
});

test("tolak penawaran dan penawaran kedaluwarsa tidak bisa disetujui", async ({ page }) => {
  await page.goto("/toko/penawaran/DEMO-PNW-0001");
  await page.getByRole("button", { name: "Tolak penawaran" }).click();
  await page.getByLabel("Alasan (opsional)").fill("Anggaran belum cukup");
  await page.getByRole("button", { name: "Ya, tolak" }).click();
  await expect(page.getByText("Anda menolak penawaran ini")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tolak penawaran" })).toHaveCount(0);

  await page.goto("/toko/penawaran/DEMO-PNW-0002");
  await expect(page.getByText("Masa berlaku penawaran ini sudah habis")).toBeVisible();
  await expect(page.getByRole("button", { name: "Setujui penawaran" })).toHaveCount(0);

  await page.goto("/toko/penawaran/TIDAK-ADA");
  await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
});

test("akun member: poin DEMO, persetujuan promosi tercatat, program belum diatur", async ({ page }) => {
  await page.goto("/toko");
  await page.getByRole("link", { name: "Akun saya" }).click();
  await page.waitForURL("**/toko/akun");
  await expect(page.getByText("24", { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/Belanja Rp\s?4\.760\.000 lagi untuk Tier 2 \(DEMO\)/)).toBeVisible();

  const wa = page.getByRole("switch", { name: /Info promo lewat WhatsApp/ });
  await expect(wa).not.toBeChecked();
  await expect(page.getByRole("switch", { name: /Info promo lewat email/ })).toBeDisabled();
  await wa.check();
  await page.getByRole("button", { name: "Simpan pilihan" }).click();
  await expect(page.getByText("Pilihan komunikasi disimpan.")).toBeVisible();
  await expect(page.getByText(/dari halaman akun/)).toBeVisible();

  await page.getByRole("link", { name: "DEMO-PR-0001" }).click();
  await page.waitForURL("**/toko/pesanan/DEMO-PR-0001");
  await page.goBack();
  await page.waitForURL("**/toko/akun");

  await page.getByRole("link", { name: /program member belum diatur/ }).click();
  await page.waitForURL("**/toko/akun?contoh=belum-diatur");
  await expect(page.getByText("Poin belum berjalan sampai program diaktifkan.")).toBeVisible();
});

test("Bantuan menampilkan teks dari pengaturan dan menandai yang belum diatur", async ({ page }) => {
  await page.goto("/toko/bantuan");
  await page.getByText("DP dan pembatalan").click();
  await expect(page.getByText("DP tidak dikembalikan bila pesanan dibatalkan oleh pelanggan.")).toBeVisible();
  await page.getByText("Revisi desain").click();
  await expect(page.getByText("Teks kebijakan belum diatur admin").first()).toBeVisible();
});
