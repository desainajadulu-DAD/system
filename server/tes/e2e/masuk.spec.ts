import { expect, test } from "@playwright/test";

// Halaman masuk web manajemen (TASK-143), data contoh DEMO dari kontrak `akses`.
// Tes berurutan karena penguncian akun DEMO disimpan di memori server.

test.describe.configure({ mode: "serial" });

const kolomNomor = "Nomor HP";
const kolomSandi = "Kata sandi";

test("Admin masuk langsung dan diarahkan ke tujuan yang sah", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/masuk?lanjut=/katalog");
  await expect(page.getByRole("heading", { level: 1, name: "Selamat Datang Kembali." })).toBeVisible();
  await page.getByLabel(kolomNomor, { exact: true }).fill("081200000003");
  await page.getByLabel(kolomSandi, { exact: true }).fill("contoh-sandi-admin");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/katalog$/);
  const cookie = (await context.cookies()).find((c) => c.name === "dad-peran-contoh");
  expect(cookie?.value).toBe("ADMIN");
  expect(cookie?.httpOnly).toBe(true);
});

test("nomor HP hanya diingat atas pilihan pengguna dan bisa dihapus", async ({ page }) => {
  await page.goto("/masuk");
  const nomor = page.getByLabel(kolomNomor, { exact: true });
  const sandi = page.getByLabel(kolomSandi, { exact: true });
  const ingat = page.getByLabel("Ingat nomor HP");
  await expect(ingat).not.toBeChecked();
  await nomor.fill("081200000003");
  await sandi.fill("contoh-sandi-admin");
  await ingat.check();
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/beranda$/);

  await page.goto("/masuk");
  await expect(nomor).toHaveValue("081200000003");
  await expect(sandi).toHaveValue("");
  await expect(ingat).toBeChecked();
  await ingat.uncheck();
  await page.reload();
  await expect(nomor).toHaveValue("");
  await expect(ingat).not.toBeChecked();
});

test("tujuan ke situs lain diabaikan", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/masuk?lanjut=//contoh-jahat.test");
  await page.getByLabel(kolomNomor, { exact: true }).fill("081200000003");
  await page.getByLabel(kolomSandi, { exact: true }).fill("contoh-sandi-admin");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/beranda$/);
});

test("validasi di browser dan pesan kredensial salah yang tidak membedakan nomor", async ({ page }) => {
  await page.goto("/masuk");
  await page.getByLabel(kolomNomor, { exact: true }).fill("12345");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByText("Nomor HP harus diawali 08, 628, atau +628.")).toBeVisible();
  await page.getByLabel(kolomNomor, { exact: true }).fill("081299999999");
  await page.getByLabel(kolomSandi, { exact: true }).fill("apa-saja");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nomor HP atau kata sandi salah." })).toBeVisible();
  await expect(page.getByLabel(kolomSandi, { exact: true })).toHaveValue("");
});

test("Owner: kode salah ditolak, kode benar memberi sesi", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/masuk");
  await page.getByLabel(kolomNomor, { exact: true }).fill("081200000001");
  await page.getByLabel(kolomSandi, { exact: true }).fill("contoh-sandi-owner");
  await page.getByRole("button", { name: "Masuk" }).click();
  const form = page.getByRole("form", { name: "Verifikasi dua langkah" });
  await expect(form).toBeVisible();
  await form.getByLabel("Kode verifikasi").fill("12");
  await form.getByRole("button", { name: "Verifikasi" }).click();
  await expect(form.getByText("Kode verifikasi harus 6 angka atau kode cadangan XXXX-XXXX.")).toBeVisible();
  await form.getByLabel("Kode verifikasi").fill("111111");
  await form.getByRole("button", { name: "Verifikasi" }).click();
  await expect(form.getByText("Kode verifikasi salah.", { exact: false })).toBeVisible();
  await form.getByLabel("Kode verifikasi").fill("246810");
  await form.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/beranda$/);
  expect((await context.cookies()).find((c) => c.name === "dad-peran-contoh")?.value).toBe("OWNER");
});

test("Manager mendaftarkan autentikator lalu masuk", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/masuk");
  await page.getByLabel(kolomNomor, { exact: true }).fill("081200000002");
  await page.getByLabel(kolomSandi, { exact: true }).fill("contoh-sandi-manager");
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.getByLabel("Kode verifikasi").fill("246810");
  await page.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page.getByText("Aplikasi autentikator belum didaftarkan.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Daftarkan aplikasi autentikator" }).click();
  const form = page.getByRole("form", { name: "Daftarkan aplikasi autentikator" });
  await expect(form.getByLabel("Kunci penyiapan")).toHaveText("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ");
  await expect(form.getByRole("listitem").filter({ hasText: /^CONT-/ })).toHaveCount(10);
  await expect(form.getByRole("button", { name: "Aktifkan dan masuk" })).toBeDisabled();
  await form.getByLabel("Saya sudah menyimpan kode cadangan").check();
  await form.getByLabel("Kode dari aplikasi autentikator").fill("246810");
  await form.getByRole("button", { name: "Aktifkan dan masuk" }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/beranda$/);
  expect((await context.cookies()).find((c) => c.name === "dad-peran-contoh")?.value).toBe("MANAGER");
});

test("lima kali kata sandi salah mengunci akun", async ({ page }) => {
  await page.goto("/masuk");
  for (let i = 0; i < 5; i += 1) {
    await page.getByLabel(kolomNomor, { exact: true }).fill("081200000003");
    await page.getByLabel(kolomSandi, { exact: true }).fill("salah");
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /salah|terkunci/ })).toBeVisible();
  }
  await expect(page.getByRole("alert").filter({ hasText: "Akun terkunci 15 menit" })).toBeVisible();
});

test("tombol keluar di header mengakhiri sesi dan membuka halaman masuk", async ({ page, context }) => {
  await context.clearCookies();
  await context.addCookies([{ name: "dad-peran-contoh", value: "MANAGER", url: "http://localhost:3100" }]);
  await page.goto("/beranda");
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/masuk$/);
  await expect(page.getByRole("heading", { level: 1, name: "Selamat Datang Kembali." })).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === "dad-peran-contoh")).toBeUndefined();
});
