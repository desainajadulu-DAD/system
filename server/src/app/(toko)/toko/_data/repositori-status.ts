import { connection } from "next/server";
import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, periksaIsi, simpanGlobal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import contohCetak from "@/kontrak/status-pesanan/contoh/status-cetak-produksi.json";
import contohGabungan from "@/kontrak/status-pesanan/contoh/status-gabungan.json";
import contohProyek from "@/kontrak/status-pesanan/contoh/status-proyek-menunggu-dp.json";
import contohSelesai from "@/kontrak/status-pesanan/contoh/status-selesai.json";
import { skemaPermintaanLacak, skemaStatusPublik, type StatusPublik } from "@/kontrak/status-pesanan/kontrak";
import { bacaStatusPublik, lacakStatus } from "@/modul/status-pesanan/layanan";
import { akhiranCocok, LABEL_STATUS_PELANGGAN, PembatasLaju } from "@/modul/status-pesanan/status-publik";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import { GalatAplikasi } from "@/umum/galat";

/**
 * Repositori tautan status (TASK-058). Pada data contoh: data contoh kontrak `status-pesanan`. Pada sumber `api`
 * (tahap backend): dibaca dari basis data lewat layanan yang sama dengan `/api/v1/status/*`, termasuk pembatas
 * laju per IP, tanpa mengubah layar. Halaman dibuat per permintaan (`connection()`).
 * Nomor WhatsApp pemesan hanya dibaca di sisi server untuk mencocokkan 4 angka terakhir; tidak pernah dikirim ke browser.
 */

/** Klien pelanggan untuk pembatas laju dan jejak audit; dibaca dari kepala permintaan. */
export interface KlienStatus {
  ip: string;
  perangkat: string | null;
}

const sumberApi = (): boolean => konfigurasiDariEnv().sumber === "api";
interface EntriStatus {
  status: StatusPublik;
  whatsappPemesan: string;
}

const PESAN_TIDAK_DITEMUKAN = "Pesanan tidak ditemukan. Periksa nomor pesanan dan 4 angka terakhir WhatsApp Anda.";

/** Jalur status yang dilewati sampai status itu, untuk varian DEMO per status. */
const JALUR_STATUS_DEMO: Record<string, readonly StatusPesanan[]> = {
  MENUNGGU_DP: ["MENUNGGU_DP"],
  PROSES_DESAIN: ["MENUNGGU_DP", "PROSES_DESAIN"],
  MENUNGGU_PERSETUJUAN_DESAIN: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN"],
  PRODUKSI: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI"],
  QC: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC"],
  PERBAIKAN: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC", "PERBAIKAN"],
  MENUNGGU_PELUNASAN: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC", "MENUNGGU_PELUNASAN"],
  SIAP_DISERAHKAN: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC", "SIAP_DISERAHKAN"],
  SELESAI: ["MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC", "SIAP_DISERAHKAN", "SELESAI"],
  DIBATALKAN: ["MENUNGGU_DP", "DIBATALKAN"],
};

/** Kode DEMO untuk varian per status, misalnya `demo-status-qc00000000`. */
export function kodeStatusDemo(status: string): string {
  return `demo-status-${status.toLowerCase().replaceAll("_", "-")}`.padEnd(22, "0");
}

/**
 * Satu pesanan DEMO untuk setiap status pesanan pelanggan, diturunkan dari contoh cetak, agar tampilan HP setiap status
 * bisa diperiksa (TASK-058). Semua nama bertanda `[DEMO]`; angka uang mengikuti contoh kontrak, bukan harga DAD.
 */
