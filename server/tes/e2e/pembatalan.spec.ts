import { expect, test, type Page } from "@playwright/test";

// Pembatalan pesanan web dengan data contoh kontrak (TASK-043a; PSN-07, U13).
// Hanya pengajuan yang menunggu Owner yang dibuat di sini, agar status pesanan contoh untuk spesifikasi lain tetap sama.

async function pakaiPeran(page: Page, peran: string): Promise<void> {
  await page.goto("/beranda");
  await page.getByLabel("Peran contoh").selectOption(peran);
  await expect(page.getByLabel("Peran contoh")).toHaveValue(peran);
}

test("dari detail pesanan, tautan Ajukan pembatalan membuka formulir; alasan wajib dan dialog bisa dibatalkan", async ({ page }) => {
  await pakaiPeran(page, "OWNER");
  await page.goto("/pesanan/psn-demo-0004");
  await page.getByRole("region", { name: "Tindakan" }).getByRole("link", { name: /pembatalan/i }).click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-0004\/pembatalan$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Batalkan pesanan PSN-DEMO-0004/ })).toBeVisible();
  await expect(page.getByTestId("dp-tidak-kembali")).toBeVisible();

  await page.getByRole("button", { name: "Batalkan pesanan" }).click();
  await expect(page.getByText("Tulis alasan pembatalan, minimal 5 huruf.")).toBeVisible();

  await page.getByRole("textbox", { name: "Alasan pembatalan" }).fill("Pelanggan ganti rencana acara");
  await page.getByRole("button", { name: "Batalkan pesanan" }).click();
  const dialog = page.getByRole("dialog", { name: "Batalkan PSN-DEMO-0004 sekarang?" });
  await expect(dialog).toContainText("tidak dikembalikan");
  await dialog.getByRole("button", { name: "Kembali" }).click();
  await expect(dialog).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-0004$/);
});

test("Admin mengajukan pembatalan: masuk antrean Owner dan pesanan belum dibatalkan", async ({ page }) => {
  await pakaiPeran(page, "ADMIN");
  await page.goto("/pesanan/psn-demo-0001/pembatalan");
  await page.getByRole("textbox", { name: "Alasan pembatalan" }).fill("Pelanggan membatalkan proyek booth");
  await page.getByRole("textbox", { name: "Biaya yang sudah keluar (opsional)" }).fill("150000");
  await page.getByRole("textbox", { name: "Catatan biaya (opsional)" }).fill("Rangka sudah dipotong (DEMO)");
  await page.getByRole("button", { name: "Ajukan pembatalan" }).click();
  await page.getByRole("dialog", { name: "Ajukan pembatalan PSN-DEMO-0001?" }).getByRole("button", { name: "Ajukan pembatalan" }).click();

  await expect(page.getByText("PSN-DEMO-0001: pembatalan diajukan, menunggu Owner.")).toBeVisible();
  await expect(page.getByText(/menunggu keputusan Owner/)).toBeVisible();
  await expect(page.getByRole("list", { name: "Tahapan pembatalan" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Buka antrean persetujuan" })).toBeVisible();
  await pakaiPeran(page, "OWNER");
});

test("pesanan yang sudah di tahap QC menampilkan alasan tidak bisa dibatalkan", async ({ page }) => {
  await pakaiPeran(page, "OWNER");
  await page.goto("/pesanan/psn-demo-0003/pembatalan");
  await expect(page.getByRole("note")).toHaveText(/Pembatalan hanya bisa sampai tahap produksi/);
  await expect(page.getByRole("button", { name: /Batalkan pesanan|Ajukan pembatalan/ })).toHaveCount(0);
});
