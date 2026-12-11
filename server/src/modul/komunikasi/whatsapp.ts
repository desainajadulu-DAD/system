import type { PesananToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";

/**
 * Isi pesan WhatsApp yang dibuka pelanggan sendiri lewat tautan `wa.me` (TASK-142);
 * tautannya dibuat `buatTautanWhatsApp` di `@/komponen/tautan-whatsapp`.
 *
 * - Pesan sudah terisi rincian pesanan, jadi pelanggan cukup melampirkan foto bukti lalu menekan kirim.
 * - Bukti lewat WhatsApp **bukan** bukti dana masuk: staf tetap mencatatnya di panel dan pembayaran
 *   baru terverifikasi setelah dicocokkan dengan mutasi rekening atau dasbor QRIS (alur-pembayaran.md).
 * - Nomor WhatsApp pelanggan tidak ditulis di pesan; WhatsApp sudah menampilkan pengirimnya.
 */

const TANDA_DEMO = "[UJI COBA DEMO, mohon diabaikan]";

/** Nominal yang sedang ditagih ke pelanggan, sama dengan yang tampil di halaman status pesanan. */
export function nominalYangDibayar(p: PesananToko): { nominalRp: number; keterangan: string } {
  const s = p.pembayaran.statusBayar;
  if (s === "DP_TERVERIFIKASI" || s === "LUNAS") return { nominalRp: p.tagihan.sisaRp, keterangan: "pelunasan" };
  return {
    nominalRp: p.tagihan.nominalDimintaRp,
    keterangan: p.tagihan.aturan.jenis === "DP" ? "DP" : "pembayaran penuh",
  };
}

const LABEL_METODE: Record<PesananToko["pembayaran"]["metode"], string> = { TRANSFER: "Transfer bank", QRIS: "QRIS" };

/** Pesan kirim bukti pembayaran: rincian pesanan lengkap dan isian yang membantu staf mencari dana. */
export function pesanBuktiBayar(p: PesananToko, opsi: { tautanStatus: string }): string {
  const bayar = nominalYangDibayar(p);
  const baris = p.baris.map((b, i) => {
    const opsiTeks = b.opsi.length > 0 ? ` (${b.opsi.map((o) => o.pilihan).join(", ")})` : "";
    return `${String(i + 1)}. ${b.nama} × ${String(b.jumlah)}${opsiTeks}: ${teksRupiah(b.subtotalRp)}`;
  });
  return [
    ...(p.demo ? [TANDA_DEMO] : []),
    "Halo Desain Aja Dulu, saya ingin mengirim bukti pembayaran.",
    "",
    `No. pesanan: ${p.nomor}`,
    `Nama pemesan: ${p.pelanggan.nama}`,
    "",
    "Rincian pesanan:",
    ...baris,
    `Total pesanan: ${teksRupiah(p.totalRp)}`,
    "",
    `Yang saya bayar: ${teksRupiah(bayar.nominalRp)} (${bayar.keterangan})`,
    `Metode: ${LABEL_METODE[p.pembayaran.metode]}`,
    "Waktu bayar: (isi tanggal dan jam)",
    "Nama pengirim: (isi bila berbeda dari nama pemesan)",
    "",
    "Saya lampirkan foto atau tangkapan layar bukti pembayaran di chat ini.",
    `Status pesanan: ${opsi.tautanStatus}`,
    "",
    "Terima kasih.",
  ].join("\n");
}

/** Pesan menanyakan pesanan apa pun (cetak, proyek, toko online) dari tautan status. */
export function pesanTanyaPesanan(opsi: { nomor: string; demo: boolean; tautanStatus: string }): string {
  return [
    ...(opsi.demo ? [TANDA_DEMO] : []),
    `Halo Desain Aja Dulu, saya ingin menanyakan pesanan ${opsi.nomor}.`,
    "",
    "Pertanyaan saya: ",
    "",
    `Status pesanan: ${opsi.tautanStatus}`,
  ].join("\n");
}

/** Pesan kirim bukti untuk pesanan apa pun dari tautan status (cetak, proyek, gabungan). */
export function pesanBuktiPesanan(opsi: {
  nomor: string;
  judul: string;
  sisaRp: number;
  demo: boolean;
  tautanStatus: string;
}): string {
  return [
    ...(opsi.demo ? [TANDA_DEMO] : []),
    "Halo Desain Aja Dulu, saya ingin mengirim bukti pembayaran.",
    "",
    `No. pesanan: ${opsi.nomor}`,
    `Pesanan: ${opsi.judul}`,
    `Sisa tagihan: ${teksRupiah(opsi.sisaRp)}`,
    "",
    "Yang saya bayar: Rp (isi nominal)",
    "Metode: (transfer bank / QRIS)",
    "Waktu bayar: (isi tanggal dan jam)",
    "Nama pengirim: (isi bila berbeda dari nama pemesan)",
    "",
    "Saya lampirkan foto atau tangkapan layar bukti pembayaran di chat ini.",
    `Status pesanan: ${opsi.tautanStatus}`,
    "",
    "Terima kasih.",
  ].join("\n");
}
