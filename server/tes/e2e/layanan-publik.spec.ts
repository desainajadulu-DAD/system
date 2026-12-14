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
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href", "https://www.desainajadulu.com/layanan/" + slug,
    );
  }
});
