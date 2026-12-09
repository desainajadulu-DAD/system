import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

// Layar master produk dan harga TASK-023 (MST-02, MST-03, MST-05, MST-09; keputusan N34).
// Data contoh hidup di memori server dev dan bertahan antar tes, jadi setiap tes mengembalikan keadaan
// (usulan diputuskan, produk uji dihapus, centang dikembalikan) dan tidak bergantung pada angka harga tetap.

const PERAN = ["OWNER", "MANAGER", "ADMIN", "DESAINER", "PERIKLANAN", "KEPALA_PRODUKSI", "PRODUKSI"] as const;
type Peran = (typeof PERAN)[number];
const BOLEH_KATALOG: readonly Peran[] = ["OWNER", "MANAGER", "ADMIN", "PERIKLANAN"];

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

const rupiah = (n: number): string => `Rp ${n.toLocaleString("id-ID")}`;
const angka = (teks: string): number => Number(teks.replace(/\D/g, ""));

/** Buka lembar harga satu varian, naikkan harga rentang pertama Rp1.000, lalu kirim. Mengembalikan harga baru. */
async function kirimHargaBaru(page: Page, baris: Locator, namaVarian: string, labelHarga: string, tombol: string): Promise<number> {
  await baris.getByRole("link", { name: new RegExp(`^(Ubah|Usulkan) harga ${namaVarian}$`) }).click();
  const lembar = page.getByRole("dialog", { name: `Harga ${namaVarian}` });
  await expect(lembar).toBeVisible();
  const kolom = lembar.getByLabel(labelHarga).first();
  const baru = angka(await kolom.inputValue()) + 1000;
  await kolom.fill(String(baru));
  await lembar.getByLabel("Alasan perubahan").fill("Harga bahan naik (uji e2e)");
  await lembar.getByRole("button", { name: tombol }).click();
  await expect(lembar).toBeHidden();
  return baru;
}

test.describe("hak akses katalog", () => {
  for (const peran of PERAN) {
    const boleh = BOLEH_KATALOG.includes(peran);
    test(`/katalog ${boleh ? "terbuka" : "tertutup"} untuk ${peran}`, async ({ page, context }) => {
      await pakaiPeran(context, peran);
      await page.goto("/katalog");
      if (boleh) {
        await expect(page.getByRole("heading", { level: 1, name: "Katalog dan harga" })).toBeVisible();
        await expect(page.getByTestId("tautan-produk").first()).toBeVisible();
      } else {
        await expect(page.getByRole("heading", { name: "Tidak punya akses" })).toBeVisible();
        await expect(page.getByTestId("tautan-produk")).toHaveCount(0);
      }
    });
  }

  test("Manager hanya mengusulkan harga: tanpa tombol ubah produk, varian, atau status", async ({ page, context }) => {
    await pakaiPeran(context, "MANAGER");
    await page.goto("/katalog");
    await expect(page.getByRole("link", { name: "Tambah produk" })).toHaveCount(0);
    await page.goto("/katalog/P04");
    await expect(page.getByRole("link", { name: "Ubah data produk" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Tambah varian" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Status produk" })).toHaveCount(0);
    await expect(page.getByTestId("checklist-KATEGORI").getByRole("checkbox")).toBeDisabled();
    await expect(page.getByTestId("varian-var-p04-dtf").getByRole("link", { name: "Usulkan harga DTF" })).toHaveText("Usulkan harga");
    await page.goto("/katalog/baru");
    await expect(page.getByRole("heading", { name: "Hanya Owner yang mengubah data produk" })).toBeVisible();
    await expect(page.getByRole("form", { name: "Produk baru" })).toHaveCount(0);
  });

  test("Periklanan hanya melihat: tanpa usulan harga dan tanpa riwayat harga", async ({ page, context }) => {
    await pakaiPeran(context, "PERIKLANAN");
    await page.goto("/katalog/P04");
    await expect(page.getByTestId("harga-berlaku").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /^(Ubah|Usulkan) harga/ })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Usulan harga" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Riwayat harga" })).toHaveCount(0);
    await page.goto("/katalog/P04/riwayat-harga");
    await expect(page.getByRole("heading", { name: "Riwayat harga tidak terbuka untuk peran ini" })).toBeVisible();
    await expect(page.getByTestId("baris-riwayat-harga")).toHaveCount(0);
  });

  test("kode produk yang tidak ada memberi layar tidak ditemukan", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog/P77");
    await expect(page.getByRole("heading", { name: "Produk tidak ditemukan" })).toBeVisible();
  });
});

