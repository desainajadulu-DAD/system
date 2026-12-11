import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, periksaIsi, simpanGlobal } from "@/contoh/repositori";
import contohCetak from "@/kontrak/status-pesanan/contoh/status-cetak-produksi.json";
import contohGabungan from "@/kontrak/status-pesanan/contoh/status-gabungan.json";
import contohProyek from "@/kontrak/status-pesanan/contoh/status-proyek-menunggu-dp.json";
import contohSelesai from "@/kontrak/status-pesanan/contoh/status-selesai.json";
import { skemaPermintaanLacak, skemaStatusPublik, type StatusPublik } from "@/kontrak/status-pesanan/kontrak";
import { akhiranCocok, PembatasLaju } from "@/modul/status-pesanan/status-publik";

/**
 * Repositori tautan status untuk tahap frontend (TASK-058): data contoh kontrak `status-pesanan`.
 * Di tahap backend diganti panggilan `/api/v1/status/*` tanpa mengubah layar.
 * Nomor WhatsApp pemesan hanya ada di sini (sisi server) untuk mencocokkan 4 angka terakhir;
 * tidak pernah dikirim ke browser.
 */
interface EntriStatus {
  status: StatusPublik;
  whatsappPemesan: string;
}

const PESAN_TIDAK_DITEMUKAN = "Pesanan tidak ditemukan. Periksa nomor pesanan dan 4 angka terakhir WhatsApp Anda.";

function buatData(): EntriStatus[] {
  return [contohCetak, contohProyek, contohGabungan, contohSelesai].map((c) => ({
    status: skemaStatusPublik.parse(c.status),
    // Nomor contoh DEMO, bukan nomor pelanggan sungguhan.
    whatsappPemesan: "081200000099",
  }));
}

function keadaan(): { data: EntriStatus[]; batas: PembatasLaju } {
  return simpanGlobal("dad:repositori-status", () => ({ data: buatData(), batas: new PembatasLaju(5, 15 * 60_000) }));
}

export async function bacaStatusPesanan(kode: string): Promise<StatusPublik | undefined> {
  return Promise.resolve(keadaan().data.find((e) => e.status.kode === kode)?.status);
}

/** Lacak dengan nomor pesanan + 4 angka terakhir WhatsApp; `kunciLaju` biasanya alamat IP. */
export async function lacakPesanan(isi: unknown, kunciLaju: string): Promise<HasilApi<{ kode: string }>> {
  const cek = periksaIsi(skemaPermintaanLacak, isi);
  if (!cek.ok) return Promise.resolve(cek);
  const { data, batas } = keadaan();
  if (!batas.boleh(kunciLaju)) return Promise.resolve(gagal("TERLALU_BANYAK_PERMINTAAN"));
  const entri = data.find((e) => e.status.nomor === cek.data.nomor);
  if (entri === undefined || !akhiranCocok(entri.whatsappPemesan, cek.data.akhiranWhatsapp)) {
    batas.catatGagal(kunciLaju);
    return Promise.resolve(gagal("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN));
  }
  return Promise.resolve(berhasil({ kode: entri.status.kode }));
}
