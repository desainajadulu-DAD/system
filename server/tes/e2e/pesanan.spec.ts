import { expect, test } from "@playwright/test";

// Layar pesanan web dengan data contoh kontrak (TASK-042a; F-034, PSN-02 sampai PSN-05).

test("Owner memindahkan status dari detail: konfirmasi, snackbar, dan garis waktu bertambah", async ({ page }) => {
  await page.goto("/pesanan/psn-demo-0006");
  await expect(page.getByRole("heading", { level: 1, name: /^Pesanan PSN-DEMO-0006/ })).toBeVisible();
  const garisWaktu = page.getByRole("region", { name: "Garis waktu status" }).getByRole("listitem");
  const jumlahAwal = await garisWaktu.count();

  await page.getByRole("button", { name: "Perbaikan selesai, QC ulang" }).click();
  const dialog = page.getByRole("dialog", { name: "Perbaikan selesai, QC ulang?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Ya, pindahkan" }).click();

  await expect(page.getByText("PSN-DEMO-0006: Perbaikan selesai, QC ulang tercatat.")).toBeVisible();
  await expect(garisWaktu).toHaveCount(jumlahAwal + 1);
  await expect(garisWaktu.first()).toContainText("QC");
  await expect(page.getByRole("button", { name: "Perbaikan selesai, QC ulang" })).toHaveCount(0);
});

test("tindakan yang tertahan tampil nonaktif dengan alasannya", async ({ page }) => {
  await page.goto("/pesanan/psn-demo-0005");
  const tindakan = page.getByRole("region", { name: "Tindakan" });
  await expect(tindakan.getByText(/DP belum terverifikasi/).first()).toBeVisible();
  await expect(tindakan.getByRole("button", { name: "Mulai desain" })).toBeDisabled();
});

test("Desainer tidak membuka pesanan di web manajemen, juga lewat tautan langsung", async ({ page }) => {
  // Menu web mengikuti menu-peran (N8): Desainer bekerja dari antrean desain di aplikasi Android.
  await page.goto("/beranda");
  await page.getByLabel("Peran contoh").selectOption("DESAINER");
  await expect(page.getByLabel("Peran contoh")).toHaveValue("DESAINER");
  await page.goto("/pesanan/psn-demo-0003");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
  await expect(page.getByText("Pembayaran", { exact: true })).toHaveCount(0);
});

test("Owner mengubah catatan internal", async ({ page }) => {
  await page.goto("/pesanan/psn-demo-0004");
  await page.getByRole("button", { name: "Ubah catatan" }).click();
  await page.getByRole("textbox", { name: "Catatan internal" }).fill("Pelanggan minta proof lewat WhatsApp (DEMO).");
  await page.getByRole("button", { name: "Simpan catatan" }).click();
  await expect(page.getByText("Catatan PSN-DEMO-0004 disimpan.")).toBeVisible();
  await expect(page.getByText("Pelanggan minta proof lewat WhatsApp (DEMO).")).toBeVisible();
});
