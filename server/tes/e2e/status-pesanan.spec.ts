import { expect, test } from "@playwright/test";

// Tautan status untuk semua pesanan DAD (TASK-058), data contoh DEMO. Tampilan HP.
test.use({ viewport: { width: 412, height: 915 } });

test("lacak dengan nomor dan 4 angka terakhir WhatsApp membuka status pesanan cetak", async ({ page }) => {
  await page.goto("/toko/pesanan");
  await page.getByRole("link", { name: "Lacak pesanan" }).click();
  await page.waitForURL("**/toko/pesanan/lacak");

  await page.getByRole("button", { name: "Lacak pesanan" }).click();
  await expect(page.getByText("Isi nomor pesanan.")).toBeVisible();
  await expect(page.getByText("Isi 4 angka terakhir nomor WhatsApp pemesan.")).toBeVisible();

  await page.getByRole("textbox", { name: "Nomor pesanan", exact: true }).fill("demo-ct-0007");
  await page.getByLabel("4 angka terakhir WhatsApp pemesan").fill("1234");
  await page.getByRole("button", { name: "Lacak pesanan" }).click();
  await expect(page.getByText("Pesanan tidak ditemukan. Periksa nomor pesanan dan 4 angka terakhir WhatsApp Anda.")).toBeVisible();

  await page.getByLabel("4 angka terakhir WhatsApp pemesan").fill("0099");
  await page.getByRole("button", { name: "Lacak pesanan" }).click();
  await page.waitForURL("**/toko/status/**");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("DEMO-CT-0007");
  await expect(page.getByRole("status").first()).toHaveText("Sedang diproduksi");
  await expect(page.locator("[aria-current=step]")).toContainText("Produksi");
  await expect(page.getByText("Lunas", { exact: true })).toBeVisible();
  // Data sensitif pelanggan tidak tampil (TTS-03).
  await expect(page.getByText("081200000099")).toHaveCount(0);
});

test("pesanan gabungan menampilkan status per item dan tombol kirim bukti WhatsApp untuk sisa tagihan", async ({ page }) => {
  await page.goto("/s/demoGabunganH5cR8mZp3vYt6Ne2");
  await page.waitForURL("**/toko/status/demoGabunganH5cR8mZp3vYt6Ne2");
  const item = page.getByRole("list", { name: "Status per item" });
  await expect(item.getByRole("listitem")).toHaveCount(2);
  await expect(item).toContainText("Proyek workshop");
  await expect(item).toContainText("Pemeriksaan kualitas");
  await expect(page.getByText("Desain sudah Anda setujui")).toBeVisible();

  const href = await page.getByRole("link", { name: "Kirim bukti lewat WhatsApp" }).getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/6281234915936\?text=/);
  const isi = new URL(href ?? "").searchParams.get("text") ?? "";
  expect(isi).toContain("No. pesanan: DEMO-GB-0002");
  expect(isi).toContain("Sisa tagihan: Rp 2.400.000");
  expect(isi).toContain("/s/demoGabunganH5cR8mZp3vYt6Ne2");
  await expect(page.getByRole("link", { name: "Tanya lewat WhatsApp" })).toBeVisible();
});

test("menunggu DP dengan bukti sedang dicocokkan tidak pernah tampil lunas; kode salah tidak ditemukan", async ({ page }) => {
  await page.goto("/toko/status/demoProyekW7nB2sLq9xKd4Tf1");
  await expect(page.locator("[aria-current=step]")).toContainText("Pembayaran DP");
  await expect(page.getByText("sedang dicocokkan staf")).toBeVisible();
  await expect(page.getByText("Lunas", { exact: true })).toHaveCount(0);

  await page.goto("/toko/status/kodeYangTidakAdaSamaSekali123");
  await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
});

// Setiap status pesanan di tampilan HP (TASK-058 kriteria selesai): label pelanggan, tahap aktif, uang, tanpa geser ke samping.
const SETIAP_STATUS = [
  { status: "MENUNGGU_DP", label: "Menunggu pembayaran DP", tahap: "Pembayaran DP", lunas: false },
  { status: "PROSES_DESAIN", label: "Desain sedang dibuat", tahap: "Desain", lunas: false },
  { status: "MENUNGGU_PERSETUJUAN_DESAIN", label: "Menunggu persetujuan desain Anda", tahap: "Desain", lunas: false },
  { status: "PRODUKSI", label: "Sedang diproduksi", tahap: "Produksi", lunas: false },
  { status: "QC", label: "Pemeriksaan kualitas", tahap: "Produksi", lunas: false },
  { status: "PERBAIKAN", label: "Sedang diperbaiki", tahap: "Produksi", lunas: false },
  { status: "MENUNGGU_PELUNASAN", label: "Menunggu pelunasan", tahap: "Produksi", lunas: false },
  { status: "SIAP_DISERAHKAN", label: "Siap diserahkan", tahap: "Siap diserahkan", lunas: true },
  { status: "SELESAI", label: "Selesai", tahap: null, lunas: true },
  { status: "DIBATALKAN", label: "Dibatalkan", tahap: "Dibatalkan", lunas: false },
] as const;

for (const k of SETIAP_STATUS) {
  test(`tampilan HP status ${k.status}`, async ({ page }) => {
    const kode = `demo-status-${k.status.toLowerCase().replaceAll("_", "-")}`.padEnd(22, "0");
    await page.goto(`/s/${kode}`);
    await page.waitForURL(`**/toko/status/${kode}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("DEMO-ST-");
    await expect(page.getByRole("status").first()).toHaveText(k.label);
    if (k.tahap === null) {
      // Pesanan selesai: semua tahap tercentang, tidak ada tahap aktif.
      await expect(page.locator("[aria-current=step]")).toHaveCount(0);
    } else {
      await expect(page.locator("[aria-current=step]")).toContainText(k.tahap);
    }
    await expect(page.getByText("Lunas", { exact: true })).toHaveCount(k.lunas ? 1 : 0);
    await expect(page.getByRole("heading", { name: "Serah terima" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tanya lewat WhatsApp" })).toBeVisible();
    const lebar = await page.evaluate(() => ({ isi: document.documentElement.scrollWidth, layar: window.innerWidth }));
    expect(lebar.isi).toBeLessThanOrEqual(lebar.layar);
  });
}
