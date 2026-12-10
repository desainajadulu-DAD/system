import { expect, test } from "@playwright/test";

// Asisten AI (keputusan N22) dengan Gateway tiruan lokal (`gateway-tiruan.mjs`): membuktikan pesan terkirim,
// jawaban mengalir, dan Renderer OpenUI menggambar kartu serta tabel. Gateway sungguhan butuh THESYS_API_KEY.
test("kirim satu pesan dan jawaban OpenUI tampil sebagai kartu dan tabel", async ({ page }) => {
  await page.goto("/asisten");
  await expect(page.getByRole("heading", { name: "Mau lihat apa hari ini?" })).toBeVisible();

  await page.getByLabel("Pesan untuk asisten").fill("Ringkas tutup kasir hari ini");
  await page.getByRole("button", { name: "Kirim" }).click();

  const jawaban = page.getByTestId("jawaban-asisten");
  await expect(jawaban.getByText("Tutup kasir hari ini")).toBeVisible();
  await expect(jawaban.getByText("Selisih kurang Rp 1.000, alasan sudah diisi.")).toBeVisible();
  await expect(jawaban.getByRole("table")).toBeVisible();
  await expect(jawaban.getByText("Rp 305.000")).toBeVisible();
  await expect(page.getByText("Ringkas tutup kasir hari ini")).toBeVisible();
  await page.screenshot({ path: "test-results/asisten-jawaban.png", fullPage: true });
});
