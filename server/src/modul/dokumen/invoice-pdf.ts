import type { Invoice } from "@/kontrak/invoice/kontrak";
import { MARGIN, PenulisPdf, rupiah, tanggalPanjang, WARNA, type DataKop } from "./pdf";

/**
 * PDF invoice berkop (TASK-035; templat TASK-032; BYR-01, BYR-03, BYR-12; `docs/alur-pembayaran.md` bagian 3).
 *
 * - Isi wajib: nomor invoice, nomor pesanan (bila sudah dibuat) dan penawaran, nominal tagihan, rekening resmi,
 *   batas waktu bayar (bila diisi), ringkasan total, termin sebelumnya, dan sisa.
 * - Hanya rekening resmi salinan saat terbit yang dicetak. Draf belum memuat rekening dan ditandai DRAF; invoice void
 *   ditandai DIBATALKAN dan tetap memuat nomornya.
 * - Invoice DP mencetak ketentuan pembatalan dari penawaran (BYR-12). Pajak belum dicantumkan (G4).
 */

const LABEL_JENIS: Record<Invoice["jenis"], string> = { DP: "INVOICE DP", TERMIN: "INVOICE TERMIN", PELUNASAN: "INVOICE PELUNASAN" };
const KOSONG = "-";

export function namaBerkasInvoice(inv: Pick<Invoice, "nomor" | "penawaran" | "termin">): string {
  return inv.nomor === null ? `Invoice-draf-${inv.penawaran.nomor}-termin-${String(inv.termin.urutan)}.pdf` : `Invoice-${inv.nomor}.pdf`;
}

function tanda(inv: Invoice): string | null {
  if (inv.status === "DRAF") return "DRAF - belum terbit";
  if (inv.status === "VOID") return "DIBATALKAN (VOID)";
  if (inv.status === "LUNAS") return "LUNAS";
  return null;
}

export async function buatPdfInvoice(inv: Invoice, kop: DataKop): Promise<Uint8Array> {
  const judul = inv.nomor === null ? `Draf invoice ${inv.penawaran.nomor} termin ${String(inv.termin.urutan)}` : `Invoice ${inv.nomor}`;
  const pdf = await PenulisPdf.buat(judul, kop, judul);
  const kanan = MARGIN + pdf.lebarIsi;

  pdf.y += 22;
  pdf.teks(LABEL_JENIS[inv.jenis], MARGIN, pdf.y, { ukuran: 16, tebal: true, warna: WARNA.arang });
  const t = tanda(inv);
  if (t !== null) pdf.teks(t, kanan - pdf.lebarTeks(t, 9, true), pdf.y, { ukuran: 9, tebal: true, warna: WARNA.unguTua });

  const identitas: [string, string][] = [
    ["Nomor invoice", inv.nomor ?? "Belum terbit"],
    ["Tanggal terbit", inv.terbit === null ? KOSONG : tanggalPanjang(inv.terbit.pada)],
    ["Batas waktu bayar", inv.jatuhTempo === null ? KOSONG : tanggalPanjang(inv.jatuhTempo)],
    ["Nomor pesanan", inv.pesanan?.nomor ?? KOSONG],
    ["Rujukan penawaran", `${inv.penawaran.nomor} (versi ${String(inv.penawaran.versi)})`],
    ["Pelanggan", inv.pelanggan.nama],
  ];
  pdf.y += 8;
  for (const [label, nilai] of identitas) {
    pdf.y += 13;
    pdf.teks(label, MARGIN, pdf.y, { ukuran: 9, warna: WARNA.abu });
    pdf.teks(nilai, MARGIN + 105, pdf.y, { ukuran: 9, tebal: label === "Nomor invoice" });
  }

  // Rincian tagihan.
  pdf.judulBagian("Rincian tagihan");
  const kolomNominal = kanan;
  const lebarUraian = pdf.lebarIsi - 120;
  for (const r of inv.rincian) {
    const baris = pdf.bungkus(r.deskripsi, lebarUraian, 9);
    pdf.pastikanRuang(14 + baris.length * 11);
    pdf.y += 14;
    const atas = pdf.y;
    baris.forEach((teks, n) => { pdf.teks(teks, MARGIN, atas + n * 11, { ukuran: 9 }); });
    pdf.angka(rupiah(r.nominalRp), kolomNominal, atas, { tebal: true });
    pdf.y = atas + (baris.length - 1) * 11 + 6;
    pdf.garis(pdf.y);
  }

  // Ringkasan: total pekerjaan, termin sebelumnya, tagihan ini, sisa sesudahnya.
  const r = inv.ringkasan;
  const ringkas: [string, string, boolean][] = [
    ["Total nilai pekerjaan", rupiah(r.totalPekerjaanRp), false],
    ["Termin sebelumnya", rupiah(r.terminSebelumnyaRp), false],
    ["Sisa setelah invoice ini", rupiah(r.sisaSetelahIniRp), false],
    ["Tagihan invoice ini", rupiah(inv.nominalRp), true],
  ];
  pdf.pastikanRuang(ringkas.length * 16 + 10);
  pdf.y += 4;
  for (const [label, nilai, utama] of ringkas) {
    pdf.y += utama ? 20 : 14;
    if (utama) pdf.kotak(kanan - 260, pdf.y - 13, 260, 20, WARNA.latar);
    pdf.teks(label, kanan - 255, pdf.y, { ukuran: utama ? 11 : 9, tebal: utama });
    pdf.angka(nilai, kanan - (utama ? 4 : 0), pdf.y, { ukuran: utama ? 11 : 9, tebal: utama, warna: utama ? WARNA.ungu : WARNA.arang });
  }
  pdf.y += 6;

  // Pembayaran hanya ke rekening resmi (BYR-03).
  pdf.judulBagian("Pembayaran");
  pdf.paragraf(
    inv.rekeningResmi === null
      ? "Rekening resmi dicantumkan saat invoice terbit."
      : `Transfer hanya ke rekening resmi Desain Aja Dulu berikut: ${inv.rekeningResmi}`,
    { ukuran: 9 },
  );
  pdf.paragraf(
    "Setelah transfer, kirim bukti lewat WhatsApp resmi DAD. Pembayaran dianggap diterima setelah dana diverifikasi tim, bukan dari tangkapan layar.",
    { ukuran: 8, warna: WARNA.abu },
  );

  if (inv.ketentuanPembatalan !== null) {
    pdf.judulBagian("Ketentuan pembatalan");
    pdf.paragraf(inv.ketentuanPembatalan, { ukuran: 9 });
  }
  if (inv.catatan !== null) {
    pdf.judulBagian("Catatan");
    pdf.paragraf(inv.catatan, { ukuran: 9 });
  }
  if (inv.status === "VOID" && inv.void !== null) {
    pdf.judulBagian("Pembatalan");
    pdf.paragraf(`Invoice ini dibatalkan${inv.void.pada === null ? "" : ` pada ${tanggalPanjang(inv.void.pada)}`}. Alasan: ${inv.void.alasan}`, { ukuran: 9 });
  }

  pdf.pastikanRuang(40);
  pdf.y += 16;
  pdf.paragraf("Invoice ini dibuat oleh sistem Desain Aja Dulu. Nomor invoice berurutan dan tidak dipakai ulang.", {
    ukuran: 8,
    warna: WARNA.abu,
  });
  return pdf.simpan();
}