test.describe("MST-05: harga baru berlaku hanya setelah Owner menyetujui", () => {
  test("usulan Manager menunggu, harga lama tetap; setelah Owner menyetujui harga baru berlaku", async ({ page, context }) => {
    await pakaiPeran(context, "MANAGER");
    await page.goto("/katalog/P04");
    const baris = page.getByTestId("varian-var-p04-dtf");
    const hargaLama = (await baris.getByTestId("harga-berlaku").textContent()) ?? "";

    const baru = await kirimHargaBaru(page, baris, "DTF", "Harga per PCS", "Kirim usulan harga");
    await expect(page.getByRole("status").getByText(/Usulan harga dikirim sebagai APV-\d+\. Harga lama tetap berlaku/)).toBeVisible();
    await expect(baris.getByTestId("harga-berlaku")).toHaveText(hargaLama);
    const usulan = baris.getByTestId("usulan-harga");
    await expect(usulan).toContainText("Menunggu persetujuan Owner");
    await expect(usulan).toContainText(rupiah(baru));
    // Selama usulan menunggu, varian ini tidak bisa diusulkan lagi.
    await expect(baris.getByRole("link", { name: "Usulkan harga DTF" })).toHaveCount(0);

    const tautan = usulan.getByRole("link", { name: /^APV-\d+$/ });
    const nomor = (await tautan.textContent()) ?? "";
    const alamat = (await tautan.getAttribute("href")) ?? "";

    // Periklanan hanya melihat harga yang berlaku, tanpa kolom usulan (keputusan N34d).
    await pakaiPeran(context, "PERIKLANAN");
    await page.goto("/katalog/P04");
    await expect(baris.getByTestId("harga-berlaku")).toHaveText(hargaLama);
    await expect(page.getByRole("columnheader", { name: "Usulan harga" })).toHaveCount(0);
    await expect(page.getByText(nomor)).toHaveCount(0);

    // Owner melihat usulan yang sama dan harga lama masih berlaku sebelum memutuskan.
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog/P04");
    await expect(baris.getByTestId("harga-berlaku")).toHaveText(hargaLama);
    await page.goto(alamat);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(nomor);
    await page.getByRole("button", { name: "Setujui" }).click();
    await page.getByRole("dialog", { name: `Setujui ${nomor}?` }).getByRole("button", { name: "Setujui" }).click();
    await expect(page.getByRole("dialog", { name: `Setujui ${nomor}?` })).toBeHidden();

    await page.goto("/katalog/P04");
    await expect(baris.getByTestId("harga-berlaku")).toContainText(rupiah(baru));
    await expect(baris.getByTestId("usulan-harga")).toHaveCount(0);

    await page.getByRole("link", { name: "Riwayat harga" }).click();
    const teratas = page.getByTestId("baris-riwayat-harga").first();
    await expect(teratas).toContainText(nomor);
    await expect(teratas).toContainText("Berlaku");
    await expect(teratas).toContainText(rupiah(baru));
  });

  test("usulan yang ditolak Owner tidak mengubah harga dan alasannya tercatat", async ({ page, context }) => {
    await pakaiPeran(context, "MANAGER");
    await page.goto("/katalog/P07");
    const baris = page.getByTestId("varian-var-p07-ncr");
    const hargaLama = (await baris.getByTestId("harga-berlaku").textContent()) ?? "";
    await kirimHargaBaru(page, baris, "Nota NCR", "Harga per BLOK", "Kirim usulan harga");
    const tautan = baris.getByTestId("usulan-harga").getByRole("link", { name: /^APV-\d+$/ });
    const nomor = (await tautan.textContent()) ?? "";
    const alamat = (await tautan.getAttribute("href")) ?? "";

    await pakaiPeran(context, "OWNER");
    await page.goto(alamat);
    await page.getByRole("button", { name: "Tolak" }).click();
    const dialog = page.getByRole("dialog", { name: `Tolak ${nomor}?` });
    await dialog.getByLabel("Alasan").fill("Harga pesaing masih lebih rendah");
    await dialog.getByRole("button", { name: "Tolak" }).click();
    await expect(dialog).toBeHidden();

    await page.goto("/katalog/P07");
    await expect(baris.getByTestId("harga-berlaku")).toHaveText(hargaLama);
    await expect(baris.getByTestId("usulan-harga")).toHaveCount(0);
    await expect(baris.getByRole("link", { name: "Ubah harga Nota NCR" })).toBeVisible();

    await page.goto("/katalog/P07/riwayat-harga");
    const teratas = page.getByTestId("baris-riwayat-harga").first();
    await expect(teratas).toContainText(nomor);
    await expect(teratas).toContainText("Ditolak");
    await expect(teratas).toContainText("Harga pesaing masih lebih rendah");
  });

  test("perubahan harga oleh Owner langsung berlaku tanpa antrean", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog/P12");
    const baris = page.getByTestId("varian-var-p12-standar");
    // Harga P12 dihitung per m² (data contoh N31).
    const baru = await kirimHargaBaru(page, baris, "Ukuran custom", "Harga per m²", "Simpan harga");
    await expect(baris.getByTestId("harga-berlaku")).toContainText(rupiah(baru));
    await expect(baris.getByTestId("usulan-harga")).toHaveCount(0);
    await page.goto("/katalog/P12/riwayat-harga");
    const teratas = page.getByTestId("baris-riwayat-harga").first();
    await expect(teratas).toContainText("Diubah langsung oleh Owner, tanpa antrean.");
    await expect(teratas).toContainText(rupiah(baru));
  });
});

