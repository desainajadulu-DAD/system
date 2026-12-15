import { expect, test } from "@playwright/test";

// Layar penawaran web dengan data contoh kontrak (TASK-042a; F-031, PNW-04, PNW-07, PSN-01).

test("daftar penawaran: saringan dan cari tersimpan di URL dan pulih dengan tombol kembali", async ({ page }) => {
  await page.goto("/penawaran");
  await expect(page.getByRole("heading", { level: 1, name: "Penawaran" })).toBeVisible();
  const baris = page.getByRole("table", { name: "Daftar penawaran" }).getByRole("row");
  // Hitung setelah data daftar tampil; sebelum itu tabel baru berisi baris kepala dan baris memuat.
  await expect(page.getByTestId("tautan-detail").first()).toBeVisible();
  const jumlahAwal = await baris.count();

  await page.getByLabel("Jalur").selectOption("PROYEK");
  await expect(page).toHaveURL(/\/penawaran\?jalur=PROYEK$/);
  for (const sel of await page.getByTestId("sel-jalur").all()) await expect(sel).toContainText("Proyek");

  await page.getByLabel("Cari").fill("bengkel");
  await page.getByRole("button", { name: "Terapkan" }).click();
  await expect(page).toHaveURL(/jalur=PROYEK&cari=bengkel/);
  await expect(page.getByTestId("tautan-detail")).toHaveText(["PNW-2026-0011"]);

  await page.goBack();
  await expect(page).toHaveURL(/\/penawaran\?jalur=PROYEK$/);
  await page.goBack();
  await expect(baris).toHaveCount(jumlahAwal);
});

test("Admin mengirim draf, menyalin tautan, lalu membuat versi baru dan berpindah versi", async ({ page }) => {
  await page.goto("/beranda");
  await page.getByLabel("Peran contoh").selectOption("ADMIN");
  await expect(page.getByLabel("Peran contoh")).toHaveValue("ADMIN");

  await page.goto("/penawaran/pnw-contoh-09");
  await expect(page.getByRole("heading", { level: 1, name: /^Penawaran PNW-2026-0009/ })).toBeVisible();
  const tindakan = page.getByRole("region", { name: "Tindakan" });
  await tindakan.getByRole("button", { name: "Kirim ke pelanggan" }).click();
  await page.getByRole("dialog", { name: "Kirim penawaran ke pelanggan?" }).getByRole("button", { name: "Ya, kirim" }).click();
  await expect(page.getByText("PNW-2026-0009 terkirim. Salin tautannya untuk pelanggan.")).toBeVisible();
  await expect(tindakan.getByTestId("tautan-pelanggan")).toContainText("https://desainajadulu.com/p/");
  await expect(tindakan.getByRole("button", { name: "Buat pesanan" })).toBeDisabled();

  await tindakan.getByRole("button", { name: "Buat versi baru" }).click();
  await page.getByRole("dialog", { name: "Buat versi baru?" }).getByRole("button", { name: "Buat versi baru" }).click();
  await expect(page).toHaveURL(/\/penawaran\/pnw-contoh-09-v2$/);
  const versi = page.getByRole("navigation", { name: "Versi penawaran" });
  await expect(versi.getByRole("link", { name: "Versi 2 · Draf" })).toHaveAttribute("aria-current", "page");
  await versi.getByRole("link", { name: "Versi 1 · Terkirim" }).click();
  await expect(page).toHaveURL(/\/penawaran\/pnw-contoh-09$/);
  await expect(page.getByText("Ini versi lama.")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/penawaran\/pnw-contoh-09-v2$/);
});

test("Owner membuat pesanan dari penawaran yang disetujui, lalu tautan ke pesanan tampil", async ({ page }) => {
  await page.goto("/penawaran/pnw-contoh-06");
  const tindakan = page.getByRole("region", { name: "Tindakan" });
  await tindakan.getByRole("button", { name: "Buat pesanan" }).click();
  const dialog = page.getByRole("dialog", { name: "Buat pesanan dari penawaran ini?" });
  await dialog.getByLabel("Judul pesanan").fill("Cetak brosur butik (DEMO)");
  await dialog.getByRole("button", { name: "Buat pesanan" }).click();
  await expect(page.getByText(/^Pesanan PSN-DEMO-B\d+ dibuat\.$/)).toBeVisible();
  await expect(tindakan.getByRole("link", { name: /^Buka pesanan PSN-DEMO-B/ })).toBeVisible();
  await expect(tindakan.getByRole("button", { name: "Buat pesanan" })).toHaveCount(0);
});

test("penawaran tertahan persetujuan diskon: kirim nonaktif dengan alasan", async ({ page }) => {
  await page.goto("/penawaran/pnw-contoh-12");
  const tindakan = page.getByRole("region", { name: "Tindakan" });
  await expect(tindakan.getByRole("button", { name: "Kirim ke pelanggan" })).toBeDisabled();
  await expect(tindakan.getByText("Diskon menunggu persetujuan Owner (APV-2026-0007).")).toBeVisible();
});

test("tautan langsung ke penawaran yang tidak ada dan peran tanpa akses", async ({ page }) => {
  await page.goto("/penawaran/pnw-tidak-ada");
  await expect(page.getByRole("heading", { name: "Penawaran tidak ditemukan" })).toBeVisible();
  await page.goto("/beranda");
  await page.getByLabel("Peran contoh").selectOption("DESAINER");
  await expect(page.getByLabel("Peran contoh")).toHaveValue("DESAINER");
  await page.goto("/penawaran/pnw-contoh-12");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
});