function variasiPerStatus(): StatusPublik[] {
  const dasar = skemaStatusPublik.parse(contohCetak.status);
  const mulai = new Date(dasar.dibuatPada).getTime();
  return Object.entries(JALUR_STATUS_DEMO).map(([status, jalur], i) => {
    const s = status as StatusPesanan;
    const total = dasar.pembayaran.totalRp;
    const diterima = s === "MENUNGGU_DP" || s === "DIBATALKAN" ? 0 : s === "SIAP_DISERAHKAN" || s === "SELESAI" ? total : Math.floor(total / 2);
    const tahapDesain = jalur.includes("MENUNGGU_PERSETUJUAN_DESAIN") ? (s === "MENUNGGU_PERSETUJUAN_DESAIN" ? "MENUNGGU_PERSETUJUAN" : "DISETUJUI") : "BELUM_ADA";
    return skemaStatusPublik.parse({
      ...dasar,
      kode: kodeStatusDemo(s),
      nomor: `DEMO-ST-${String(i + 1).padStart(4, "0")}`,
      judul: `[DEMO] Contoh status: ${LABEL_STATUS_PELANGGAN[s]}`,
      status: s,
      riwayat: jalur.map((r, j) => ({ status: r, pada: new Date(mulai + j * 3_600_000).toISOString() })),
      item: dasar.item.map((it) => ({ ...it, status: s })),
      desain: s === "MENUNGGU_DP" || s === "DIBATALKAN" ? null : { status: tahapDesain, sisaRevisi: null },
      pembayaran: { totalRp: total, terverifikasiRp: diterima, sisaRp: total - diterima, menungguVerifikasi: false },
    });
  });
}

function buatData(): EntriStatus[] {
  return [...[contohCetak, contohProyek, contohGabungan, contohSelesai].map((c) => skemaStatusPublik.parse(c.status)), ...variasiPerStatus()].map(
    (status) => ({
      status,
      // Nomor contoh DEMO, bukan nomor pelanggan sungguhan.
      whatsappPemesan: "081200000099",
    }),
  );
}

function keadaan(): { data: EntriStatus[]; batas: PembatasLaju } {
  return simpanGlobal("dad:repositori-status", () => ({ data: buatData(), batas: new PembatasLaju(5, 15 * 60_000) }));
}

/**
 * Status untuk halaman `/toko/status/{kode}`; `undefined` bila kode salah, dicabut, atau IP sedang dibatasi
 * (halaman tidak ditemukan, tanpa membedakan alasannya).
 */
export async function bacaStatusPesanan(kode: string, klien: KlienStatus): Promise<StatusPublik | undefined> {
  if (!sumberApi()) return Promise.resolve(keadaan().data.find((e) => e.status.kode === kode)?.status);
  await connection();
  try {
    return (await bacaStatusPublik(ambilDb(), kode, klien)).status;
  } catch (e) {
    if (e instanceof GalatAplikasi && (e.kode === "TIDAK_DITEMUKAN" || e.kode === "TERLALU_BANYAK_PERMINTAAN")) return undefined;
    throw e;
  }
}

/** Lacak dengan nomor pesanan + 4 angka terakhir WhatsApp; pembatas laju per IP klien. */
export async function lacakPesanan(isi: unknown, klien: KlienStatus): Promise<HasilApi<{ kode: string }>> {
  const cek = periksaIsi(skemaPermintaanLacak, isi);
  if (!cek.ok) return Promise.resolve(cek);
  if (sumberApi()) {
    try {
      return berhasil(await lacakStatus(ambilDb(), cek.data, klien));
    } catch (e) {
      if (e instanceof GalatAplikasi) return gagal(e.kode, e.pesan);
      throw e;
    }
  }
  const kunciLaju = klien.ip;
  const { data, batas } = keadaan();
  if (!batas.boleh(kunciLaju)) return Promise.resolve(gagal("TERLALU_BANYAK_PERMINTAAN"));
  const entri = data.find((e) => e.status.nomor === cek.data.nomor);
  if (entri === undefined || !akhiranCocok(entri.whatsappPemesan, cek.data.akhiranWhatsapp)) {
    batas.catatGagal(kunciLaju);
    return Promise.resolve(gagal("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN));
  }
  return Promise.resolve(berhasil({ kode: entri.status.kode }));
}
