import { expect, test } from "@playwright/test";
import { denganTransaksi } from "@/db/transaksi";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

// Asisten hanya untuk Owner (TASK-013): sesi Owner dibuat langsung di basis data tes lalu dipasang sebagai cookie.
test.beforeEach(async ({ context, baseURL }) => {
  const dbMigrasi = buatDbMigrasiTes();
  const db = buatDbAplikasiTes();
  try {
    await kosongkanDataAkses(dbMigrasi);
    const { id } = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
    const { token } = await denganTransaksi(db, (trx) => buatSesi(trx, id, "Browser uji"));
    await context.addCookies([{ name: "dad_sesi", value: token, url: baseURL ?? "", httpOnly: true, sameSite: "Strict" }]);
  } finally {
    await db.destroy();
    await dbMigrasi.destroy();
  }
});

// Asisten AI (keputusan N22) dengan Gateway tiruan lokal (`gateway-tiruan.mjs`): membuktikan pesan terkirim,
// jawaban mengalir, dan Renderer OpenUI menggambar kartu serta tabel. Gateway sungguhan butuh THESYS_API_KEY.
test("kirim satu pesan dan jawaban OpenUI tampil sebagai kartu dan tabel", async ({ page }) => {
  await page.goto("/asisten");
  await expect(page.getByRole("heading", { name: "Mau lihat apa hari ini?" })).toBeVisible();

  await page.getByLabel("Pesan untuk asisten").fill("Ringkas tutup kasir hari ini");
  await page.getByRole("button", { name: "Kirim" }).click();

  const jawaban = page.getByTestId("jawaban-asisten");
  await expect(jawaban.getByText("Tutup kasir hari ini")).toBeVisible();
  await expect(jawaban.getByText("Selisih kurang Rp 1.000, alasan sudah diisi.")).toBeVisible();
  await expect(jawaban.getByRole("table")).toBeVisible();
  await expect(jawaban.getByText("Rp 305.000")).toBeVisible();
  await expect(page.getByText("Ringkas tutup kasir hari ini")).toBeVisible();
  await page.screenshot({ path: "test-results/asisten-jawaban.png", fullPage: true });
});

test("tanpa sesi Owner, asisten menolak dengan 401", async ({ request }) => {
  const res = await request.post("/api/v1/asisten", { data: { pesan: [{ peran: "pengguna", isi: "halo" }] } });
  expect(res.status()).toBe(401);
});
