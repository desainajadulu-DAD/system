import { expect, test } from "@playwright/test";

// Formulir inquiry dan penawaran web dengan data contoh kontrak (TASK-042c; alur U01 dari inquiry sampai penawaran terkirim).

test("U01 dari web: inquiry baru → susun penawaran → ubah draf → kirim ke pelanggan", async ({ page }) => {
  await page.goto("/penawaran");
  await page.getByRole("link", { name: "Inquiry baru" }).click();
  await page.waitForURL(/\/penawaran\/inquiry\/baru$/);

  // Simpan kosong: pesan per kolom, tidak pindah layar.
  await page.getByRole("button", { name: "Simpan inquiry" }).click();
  await expect(page.getByText("Pilih pelanggan dulu.")).toBeVisible();
  await expect(page.getByText("Tulis kebutuhan pelanggan minimal 10 huruf.")).toBeVisible();

  await page.getByLabel("Cari pelanggan").fill("budi");
  await page.getByRole("list", { name: "Hasil pencarian pelanggan" }).getByRole("button", { name: /Budi Santoso/ }).click();
  await expect(page.getByTestId("pelanggan-terpilih")).toContainText("Budi Santoso");
  await page.getByLabel("Kanal masuk").selectOption("WA");
  await page.getByLabel("Proyek").check();
  await page.getByLabel("Kebutuhan pelanggan").fill("Spanduk pembukaan dan papan nama toko (DEMO).");

  const item1 = page.getByTestId("baris-item").nth(0);
  await item1.getByLabel("Deskripsi").fill("Spanduk flexi (DEMO)");
  await item1.getByLabel("Lebar (cm)").fill("300");
  await item1.getByLabel("Tinggi (cm)").fill("100");
  await item1.getByLabel("Jumlah").fill("2");
  await item1.getByLabel("Satuan").fill("lembar");
  await page.getByRole("button", { name: "Tambah item" }).click();
  const item2 = page.getByTestId("baris-item").nth(1);
  await item2.getByLabel("Jalur").selectOption("PROYEK");
  await item2.getByLabel("Deskripsi").fill("Papan nama akrilik (DEMO)");
  await item2.getByLabel("Satuan").fill("unit");
  await page.getByLabel("Alamat lokasi").fill("Jl. Contoh No. 1, Tebing Tinggi (DEMO)");
  await page.getByLabel("Jadwal survei (WIB)").fill("2027-01-05T10:00");
  await page.getByRole("button", { name: "Simpan inquiry" }).click();

  await page.waitForURL(/\/penawaran\/inquiry\/inq-demo-baru-\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Inquiry INQ-DEMO-B\d+/ })).toBeVisible();
  await expect(page.getByText("Belum ditawarkan")).toBeVisible();

  await page.getByRole("link", { name: "Susun penawaran" }).click();
  await page.waitForURL(/\/susun$/);
  const baris = page.getByTestId("baris-harga");
  await expect(baris).toHaveCount(2);
  await page.getByRole("button", { name: "Simpan draf" }).click();
  await expect(page.getByText("Isi harga satuan.").first()).toBeVisible();
  await baris.nth(0).getByLabel("Harga satuan").fill("150000");
  await baris.nth(1).getByLabel("Harga satuan").fill("1200000");
  await page.getByRole("button", { name: "Tambah biaya" }).click();
  await page.getByTestId("baris-biaya").getByLabel("Biaya 1", { exact: true }).fill("Ongkos pasang (DEMO)");
  await page.getByTestId("baris-biaya").getByLabel("Nominal").fill("100000");
  await expect(page.getByTestId("total-penawaran")).toHaveText(/1\.600\.000/);

  // Termin harus 100%.
  await page.getByTestId("baris-termin").nth(0).getByLabel("Persen (%)").fill("40");
  await expect(page.getByTestId("total-termin")).toHaveText("Total 90%");
  await page.getByRole("button", { name: "Simpan draf" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Total termin harus 100%." })).toBeVisible();
  await page.getByTestId("baris-termin").nth(0).getByLabel("Persen (%)").fill("50");
  await page.getByRole("button", { name: "Simpan draf" }).click();

  await page.waitForURL(/\/penawaran\/pnw-demo-baru-\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Penawaran PNW-DEMO-B\d+/ })).toBeVisible();
  const tindakan = page.getByRole("region", { name: "Tindakan" });
  await expect(tindakan.getByRole("button", { name: "Kirim ke pelanggan" })).toBeDisabled();

  // Masa berlaku diisi lewat ubah draf, lalu bisa dikirim.
  await page.getByRole("link", { name: "Ubah draf" }).click();
  await page.waitForURL(/\/ubah$/);
  await page.getByRole("form", { name: /^Ubah draf/ }).getByLabel("Berlaku sampai").fill("2099-12-31");
  await page.getByRole("button", { name: "Simpan draf" }).click();
  await page.waitForURL(/\/penawaran\/pnw-demo-baru-\d+$/);
  await tindakan.getByRole("button", { name: "Kirim ke pelanggan" }).click();
  await page.getByRole("dialog", { name: "Kirim penawaran ke pelanggan?" }).getByRole("button", { name: "Ya, kirim" }).click();
  await expect(tindakan.getByTestId("tautan-pelanggan")).toContainText("https://desainajadulu.com/p/");
  await expect(page.getByRole("link", { name: "Ubah draf" })).toHaveCount(0);

  // Inquiry kini sudah ditawarkan dan menunjuk ke penawarannya.
  await page.getByRole("link", { name: "Lihat inquiry" }).click();
  await expect(page.getByText("Sudah ditawarkan")).toBeVisible();
  await expect(page.getByRole("link", { name: "Susun penawaran" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Buka penawaran" })).toBeVisible();
});

test("formulir kotor: tombol kembali dan Batal meminta konfirmasi buang perubahan", async ({ page }) => {
  await page.goto("/penawaran/inquiry/inq-contoh-32");
  await page.getByRole("link", { name: "Ubah inquiry" }).click();
  await page.waitForURL(/\/inq-contoh-32\/ubah$/);
  await expect(page.getByTestId("pelanggan-terpilih")).toContainText("Sari Wulandari");
  await page.getByLabel("Kebutuhan pelanggan").fill("Kebutuhan diubah tetapi belum disimpan (DEMO).");

  await page.goBack();
  const dialog = page.getByRole("dialog", { name: "Buang perubahan?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Batal" }).click();
  await page.waitForURL(/\/ubah$/);
  await expect(page.getByLabel("Kebutuhan pelanggan")).toHaveValue("Kebutuhan diubah tetapi belum disimpan (DEMO).");

  await page.getByRole("link", { name: "Batal" }).click();
  await dialog.getByRole("button", { name: "Buang" }).click();
  await page.waitForURL(/\/penawaran\/inquiry\/inq-contoh-32$/);

  // Susun penawaran: baris dari item inquiry, lalu Batal tanpa perubahan langsung kembali.
  await page.getByRole("link", { name: "Susun penawaran" }).click();
  await expect(page.getByTestId("baris-harga")).toHaveCount(3);
  await page.getByRole("link", { name: "Batal" }).click();
  await page.waitForURL(/\/penawaran\/inquiry\/inq-contoh-32$/);
});

test("penawaran terkirim tidak bisa diubah langsung; inquiry tak dikenal 404", async ({ page }) => {
  await page.goto("/penawaran/pnw-contoh-11");
  await expect(page.getByRole("link", { name: "Ubah draf" })).toHaveCount(0);
  await page.goto("/penawaran/pnw-contoh-11/ubah");
  await expect(page.getByText("Hanya draf yang bisa diubah.", { exact: false })).toBeVisible();
  await page.goto("/penawaran/inquiry/tidak-ada");
  await expect(page.getByRole("heading", { name: "Inquiry tidak ditemukan" })).toBeVisible();
});
