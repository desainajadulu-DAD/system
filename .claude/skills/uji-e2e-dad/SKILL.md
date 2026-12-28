---
name: uji-e2e-dad
description: Wajib dipakai di proyek DAD saat menulis, mengubah, atau menjalankan tes ujung ke ujung (end-to-end) web dengan Playwright di `server/tes/e2e/` — layar web manajemen, toko online, tautan status pelanggan, alur pesanan, pembayaran, verifikasi, dan navigasi kembali. Mengatur pola pencari elemen, data contoh, peran, tampilan HP, dan cara menjalankan tes.
---

# Uji Ujung ke Ujung DAD (Playwright)

Tes ujung ke ujung (end-to-end, disingkat e2e) membuktikan satu alur pengguna berjalan utuh di browser: dari membuka layar sampai hasilnya terlihat. Di DAD tes ini wajib di tahap **Testing** setiap fitur (`docs/alur-pengembangan.md`). Tes unit dan integrasi tetap memakai Vitest; skill ini hanya untuk Playwright.

## 1. Tempat dan cara menjalankan

| Hal | Nilai |
|---|---|
| Folder tes | `server/tes/e2e/*.spec.ts` |
| Konfigurasi | `server/playwright.config.ts` (port 3100, `locale: "id-ID"`, satu worker, server dev dan gateway tiruan dinyalakan otomatis) |
| Jalankan semua | `cd server && npm run tes:e2e` |
| Jalankan satu berkas | `npx playwright test tes/e2e/pembayaran.spec.ts --trace off` |
| Jalankan satu tes | `npx playwright test -g "U01" --trace off` |
| Browser cloud | Bila versi Chromium berbeda, set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` |
| Bukti gagal | Jejak (trace) disimpan otomatis saat gagal; buka dengan `npx playwright show-trace` |

Jalankan **berkas yang diubah saja** selama bekerja, lalu seluruh tes e2e sekali di akhir task (aturan hemat token 7). Tes e2e **belum dijalankan di CI** (`.github/workflows/server.yml` hanya Vitest); tulis hasil jalannya di deskripsi pull request.

## 2. Aturan wajib

1. **Satu tes = satu alur pengguna**, diberi nama kalimat Indonesia yang menyebut kode uji bila ada: `test("U01: Admin mencatat transfer, Manager memverifikasi dari antrean", …)`.
2. **Komentar pembuka berkas** menyebut task, kode fitur, dan data contoh yang dipakai, misalnya `// Layar pembayaran web (TASK-042b; F-036, BYR-03 sampai BYR-11), data contoh DEMO kontrak TASK-041.`
3. **Cari elemen seperti pengguna mencarinya.** Urutan pilihan:
   1. `getByRole(peran, { name })` — tombol, tautan, judul, dialog, wilayah (`region`), daftar, baris tabel.
   2. `getByLabel("…")` — isian formulir.
   3. `getByText("…")` — pesan, snackbar, teks keadaan kosong.
   4. `getByTestId("…")` — hanya bila tidak ada nama yang bisa dilihat (mis. sel tabel berulang).
   5. `locator("css")` — **jalan terakhir**, beri komentar alasannya.
4. **Teks di tes = teks di layar**, kata demi kata. Bila teks antarmuka berubah, tes ikut diubah di commit yang sama. Pola teks mengikuti skill `tulisan-antarmuka`.
5. **Tunggu dengan `expect`, bukan dengan jeda.** Pakai `await expect(…).toBeVisible()`, `toHaveURL`, `toHaveCount`. `page.waitForTimeout` dilarang.
6. **Persempit ke wilayah dulu** agar tombol bernama sama tidak tertukar: `page.getByRole("region", { name: "Catat pembayaran" }).getByRole("button", { name: "Simpan pembayaran" })`.
7. **Tanpa internet dan tanpa rahasia asli.** Layanan luar diganti tiruan (contoh: `tes/e2e/gateway-tiruan.mjs` untuk OpenUI). Kunci di tes selalu bernilai tiruan seperti `kunci-tiruan-bukan-rahasia`.
8. **Jangan melewati (`skip`), menonaktifkan, atau melonggarkan tes** supaya hijau. Tes gagal = cari penyebabnya.

## 3. Data contoh dan peran

- Tahap Frontend memakai **data contoh kontrak** (`NEXT_PUBLIC_SUMBER_DATA=contoh`): nomor berpenanda `DEMO` (mis. `PSN-DEMO-0003`, `DEMO-CT-0007`). Jangan memakai data pelanggan asli.
- **Ganti peran** di sumber data contoh lewat cookie `dad-peran-contoh` (`server/src/app/(kelola)/_umum/peran-contoh.ts`):

