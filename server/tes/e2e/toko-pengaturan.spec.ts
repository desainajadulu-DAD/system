import { expect, test, type BrowserContext } from "@playwright/test";

// Pengaturan dan produk toko online (TASK-134), data contoh DEMO. Hak mengikuti keputusan N31:
// Owner mengatur uang (pembayaran, checkout, cara jual); Owner dan Manager mengatur isi.
// Tes yang mengubah data berjalan berurutan karena repositori contoh disimpan di memori.

type Peran = "OWNER" | "MANAGER" | "ADMIN";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

test.describe.configure({ mode: "serial" });

test("Admin tidak bisa membuka pengaturan atau produk toko", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/toko-online");
  await expect(page.getByRole("link", { name: "Pengaturan toko" })).toHaveCount(0);
  await page.goto("/toko-online/pengaturan");
  await expect(page.getByRole("heading", { name: "Pengaturan toko tidak bisa dibuka" })).toBeVisible();
  await page.goto("/toko-online/produk");
  await expect(page.getByRole("heading", { name: "Produk toko tidak bisa dibuka" })).toBeVisible();
});

test("nilai yang belum diberikan Owner tampil Belum diatur; Manager tidak bisa mengubah pembayaran", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online");
  await page.getByRole("link", { name: "Pengaturan toko" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pengaturan toko" })).toBeVisible();
  const bayar = page.getByRole("region", { name: "Pembayaran" });
  await expect(bayar.getByText("Belum diatur")).toHaveCount(3);
  await expect(bayar.getByText("Hanya Owner yang dapat mengubah bagian ini (keputusan N31).")).toBeVisible();
  await expect(bayar.getByText("Ubah pembayaran")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Checkout" }).getByText("Ubah checkout")).toHaveCount(0);
  await expect(page.getByText("Belum ada perubahan")).toBeVisible();
});

test("Manager mengubah kontak; perubahan wajib beralasan dan tercatat di riwayat", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/pengaturan");
  const kontak = page.getByRole("region", { name: "Identitas dan kontak" });
  await kontak.getByText("Ubah identitas dan kontak").click();
  await kontak.getByLabel("WhatsApp resmi").fill("12345");
  await kontak.getByRole("button", { name: "Simpan identitas dan kontak" }).click();
  await expect(kontak.getByRole("alert")).toContainText("Nomor WhatsApp harus diawali 08 atau 628");
  await kontak.getByLabel("WhatsApp resmi").fill("");
  await kontak.getByLabel("Jam operasional").fill("Uji e2e");
  await kontak.getByRole("button", { name: "Simpan identitas dan kontak" }).click();
  await expect(kontak.getByRole("alert")).toHaveText("Tulis alasan perubahan.");
  await kontak.getByLabel("Alasan perubahan").fill("Uji e2e jam operasional.");
  await kontak.getByRole("button", { name: "Simpan identitas dan kontak" }).click();
  await expect(page.getByText("Identitas dan kontak tersimpan dan tercatat di riwayat.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Riwayat perubahan pengaturan toko" })).toContainText("Uji e2e jam operasional.");
});

test("Owner tidak bisa membuka checkout produksi sebelum syarat lengkap", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/toko-online/pengaturan");
  const checkout = page.getByRole("region", { name: "Checkout" });
  await checkout.getByText("Ubah checkout").click();
  await checkout.getByLabel("Mode checkout").selectOption("PRODUKSI");
  await checkout.getByLabel("Alasan perubahan").fill("Uji e2e buka produksi.");
  await checkout.getByRole("button", { name: "Simpan checkout" }).click();
  await expect(checkout.getByRole("alert")).toContainText("Rekening bank atau QRIS resmi belum diatur.");
  await expect(checkout.getByRole("alert")).toContainText("Teks syarat, pembatalan, dan refund belum diatur.");
});

