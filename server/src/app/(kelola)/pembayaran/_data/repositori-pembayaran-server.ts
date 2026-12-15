import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { balikPembayaran } from "@/modul/keuangan/koreksi/pembalik";
import { ajukanRefund, catatTransferRefund } from "@/modul/keuangan/koreksi/refund";
import { bacaDetailRefund } from "@/modul/keuangan/koreksi/refund-baca";
import { bacaDetailPembayaran, bacaKeuanganPesanan } from "@/modul/keuangan/pembayaran/baca";
import { catatPembayaran } from "@/modul/keuangan/pembayaran/catat";
import { daftarPembayaran } from "@/modul/keuangan/pembayaran/daftar";
import { verifikasiPembayaran } from "@/modul/keuangan/pembayaran/verifikasi";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPembayaran } from "./repositori-pembayaran";

/**
 * Repositori pembayaran untuk sumber data `api` (TASK-038b; KB-K): layar memanggil layanan server yang sama dengan
 * `/api/v1/pembayaran/*`, `/api/v1/pesanan/{id}/pembayaran`, dan `/api/v1/refund/*` (TASK-036 sampai TASK-038),
 * dengan hak akses yang sama, tanpa lompatan HTTP ke server sendiri. Pintu masuk BYR LIHAT; hak tiap tindakan
 * (KELOLA untuk catat dan ajukan refund, SETUJUI untuk verifikasi, balik, dan catat transfer) diperiksa layanan.
 *
 * Foto bukti belum bisa disimpan sampai penyimpanan berkas tersedia (TASK-050, keputusan N56 dan N62), jadi
 * `unggahBukti` menjawab jujur bahwa foto belum terkirim. Pembayaran tetap tercatat dan menunggu verifikasi dari
 * mutasi rekening; foto tidak pernah menjadi dasar verifikasi.
 */

export const PESAN_FOTO_BELUM_AKTIF =
  "Penyimpanan foto bukti belum aktif. Simpan foto di HP dulu; pembayaran tetap diverifikasi dari mutasi rekening.";

async function jalankan<T>(kerja: () => Promise<T>, status = 200): Promise<HasilApi<T>> {
  try {
    return berhasil(await kerja(), status);
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

function bolehLihat(pelaku: Pelaku): Promise<boolean> {
  return punyaHak(ambilDb(), pelaku.peran, "BYR", "LIHAT");
}

export function buatRepositoriPembayaranServer(): RepositoriPembayaran {
  return {
    async daftar(pelaku, kueri) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(() => daftarPembayaran(ambilDb(), pelaku, kueri));
    },

    async detail(pelaku, id) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await bacaDetailPembayaran(ambilDb(), pelaku, id)).pembayaran);
    },

    async verifikasi(pelaku, id, isi) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await verifikasiPembayaran(ambilDb(), pelaku, id, isi)).pembayaran);
    },

    async balik(pelaku, id, isi) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await balikPembayaran(ambilDb(), pelaku, id, isi)).pembayaran);
    },

    async keuangan(pelaku, pesananId) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await bacaKeuanganPesanan(ambilDb(), pelaku, pesananId)).keuangan);
    },

    async catat(pelaku, pesananId, isi) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await catatPembayaran(ambilDb(), pelaku, pesananId, isi)).pembayaran, 201);
    },

    async unggahBukti(pelaku) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return gagal("BERKAS_TIDAK_DIDUKUNG", PESAN_FOTO_BELUM_AKTIF);
    },

    async ajukanRefund(pelaku, pesananId, isi) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await ajukanRefund(ambilDb(), pelaku, pesananId, isi)).refund, 201);
    },

    async detailRefund(pelaku, id) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await bacaDetailRefund(ambilDb(), pelaku, id)).refund);
    },

    async catatTransferRefund(pelaku, id, isi) {
      if (!(await bolehLihat(pelaku))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await catatTransferRefund(ambilDb(), pelaku, id, isi)).refund);
    },
  };
}
