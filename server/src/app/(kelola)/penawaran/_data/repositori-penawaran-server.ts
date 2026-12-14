import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { bacaPenawaran } from "@/modul/penjualan/penawaran/baca";
import { bacaKonteksPenawaran, daftarPenawaran } from "@/modul/penjualan/penawaran/daftar";
import { kirimPenawaran, versiBaruPenawaran } from "@/modul/penjualan/penawaran/simpan";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { tautanBaruPenawaran } from "@/modul/tautan/penawaran";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPenawaran } from "./repositori-penawaran";

/**
 * Repositori penawaran untuk sumber data `api` (TASK-042a): layar memanggil layanan server yang sama dengan
 * `/api/v1/penawaran/*` (TASK-031, TASK-033, TASK-034) dengan hak akses yang sama, tanpa lompatan HTTP.
 * Baca: PNW LIHAT. Kirim, versi baru, tautan baru: PNW KELOLA. Buat pesanan: PSN KELOLA.
 */

async function jalankan<T>(kerja: () => Promise<T>): Promise<HasilApi<T>> {
  try {
    return berhasil(await kerja());
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

const boleh = (pelaku: Pelaku, modul: "PNW" | "PSN", tindakan: "LIHAT" | "KELOLA"): Promise<boolean> =>
  punyaHak(ambilDb(), pelaku.peran, modul, tindakan);

export function buatRepositoriPenawaranServer(): RepositoriPenawaran {
  return {
    async daftar(pelaku, kueri) {
      if (!(await boleh(pelaku, "PNW", "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => ({ ...(await daftarPenawaran(ambilDb(), kueri)), demo: false }));
    },

    async detail(pelaku, id) {
      if (!(await boleh(pelaku, "PNW", "LIHAT"))) return gagal("AKSES_DITOLAK");
      const [kelola, buatPesanan] = await Promise.all([boleh(pelaku, "PNW", "KELOLA"), boleh(pelaku, "PSN", "KELOLA")]);
      return jalankan(async () => {
        const sekarang = new Date();
        const [{ penawaran }, konteks] = await Promise.all([bacaPenawaran(ambilDb(), id, sekarang), bacaKonteksPenawaran(ambilDb(), id, sekarang)]);
        return { penawaran, konteks, demo: false, hak: { kelola, buatPesanan } };
      });
    },

    async kirim(pelaku, id, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await kirimPenawaran(ambilDb(), pelaku, id, isi)).penawaran);
    },

    async versiBaru(pelaku, id, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await versiBaruPenawaran(ambilDb(), pelaku, id, isi)).penawaran);
    },

    async tautanBaru(pelaku, id, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await tautanBaruPenawaran(ambilDb(), pelaku, id, isi, { perangkat: "Web manajemen" })).penawaran);
    },

    async buatPesanan(pelaku, penawaranId, isi) {
      if (!(await boleh(pelaku, "PSN", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => {
        const { pesanan } = await buatPesananDariPenawaran(ambilDb(), pelaku, penawaranId, isi);
        return { id: pesanan.id, nomor: pesanan.nomor };
      });
    },
  };
}
