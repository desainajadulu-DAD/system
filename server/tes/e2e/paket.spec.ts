import { expect, test } from "@playwright/test";

test("alamat lama mengarah permanen ke layanan yang sesuai", async ({ request }) => {
  for (const [alamat, tujuan] of [
    ["jasa-percetakan", "printshop"],
    ["gerobak-custom", "workshop#gerobak"],
    ["neon-box-signage", "workshop#neon-box"],
  ]) {
    const hasil = await request.get("/" + alamat + "-tebing-tinggi.html", { maxRedirects: 0 });
    expect(hasil.status()).toBe(301);
    expect(hasil.headers().location).toBe("/layanan/" + tujuan);
  }
});

test("menu semua divisi membuka rincian layanan", async ({ page }) => {
  await page.goto("/");
  await page.locator("header summary").click();
  const menu = page.locator("header details[open]");
  await expect(menu.locator('a[href*="/layanan/"][href*="#"]')).toHaveCount(21);
  await menu.getByText("Signage & neon box", { exact: true }).click();
  await expect(page.locator("#neon-box")).toBeInViewport();
});

test("paket bisa disunting dan dikosongkan di ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto("/#paket");
  const paket = page.locator("#paket");
  await expect(paket.getByRole("button", { name: "Bahas paket di WhatsApp" })).toBeDisabled();
  await paket.getByText("Kedai kopi", { exact: true }).click();
  await paket.getByLabel("Hapus Kasir Android").click();
  await paket.locator("summary").filter({ hasText: "Digital Technology" }).click();
  await paket.getByLabel("Office & produksi").check();
  const url = new URL((await paket.getByRole("link").getAttribute("href")) ?? "");
  expect(url.hostname).toBe("wa.me");
  expect(url.searchParams.get("text")).toContain("Office & produksi");
  expect(url.searchParams.get("text")).not.toContain("Kasir Android");
  await paket.getByText("Kosongkan daftar").click();
  await expect(paket.getByRole("link")).toHaveCount(0);
});

test("galeri menyaring kategori dan menyediakan profil", async ({ page, request }) => {
  await page.goto("/#portofolio");
  const galeri = page.locator("#portofolio");
  await galeri.getByRole("button", { name: "Printshop" }).click();
  await expect(galeri.locator("a[data-layanan]")).toHaveCount(2);
  await galeri.getByRole("button", { name: "Semua" }).click();
  await expect(galeri.locator("a[data-layanan]")).toHaveCount(8);
  const pdf = await request.get("/profil-dad.pdf");
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
});

test("tombol kontak kembali saat beralih dari paket ke portofolio", async ({ page }) => {
  await page.goto("/#paket");
  const kontak = page.getByRole("button", { name: "Hubungi Kami" });
  await expect(page.locator("#paket aside")).toBeInViewport();
  await expect(kontak).toBeHidden();
  await page.locator("header").getByRole("link", { name: "Portofolio" }).click();
  await expect(page.locator("#portofolio")).toBeInViewport();
  await expect(kontak).toBeVisible();
});

test("detail konsultasi dibawa ke WhatsApp dan hilang setelah daftar dikosongkan", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#paket");
  const paket = page.locator("#paket");
  await paket.getByRole("button", { name: "Toko retail" }).click();
  await paket.locator("summary").filter({ hasText: "Detail kebutuhan" }).click();
  await paket.getByLabel("Tahap usaha").selectOption({ label: "Membuka cabang" });
  await paket.getByLabel("Target selesai").selectOption({ label: "Bulan depan" });
  const isi = "Papan 2 × 1 m & 50 tas + logo ☕";
  await paket.getByRole("textbox").fill(isi);
  await expect(paket.locator('a[href*="wa.me"]')).toHaveCount(0);
  await page.route("https://wa.me/**", (route) => route.fulfill({ status: 204 }));
  const permintaan = page.waitForRequest("https://wa.me/**");
  await paket.getByRole("button", { name: "Bahas paket di WhatsApp" }).click();
  const pesan = new URL((await permintaan).url()).searchParams.get("text");
  for (const teks of [isi, "Membuka cabang", "Bulan depan", "Toko retail"]) expect(pesan).toContain(teks);
  await paket.getByText("Kosongkan daftar").click();
  await paket.getByRole("button", { name: "Usaha kuliner" }).click();
  await paket.locator("summary").filter({ hasText: "Detail kebutuhan" }).click();
  await expect(paket.getByRole("textbox")).toHaveValue("");
  await expect(paket.getByLabel("Tahap usaha")).toHaveValue("");
  await expect(paket.getByLabel("Target selesai")).toHaveValue("");
});

test("metadata berbagi dan panduan tersedia untuk tiap divisi", async ({ page, request }) => {
  for (const jalur of ["/", "/layanan/workshop", "/layanan/printshop", "/layanan/aplikasi-custom"]) {
    await page.goto(jalur);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "id_ID");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    const gambar = new URL((await page.locator('meta[property="og:image"]').getAttribute("content")) ?? "");
    expect((await request.get(gambar.pathname)).headers()["content-type"]).toContain("image/");
    if (jalur !== "/") {
      await page.getByRole("link", { name: "Baca panduan" }).click();
      const topik = jalur === "/layanan/workshop" ? "gerobak" : jalur === "/layanan/printshop" ? "kemasan" : "kasir";
      await expect(page).toHaveURL(new RegExp("/#panduan-" + topik + "$"));
      await expect(page.locator("#panduan-" + topik)).toBeInViewport();
    }
  }
});
