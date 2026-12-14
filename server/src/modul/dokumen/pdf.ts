import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";

/**
 * Penulis PDF berkop DAD (TASK-032; F-032). Dipakai penawaran sekarang, dan nanti invoice, kuitansi, dan slip.
 *
 * - Ukuran A4 tegak, huruf Plus Jakarta Sans (OFL) yang ditanam sebagian (subset), warna dari `docs/brand/`.
 * - Angka uang ditulis dengan **angka tabular**: setiap digit menempati lebar yang sama sehingga kolom rapi.
 *   pdf-lib tidak menjalankan fitur OpenType `tnum`, jadi lebar digit disamakan saat menggambar.
 * - Teks panjang dibungkus per kata; halaman baru dibuat otomatis, dan kop ringkas diulang di setiap halaman.
 */

const ASET = path.join(process.cwd(), "src/modul/dokumen/aset");

export const WARNA = {
  ungu: rgb(0x78 / 255, 0x4f / 255, 0xaf / 255),
  unguTua: rgb(0x58 / 255, 0x3a / 255, 0x83 / 255),
  teal: rgb(0x28 / 255, 0xaa / 255, 0xb1 / 255),
  arang: rgb(0x2d / 255, 0x31 / 255, 0x36 / 255),
  abu: rgb(0.42, 0.44, 0.47),
  garis: rgb(0.86, 0.86, 0.9),
  latar: rgb(0.96, 0.95, 0.98),
} as const;

const A4 = { lebar: 595.28, tinggi: 841.89 } as const;
export const MARGIN = 40;

export interface DataKop {
  alamat: string | null;
  whatsapp: string | null;
  tautanMaps: string | null;
  mediaSosial: string | null;
}

let asetTersimpan: Promise<{ biasa: Uint8Array; tebal: Uint8Array; logo: Uint8Array }> | null = null;

function bacaAset() {
  asetTersimpan ??= Promise.all([
    readFile(path.join(ASET, "PlusJakartaSans-Regular.ttf")),
    readFile(path.join(ASET, "PlusJakartaSans-SemiBold.ttf")),
    readFile(path.join(ASET, "logo-dad.png")),
  ]).then(([biasa, tebal, logo]) => ({ biasa, tebal, logo }));
  return asetTersimpan;
}

