import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

// Hak akses layar TASK-018 (keputusan N16): Pengguna dan Pengaturan hanya Owner;
// antrean Persetujuan untuk Owner, Manager, dan Admin (Admin hanya permintaannya sendiri).
// Peran dipilih lewat cookie peran contoh sampai login ada (TASK-010 dan TASK-011).

const PERAN = ["OWNER", "MANAGER", "ADMIN", "DESAINER", "PERIKLANAN", "KEPALA_PRODUKSI", "PRODUKSI"] as const;
type Peran = (typeof PERAN)[number];

const BOLEH: Record<string, readonly Peran[]> = {
  "/pengguna": ["OWNER"],
  "/pengaturan": ["OWNER"],
  "/persetujuan": ["OWNER", "MANAGER", "ADMIN"],
};

const JUDUL: Record<string, string> = {
  "/pengguna": "Pengguna",
  "/pengaturan": "Pengaturan",
  "/persetujuan": "Persetujuan",
};

/** Penanda isi layar yang hanya muncul bila akses diberikan. */
const ISI: Record<string, (page: Page) => Locator> = {
  "/pengguna": (page) => page.getByRole("table"),
  "/pengaturan": (page) => page.getByRole("link", { name: "Riwayat perubahan" }),
  "/persetujuan": (page) => page.getByRole("table"),
};

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

for (const [alamat, boleh] of Object.entries(BOLEH)) {
  for (const peran of PERAN) {
    const diizinkan = boleh.includes(peran);
    test(`${alamat} ${diizinkan ? "terbuka" : "tertutup"} untuk ${peran}`, async ({ page, context }) => {
      await pakaiPeran(context, peran);
      await page.goto(alamat);
      await expect(page.getByRole("heading", { level: 1, name: JUDUL[alamat] })).toBeVisible();
      const ditolak = page.getByRole("heading", { name: "Tidak punya akses" });
      if (diizinkan) {
        await expect(ditolak).toHaveCount(0);
        await expect(ISI[alamat](page)).toBeVisible();
      } else {
        await expect(ditolak).toBeVisible();
        await expect(ISI[alamat](page)).toHaveCount(0);
      }
    });
  }
}

test("Admin hanya melihat permintaan persetujuan yang ia ajukan", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/persetujuan");
  const baris = page.getByRole("table").getByRole("row").filter({ has: page.getByTestId("tautan-persetujuan") });
  await expect(baris.first()).toBeVisible();
  for (const pemohon of await baris.getByRole("cell").nth(4).allTextContents()) {
    expect(pemohon).toContain("Ayura");
  }
  await expect(page.getByText("APV-0002")).toHaveCount(0);
});

test("Admin membuka permintaan orang lain lewat tautan langsung: tidak ditemukan", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/persetujuan/apv-0002");
  await expect(page.getByRole("heading", { name: "Permintaan tidak ditemukan" })).toBeVisible();
});

test("Admin tidak mendapat tombol keputusan pada permintaannya sendiri", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/persetujuan/apv-0007");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("APV-0007");
  await expect(page.getByRole("button", { name: "Tolak" })).toHaveCount(0);
});

test("pemohon tidak mendapat tombol keputusan pada permintaannya sendiri", async ({ page, context }) => {
  // APV-0005 diajukan Manager dan menunggu Owner.
  await pakaiPeran(context, "MANAGER");
  await page.goto("/persetujuan/apv-0005");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("APV-0005");
  await expect(page.getByRole("button", { name: "Tolak" })).toHaveCount(0);
  await expect(page.getByTestId("alasan-tidak-bisa-memutuskan")).toBeVisible();
});

test("Owner mendapat tombol keputusan pada permintaan yang diajukan orang lain", async ({ page, context }) => {
  await pakaiPeran(context, "OWNER");
  await page.goto("/persetujuan/apv-0005");
  await expect(page.getByRole("button", { name: "Setujui" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tolak" })).toBeVisible();
});
