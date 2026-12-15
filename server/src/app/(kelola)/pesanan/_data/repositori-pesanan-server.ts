import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { bacaDetailPesanan, daftarPesanan } from "@/modul/pesanan/baca";
import { ajukanPembatalan, bacaPratinjauPembatalan, jalankanPembatalan } from "@/modul/pesanan/pembatalan";
import { bacaPerubahanOrder, catatPerubahanOrder, tindakanPerubahanOrder } from "@/modul/pesanan/perubahan";
import { jalankanTindakanPesanan, ubahCatatanPesanan } from "@/modul/pesanan/simpan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPesanan } from "./repositori-pesanan";

/**
 * Repositori pesanan untuk sumber data `api` (TASK-042a): layar memanggil layanan server yang sama dengan
 * `/api/v1/pesanan/*` (TASK-034), dengan hak akses yang sama, tanpa lompatan HTTP ke server sendiri.
 * Pintu masuk PSN LIHAT; hak tiap tindakan, catatan (PSN KELOLA), dan penyaringan uang diperiksa layanan.
 */

async function jalankan<T>(kerja: () => Promise<T>): Promise<HasilApi<T>> {
  try {
    return berhasil(await kerja());
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

function boleh(pelaku: Pelaku, tindakan: "LIHAT" | "KELOLA"): Promise<boolean> {
  return punyaHak(ambilDb(), pelaku.peran, "PSN", tindakan);
}

export function buatRepositoriPesananServer(): RepositoriPesanan {
  return {
    async daftar(pelaku, kueri) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => daftarPesanan(ambilDb(), pelaku, kueri));
    },

    async detail(pelaku, id) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await bacaDetailPesanan(ambilDb(), pelaku, id)).pesanan);
    },

    async tindakan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await jalankanTindakanPesanan(ambilDb(), pelaku, id, isi)).pesanan);
    },

    async pratinjauPembatalan(pelaku, id) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      return jalankan(() => bacaPratinjauPembatalan(ambilDb(), pelaku, id));
    },

    async ajukanPembatalan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      return jalankan(() => ajukanPembatalan(ambilDb(), pelaku, id, isi));
    },

    async jalankanPembatalan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      return jalankan(() => jalankanPembatalan(ambilDb(), pelaku, id, isi));
    },

    // Perubahan order: hak tiap langkah (kelola, menilai dampak, lihat uang) diperiksa layanan.
    async bacaPerubahan(pelaku, id) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => bacaPerubahanOrder(ambilDb(), pelaku, id));
    },

    async catatPerubahan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK", "Hanya Owner, Manager, atau Admin yang mencatat permintaan perubahan.");
      return jalankan(() => catatPerubahanOrder(ambilDb(), pelaku, id, isi));
    },

    async tindakanPerubahan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => tindakanPerubahanOrder(ambilDb(), pelaku, id, isi));
    },

    async ubahCatatan(pelaku, id, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await ubahCatatanPesanan(ambilDb(), pelaku, id, isi)).pesanan);
    },
  };
}