/** Format rupiah Indonesia tanpa desimal, misalnya `Rp1.250.000`. */
export function rupiah(nilai: number): string {
  const tanda = nilai < 0 ? "-" : "";
  return `${tanda}Rp${Math.abs(nilai).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** `2026-12-14` atau `2026-12-14T10:00:00+07:00` menjadi `14 Desember 2026` (tanggal WIB yang tertulis). */
export function tanggalPanjang(iso: string): string {
  const [t, b, h] = iso.slice(0, 10).split("-").map(Number);
  return `${String(h)} ${BULAN[b - 1] ?? ""} ${String(t)}`;
}

interface OpsiTeks {
  ukuran?: number;
  tebal?: boolean;
  warna?: RGB;
}

export class PenulisPdf {
  private halaman!: PDFPage;
  /** Posisi tulis berikutnya dari atas halaman (koordinat PDF dihitung dari bawah). */
  y = 0;
  private nomorHalaman = 0;

  private constructor(
    readonly dok: PDFDocument,
    private readonly biasa: PDFFont,
    private readonly tebal: PDFFont,
    private readonly logo: PDFImage,
    private readonly qr: PDFImage | null,
    private readonly kop: DataKop,
    private readonly judulKopRingkas: string,
  ) {}

  static async buat(judul: string, kop: DataKop, judulKopRingkas: string): Promise<PenulisPdf> {
    const aset = await bacaAset();
    const dok = await PDFDocument.create();
    dok.registerFontkit(fontkit);
    dok.setTitle(judul);
    dok.setAuthor("Desain Aja Dulu");
    dok.setCreator("Sistem DAD");
    dok.setProducer("Sistem DAD");
    dok.setLanguage("id-ID");
    const [biasa, tebal, logo] = await Promise.all([
      dok.embedFont(aset.biasa, { subset: true }),
      dok.embedFont(aset.tebal, { subset: true }),
      dok.embedPng(aset.logo),
    ]);
    const qr =
      kop.tautanMaps === null
        ? null
        : await dok.embedPng(await QRCode.toBuffer(kop.tautanMaps, { type: "png", margin: 0, width: 160, errorCorrectionLevel: "M" }));
    const penulis = new PenulisPdf(dok, biasa, tebal, logo, qr, kop, judulKopRingkas);
    penulis.halamanBaru();
    return penulis;
  }

  get lebarIsi(): number {
    return A4.lebar - 2 * MARGIN;
  }

  private font(tebal = false): PDFFont {
    return tebal ? this.tebal : this.biasa;
  }

  lebarTeks(teks: string, ukuran: number, tebal = false): number {
    return this.font(tebal).widthOfTextAtSize(teks, ukuran);
  }

  /** Lebar satu sel digit tabular: digit terlebar pada ukuran itu. */
  private lebarDigit(ukuran: number, tebal: boolean): number {
    const f = this.font(tebal);
    return Math.max(..."0123456789".split("").map((d) => f.widthOfTextAtSize(d, ukuran)));
  }

  /** Lebar teks bila digitnya ditulis tabular. */
  lebarTabular(teks: string, ukuran: number, tebal = false): number {
    const sel = this.lebarDigit(ukuran, tebal);
    let total = 0;
    for (const c of teks) total += /\d/.test(c) ? sel : this.lebarTeks(c, ukuran, tebal);
    return total;
  }

  /** Tulis teks dengan digit selebar sama (angka tabular), rata kanan pada `kanan`. */
  angka(teks: string, kanan: number, y: number, opsi: OpsiTeks = {}): void {
    const ukuran = opsi.ukuran ?? 9;
    const tebal = opsi.tebal ?? false;
    const f = this.font(tebal);
    const sel = this.lebarDigit(ukuran, tebal);
    let x = kanan - this.lebarTabular(teks, ukuran, tebal);
    for (const c of teks) {
      const w = /\d/.test(c) ? sel : this.lebarTeks(c, ukuran, tebal);
      const lebarAsli = this.lebarTeks(c, ukuran, tebal);
      this.halaman.drawText(c, { x: x + (w - lebarAsli) / 2, y: this.yPdf(y), size: ukuran, font: f, color: opsi.warna ?? WARNA.arang });
      x += w;
    }
  }

  private yPdf(dariAtas: number): number {
    return A4.tinggi - dariAtas;
  }

  /** Pecah teks menjadi baris selebar `lebar`; baris baru di teks asli dipertahankan. */
  bungkus(teks: string, lebar: number, ukuran: number, tebal = false): string[] {
    const hasil: string[] = [];
    for (const paragraf of teks.split(/\r?\n/)) {
      let baris = "";
      for (const kata of paragraf.split(/\s+/).filter((k) => k !== "")) {
        const coba = baris === "" ? kata : `${baris} ${kata}`;
        if (this.lebarTeks(coba, ukuran, tebal) <= lebar || baris === "") baris = coba;
        else {
          hasil.push(baris);
          baris = kata;
        }
      }
      hasil.push(baris);
    }
    return hasil;
  }

  /** Tulis teks di posisi tetap (tanpa memindah kursor). */
  teks(teks: string, x: number, y: number, opsi: OpsiTeks = {}): void {
    this.halaman.drawText(teks, {
      x,
      y: this.yPdf(y),
      size: opsi.ukuran ?? 9,
      font: this.font(opsi.tebal),
      color: opsi.warna ?? WARNA.arang,
    });
  }

  /** Tulis paragraf terbungkus di kursor, lalu turunkan kursor. */
  paragraf(teks: string, opsi: OpsiTeks & { x?: number; lebar?: number; jarak?: number } = {}): void {
    const ukuran = opsi.ukuran ?? 9;
    const x = opsi.x ?? MARGIN;
    const tinggiBaris = ukuran * 1.4;
    for (const baris of this.bungkus(teks, opsi.lebar ?? this.lebarIsi, ukuran, opsi.tebal)) {
      this.pastikanRuang(tinggiBaris);
      this.y += tinggiBaris;
      this.teks(baris, x, this.y, opsi);
    }
    this.y += opsi.jarak ?? 4;
  }

  garis(y: number, warna: RGB = WARNA.garis, tebal = 0.6): void {
    this.halaman.drawLine({ start: { x: MARGIN, y: this.yPdf(y) }, end: { x: A4.lebar - MARGIN, y: this.yPdf(y) }, thickness: tebal, color: warna });
  }

  kotak(x: number, y: number, lebar: number, tinggi: number, warna: RGB): void {
    this.halaman.drawRectangle({ x, y: this.yPdf(y + tinggi), width: lebar, height: tinggi, color: warna });
  }

  judulBagian(judul: string): void {
    this.pastikanRuang(30);
    this.y += 18;
    this.teks(judul.toUpperCase(), MARGIN, this.y, { ukuran: 8.5, tebal: true, warna: WARNA.ungu });
    this.y += 5;
    this.garis(this.y, WARNA.ungu, 0.8);
    this.y += 2;
  }

  /** Pindah ke halaman baru bila sisa ruang di bawah kursor kurang dari `tinggi`. */
  pastikanRuang(tinggi: number): void {
    if (this.y + tinggi > A4.tinggi - MARGIN - 24) this.halamanBaru();
  }

  private halamanBaru(): void {
    this.halaman = this.dok.addPage([A4.lebar, A4.tinggi]);
    this.nomorHalaman += 1;
    if (this.nomorHalaman === 1) this.kopLengkap();
    else this.kopRingkas();
  }

  /** Kop halaman pertama: logo, nama usaha, alamat, WhatsApp, media sosial, dan QR Google Maps. */
  private kopLengkap(): void {
    const tinggiLogo = 54;
    this.halaman.drawImage(this.logo, { x: MARGIN, y: this.yPdf(MARGIN + tinggiLogo), width: tinggiLogo, height: tinggiLogo });
    const x = MARGIN + tinggiLogo + 12;
    const lebarTeks = this.lebarIsi - tinggiLogo - 12 - (this.qr === null ? 0 : 70);
    let y = MARGIN + 14;
    this.teks("Desain Aja Dulu", x, y, { ukuran: 15, tebal: true, warna: WARNA.ungu });
    const baris = [
      this.kop.alamat,
      this.kop.whatsapp === null ? null : `WhatsApp ${this.kop.whatsapp}`,
      this.kop.mediaSosial,
    ].filter((b): b is string => b !== null);
    for (const b of baris) {
      for (const potong of this.bungkus(b, lebarTeks, 8)) {
        y += 11;
        this.teks(potong, x, y, { ukuran: 8, warna: WARNA.abu });
      }
    }
    if (this.qr !== null) {
      const sisi = 54;
      const xQr = A4.lebar - MARGIN - sisi;
      this.halaman.drawImage(this.qr, { x: xQr, y: this.yPdf(MARGIN + sisi), width: sisi, height: sisi });
      const label = "Lokasi di Google Maps";
      this.teks(label, xQr + sisi - this.lebarTeks(label, 6.5), MARGIN + sisi + 9, { ukuran: 6.5, warna: WARNA.abu });
    }
    this.y = Math.max(y, MARGIN + tinggiLogo + 10) + 8;
    this.garis(this.y, WARNA.ungu, 1.4);
    this.y += 4;
  }

  private kopRingkas(): void {
    this.teks("Desain Aja Dulu", MARGIN, MARGIN + 10, { ukuran: 10, tebal: true, warna: WARNA.ungu });
    this.teks(this.judulKopRingkas, A4.lebar - MARGIN - this.lebarTeks(this.judulKopRingkas, 8), MARGIN + 10, { ukuran: 8, warna: WARNA.abu });
    this.y = MARGIN + 18;
    this.garis(this.y, WARNA.ungu, 0.8);
    this.y += 4;
  }

  /** Nomor halaman di kaki setiap halaman, lalu bita PDF. */
  async simpan(): Promise<Uint8Array> {
    const semua = this.dok.getPages();
    semua.forEach((h, i) => {
      const label = `Halaman ${String(i + 1)} dari ${String(semua.length)}`;
      h.drawText(label, {
        x: A4.lebar - MARGIN - this.biasa.widthOfTextAtSize(label, 7.5),
        y: MARGIN - 16,
        size: 7.5,
        font: this.biasa,
        color: WARNA.abu,
      });
    });
    return this.dok.save({ useObjectStreams: true });
  }
}
