import type { DataNotaKredit } from "@/modul/keuangan/koreksi/nota-kredit";
import { MARGIN, PenulisPdf, rupiah, tanggalPanjang, WARNA, type DataKop } from "./pdf";

/**
 * PDF nota kredit berkop untuk refund yang sudah ditransfer (TASK-038; BYR-10; `docs/alur-pembayaran.md` bagian 8).
 * Nota kredit merujuk invoice asal dan tidak mengubah invoice itu; nominalnya yang sudah disetujui Owner.
 */

export function namaBerkasNotaKredit(n: Pick<DataNotaKredit, "nomor">): string {
  return `Nota-Kredit-${n.nomor}.pdf`;
}

export async function buatPdfNotaKredit(n: DataNotaKredit, kop: DataKop): Promise<Uint8Array> {
  const judul = `Nota Kredit ${n.nomor}`;
  const pdf = await PenulisPdf.buat(judul, kop, judul);
  const kanan = MARGIN + pdf.lebarIsi;

  pdf.y += 22;
  pdf.teks("NOTA KREDIT", MARGIN, pdf.y, { ukuran: 16, tebal: true, warna: WARNA.arang });

  const identitas: [string, string][] = [
    ["Nomor nota kredit", n.nomor],
    ["Tanggal transfer", tanggalPanjang(n.tanggalTransfer)],
    ["Kepada", n.pelanggan],
    ["Untuk pesanan", n.pesanan.judul === null ? n.pesanan.nomor : `${n.pesanan.nomor} - ${n.pesanan.judul}`],
    ["Merujuk invoice", n.invoiceRujukan ?? "-"],
    ["Persetujuan", n.nomorPersetujuan],
  ];
  pdf.y += 8;
  for (const [label, nilai] of identitas) {
    pdf.y += 13;
    pdf.teks(label, MARGIN, pdf.y, { ukuran: 9, warna: WARNA.abu });
    pdf.teks(nilai, MARGIN + 115, pdf.y, { ukuran: 9, tebal: label === "Nomor nota kredit" });
  }

  pdf.y += 24;
  pdf.kotak(kanan - 260, pdf.y - 13, 260, 22, WARNA.latar);
  pdf.teks("Jumlah dikembalikan", kanan - 255, pdf.y, { ukuran: 11, tebal: true });
  pdf.angka(rupiah(n.nominalRp), kanan - 4, pdf.y, { ukuran: 11, tebal: true, warna: WARNA.ungu });
  pdf.y += 6;

  pdf.judulBagian("Alasan pengembalian");
  pdf.paragraf(n.alasan, { ukuran: 9 });
  if (n.catatan !== null) {
    pdf.judulBagian("Catatan transfer");
    pdf.paragraf(n.catatan, { ukuran: 9 });
  }

  pdf.judulBagian("Persetujuan dan transfer");
  pdf.paragraf(`Nominal disetujui oleh ${n.disetujuiOleh}. Dana ditransfer ke rekening pelanggan dan dicatat oleh ${n.ditransferOleh}.`, {
    ukuran: 9,
  });
  pdf.pastikanRuang(40);
  pdf.y += 16;
  pdf.paragraf("Nota kredit ini dibuat oleh sistem Desain Aja Dulu setelah transfer refund dicatat. Nomor berurutan dan tidak dipakai ulang.", {
    ukuran: 8,
    warna: WARNA.abu,
  });
  return pdf.simpan();
}
