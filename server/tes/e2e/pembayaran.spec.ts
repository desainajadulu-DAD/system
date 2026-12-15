import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Layar pembayaran web (TASK-042b; F-036, BYR-03 sampai BYR-11), data contoh DEMO kontrak TASK-041.
// Alur U01 bagian pembayaran: Admin mencatat, orang lain (Manager) memverifikasi, pencatat tidak bisa
// memverifikasi pembayarannya sendiri, lalu refund diajukan dan transfernya dicatat.
// Repositori contoh disimpan di memori server, jadi tes yang mengubah data berjalan berurutan.

type Peran = "OWNER" | "MANAGER" | "ADMIN" | "DESAINER";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

/** Foto PNG 1×1 piksel sebagai bukti contoh. */
const FOTO_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function centangPencocokan(page: Page): Promise<void> {
  const cocok = page.getByRole("group", { name: "Cocokkan dulu" });
  for (const kotak of await cocok.getByRole("checkbox").all()) await kotak.check();
  await page.getByRole("group", { name: "Sumber pencocokan" }).getByRole("radio", { name: "Mutasi rekening" }).check();
}

test.describe.configure({ mode: "serial" });

test("U01: Admin mencatat transfer, Manager memverifikasi dari antrean", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/pesanan/psn-demo-0003/pembayaran");
  await expect(page.getByRole("heading", { level: 1, name: /^Pembayaran PSN-DEMO-0003/ })).toBeVisible();
  const riwayat = page.getByRole("list", { name: "Riwayat pembayaran" }).getByRole("listitem");
  const jumlahAwal = await riwayat.count();

  // Tunai diterima di kasir, jadi tampil nonaktif dengan alasannya.
  const catat = page.getByRole("region", { name: "Catat pembayaran" });
  await expect(catat.getByRole("radio", { name: /^Tunai/ })).toBeDisabled();

  // Tanpa rekening dan foto, formulir menolak sebelum dikirim.
  await catat.getByLabel("Nominal diterima").fill("10000");
  await catat.getByRole("button", { name: "Simpan pembayaran" }).click();
  await expect(catat.getByText("Pilih rekening atau QRIS tujuan.")).toBeVisible();

  await catat.getByRole("radio", { name: /^Rekening DEMO/ }).check();
  await catat.getByLabel("Nama pengirim").fill("Pelanggan Contoh");
  await catat.getByLabel(/^Foto bukti/).setInputFiles({ name: "bukti.png", mimeType: "image/png", buffer: FOTO_PNG });
  await expect(catat.getByRole("img", { name: "Foto 1" })).toBeVisible();
  await catat.getByRole("button", { name: "Simpan pembayaran" }).click();

  await expect(page.getByText("PSN-DEMO-0003: pembayaran tercatat, menunggu verifikasi.")).toBeVisible();
  await expect(riwayat).toHaveCount(jumlahAwal + 1);
  await expect(riwayat.last()).toContainText("Menunggu verifikasi");
  await expect(riwayat.last()).toContainText("Rp 10.000");

  // Admin tidak punya tindakan verifikasi.
  await riwayat.last().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: /^Pembayaran PSN-DEMO-0003/ })).toBeVisible();
  await expect(page.getByText("Tidak ada tindakan untuk peran Anda pada pembayaran ini.")).toBeVisible();
  const alamatBayar = page.url();

  // Manager memeriksa dari antrean verifikasi, terlama lebih dulu.
  await pakaiPeran(context, "MANAGER");
  await page.goto("/pembayaran?cari=psn-demo-0003");
  const baris = page.getByRole("row").filter({ hasText: "Rp 10.000" }).last();
  await expect(baris.getByRole("link", { name: /^Periksa pembayaran/ })).toHaveText("Periksa");
  await page.goto(alamatBayar);

  const verifikasi = page.getByRole("button", { name: "Verifikasi", exact: true });
  await expect(verifikasi).toBeDisabled();
  await centangPencocokan(page);
  await expect(verifikasi).toBeEnabled();
  await verifikasi.click();
  const dialog = page.getByRole("dialog", { name: "Verifikasi pembayaran?" });
  await expect(dialog).toContainText("mutasi rekening");
  await dialog.getByRole("button", { name: "Ya, verifikasi" }).click();

  await expect(page.getByText("PSN-DEMO-0003: Pembayaran terverifikasi.")).toBeVisible();
  const keputusan = page.getByRole("region", { name: "Keputusan verifikasi" });
  await expect(keputusan).toContainText("Terverifikasi");
  await expect(keputusan).toContainText("Mutasi rekening");
  await expect(page.getByRole("button", { name: "Balik pembayaran" })).toBeEnabled();
});

