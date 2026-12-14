/**
 * Bantuan halaman masuk web manajemen (TASK-143). Fungsi murni: dipakai layar dan aksi server.
 */

/** Nama cookie sesi web (`httpOnly`), sama dengan yang dipasang `POST /api/v1/akses/masuk`. */
export const NAMA_COOKIE_SESI = "dad_sesi";

/** Halaman tujuan bila tidak ada tujuan sah. */
export const TUJUAN_BAWAAN = "/beranda";

/**
 * Tujuan setelah masuk dari parameter `lanjut`. Hanya jalur di aplikasi ini (diawali satu `/`), bukan
 * halaman masuk itu sendiri, agar tautan masuk tidak bisa dipakai untuk mengalihkan ke situs lain.
 */
export function tujuanSetelahMasuk(lanjut: string | string[] | undefined): string {
  if (typeof lanjut !== "string") return TUJUAN_BAWAAN;
  const t = lanjut.trim();
  if (!t.startsWith("/") || t.startsWith("//") || t.includes("\\") || /[\u0000-\u001f]/.test(t)) return TUJUAN_BAWAAN;
  if (t === "/masuk" || t.startsWith("/masuk?") || t.startsWith("/masuk/") || t.startsWith("/api/")) return TUJUAN_BAWAAN;
  return t.slice(0, 500);
}

/** Jalur yang tidak butuh sesi web manajemen: halaman masuk, toko online, tautan status pesanan, dan API. */
const JALUR_PUBLIK = ["/layanan", "/masuk", "/toko", "/s", "/api", "/_next"];

/**
 * Apakah jalur ini bagian web manajemen yang wajib sesi login. API punya penjaganya sendiri (`endpoint`),
 * dan berkas statis (nama berakhiran ekstensi, misalnya `/favicon.ico`) tidak dijaga.
 */
export function perluSesiWeb(jalur: string): boolean {
  if (jalur === "/") return false;
  if (JALUR_PUBLIK.some((p) => jalur === p || jalur.startsWith(`${p}/`))) return false;
  const bagianAkhir = jalur.slice(jalur.lastIndexOf("/") + 1);
  return !bagianAkhir.includes(".");
}

/** Alamat halaman masuk yang membawa pengguna kembali ke halaman semula setelah masuk. */
export function alamatMasuk(jalur: string, kueri = ""): string {
  const asal = `${jalur}${kueri}`;
  if (asal === "/" || asal === TUJUAN_BAWAAN) return "/masuk";
  return `/masuk?lanjut=${encodeURIComponent(asal)}`;
}

/**
 * Nama perangkat untuk daftar sesi yang bisa dicabut Owner (AKS-04), dari User-Agent browser, misalnya
 * "Chrome di Windows". Tidak menyimpan User-Agent utuh.
 */
export function namaPerangkatWeb(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /SamsungBrowser\//.test(ua)
        ? "Samsung Internet"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Chrome\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Browser";
  const sistem = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return sistem === null ? `${browser} (web)` : `${browser} di ${sistem} (web)`;
}

/** Kunci penyiapan autentikator dikelompokkan per 4 huruf agar mudah diketik. */
export function kelompokkanRahasia(rahasia: string): string {
  return rahasia.replace(/(.{4})(?=.)/g, "$1 ");
}