test.describe("produk dan checklist (Owner)", () => {
  test("membuat produk draf lalu menghapusnya selama belum dipakai transaksi", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    const kode = `P99-E2E${Date.now().toString(36).toUpperCase()}`;
    await page.goto("/katalog");
    await page.getByRole("link", { name: "Tambah produk" }).click();
    const form = page.getByRole("form", { name: "Produk baru" });
    await form.getByLabel("Kode produk").fill(kode);
    await form.getByLabel("Nama produk").fill("Produk uji e2e");
    await form.getByLabel("Kategori", { exact: true }).fill("Uji");
    await form.getByLabel("Satuan jual").selectOption("PCS");
    await form.getByLabel("Nama varian").fill("Standar");
    await form.getByRole("button", { name: "Buat produk" }).click();

    await expect(page).toHaveURL(new RegExp(`/katalog/${kode}$`));
    await expect(page.getByRole("heading", { level: 1, name: `${kode} · Produk uji e2e` })).toBeVisible();
    await expect(page.getByRole("button", { name: "Aktifkan" })).toHaveCount(0);

    await page.getByRole("button", { name: "Hapus produk" }).click();
    const dialog = page.getByRole("dialog", { name: `Hapus ${kode} Produk uji e2e?` });
    await dialog.getByLabel("Alasan").fill("Data uji");
    await dialog.getByRole("button", { name: "Hapus" }).click();
    await expect(page).toHaveURL(/\/katalog$/);
    await expect(page.getByTestId("tautan-produk").filter({ hasText: kode })).toHaveCount(0);
  });

  test("butir checklist manual tersimpan saat dicentang; butir otomatis tidak bisa dicentang", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog/P01");
    const ringkasan = page.getByTestId("ringkasan-checklist");
    const awal = angka(((await ringkasan.textContent()) ?? "").split(" dari ")[0]);
    const kotak = page.getByTestId("checklist-KATEGORI").getByRole("checkbox");
    const tercentang = await kotak.isChecked();

    await kotak.click();
    await expect(ringkasan).toContainText(`${String(tercentang ? awal - 1 : awal + 1)} dari 13`);
    await page.reload();
    await expect(kotak).toBeChecked({ checked: !tercentang });

    // Seluruh baris adalah area klik: klik di tepi baris (bantalan), bukan di kotak atau teks label.
    await page.getByTestId("checklist-KATEGORI").locator("label").click({ position: { x: 4, y: 4 } });
    await expect(ringkasan).toContainText(`${String(awal)} dari 13`);
    await expect(page.getByTestId("checklist-KODE_UNIK").getByRole("checkbox")).toBeDisabled();
  });
});

