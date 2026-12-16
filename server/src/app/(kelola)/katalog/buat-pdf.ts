import { whatsapp, nomor } from "@/modul/toko/publik";
import { PDFString, PDFDocument, rgb, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

async function foto(doc: PDFDocument, url: string): Promise<PDFImage> {
  const r = await fetch(url, { credentials: "omit" });
  if (!r.ok) throw Error();
  const gambar = await createImageBitmap(await r.blob());
  const kanvas = document.createElement("canvas");
  const skala = Math.min(1, 1000 / Math.max(gambar.width, gambar.height));
  kanvas.width = Math.round(gambar.width * skala);
  kanvas.height = Math.round(gambar.height * skala);
  const ctx = kanvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, kanvas.width, kanvas.height);
  ctx.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
  gambar.close();
  return doc.embedJpg(kanvas.toDataURL("image/jpeg", 0.93));
}

export async function buatPdf(
  kode: string,
  nama: string,
  baris: string[],
  gambar: string[],
  ilustrasi: boolean,
): Promise<File> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await (await fetch("/katalog/PlusJakartaSans-Regular.ttf")).arrayBuffer());
  const logo = await foto(doc, "/landing/dad.webp");
  const ungu = rgb(0.38, 0.19, 0.6),
    tinta = rgb(0.15, 0.13, 0.2),
    toska = rgb(0.0, 0.38, 0.36);
  const halaman = () => {
    const page = doc.addPage([595, 842]);
    page.drawImage(logo, { x: 37, y: 765, width: 46, height: 46 });
    page.drawText("Desain Aja Dulu", { font, size: 16, x: 90, y: 788, color: tinta });
    page.drawText("Workshop & Printshop", { font, size: 10, x: 90, y: 771, color: ungu });
    page.drawText(kode, { font, size: 13, x: 494, y: 781, color: ungu });
    page.drawLine({ start: { x: 40, y: 750 }, end: { x: 555, y: 750 }, thickness: 1, color: ungu });
    page.drawText("www.desainajadulu.com", { font, size: 10, x: 40, y: 28, color: ungu });
    page.drawText("Halaman " + String(doc.getPageCount()), { font, size: 10, x: 485, y: 28, color: tinta });
    return page;
  };
  let p = halaman(),
    y = 715;
  function ruang(h: number) {
    if (y - h < 52) {
      p = halaman();
      y = 715;
    }
  }
  function tulis(teks: string, size: number, color = tinta) {
    let line = "";
    function cetak() {
      ruang(size + 7);
      p.drawText(line, { x: 40, y, size, font, color });
      y -= size + 7;
      line = "";
    }
    for (const kata of teks.replace(/[\u0000-\u001f]/g, " ").split(/\s+/)) {
      if (font.widthOfTextAtSize(line + " " + kata, size) > 510 && line) cetak();
      for (const c of kata) {
        if (font.widthOfTextAtSize(line + c, size) > 510) cetak();
        line += c;
      }
      line += " ";
    }
    if (line) cetak();
  }
  function tautan(uri: string, atas: number, tinggi: number) {
    const anotasi = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [38, atas - tinggi, 556, atas],
      Border: [0, 0, 0],
      A: { S: "URI", URI: PDFString.of(uri.replaceAll("(", "%28").replaceAll(")", "%29")) },
    });
    p.node.addAnnot(doc.context.register(anotasi));
  }
  tulis(nama, 23, tinta);
  if (gambar.length) {
    ruang(225);
    const images = await Promise.all(gambar.map((url) => foto(doc, url)));
    const lebar = 520 / images.length;
    images.forEach((img, i) => {
      const d = img.scaleToFit(lebar - 10, 168);
      p.drawRectangle({ x: 40 + i * lebar, y: y - 175, width: lebar - 5, height: 175, color: rgb(0.96, 0.96, 0.98) });
      p.drawImage(img, { x: 40 + i * lebar + (lebar - d.width - 5) / 2, y: y - 175 + (175 - d.height) / 2, ...d });
    });
    y -= 191;
    tulis(ilustrasi ? "Ilustrasi konsep · Google Stitch" : "Foto produk", 9, ungu);
    y -= 10;
  }
  for (const t of baris) {
    if (t.startsWith("Spesifikasi dan harga · ")) {
      ruang(105);
      y -= 12;
      p.drawRectangle({ x: 34, y: y - 9, width: 526, height: 31, color: rgb(0.95, 0.93, 0.99) });
      tulis(t, 14, ungu);
      y -= 9;
    } else if (t.startsWith("Harga ") && font.widthOfTextAtSize(t, 14) < 505) {
      ruang(60);
      y -= 13;
      p.drawRectangle({ x: 34, y: y - 12, width: 526, height: 39, color: toska });
      tulis(t, 14, rgb(1, 1, 1));
      y -= 14;
    } else if (/^(Galeri konsep|Toko) · https:\/\/www\.desainajadulu\.com\//.test(t)) {
      ruang(48);
      y -= 6;
      tautan(t.slice(t.indexOf("https://")), y + 14, 23);
      tulis(t, 11, ungu);
      y -= 7;
    } else {
      tulis(t, 11);
      y -= 6;
    }
  }
  ruang(86);
  y -= 18;
  p.drawLine({ start: { x: 40, y: y + 17 }, end: { x: 555, y: y + 17 }, thickness: 1, color: rgb(0.88, 0.86, 0.92) });
  tautan(whatsapp("saya ingin berkonsultasi tentang " + kode + " " + nama + "."), y + 14, 43);
  tulis("Diskusikan pesanan di WhatsApp   +" + nomor, 12, toska);
  tulis("Sertakan ukuran, jumlah dan tanggal kebutuhan saat menghubungi tim kami.", 10);
  doc.setTitle(nama + " · Desain Aja Dulu");
  return new File([new Uint8Array(await doc.save())], "DAD-" + kode + ".pdf", { type: "application/pdf" });
}
