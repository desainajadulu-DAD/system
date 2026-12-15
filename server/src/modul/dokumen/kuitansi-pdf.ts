import type { DataKuitansi } from "@/modul/keuangan/pembayaran/kuitansi";
import { MARGIN, PenulisPdf, rupiah, tanggalPanjang, WARNA, type DataKop } from "./pdf";

/**
 * PDF kuitansi berkop (TASK-037; BYR-01; `docs/alur-pembayaran.md` bagian 3 dan 4 langkah 6). Kuitansi hanya untuk
 * pembayaran yang sudah diverifikasi dari mutasi rekening atau tutup kasir, bukan dari bukti foto.
 */

const LABEL_METODE: Record<DataKuitansi["metode"], string> = { TUNAI: "Tunai", QRIS: "QRIS", TRANSFER: "Transfer bank" };
const LABEL_SUMBER: Record<DataKuitansi["sumber"], string> = { MUTASI_REKENING: "mutasi rekening", TUTUP_KASIR: "tutup kasir" };

export function namaBerkasKuitansi(k: Pick<DataKuitansi, "nomor">): string {
  return `Kuitansi-${k.nomor}.pdf`;
}

export async function buatPdfKuitansi(k: DataKuitansi, kop: DataKop): Promise<Uint8Array> {
  const judul = `Kuitansi ${k.nomor}`;
  const pdf = await PenulisPdf.buat(judul, kop, judul);
  const kanan = MARGIN + pdf.lebarIsi;

  pdf.y += 22;
  pdf.teks("KUITANSI", MARGIN, pdf.y, { ukuran: 16, tebal: true, warna: WARNA.arang });
  if (k.dibalik) {
    const tanda = "DIBATALKAN (DIBALIK)";
    pdf.teks(tanda, kanan - pdf.lebarTeks(tanda, 9, true), pdf.y, { ukuran: 9, tebal: true, warna: WARNA.unguTua });
  }

  const identitas: [string, string][] = [
    ["Nomor kuitansi", k.nomor],
    ["Tanggal diterima", tanggalPanjang(k.diverifikasiPada)],
    ["Telah diterima dari", k.pelanggan],
    ["Untuk pesanan", k.pesanan.judul === null ? k.pesanan.nomor : `${k.pesanan.nomor} - ${k.pesanan.judul}`],
    ["Metode", LABEL_METODE[k.metode]],
    ["Rekening tujuan", k.rekeningTujuan ?? "-"],
    ["Tanggal bayar", k.tanggalBayar === null ? "-" : tanggalPanjang(k.tanggalBayar)],
  ];
  pdf.y += 8;
  for (const [label, nilai] of identitas) {
    pdf.y += 13;
    pdf.teks(label, MARGIN, pdf.y, { ukuran: 9, warna: WARNA.abu });
    pdf.teks(nilai, MARGIN + 115, pdf.y, { ukuran: 9, tebal: label === "Nomor kuitansi" });
  }

  pdf.y += 24;
  pdf.kotak(kanan - 260, pdf.y - 13, 260, 22, WARNA.latar);
  pdf.teks("Jumlah diterima", kanan - 255, pdf.y, { ukuran: 11, tebal: true });
  pdf.angka(rupiah(k.nominalRp), kanan - 4, pdf.y, { ukuran: 11, tebal: true, warna: WARNA.ungu });
  pdf.y += 6;

  if (k.invoice.length > 0) {
    pdf.judulBagian("Untuk pembayaran invoice");
    for (const inv of k.invoice) {
      pdf.pastikanRuang(16);
      pdf.y += 14;
      pdf.teks(inv.nomor, MARGIN, pdf.y, { ukuran: 9 });
      pdf.angka(rupiah(inv.nominalRp), kanan, pdf.y, { ukuran: 9 });
      pdf.y += 4;
      pdf.garis(pdf.y);
    }
  }

  pdf.judulBagian("Verifikasi");
  pdf.paragraf(
    `Dana dicocokkan dari ${LABEL_SUMBER[k.sumber]} oleh ${k.diverifikasiOleh}. Pembayaran dicatat oleh ${k.dicatatOleh}.`,
    { ukuran: 9 },
  );
  pdf.pastikanRuang(40);
  pdf.y += 16;
  pdf.paragraf("Kuitansi ini dibuat oleh sistem Desain Aja Dulu setelah dana diverifikasi. Nomor kuitansi berurutan dan tidak dipakai ulang.", {
    ukuran: 8,
    warna: WARNA.abu,
  });
  return pdf.simpan();
}