test.describe("navigasi kembali katalog", () => {
  test("daftar tersaring → detail → kembali: saringan tetap", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog?status=AKTIF");
    await page.getByTestId("tautan-produk").first().click();
    await expect(page).toHaveURL(/\/katalog\/P\d{2}$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/katalog\?status=AKTIF$/);
    await expect(page.getByTestId("tautan-produk")).toHaveCount(4);
  });

  test("lembar harga: tombol kembali hanya menutup lembar", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog/P04");
    await page.getByRole("link", { name: "Ubah harga DTF" }).click();
    const lembar = page.getByRole("dialog", { name: "Harga DTF" });
    await expect(lembar).toBeVisible();
    await expect(page).toHaveURL(/\/katalog\/P04\?harga=var-p04-dtf$/);
    await page.goBack();
    await expect(lembar).toBeHidden();
    await expect(page).toHaveURL(/\/katalog\/P04$/);
    await expect(page.getByRole("heading", { level: 1, name: "P04 · Kaos & Hoodie" })).toBeVisible();
  });

  test("lembar harga yang sudah diisi: kembali menanyakan Buang perubahan?", async ({ page, context }) => {
    await pakaiPeran(context, "MANAGER");
    await page.goto("/katalog/P04");
    await page.getByRole("link", { name: "Usulkan harga DTF" }).click();
    const lembar = page.getByRole("dialog", { name: "Harga DTF" });
    await lembar.getByLabel("Alasan perubahan").fill("Belum yakin");

    await page.goBack();
    const tanya = page.getByRole("dialog", { name: "Buang perubahan?" });
    await expect(tanya).toBeVisible();
    await tanya.getByRole("button", { name: "Batal" }).click();
    await expect(tanya).toBeHidden();
    await expect(lembar.getByLabel("Alasan perubahan")).toHaveValue("Belum yakin");

    await page.goBack();
    await tanya.getByRole("button", { name: "Buang" }).click();
    await expect(lembar).toBeHidden();
    await expect(page).toHaveURL(/\/katalog\/P04$/);
    await expect(page.getByTestId("varian-var-p04-dtf").getByTestId("usulan-harga")).toHaveCount(0);
  });

  test("lembar harga yang sudah diisi: tombol Tutup kedua setelah Batal tetap menanyakan Buang perubahan?", async ({ page, context }) => {
    await pakaiPeran(context, "MANAGER");
    await page.goto("/katalog/P04");
    await page.getByRole("link", { name: "Usulkan harga DTF" }).click();
    const lembar = page.getByRole("dialog", { name: "Harga DTF" });
    await lembar.getByLabel("Alasan perubahan").fill("Belum yakin");
    const tanya = page.getByRole("dialog", { name: "Buang perubahan?" });

    await lembar.getByRole("button", { name: "Tutup" }).click();
    await expect(tanya).toBeVisible();
    await tanya.getByRole("button", { name: "Batal" }).click();
    await expect(lembar.getByLabel("Alasan perubahan")).toHaveValue("Belum yakin");

    await lembar.getByRole("button", { name: "Tutup" }).click();
    await expect(tanya).toBeVisible();
    await tanya.getByRole("button", { name: "Buang" }).click();
    await expect(lembar).toBeHidden();
    await expect(page).toHaveURL(/\/katalog\/P04$/);
    // Kembali sesudahnya tidak membuka lembar kosong lagi.
    await page.goBack();
    await expect(lembar).toBeHidden();
  });

  test("formulir produk baru yang sudah diisi: kembali menanyakan Buang perubahan?", async ({ page, context }) => {
    await pakaiPeran(context, "OWNER");
    await page.goto("/katalog");
    await page.getByRole("link", { name: "Tambah produk" }).click();
    await page.getByRole("form", { name: "Produk baru" }).getByLabel("Nama produk").fill("Belum jadi");

    await page.goBack();
    const tanya = page.getByRole("dialog", { name: "Buang perubahan?" });
    await expect(tanya).toBeVisible();
    await tanya.getByRole("button", { name: "Buang" }).click();
    await expect(page).toHaveURL(/\/katalog$/);
  });
});
