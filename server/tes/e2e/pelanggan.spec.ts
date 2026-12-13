import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Layar pelanggan web (TASK-025a). Data contoh dari kontrak pelanggan; peran lewat cookie
// peran contoh sampai login ada. Owner dan Admin mengelola pelanggan; Manager hanya melihat (N33).

async function pakaiPeran(context: BrowserContext, peran: string): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

/** Nomor unik per tes agar data yang dibuat tidak bertabrakan antartes. */
function nomorUnik(): string {
  return `0819${String(Date.now()).slice(-8)}`;
}

async function isiFormDasar(page: Page, nama: string, nomor: string): Promise<void> {
  await page.getByLabel("Nama", { exact: true }).fill(nama);
  await page.getByLabel("Nomor WhatsApp").fill(nomor);
  await page.getByLabel("Nomor WhatsApp").blur();
  await page.getByLabel("Jenis pelanggan").selectOption({ label: "UMKM" });
  await page.getByLabel("Sumber pelanggan").selectOption({ label: "Google Maps" });
}

test("daftar pelanggan: tabel, pencarian di alamat, dan keadaan kosong", async ({ page }) => {
  await page.goto("/pelanggan");
  await expect(page.getByRole("heading", { level: 1, name: "Pelanggan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sari Wulandari" })).toBeVisible();

  await page.getByLabel("Cari", { exact: true }).fill("kedai kopi");
  await page.getByLabel("Cari", { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/pelanggan\?cari=kedai\+kopi/);
  await expect(page.getByRole("link", { name: "Sari Wulandari" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Budi Santoso" })).toHaveCount(0);

  await page.getByLabel("Cari", { exact: true }).fill("tidak-ada-yang-cocok");
  await page.getByLabel("Cari", { exact: true }).press("Enter");
  await expect(page.getByText(/Tidak ada pelanggan yang cocok/)).toBeVisible();
  await page.getByRole("link", { name: "Hapus pencarian" }).click();
  await expect(page).toHaveURL(/\/pelanggan$/);

  await page.goBack();
  await expect(page).toHaveURL(/cari=tidak-ada-yang-cocok/);
  await expect(page.getByLabel("Cari", { exact: true })).toHaveValue("tidak-ada-yang-cocok");
});

test("detail pelanggan: alamat bertitik, tautan pendek, riwayat, dan kembali ke daftar", async ({ page }) => {
  await page.goto("/pelanggan");
  await page.getByRole("link", { name: "Sari Wulandari" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sari Wulandari" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Buka di Google Maps/ }).first()).toHaveAttribute(
    "href",
    /google\.com\/maps\/search\/\?api=1&query=3\.32851%2C99\.162513/,
  );
  await expect(page.getByText("Pesanan DEMO-PSN-0031", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/pelanggan$/);
});

test("pelanggan tidak ditemukan", async ({ page }) => {
  await page.goto("/pelanggan/plg-tidak-ada");
  await expect(page.getByRole("heading", { name: "Pelanggan tidak ditemukan" })).toBeVisible();
});

test("tambah pelanggan: titik Maps terbaca, tersimpan, lalu tampil di detail", async ({ page }) => {
  const nomor = nomorUnik();
  await page.goto("/pelanggan/baru");
  await isiFormDasar(page, "Uji Tambah", nomor);
  await page.getByRole("button", { name: "Tambah alamat" }).click();
  await page.getByLabel("Alamat", { exact: true }).fill("Jl. Contoh No. 1");
  await page.getByLabel("Tautan Google Maps").fill("https://www.google.com/maps/@3.327,99.161,17z");
  await expect(page.getByText("Titik terbaca: 3.327, 99.161")).toBeVisible();
  await page.getByLabel("Setuju menerima promosi lewat WhatsApp").check();

  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page).toHaveURL(/\/pelanggan\/plg-/);
  await expect(page.getByRole("heading", { level: 1, name: "Uji Tambah" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Buka di Google Maps/ })).toBeVisible();
});

test("tambah pelanggan: tautan bukan Google Maps ditolak di kolomnya", async ({ page }) => {
  await page.goto("/pelanggan/baru");
  await isiFormDasar(page, "Uji Tautan", nomorUnik());
  await page.getByRole("button", { name: "Tambah alamat" }).click();
  await page.getByLabel("Alamat", { exact: true }).fill("Jl. Contoh No. 2");
  await page.getByLabel("Tautan Google Maps").fill("https://contoh.com/peta");
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page).toHaveURL(/\/pelanggan\/baru$/);
});

test("nomor WhatsApp ganda: peringatan dengan tautan ke data lama, simpan ditahan", async ({ page }) => {
  await page.goto("/pelanggan/baru");
  await isiFormDasar(page, "Uji Ganda", "081200001001");
  const peringatan = page.getByTestId("peringatan-nomor-ganda");
  await expect(peringatan).toBeVisible();
  await expect(peringatan.getByRole("link", { name: /Buka data Sari Wulandari/ })).toBeVisible();
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page).toHaveURL(/\/pelanggan\/baru$/);
});

test("ubah pelanggan: perubahan tersimpan dan nomor sendiri tidak dianggap ganda", async ({ page }) => {
  await page.goto("/pelanggan/plg-contoh-03");
  await page.getByRole("link", { name: "Ubah data pelanggan" }).click();
  await expect(page).toHaveURL(/\/pelanggan\/plg-contoh-03\/ubah$/);
  await page.getByLabel("Nomor WhatsApp").blur();
  await expect(page.getByTestId("peringatan-nomor-ganda")).toHaveCount(0);
  await page.getByLabel("Nama usaha").fill("Usaha Hasil Uji");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(/\/pelanggan\/plg-contoh-03$/);
  await expect(page.getByText("Usaha Hasil Uji").first()).toBeVisible();
});

test("formulir kotor: Batal meminta konfirmasi sebelum keluar", async ({ page }) => {
  await page.goto("/pelanggan/baru");
  await page.getByLabel("Nama", { exact: true }).fill("Belum disimpan");
  await page.getByRole("link", { name: "Batal" }).click();
  await expect(page.getByRole("dialog", { name: "Buang perubahan?" })).toBeVisible();
});

// Keputusan N33: Manager hanya melihat pelanggan.
test("Manager hanya melihat: tanpa tombol tambah dan ubah, formulir tertutup", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/pelanggan");
  await expect(page.getByRole("link", { name: "Sari Wulandari" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tambah pelanggan" })).toHaveCount(0);
  await page.goto("/pelanggan/plg-contoh-01");
  await expect(page.getByRole("heading", { level: 1, name: "Sari Wulandari" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ubah data pelanggan" })).toHaveCount(0);
  for (const alamat of ["/pelanggan/baru", "/pelanggan/plg-contoh-01/ubah"]) {
    await page.goto(alamat);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Simpan/ })).toHaveCount(0);
  }
});

for (const peran of ["DESAINER", "PRODUKSI"]) {
  test(`peran ${peran} tidak punya akses pelanggan`, async ({ page, context }) => {
    await pakaiPeran(context, peran);
    await page.goto("/pelanggan");
    await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });
}

test("Admin boleh mengelola pelanggan", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/pelanggan");
  await expect(page.getByRole("link", { name: "Tambah pelanggan" })).toBeVisible();
  await page.goto("/pelanggan/plg-contoh-01");
  await expect(page.getByRole("link", { name: "Ubah data pelanggan" })).toBeVisible();
});