test("pencatat tidak bisa memverifikasi pembayarannya sendiri, dan yang dicatat Manager menunggu Owner", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/pembayaran/byr-demo-0006-1");
  await expect(page.getByTestId("alasan-tidak-boleh")).toHaveText("Anda yang mencatat pembayaran ini. Verifikasi harus dilakukan orang lain.");
  await expect(page.getByRole("button", { name: "Verifikasi", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Tolak", exact: true })).toBeDisabled();

  // Owner boleh memutuskan pembayaran yang dicatat Manager; tolak wajib beralasan.
  await pakaiPeran(context, "OWNER");
  await page.reload();
  await expect(page.getByTestId("alasan-tidak-boleh")).toHaveCount(0);
  await page.getByRole("button", { name: "Tolak", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Tolak?" });
  await dialog.getByRole("button", { name: "Tolak" }).click();
  await expect(dialog.getByText("Isi alasan terlebih dahulu")).toBeVisible();
  await dialog.getByLabel("Alasan").fill("Dana tidak ada di mutasi rekening.");
  await dialog.getByRole("button", { name: "Tolak" }).click();
  await expect(page.getByText("PSN-DEMO-0006: Pembayaran ditolak.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Keputusan verifikasi" })).toContainText("Dana tidak ada di mutasi rekening.");
});

test("saringan ada di URL: tombol kembali dan muat ulang memulihkannya", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/pembayaran");
  await expect(page.getByRole("heading", { level: 1, name: "Pembayaran" })).toBeVisible();
  await expect(page.getByText("Foto bukti hanya pendukung.", { exact: false })).toBeVisible();
  // Lewat peran `search`: saat halaman dialirkan ulang, isi baru sempat ada di DOM tersembunyi bersama yang lama.
  const saringan = page.getByRole("search", { name: "Saring pembayaran" });

  await saringan.getByLabel("Status").selectOption("TERVERIFIKASI");
  await expect(page).toHaveURL(/\/pembayaran\?status=TERVERIFIKASI$/);
  await expect(page.getByRole("table")).toContainText("Terverifikasi");

  await saringan.getByLabel("Cari").fill("PSN-DEMO-0003");
  await page.getByRole("button", { name: "Terapkan" }).click();
  await expect(page).toHaveURL(/status=TERVERIFIKASI&cari=PSN-DEMO-0003$/);
  await page.reload();
  await expect(saringan.getByLabel("Cari")).toHaveValue("PSN-DEMO-0003");

  await page.goBack();
  await expect(page).toHaveURL(/\/pembayaran\?status=TERVERIFIKASI$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pembayaran$/);
  await expect(saringan.getByLabel("Status")).toHaveValue("MENUNGGU_VERIFIKASI");
});

test("refund: Admin mengajukan, Manager mencatat transfer refund yang sudah disetujui", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/pesanan/psn-demo-0003/pembayaran");
  const ajukan = page.getByRole("region", { name: "Ajukan refund" });
  await ajukan.getByLabel("Nominal refund").fill("1000");
  await ajukan.getByLabel("Alasan refund").fill("abc");
  await ajukan.getByRole("button", { name: "Kirim pengajuan" }).click();
  await expect(ajukan.getByText("Tulis alasan minimal 5 huruf.")).toBeVisible();
  await ajukan.getByLabel("Alasan refund").fill("Satu lembar cacat cetak (DEMO).");
  await ajukan.getByRole("button", { name: "Kirim pengajuan" }).click();
  await expect(page.getByText("PSN-DEMO-0003: refund diajukan, menunggu persetujuan.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Daftar refund" })).toContainText("Menunggu persetujuan Owner");

  // Admin tidak mencatat transfer refund.
  await page.goto("/pembayaran/refund/rfd-demo-0003-1");
  await expect(page.getByText("Transfer refund dicatat oleh Owner atau Manager.")).toBeVisible();

  await pakaiPeran(context, "MANAGER");
  await page.reload();
  await expect(page.getByRole("list", { name: "Tahapan refund" }).getByRole("listitem").nth(2)).toHaveAttribute("aria-current", "step");
  const form = page.getByRole("region", { name: "Catat transfer refund" });
  await form.getByRole("button", { name: "Simpan transfer refund" }).click();
  await expect(form.getByText("Tambahkan minimal 1 foto bukti.")).toBeVisible();
  await form.getByLabel(/^Foto bukti transfer/).setInputFiles({ name: "transfer.png", mimeType: "image/png", buffer: FOTO_PNG });
  await form.getByRole("button", { name: "Simpan transfer refund" }).click();
  await expect(page.getByText("Transfer refund tercatat.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Transfer refund", exact: true })).toContainText("Foto 1");
  await expect(page.getByText("Sudah ditransfer").first()).toBeVisible();
});

test("peran tanpa modul pembayaran tidak membuka layar pembayaran pesanan", async ({ page, context }) => {
  await pakaiPeran(context, "DESAINER");
  await page.goto("/pesanan/psn-demo-0003/pembayaran");
  await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
});
