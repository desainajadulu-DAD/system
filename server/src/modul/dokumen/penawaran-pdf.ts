import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import type { Penawaran } from "@/modul/penjualan/penawaran/baca";
import { MARGIN, PenulisPdf, rupiah, tanggalPanjang, WARNA, type DataKop } from "./pdf";

/**
 * PDF penawaran berkop (TASK-032; PNW-01). Memuat semua butir wajib SOP bagian 4: nomor, tanggal, pelanggan,
 * spesifikasi (bahan dan finishing ditulis di spesifikasi baris), jumlah, harga satuan dan total, biaya tambahan,
 * estimasi waktu, termin, masa berlaku, pengecualian, jatah revisi, ketentuan pembatalan (G2), dan garansi.
 * Pajak belum dicantumkan sampai Owner memutuskan aturan pajak (N47b).
 */

/** Data kop dari pengaturan kanal (TASK-032); kanal yang kosong tidak dicetak. */
export async function bacaKop(db: Kysely<Basisdata>, sekarang: Date): Promise<DataKop> {
  const [alamat, whatsapp, tautanMaps, mediaSosial] = await Promise.all([
    ambilPengaturan(db, "kanal_alamat", sekarang),
    ambilPengaturan(db, "kanal_whatsapp", sekarang),
    ambilPengaturan(db, "kanal_google_maps", sekarang),
    ambilPengaturan(db, "kanal_media_sosial", sekarang),
  ]);
  return { alamat, whatsapp, tautanMaps, mediaSosial };
}

export function namaBerkasPenawaran(p: Pick<Penawaran, "nomor" | "versi">): string {
  return `Penawaran-${p.nomor}-v${String(p.versi)}.pdf`;
}

const STATUS_DRAF = new Set(["DRAF", "MENUNGGU_PERSETUJUAN_INTERNAL"]);
const KOSONG = "-";