test("Owner: rekening yang tidak lengkap ditolak dan tidak ada rekening contoh", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/toko-online/pengaturan");
  const bayar = page.getByRole("region", { name: "Pembayaran" });
  await bayar.getByText("Ubah pembayaran").click();
  await expect(bayar.getByLabel("Nomor rekening")).toHaveValue("");
  await bayar.getByLabel("Nama bank").fill("Bank Uji");
  await bayar.getByLabel("Alasan perubahan").fill("Uji e2e rekening sebagian.");
  await bayar.getByRole("button", { name: "Simpan pembayaran" }).click();
  await expect(bayar.getByRole("alert")).toHaveText("Lengkapi semua isian rekening atau kosongkan semuanya.");
});

test("produk toko: Manager mengisi opsi tanpa harga, Owner mengatur cara jual", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/produk");
  await expect(page.getByRole("table", { name: "Produk toko online" }).getByRole("row")).toHaveCount(19);
  await page.getByRole("link", { name: "W04 · Furniture Cafe & Bar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Produk toko W04" })).toBeVisible();
  await expect(page.getByText("Produk belum aktif di katalog.")).toBeVisible();
  await expect(page.getByLabel("Tampilkan di toko online")).toBeDisabled();
  await expect(page.getByText("Hanya Owner yang dapat mengubah bagian ini (keputusan N31).")).toBeVisible();

  await page.getByText("Ubah isi produk").click();
  await page.getByRole("button", { name: "Tambah opsi" }).click();
  await page.getByLabel("Nama opsi").fill("Finishing");
  await page.getByLabel("Pilihan", { exact: true }).fill("Natural\nDuco\nHPL\nMelamic");
  await page.getByLabel("Alasan perubahan").fill("Uji e2e finishing dari dokumen katalog.");
  await page.getByRole("button", { name: "Simpan isi produk" }).click();
  await expect(page.getByText("Isi produk toko tersimpan.")).toBeVisible();
  await expect(page.getByText("Natural (Belum diatur)")).toBeVisible();

  await pakaiPeran(context, "OWNER");
  await page.reload();
  await page.getByText("Ubah cara jual").click();
  await page.getByLabel("Aturan bayar").selectOption("DP");
  await page.getByLabel("Besar DP (%)").fill("30");
  await page.getByLabel("Finishing: HPL").fill("0");
  await page.getByRole("group", { name: "Penjualan produk toko" }).getByLabel("Alasan perubahan").fill("Uji e2e DP.");
  await page.getByRole("button", { name: "Simpan cara jual" }).click();
  await expect(page.getByRole("group", { name: "Penjualan produk toko" }).getByRole("alert")).toHaveText(
    "DP tidak boleh kurang dari 50% (pengaturan sistem).",
  );
  await page.getByLabel("Besar DP (%)").fill("50");
  await page.getByRole("button", { name: "Simpan cara jual" }).click();
  await expect(page.getByText("Cara jual dan aturan bayar tersimpan.")).toBeVisible();
  await expect(page.getByText("HPL (Tanpa tambahan)")).toBeVisible();
  await expect(page.getByText("DP 50%")).toBeVisible();
});

test("navigasi kembali: daftar → detail → kembali, dan isian belum tersimpan dijaga", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/produk");
  await page.getByRole("link", { name: "P01 · Paperbag Custom" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Produk toko P01" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Produk toko" })).toBeVisible();

  await page.goForward();
  await page.getByText("Ubah isi produk").click();
  await page.getByLabel("Ringkasan").fill("Belum disimpan");
  await page.getByRole("link", { name: "Kembali ke produk toko" }).click();
  const dialog = page.getByRole("dialog", { name: "Buang perubahan?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Batal" }).click();
  await expect(page.getByLabel("Ringkasan")).toHaveValue("Belum disimpan");
  await page.getByRole("link", { name: "Kembali ke produk toko" }).click();
  await page.getByRole("dialog", { name: "Buang perubahan?" }).getByRole("button", { name: "Buang" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Produk toko" })).toBeVisible();
});
