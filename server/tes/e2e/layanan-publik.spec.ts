import { test, expect } from "@playwright/test";

test("pengunjung memilih layanan dan meneruskan konteksnya ke WhatsApp", async ({ page }) => {
  for (const slug of ["workshop", "printshop", "aplikasi-custom"]) {
    await page.goto("/");
    const link = page.locator(`#layanan a[href="/layanan/${slug}"]`);
    const layanan = (await link.innerText()).trim();
    await link.click();
    await expect(page).toHaveURL(new RegExp("/layanan/" + slug + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const kontak = page.getByRole("link", { name: "Konsultasi WhatsApp" });
    const tujuan = new URL((await kontak.getAttribute("href")) ?? "");
    expect(tujuan.hostname).toBe("wa.me");
    expect(tujuan.searchParams.get("text")).toContain(layanan);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href", "https://www.desainajadulu.com/layanan/" + slug,
    );
  }
});

test("menu ponsel, kontak per layanan dan preferensi DADI", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Menu utama" });
  await expect(menu.getByRole("link", { name: "Masuk Office" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Kecilkan DADI" }).click();
  await page.reload();
  await expect(page.locator("[data-mini=true]")).toBeVisible();
  await page.getByRole("button", { name: "Hubungi Kami" }).click();
  const kontak = page.getByRole("dialog", { name: "Hubungi Kami" });
  await expect(kontak.getByRole("link")).toHaveCount(5);
  const href = await kontak.getByRole("link", { name: "Aplikasi Custom" }).getAttribute("href");
  expect(new URL(href ?? "").searchParams.get("text")).toContain("Aplikasi Custom");
  await kontak.getByRole("button", { name: "Tampilkan DADI" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Kecilkan DADI" })).toBeVisible();
});

test("semua kartu membawa nama layanan ke nomor DAD dan jadwal yang belum disepakati tidak dijanjikan", async ({ page }) => {
  for (const [slug, jumlah] of [["workshop", 6], ["printshop", 12], ["aplikasi-custom", 3]] as const) {
    await page.goto("/layanan/" + slug);
    const kartu = page.locator("main article[id]").filter({ has: page.locator('a[href^="https://wa.me/"]') });
    await expect(kartu).toHaveCount(jumlah);
    for (const item of await kartu.all()) {
      const nama = await item.locator("h3").innerText();
      const url = new URL((await item.locator('a[href^="https://wa.me/"]').getAttribute("href")) ?? "");
      expect(url.pathname).toBe("/6281234915936");
      expect(url.searchParams.get("text")).toContain(nama);
      if (slug !== "workshop") continue;
      expect(url.searchParams.get("text")).toContain("Target saya");
      if (await item.getAttribute("id") !== "gerobak") {
        await expect(item).not.toContainText(/\d+ (hari|minggu)/);
      }
    }
  }
});
