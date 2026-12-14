import { expect, test } from "@playwright/test";

// Toko online pelanggan (TASK-130, docs/toko-online.md). Data contoh DEMO di browser.
// Kriteria 1–3: pesanan transfer dibuat "Menunggu Pembayaran" dan unggah bukti hanya membuat
// "Menunggu Verifikasi Manual", tidak pernah lunas.

test.use({ viewport: { width: 412, height: 915 } });

test("beli produk siap beli, checkout transfer, unggah bukti tetap menunggu verifikasi", async ({ page }) => {
  await page.goto("/toko/produk/DEMO-KN");
  await expect(page.getByText("MODE DEMO")).toBeVisible();

  await page.getByRole("button", { name: "Beli" }).click();
  await expect(page.getByText("Pilih sisi cetak dulu.")).toBeVisible();

  await page.getByText("2 sisi").click();
  await page.getByRole("button", { name: "Beli" }).click();
  await page.waitForURL("**/toko/keranjang");
  await expect(page.getByRole("heading", { name: "Siap dibeli (1)" })).toBeVisible();

  await page.getByRole("button", { name: "Lanjut ke checkout" }).click();
  await page.waitForURL("**/toko/checkout");
  await page.getByRole("button", { name: "Buat pesanan" }).click();
  await expect(page.getByText("Periksa kembali isian yang ditandai.")).toBeVisible();

  await page.getByLabel("Nama lengkap").fill("Pelanggan Uji");
  await page.getByLabel("Nomor WhatsApp").fill("081200000099");
  await page.getByLabel(/^Transfer bank/).check();
  await page.locator("input[name=setuju]").check();
  await expect(page.locator("input[name=promosi]")).not.toBeChecked();
  await page.getByRole("button", { name: "Buat pesanan" }).click();

  await page.waitForURL("**/toko/pesanan/DEMO-TK-*");
  await expect(page.locator("[data-status]").first()).toHaveText("Menunggu Pembayaran");
  await expect(page.getByText("jangan mentransfer uang")).toBeVisible();

  // TASK-142: kirim bukti lewat WhatsApp resmi dengan rincian pesanan sudah terisi.
  const tautanWa = await page.getByRole("link", { name: "Kirim bukti lewat WhatsApp" }).getAttribute("href");
  expect(tautanWa).toMatch(/^https:\/\/wa\.me\/6281234915936\?text=/);
  const isiWa = decodeURIComponent(new URL(tautanWa ?? "").searchParams.get("text") ?? "");
  const nomorPesanan = decodeURIComponent(new URL(page.url()).pathname.split("/").at(-1) ?? "");
  expect(isiWa.split("\n")[0]).toBe("[UJI COBA DEMO, mohon diabaikan]");
  expect(isiWa).toContain(`No. pesanan: ${nomorPesanan}`);
  expect(isiWa).toContain("Nama pemesan: Pelanggan Uji");
  expect(isiWa).not.toContain("081200000099");
  await page.getByText("Lihat isi pesan").click();
  await expect(page.getByText(`No. pesanan: ${nomorPesanan}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "Tanya lewat WhatsApp" })).toBeVisible();

  await page.locator("input[type=file]").setInputFiles({
    name: "bukti.png",
    mimeType: "image/png",
    buffer: Buffer.from("89504e470d0a1a0a", "hex"),
  });
  // Nominal lebih besar dari tagihan pun tidak melunasi.
  await page.getByLabel("Nominal yang dibayar").fill("999999999");
  await page.getByLabel("Tanggal dan jam bayar").fill("2026-12-10T10:00");
  await page.getByRole("button", { name: "Kirim bukti" }).click();

  await expect(page.locator("[data-status]").first()).toHaveText("Menunggu Verifikasi Manual");
  await expect(page.getByText("belum lunas")).toBeVisible();
  await expect(page.getByText("Lunas", { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(page.locator("[data-status]").first()).toHaveText("Menunggu Verifikasi Manual");
});

test("produk custom hanya bisa diminta penawaran dan berkas berbahaya ditolak", async ({ page }) => {
  await page.goto("/toko/produk/W02");
  await expect(page.getByRole("button", { name: "Beli" })).toHaveCount(0);
  await page.getByRole("link", { name: "Minta Penawaran" }).click();
  await page.waitForURL("**/toko/penawaran?produk=W02");

  await page.locator("input[type=file]").setInputFiles({
    name: "skrip.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("4d5a", "hex"),
  });
  await expect(page.getByText("jenis berkas tidak diterima")).toBeVisible();

  await page.getByLabel("Nama lengkap").fill("Pelanggan Uji");
  await page.getByLabel("Nomor WhatsApp").fill("081200000099");
  await page.getByLabel("Ceritakan kebutuhan Anda").fill("Gerobak kopi dengan laci dan tempat galon.");
  await page.locator("input[name=setuju]").check();
  await page.getByRole("button", { name: "Kirim permintaan" }).click();
  await expect(page.getByText("Menunggu Penawaran")).toBeVisible();
});

test("katalog menyimpan saringan di alamat dan menampilkan keadaan kosong", async ({ page }) => {
  await page.goto("/toko/katalog?q=tidakadaprodukini");
  await expect(page.getByRole("heading", { name: "Produk tidak ditemukan" })).toBeVisible();
  await page.goto("/toko/katalog?jenis=SIAP_BELI");
  await expect(page.getByRole("list", { name: "Hasil katalog" }).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("link", { name: /Kartu Nama/ }).click();
  await page.waitForURL("**/toko/produk/DEMO-KN");
  await page.goBack();
  await expect(page).toHaveURL(/jenis=SIAP_BELI/);
});

test("katalog menggabungkan divisi, cara pesan, dan pencarian", async ({ page }) => {
  await page.goto("/toko/katalog");
  const hasil = page.getByRole("list", { name: "Hasil katalog" });
  const workshop = page.getByRole("navigation", { name: "Divisi produk" }).getByRole("link", { name: "Workshop" });
  await workshop.click();
  await expect(workshop).toHaveAttribute("aria-current", "true");
  await page.getByLabel("Filter dan urutkan", { exact: true }).click();
  await page.getByLabel("Cara pesan", { exact: true }).selectOption("PENAWARAN");
  await page.getByRole("button", { name: "Terapkan" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Lewat penawaran/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Cari produk atau layanan" }).fill("gerobak");
  await page.getByRole("button", { name: "Cari", exact: true }).click();
  await expect(page).toHaveURL(/[?&]jenis=PENAWARAN(?:&|$)/);
  await expect(hasil.getByRole("listitem")).toHaveCount(1);
  await hasil.getByRole("link", { name: /Gerobak Custom/ }).click();
  await expect(page.getByRole("link", { name: "Minta Penawaran", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox", { name: "Cari produk atau layanan" })).toHaveValue("gerobak");
});
