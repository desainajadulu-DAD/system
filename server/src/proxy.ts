import { NextResponse, type NextRequest } from "next/server";
import { sumberDataDariEnv } from "@/contoh/sumber-data";
import { alamatMasuk, NAMA_COOKIE_SESI, perluSesiWeb } from "@/modul/akses/masuk-web";

/**
 * Penjaga web manajemen (TASK-143). Pada sumber data `api`, halaman web manajemen tanpa cookie sesi langsung
 * dialihkan ke halaman masuk sambil membawa alamat asal. Ini hanya penyaring cepat: keabsahan sesi tetap
 * diperiksa di server (`wajibPelaku`) karena cookie bisa saja sudah kedaluwarsa atau dicabut Owner.
 * Pada data contoh (pengembangan dan tinjauan Owner) tidak ada yang dijaga.
 */
export function proxy(permintaan: NextRequest): NextResponse {
  const { pathname, search } = permintaan.nextUrl;
  if (sumberDataDariEnv() !== "api") return NextResponse.next();
  const layanan = /^\/toko\/(akun|pesanan|penawaran|bantuan|checkout|status)(?:\/|$)/.exec(pathname)?.[1];
  // Hanya dua halaman ini yang membaca pelacakan publik di server.
  if (/^\/toko\/(pesanan\/lacak|status\/[A-Za-z0-9_-]{22,64})\/?$/.test(pathname)) {
    const respons = NextResponse.next();
    respons.headers.set("Referrer-Policy", "no-referrer");
    respons.headers.set("Cache-Control", "private, no-store");
    return respons;
  }
  if (layanan) {
    return NextResponse.redirect(new URL(layanan === "checkout" ? "/toko/keranjang" : "/#kontak", permintaan.url));
  }
  if (!perluSesiWeb(pathname)) return NextResponse.next();
  if ((permintaan.cookies.get(NAMA_COOKIE_SESI)?.value ?? "") !== "") return NextResponse.next();
  return NextResponse.redirect(new URL(alamatMasuk(pathname, search), permintaan.url));
}

export const config = {
  // Lewati API, berkas Next.js, dan berkas statis sejak awal agar penjaga tidak berjalan sia-sia.
  // Nomor pesanan atau penawaran bisa mengandung titik. Tetap periksa rute toko tersebut.
  matcher: ["/toko/:path*", "/((?!api/|_next/|.*\\..*).*)"],
};
