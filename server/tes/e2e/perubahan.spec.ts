import { expect, test, type Page } from "@playwright/test";

// Permintaan perubahan order web dengan data contoh kontrak (TASK-043b-2; PSN-06; N67).
// Permintaan contoh PRB-DEMO-0001 (psn-demo-0001) tidak diterapkan di sini agar spesifikasi lain tetap sama.
// Menu Pesanan web hanya untuk Owner, Manager, dan Admin; Desainer dan tim produksi menilai dampak di Android.

async function pakaiPeran(page: Page, peran: string): Promise<void> {
  await page.goto("/beranda");
  await page.getByLabel("Peran contoh").selectOption(peran);
  await expect(page.getByLabel("Peran contoh")).toHaveValue(peran);
}

test("dari detail pesanan, tautan Perubahan order membuka permintaan yang disetujui pelanggan; Terapkan menunggu Owner", async ({ page }) => {
  await pakaiPeran(page, "ADMIN");
  await page.goto("/pesanan/psn-demo-0001");
  await page.getByRole("region", { name: "Tindakan" }).getByRole("link", { name: "Perubahan order" }).click();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-0001\/perubahan$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Perubahan order PSN-DEMO-0001/ })).toBeVisible();
  await expect(page.getByRole("note").filter({ hasText: "Produksi tetap memakai spesifikasi lama" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Tahapan perubahan" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByTestId("selisih-perubahan")).toHaveText(/^\+Rp/);
  await expect(page.getByText("Setelah diterapkan, kekurangan DP ditagih lewat invoice selisih.")).toBeVisible();

  await expect(page.getByRole("button", { name: "Ajukan ke Owner" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Terapkan perubahan" })).toBeDisabled();
  await expect(page.getByText("Ajukan ke Owner dulu. Setiap perubahan order butuh persetujuan Owner.")).toBeVisible();

  await page.getByRole("button", { name: "Batalkan permintaan" }).click();
  const dialog = page.getByRole("dialog", { name: "Batalkan permintaan PRB-DEMO-0001?" });
  await dialog.getByRole("button", { name: "Kembali" }).click();
  await expect(dialog).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/pesanan\/psn-demo-0001$/);
});

test("Admin mencatat permintaan baru lalu menilai dampaknya; isian kosong ditolak", async ({ page }) => {
  await pakaiPeran(page, "ADMIN");
  await page.goto("/pesanan/psn-demo-0005/perubahan");
  await page.getByRole("button", { name: "Catat permintaan" }).click();
  await expect(page.getByText("Tulis permintaan pelanggan minimal 5 huruf.")).toBeVisible();
  await page.getByRole("textbox", { name: "Permintaan pelanggan" }).fill("Tambah 100 lembar dan ganti kertas ke art paper (DEMO)");
  await page.getByRole("button", { name: "Catat permintaan" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /^Permintaan PRB-DEMO-/ })).toBeVisible();

  const form = page.getByRole("form", { name: "Penilaian dampak" });
  await form.getByRole("button", { name: "Simpan penilaian dampak" }).click();
  await expect(form.getByText("Isi penilaian ini.")).toHaveCount(3);
  await form.getByRole("textbox", { name: "Bahan" }).fill("Kertas art paper tambahan (DEMO)");
  await form.getByRole("textbox", { name: "Jadwal" }).fill("Mundur satu hari (DEMO)");
  await form.getByRole("textbox", { name: "Pekerjaan yang sudah berjalan" }).fill("Belum ada yang dicetak (DEMO)");
  await form.getByRole("button", { name: "Simpan penilaian dampak" }).click();
  await expect(page.getByRole("button", { name: "Buat revisi penawaran" })).toBeVisible();
  await expect(page.getByText("Kertas art paper tambahan (DEMO)")).toBeVisible();
  await pakaiPeran(page, "OWNER");
});

test("pesanan yang sudah di tahap QC menampilkan alasan tidak bisa diubah", async ({ page }) => {
  await pakaiPeran(page, "OWNER");
  await page.goto("/pesanan/psn-demo-0003/perubahan");
  await expect(page.getByRole("note").filter({ hasText: "hanya sampai tahap produksi" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Catat permintaan" })).toHaveCount(0);
});
