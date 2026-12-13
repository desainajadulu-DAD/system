import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Katalog dan harga (TASK-023), data awal DEMO di memori. Tes yang mengubah data berjalan berurutan.

type Peran = "OWNER" | "MANAGER" | "ADMIN" | "PERIKLANAN" | "DESAINER";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

function bagianHarga(page: Page) {
  return page.getByRole("main");
}

test.describe.configure({ mode: "serial" });

test("Desainer tidak membuka katalog; Admin hanya melihat", async ({ page, context }) => {
  await pakaiPeran(context, "DESAINER");
  await page.goto("/katalog");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();

  await pakaiPeran(context, "ADMIN");
  await page.goto("/katalog");
  await expect(page.getByRole("heading", { level: 1, name: "Katalog dan harga" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^P\d{2} · |^W\d{2} · / })).toHaveCount(18);
  await page.getByRole("link", { name: "P04 · Kaos & Hoodie" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "P04 · Kaos & Hoodie" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ubah data produk" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Ajukan harga|Isi harga/ })).toHaveCount(0);
  await expect(page.getByTestId("harga-kosong")).toBeVisible();
});

test("data yang belum diberikan Owner tampil Belum diatur, bukan nilai karangan", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/katalog?jalur=PROYEK");
  await expect(page.getByRole("link", { name: /^W\d{2} · / })).toHaveCount(6);
  await page.goto("/katalog/P03");
  await expect(page.getByText("Belum diatur").first()).toBeVisible();
  await expect(page.getByTestId("catatan-sumber")).toContainText("500–1.000 PCS");
  await expect(page.getByTestId("kemajuan-checklist")).toHaveText("2/13");
});

test("produk belum lengkap tidak bisa diaktifkan (MST-03)", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/katalog/P05");
  await page.getByLabel("Status baru").selectOption("AKTIF");
  await page.getByLabel("Alasan").fill("Coba aktifkan");
  await page.getByRole("button", { name: "Ubah status" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Produk belum bisa diaktifkan" })).toBeVisible();
  await expect(page.getByText(/^Status: Draf$/).first()).toBeVisible();
});

test("Manager mengubah data produk draf; varian lama tidak bisa dihapus", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/katalog/P10");
  await page.getByRole("link", { name: "Ubah data produk" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ubah P10 · Sticker Custom" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Batalkan varian baru" })).toHaveCount(0);
  await page.getByLabel("Subkategori").fill("Uji DEMO");
  await page.getByLabel("Kelipatan order").fill("1");
  await page.getByRole("button", { name: "Simpan data produk" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "P10 · Sticker Custom" })).toBeVisible();
  await expect(page.getByText("Kategori dan subkategori")).toBeVisible();
  await expect(page.getByRole("cell", { name: "1", exact: true })).toBeVisible();
});

test("harga dari Manager tidak berlaku sebelum disetujui Owner (MST-05)", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/katalog/P10");
  await page.getByRole("button", { name: "Ajukan harga ke Owner" }).click();
  await page.getByLabel("Harga per satuan").fill("5000");
  await page.getByLabel("Alasan atau dasar harga").fill("Uji alur DEMO");
  await page.getByRole("button", { name: "Kirim ke Owner" }).click();
  await expect(page.getByText("Masih ada usulan yang menunggu keputusan Owner.")).toBeVisible();
  await expect(page.getByTestId("harga-kosong")).toBeVisible();
  await expect(page.getByRole("button", { name: "Setujui harga" })).toHaveCount(0);

  await pakaiPeran(context, "OWNER");
  await page.goto("/katalog");
  await expect(page.getByRole("heading", { name: /Usulan harga menunggu Owner/ })).toBeVisible();
  await page.goto("/katalog/P10");
  await page.getByRole("button", { name: "Setujui harga" }).click();
  await expect(bagianHarga(page).getByText(/Berlaku sejak/)).toBeVisible();
  await expect(page.getByTestId("harga-kosong")).toHaveCount(0);
  await expect(page.getByText("Rp 5.000").first()).toBeVisible();
});

test("Periklanan melihat katalog tanpa tombol ubah", async ({ page, context }) => {
  await pakaiPeran(context, "PERIKLANAN");
  await page.goto("/katalog/satuan");
  await expect(page.getByRole("heading", { level: 1, name: "Satuan resmi" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "BLOK", exact: true })).toBeVisible();
  await page.goto("/katalog/P10/ubah");
  await expect(page.getByRole("heading", { name: "Tidak bisa mengubah produk ini" })).toBeVisible();
});

test("dari halaman ubah, jejak lokasi kembali ke produk lalu ke katalog", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/katalog/P11/ubah");
  const jejak = page.getByRole("navigation", { name: "Jejak lokasi" });
  await jejak.getByRole("link", { name: "P11" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "P11 · Undangan" })).toBeVisible();
  await jejak.getByRole("link", { name: "Katalog dan harga" }).click();
  await expect(page).toHaveURL(/\/katalog$/);
  await expect(page.getByRole("heading", { level: 1, name: "Katalog dan harga" })).toBeVisible();
});
