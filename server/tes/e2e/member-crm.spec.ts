import { expect, test, type BrowserContext } from "@playwright/test";

// Panel member dan CRM (TASK-133), data contoh DEMO. Akses Owner dan Manager (keputusan T9).
// Tes yang mengubah data berjalan berurutan karena repositori contoh disimpan di memori.

type Peran = "OWNER" | "MANAGER" | "ADMIN" | "DESAINER";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

test.describe.configure({ mode: "serial" });

test("Admin dan Desainer tidak bisa membuka CRM", async ({ page, context }) => {
  for (const peran of ["ADMIN", "DESAINER"] as const) {
    await pakaiPeran(context, peran);
    await page.goto("/member-crm");
    await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
  }
});

test("ringkasan menampilkan program nonaktif dan funnel yang memisahkan angka belum diukur", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/member-crm?periode=2026-12");
  await expect(page.getByTestId("status-program")).toContainText("Program belum diatur");
  const funnel = page.getByRole("list", { name: "Funnel toko online 2026-12" });
  await expect(funnel.getByText("Belum diukur")).toBeVisible();
  await expect(funnel.getByText(/60% dari tahap sebelumnya/)).toBeVisible();
});

test("Manager hanya melihat aturan program dan tidak bisa menyetujui kampanye", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/member-crm/program");
  await expect(page.getByTestId("hanya-owner")).toBeVisible();
  await expect(page.getByText("Belum diatur").first()).toBeVisible();
  await page.goto("/member-crm/kampanye");
  await expect(page.getByRole("button", { name: "Setujui draf" })).toHaveCount(0);
  await expect(page.getByText("Menunggu persetujuan Owner.").first()).toBeVisible();
});

test("Manager menyusun draf dari saran AI; saran membawa peringatan dan tersimpan sebagai draf", async ({ page, context }) => {
  await pakaiPeran(context, "MANAGER");
  await page.goto("/member-crm/kampanye");
  await page.getByLabel("Segmen").selectOption("BERULANG");
  await expect(page.getByText(/Perkiraan penerima: 1 pelanggan/)).toBeVisible();
  await page.getByRole("button", { name: "Minta saran AI" }).click();
  await expect(page.getByTestId("peringatan-saran")).toContainText("Jangan menambah harga");
  await expect(page.getByLabel("Judul draf")).toHaveValue("Sapaan untuk pelanggan berulang");
  await page.getByRole("button", { name: "Simpan sebagai draf" }).click();
  await expect(page.getByText(/tersimpan\. Menunggu persetujuan Owner/)).toBeVisible();
  await expect(page.getByText("Sapaan untuk pelanggan berulang", { exact: true })).toBeVisible();
});

test("Owner menyetujui draf yang punya penerima; draf tanpa penerima ditolak", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/member-crm/kampanye");
  const kartu = page.getByText("Terima kasih untuk pelanggan berulang", { exact: true }).locator("xpath=ancestor::*[.//button][1]");
  await kartu.getByRole("button", { name: "Setujui draf" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, setujui" }).click();
  await expect(kartu.getByText("Disetujui, belum dikirim")).toBeVisible();

  const kartuTolak = page.getByText("Ajak lanjut setelah penawaran ditolak", { exact: true }).locator("xpath=ancestor::*[.//button][1]");
  await kartuTolak.getByRole("button", { name: "Setujui draf" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, setujui" }).click();
  await expect(kartuTolak.getByRole("alert")).toContainText("Tidak ada pelanggan di segmen ini");
});

test("segmen menyaring pelanggan dengan dasar terlihat dan profil memuat riwayat persetujuan", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/member-crm/pelanggan");
  await page.getByRole("link", { name: /Pelanggan berulang, 2 pelanggan/ }).click();
  await expect(page).toHaveURL(/segmen=BERULANG/);
  const tabel = page.getByRole("table");
  await expect(tabel.getByRole("link")).toHaveCount(2);
  await tabel.getByRole("link", { name: "Pelanggan DEMO B" }).click();
  await expect(page.getByRole("heading", { name: "Pelanggan DEMO B" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Riwayat persetujuan" }).getByText(/Teks yang ditampilkan/).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/segmen=BERULANG/);
});

test("wizard Owner: program tidak bisa diaktifkan sebelum lengkap, draf tersimpan nonaktif", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/member-crm/program");
  await page.getByLabel("Poin per kelipatan").fill("satu");
  await page.getByRole("button", { name: "Lanjut" }).click();
  await expect(page.getByText("Isi bilangan bulat 1 atau lebih, atau kosongkan.")).toBeVisible();
  await page.getByLabel("Poin per kelipatan").fill("");
  await page.getByLabel("Syarat poin terbit").fill("Setelah pesanan lunas dan diserahkan (DEMO).");
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: "Lanjut" }).click();
  await expect(page.getByRole("button", { name: "Simpan dan aktifkan" })).toBeDisabled();
  await page.getByRole("button", { name: "Simpan sebagai draf" }).click();
  await expect(page.getByText("Aturan tersimpan sebagai draf. Program tetap nonaktif.")).toBeVisible();
  await expect(page.getByText("Status: Program nonaktif")).toBeVisible();
  await expect(page.getByText(/Terakhir diubah Surya/)).toBeVisible();
});
