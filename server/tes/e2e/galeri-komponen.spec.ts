import { expect, test } from "@playwright/test";

// Komponen dasar web setara TASK-006: setiap komponen menampilkan keadaan yang relevan dari 8 keadaan wajib
// (`docs/desain/komponen-dan-navigasi.md` bagian 1). Tabel keterpakaian sama dengan KDoc komponen Android.
const KEADAAN_PER_KOMPONEN: Record<string, readonly string[]> = {
  "tombol-utama": ["normal", "ditekan", "fokus", "nonaktif", "memuat", "berhasil"],
  "tombol-kedua": ["normal", "ditekan", "fokus", "nonaktif", "memuat", "berhasil"],
  "tombol-teks": ["normal", "ditekan", "fokus", "nonaktif", "memuat"],
  "tombol-ikon": ["normal", "ditekan", "fokus", "nonaktif", "memuat"],
  "tombol-aksi-mengambang": ["normal", "ditekan", "fokus", "nonaktif", "memuat"],
  "tombol-whatsapp": ["normal", "ditekan", "fokus", "nonaktif", "galat"],
  "kolom-teks": ["normal", "fokus", "nonaktif", "memuat", "galat", "kosong", "berhasil"],
  "kolom-rupiah": ["normal", "fokus", "nonaktif", "memuat", "galat", "kosong", "berhasil"],
  kartu: ["normal", "ditekan", "fokus", "nonaktif", "memuat"],
  "chip-status": ["normal"],
  tabel: ["normal", "memuat", "galat", "kosong"],
};

test.beforeEach(async ({ page }) => {
  await page.goto("/galeri-komponen");
  await expect(page.getByRole("heading", { level: 1, name: "Galeri komponen" })).toBeVisible();
});

for (const [komponen, daftarKeadaan] of Object.entries(KEADAAN_PER_KOMPONEN)) {
  test(`${komponen} menampilkan semua keadaan yang relevan`, async ({ page }) => {
    const bagian = page.getByTestId(`galeri-${komponen}`);
    for (const keadaan of daftarKeadaan) {
      await expect(bagian.locator(`[data-keadaan="${keadaan}"]`).first(), `${komponen}: ${keadaan}`).toBeAttached();
    }
  });
}

test("chip status menampilkan 12 status dengan nama Indonesia", async ({ page }) => {
  const chip = page.getByTestId("galeri-chip-status").locator("[data-status]");
  await expect(chip).toHaveCount(12);
  await expect(chip.first()).toContainText("Inquiry");
});

test("fokus keyboard memberi garis tepi yang terlihat", async ({ page }) => {
  const tombol = page.getByTestId("galeri-tombol-utama").getByRole("button", { name: "Simpan", exact: true }).first();
  // Fokus bisa hilang bila halaman masih hidrasi; ulangi langkah keyboard sampai stabil.
  await expect(async () => {
    await tombol.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(tombol).toBeFocused({ timeout: 1_000 });
  }).toPass();
  const garis = await tombol.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(garis).toBe("solid");
});

test("tombol nonaktif tidak bisa ditekan dan menyebut alasannya", async ({ page }) => {
  const tombol = page.getByTestId("galeri-tombol-utama").locator('[data-keadaan="nonaktif"]').getByRole("button");
  await expect(tombol).toBeDisabled();
  await expect(page.getByTestId("galeri-tombol-utama").getByText("Lengkapi data pelanggan dulu")).toBeVisible();
});

test("kolom rupiah memberi titik ribuan dan menolak pecahan", async ({ page }) => {
  const kolom = page.getByTestId("galeri-kolom-rupiah").getByLabel("Nominal uji");
  await kolom.fill("1250000");
  await expect(kolom).toHaveValue("1.250.000");
  // Koma pecahan dibatalkan sehingga isi lama tetap, sama seperti Android.
  await kolom.pressSequentially(",");
  await expect(kolom).toHaveValue("1.250.000");
  await kolom.fill("1250,50");
  await expect(kolom).toHaveValue("1.250.000");
  await kolom.fill("Rp 2.000");
  await expect(kolom).toHaveValue("2.000");
});

test("dialog berbahaya wajib diisi alasan dan tertutup oleh Esc", async ({ page }) => {
  await page.getByRole("button", { name: "Batalkan pesanan contoh" }).click();
  const dialog = page.getByRole("dialog", { name: "Batalkan pesanan?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Ya, batalkan" }).click();
  await expect(dialog.getByText("Isi alasan terlebih dahulu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("snackbar menampilkan tombol Batalkan", async ({ page }) => {
  await page.getByRole("button", { name: "Hapus baris contoh" }).click();
  const snackbar = page.getByRole("status").filter({ hasText: "Baris dihapus" });
  await expect(snackbar).toBeVisible();
  await snackbar.getByRole("button", { name: "Batalkan" }).click();
  await expect(snackbar).toBeHidden();
  await expect(page.getByText("Penghapusan dibatalkan")).toBeVisible();
});