```ts
type Peran = "OWNER" | "MANAGER" | "ADMIN" | "DESAINER";

async function pakaiPeran(context: BrowserContext, peran: Peran): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}
```

- Data contoh disimpan di memori server, jadi berkas yang **mengubah data** wajib berurutan: `test.describe.configure({ mode: "serial" });`. Jangan bergantung pada jumlah awal yang tetap; hitung dulu (`const jumlahAwal = await daftar.count()`), lalu bandingkan.
- Tahap Backend (sumber data `api`): peran berasal dari sesi login sungguhan di basis data tes `dad_tes` (`.env.test`). Buat sesi asli dengan `buatSesi` dari `@/modul/akses/sesi`, lalu pasang token-nya sebagai cookie `dad_sesi` (`httpOnly`, `sameSite: "Strict"`), seperti di `tes/e2e/asisten.spec.ts`. Jangan mengarang token atau melewati pemeriksaan sesi. Alur layar `Masuk` sendiri diuji di `tes/e2e/masuk.spec.ts`.

## 4. Yang wajib diuji untuk setiap layar

| Kelompok | Isi minimal |
|---|---|
| Jalur utama | Alur sukses sampai hasilnya terlihat (snackbar, status, baris baru) |
| Validasi | Formulir kosong atau salah ditolak dengan pesan yang benar, **sebelum** dikirim |
| Hak akses | Peran tanpa izin tidak melihat tombol atau melihat pesan `Tidak ada tindakan untuk peran Anda…` |
| Aturan uang | Pencatat tidak bisa memverifikasi pembayarannya sendiri; tombol verifikasi nonaktif sampai pencocokan dicentang; nominal tampil `Rp 10.000` |
| Pembalik | Koreksi lewat tombol `Balik …`, data lama tetap ada di riwayat (tidak hilang) |
| Keadaan | Kosong, gagal, nonaktif-dengan-alasan (`docs/desain/komponen-dan-navigasi.md`) |
| Navigasi kembali | Daftar → detail → tombol kembali browser: saringan tetap; muat ulang (`page.reload()`) tetap di keadaan yang sama (contoh: `tes/e2e/navigasi-kembali.spec.ts`) |
| Tampilan HP | Layar pelanggan (toko, tautan status) diuji di ukuran HP: `test.use({ viewport: { width: 412, height: 915 } })` |

## 5. Kerangka berkas baru

```ts
import { expect, test, type BrowserContext } from "@playwright/test";

// <Nama layar> (TASK-xxx; F-xxx), data contoh DEMO kontrak TASK-yyy.
// <Satu kalimat alur yang diuji.>

async function pakaiPeran(context: BrowserContext, peran: "OWNER" | "MANAGER" | "ADMIN"): Promise<void> {
  await context.addCookies([{ name: "dad-peran-contoh", value: peran, url: "http://localhost:3100" }]);
}

test.describe.configure({ mode: "serial" }); // hanya bila tes mengubah data contoh

test("<kode uji>: <peran> <melakukan apa> dan <hasil apa>", async ({ page, context }) => {
  await pakaiPeran(context, "ADMIN");
  await page.goto("/…");
  await expect(page.getByRole("heading", { level: 1, name: /^…/ })).toBeVisible();

  const bagian = page.getByRole("region", { name: "…" });
  await bagian.getByRole("button", { name: "…" }).click();
  await expect(bagian.getByText("…")).toBeVisible(); // validasi

  await bagian.getByLabel("…").fill("…");
  await bagian.getByRole("button", { name: "…" }).click();
  await expect(page.getByText("…: … tercatat.")).toBeVisible(); // hasil
});
```

## 6. Bila tes gagal

1. Baca pesan kegagalan dan jejaknya dulu; jangan langsung mengubah tes.
2. Pastikan apakah **kode** yang salah atau **tes** yang usang. Tes hanya diubah bila perilaku yang diharapkan memang berubah dan sudah disetujui.
3. Tes yang kadang lulus kadang gagal (flaky) biasanya karena menunggu dengan jeda, pencari yang terlalu longgar, atau data bersama yang diubah tes lain. Perbaiki penyebabnya, jangan menambah `retries`.

## 7. Daftar periksa sebelum commit

- [ ] Nama tes dan komentar berbahasa Indonesia, menyebut task dan kode fitur.
- [ ] Pencari elemen memakai peran/label/teks; tidak ada `waitForTimeout`.
- [ ] Jalur utama, validasi, hak akses, keadaan, dan navigasi kembali tercakup.
- [ ] Tidak ada data asli, kunci asli, atau panggilan internet.
- [ ] Berkas yang diubah lulus; seluruh tes e2e lulus sekali di akhir task, hasilnya ditulis di pull request.
