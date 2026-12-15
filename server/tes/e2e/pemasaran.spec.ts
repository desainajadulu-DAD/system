import { expect, test } from "@playwright/test";

test("panduan menghubungkan empat kebutuhan dengan contoh dan konsultasi", async ({ page }) => {
  await page.goto("/");
  const opsi = page.locator("#kebutuhan details");
  await expect(opsi).toHaveCount(4);
  for (const item of await opsi.all()) {
    await item.locator("summary").click();
    await expect(page.locator("#kebutuhan details[open]")).toHaveCount(1);
    const contoh = await item.getByText("Lihat contoh").getAttribute("href");
    await expect(page.locator(contoh ?? "")).toHaveCount(1);
    const pesan = new URL((await item.getByText("WhatsApp").getAttribute("href")) ?? "");
    expect(pesan.hostname).toBe("wa.me");
    expect(pesan.searchParams.get("text")).toContain((await item.locator("strong").innerText()).slice(0,-1));
  }
});

test("halaman aplikasi mengubah konsultasi sesuai demo terpilih", async ({ page }) => {
  await page.goto("/layanan/aplikasi-custom");
  for (const nama of ["Office", "Toko Online", "POS"]) {
    await page.getByRole("button", {name:nama,exact:true}).click();
    const href = await page.getByRole("link", {name:"Bahas kebutuhan "+nama}).getAttribute("href");
    expect(new URL(href ?? "").searchParams.get("text")).toContain(nama);
  }
  await page.getByRole("button", { name:"Hubungi Kami" }).click();
  await expect(page.locator("dialog[open] a").first()).toHaveText("Aplikasi Custom");
});

test("estimasi mengikuti jumlah dan pilihan tambahan dapat dibatalkan", async ({page})=>{
  await page.goto("/toko/produk/DEMO-KN");
  await page.getByText("2 sisi").click();
  await page.getByRole("button",{name:"Tambah",exact:true}).click();
  await expect(page.getByText(/65.000 × 2/)).toBeVisible();
  await page.getByText(/Doff/).click();
  await page.getByRole("button",{name:"Hapus pilihan Laminasi"}).click();
  await expect(page.getByText(/65.000 × 2/)).toBeVisible();
});