export async function buatPdfPenawaran(p: Penawaran, kop: DataKop): Promise<Uint8Array> {
  const judul = `Penawaran ${p.nomor} versi ${String(p.versi)}`;
  const pdf = await PenulisPdf.buat(judul, kop, judul);
  const kanan = MARGIN + pdf.lebarIsi;

  // Judul dan identitas dokumen.
  pdf.y += 22;
  pdf.teks("PENAWARAN HARGA", MARGIN, pdf.y, { ukuran: 16, tebal: true, warna: WARNA.arang });
  if (STATUS_DRAF.has(p.status)) {
    const tanda = "DRAF - belum dikirim";
    pdf.teks(tanda, kanan - pdf.lebarTeks(tanda, 9, true), pdf.y, { ukuran: 9, tebal: true, warna: WARNA.unguTua });
  }
  const identitas: [string, string][] = [
    ["Nomor", `${p.nomor} (versi ${String(p.versi)})`],
    ["Tanggal", tanggalPanjang(p.tautan?.dibuatPada ?? p.dibuatPada)],
    ["Berlaku sampai", p.berlakuSampai === null ? KOSONG : tanggalPanjang(p.berlakuSampai)],
    ["Pelanggan", p.pelanggan.namaUsaha === null ? p.pelanggan.nama : `${p.pelanggan.nama} (${p.pelanggan.namaUsaha})`],
    ["Rujukan inquiry", p.inquiry.nomor],
  ];
  pdf.y += 8;
  for (const [label, nilai] of identitas) {
    pdf.y += 13;
    pdf.teks(label, MARGIN, pdf.y, { ukuran: 9, warna: WARNA.abu });
    pdf.teks(nilai, MARGIN + 95, pdf.y, { ukuran: 9, tebal: label === "Nomor" });
  }

  // Tabel rincian.
  pdf.judulBagian("Rincian pekerjaan");
  const kolom = { no: MARGIN, uraian: MARGIN + 20, jumlah: kanan - 190, harga: kanan - 85, subtotal: kanan };
  const lebarUraian = kolom.jumlah - 70 - kolom.uraian;
  pdf.y += 13;
  pdf.teks("No", kolom.no, pdf.y, { ukuran: 8, tebal: true, warna: WARNA.abu });
  pdf.teks("Uraian dan spesifikasi", kolom.uraian, pdf.y, { ukuran: 8, tebal: true, warna: WARNA.abu });
  for (const [label, x] of [["Jumlah", kolom.jumlah], ["Harga satuan", kolom.harga], ["Subtotal", kolom.subtotal]] as const) {
    pdf.teks(label, x - pdf.lebarTeks(label, 8, true), pdf.y, { ukuran: 8, tebal: true, warna: WARNA.abu });
  }
  pdf.y += 5;
  pdf.garis(pdf.y);

  p.baris.forEach((b, i) => {
    const rincian = [
      b.jalur === "CETAK" ? "Jalur Cetak" : "Jalur Proyek",
      b.ukuran === null ? null : `Ukuran ${String(b.ukuran.lebarCm)} x ${String(b.ukuran.tinggiCm)} cm`,
      b.spesifikasi,
    ].filter((x): x is string => x !== null);
    const judulBaris = pdf.bungkus(b.deskripsi, lebarUraian, 9, true);
    const isiBaris = pdf.bungkus(rincian.join(" · "), lebarUraian, 8);
    pdf.pastikanRuang(14 + (judulBaris.length + isiBaris.length) * 11);
    pdf.y += 14;
    const atas = pdf.y;
    pdf.teks(String(i + 1), kolom.no, atas, { ukuran: 9 });
    judulBaris.forEach((t, n) => { pdf.teks(t, kolom.uraian, atas + n * 11, { ukuran: 9, tebal: true }); });
    const jumlah = `${String(b.jumlah)} ${b.satuan}`;
    pdf.angka(jumlah, kolom.jumlah, atas);
    pdf.angka(rupiah(b.hargaSatuanRp), kolom.harga, atas);
    pdf.angka(rupiah(b.subtotalRp), kolom.subtotal, atas, { tebal: true });
    pdf.y = atas + (judulBaris.length - 1) * 11;
    for (const t of isiBaris) {
      pdf.y += 11;
      pdf.teks(t, kolom.uraian, pdf.y, { ukuran: 8, warna: WARNA.abu });
    }
    pdf.y += 6;
    pdf.garis(pdf.y);
  });

  for (const biaya of p.biayaTambahan) {
    pdf.pastikanRuang(20);
    pdf.y += 14;
    pdf.teks(`Biaya tambahan: ${biaya.deskripsi}`, kolom.uraian, pdf.y, { ukuran: 9 });
    pdf.angka(rupiah(biaya.nominalRp), kolom.subtotal, pdf.y);
    pdf.y += 6;
    pdf.garis(pdf.y);
  }

  // Ringkasan nilai.
  const ringkas: [string, string, boolean][] = [["Subtotal", rupiah(p.subtotalRp), false]];
  if (p.diskon !== null) {
    const persen = p.diskon.nilaiBp === null ? "" : ` ${(p.diskon.nilaiBp / 100).toLocaleString("id-ID")}%`;
    ringkas.push([`Diskon${persen}`, `-${rupiah(p.diskon.nominalRp)}`, false]);
  }
  ringkas.push(["Total", rupiah(p.totalRp), true]);
  pdf.pastikanRuang(ringkas.length * 16 + 10);
  pdf.y += 4;
  for (const [label, nilai, utama] of ringkas) {
    pdf.y += utama ? 18 : 14;
    if (utama) pdf.kotak(kolom.harga - 60, pdf.y - 12, kanan - kolom.harga + 60, 18, WARNA.latar);
    pdf.teks(label, kolom.harga - 55, pdf.y, { ukuran: utama ? 11 : 9, tebal: utama });
    pdf.angka(nilai, kolom.subtotal - (utama ? 4 : 0), pdf.y, { ukuran: utama ? 11 : 9, tebal: utama, warna: utama ? WARNA.ungu : WARNA.arang });
  }
  pdf.y += 6;

  // Termin pembayaran.
  pdf.judulBagian("Termin pembayaran");
  for (const t of p.termin) {
    pdf.pastikanRuang(16);
    pdf.y += 14;
    pdf.teks(`${String(t.urutan)}. ${t.nama} (${(t.persenBp / 100).toLocaleString("id-ID")}%)`, MARGIN, pdf.y, { ukuran: 9, tebal: true });
    pdf.angka(rupiah(t.nominalRp), kanan, pdf.y, { ukuran: 9, tebal: true });
    const syarat = [t.syarat, t.wajibFotoBukti ? "disertai foto bukti" : null].filter((x): x is string => x !== null).join("; ");
    if (syarat !== "") pdf.paragraf(`Syarat: ${syarat}`, { ukuran: 8, warna: WARNA.abu, x: MARGIN + 12, lebar: pdf.lebarIsi - 120, jarak: 0 });
  }

  // Ketentuan.
  pdf.judulBagian("Ketentuan");
  const k = p.ketentuan;
  const ketentuan: [string, string][] = [
    ["Estimasi pengerjaan", k.estimasiPengerjaan ?? KOSONG],
    ["Masa berlaku penawaran", p.berlakuSampai === null ? KOSONG : `Sampai ${tanggalPanjang(p.berlakuSampai)}`],
    ["Jatah revisi gratis", k.jatahRevisi === null ? KOSONG : `${String(k.jatahRevisi)} kali`],
    ["Pengecualian", k.pengecualian ?? KOSONG],
    ["Garansi", k.garansi ?? KOSONG],
    ["Ketentuan pembatalan", k.ketentuanPembatalan ?? KOSONG],
  ];
  for (const [label, nilai] of ketentuan) {
    pdf.pastikanRuang(26);
    pdf.y += 4;
    const yLabel = pdf.y + 9 * 1.4;
    pdf.teks(label, MARGIN, yLabel, { ukuran: 9, tebal: true });
    pdf.paragraf(nilai, { ukuran: 9, x: MARGIN + 135, lebar: pdf.lebarIsi - 135, jarak: 2 });
  }
  if (p.catatan !== null) {
    pdf.judulBagian("Catatan");
    pdf.paragraf(p.catatan, { ukuran: 9 });
  }

  pdf.pastikanRuang(40);
  pdf.y += 16;
  pdf.paragraf("Penawaran ini dibuat oleh sistem Desain Aja Dulu. Persetujuan dilakukan lewat tautan penawaran yang dikirim kepada Anda.", {
    ukuran: 8,
    warna: WARNA.abu,
  });
  return pdf.simpan();
}
