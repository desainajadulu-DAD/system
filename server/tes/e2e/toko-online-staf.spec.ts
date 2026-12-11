import { expect, test, type BrowserContext } from "@playwright/test";

// Panel staf toko online (TASK-132), data contoh DEMO. Peran dipilih lewat cookie peran contoh
// sampai login ada. Tes yang mengubah data berjalan berurutan karena repositori contoh disimpan di memori.

type Peran = "OWNER" | "MANAGER" | "ADMIN" | "DESAINER" | "PRODUKSI";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

test.describe.configure({ mode: "serial" });

test("peran di luar Owner, Manager, dan Admin tidak bisa membuka panel toko online", async ({ page, context }) => {
  for (const peran of ["DESAINER", "PRODUKSI"] as const) {
    await pakaiPeran(context, peran);
    await page.goto("/toko-online");
    await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
  }
});

test("Admin melihat pesanan tetapi tidak bisa memverifikasi atau membuka rekonsiliasi", async ({ page, context, request }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/toko-online");
  await expect(page.getByRole("heading", { level: 1, name: "Toko online" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Rekonsiliasi harian" })).toHaveCount(0);
  await page.getByRole("link", { name: "DEMO-TK-0101" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "DEMO-TK-0101" })).toBeVisible();
  await expect(page.getByTestId("alasan-tidak-bisa-verifikasi")).toHaveText("Verifikasi pembayaran dilakukan Manager atau Owner.");
  await expect(page.getByRole("radio")).toHaveCount(0);

  await page.goto("/toko-online/rekonsiliasi");
  await expect(page.getByRole("heading", { name: "Rekonsiliasi tidak bisa dibuka" })).toBeVisible();
  const csv = await request.get("/toko-online/rekonsiliasi/csv?tanggal=2026-12-10", {
    headers: { Cookie: "dad-peran-contoh=ADMIN" },
  });
  expect(csv.status()).toBe(403);
});

test("Manager tidak bisa memverifikasi pembayaran yang dicatatnya sendiri", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/DEMO-TK-0105");
  await expect(page.getByTestId("alasan-tidak-bisa-verifikasi")).toContainText("verifikasi harus oleh orang lain");
});

test("referensi berisi PIN ditolak dan tidak tersimpan", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/DEMO-TK-0101");
  await page.getByRole("radio", { name: /Terverifikasi/ }).check();
  await page.getByLabel("Nominal masuk").fill("240000");
  await page.getByLabel("Referensi mutasi").fill("PIN 123456");
  await page.getByRole("button", { name: "Catat hasil verifikasi" }).click();
  await expect(page.getByText("Referensi tidak boleh memuat PIN, OTP, kata sandi, atau token.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Manager memverifikasi transfer yang cocok: lunas dan masuk antrean kasir", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/toko-online/DEMO-TK-0101");
  await page.getByRole("radio", { name: /Terverifikasi/ }).check();
  await page.getByLabel("Nominal masuk").fill("240000");
  await page.getByLabel("Referensi mutasi").fill("Mutasi rekening 11/12 baris 2 (DEMO)");
  await page.getByRole("button", { name: "Catat hasil verifikasi" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, catat" }).click();
  await expect(page.getByText(/Masuk antrean kasir DAD/).first()).toBeVisible();
  await expect(page.getByText("Integrasi POS eksternal belum dikonfigurasi")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
});

test("nominal tidak cocok membuka kasus kurang bayar tanpa menambah dana", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/toko-online/DEMO-TK-0104");
  await page.getByRole("radio", { name: /Nominal Tidak Cocok/ }).check();
  await page.getByLabel("Nominal masuk").fill("50000");
  await page.getByLabel("Referensi mutasi").fill("Dasbor QRIS 11/12 (DEMO)");
  await page.getByRole("button", { name: "Catat hasil verifikasi" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, catat" }).click();
  await expect(page.getByText(/Kurang bayar · Rp\s?10\.000/)).toBeVisible();
  await expect(page.getByText(/Belum\. Masuk otomatis/)).toBeVisible();
});

test("rekonsiliasi harian menjumlahkan dana terverifikasi dan bisa diunduh sebagai CSV", async ({ page, context, request }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/toko-online/rekonsiliasi?tanggal=2026-12-10");
  await expect(page.getByRole("heading", { level: 1, name: "Rekonsiliasi harian" })).toBeVisible();
  await expect(page.getByRole("table").getByRole("link", { name: "DEMO-TK-0103" })).toBeVisible();
  const csv = await request.get("/toko-online/rekonsiliasi/csv?tanggal=2026-12-10", {
    headers: { Cookie: "dad-peran-contoh=OWNER" },
  });
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(csv.headers()["content-disposition"]).toContain("rekonsiliasi-toko-online-2026-12-10.csv");
  expect(await csv.text()).toContain("DEMO-TK-0103");
});

test("checklist produksi menahan mode DEMO dan nota tidak mengarang alamat toko", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/toko-online/checklist");
  await expect(page.getByTestId("status-produksi")).toContainText("Belum siap produksi");
  await page.goto("/toko-online/DEMO-PR-0001/nota");
  await expect(page.getByRole("heading", { level: 1, name: "Nota DEMO-PR-0001" })).toBeVisible();
  await expect(page.getByText("Belum diatur").first()).toBeVisible();
  await expect(page.getByTestId("nota-belum-lunas")).toBeVisible();
});

test("bukti dari WhatsApp dicatat Admin, tetap menunggu verifikasi, lalu diverifikasi Manager (TASK-142)", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/toko-online/DEMO-TK-0102");
  await expect(page.getByText("Pelanggan belum mengunggah bukti pembayaran.")).toBeVisible();
  await page.getByRole("button", { name: "Catat bukti dari WhatsApp" }).click();

  await page.getByRole("button", { name: "Simpan bukti" }).click();
  await expect(page.getByText("Isi nominal yang ditulis pelanggan.")).toBeVisible();
  await expect(page.getByText("Simpan foto bukti dari chat WhatsApp, lalu pilih di sini.")).toBeVisible();

  await page.getByLabel("Nominal menurut pelanggan").fill("150000");
  await page.getByLabel("Tanggal dan jam bayar").fill("2026-12-10T09:30");
  await page.getByLabel("Foto bukti dari WhatsApp").setInputFiles({
    name: "bukti-wa.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("ffd8ffe000104a464946", "hex"),
  });
  await page.getByRole("button", { name: "Simpan bukti" }).click();

  await expect(page.getByText("PB-0102-1", { exact: true })).toBeVisible();
  await expect(page.getByText(/dikirim lewat WhatsApp · dicatat/)).toBeVisible();
  await expect(page.getByText("Menunggu Verifikasi Manual").first()).toBeVisible();
  await expect(page.getByText("Belum. Masuk otomatis setelah pembayaran terverifikasi.")).toBeVisible();

  await pakaiPeran(context, "MANAGER");
  await page.reload();
  await expect(page.getByRole("radio", { name: /Terverifikasi/ })).toBeVisible();
});
