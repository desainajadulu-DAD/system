import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { bacaPenawaran } from "@/modul/penjualan/penawaran/baca";
import { bacaKonteksPenawaran, daftarPenawaran } from "@/modul/penjualan/penawaran/daftar";
import { buatInquiry, detailInquiry, ubahInquiry } from "@/modul/penjualan/inquiry";
import { buatPenawaran, kirimPenawaran, ubahPenawaran, versiBaruPenawaran } from "@/modul/penjualan/penawaran/simpan";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { tautanBaruPenawaran } from "@/modul/tautan/penawaran";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPenawaran } from "./repositori-penawaran";

/**
 * Repositori penawaran untuk sumber data `api` (TASK-042a): layar memanggil layanan server yang sama dengan
 * `/api/v1/penawaran/*` (TASK-031, TASK-033, TASK-034) dengan hak akses yang sama, tanpa lompatan HTTP.
 * Baca: PNW LIHAT. Kirim, versi baru, tautan baru: PNW KELOLA. Buat pesanan: PSN KELOLA.
 * TASK-042c: inquiry (detail, buat, ubah) dan penawaran (buat, ubah) memakai hak yang sama dengan `/api/v1/inquiry/*`
 * dan `/api/v1/penawaran/*`: detail PNW LIHAT, selebihnya PNW KELOLA.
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

    async detailInquiry(pelaku, id) {
      if (!(await boleh(pelaku, "PNW", "LIHAT"))) return gagal("AKSES_DITOLAK");
      const kelola = await boleh(pelaku, "PNW", "KELOLA");
      return jalankan(async () => ({ inquiry: (await detailInquiry(ambilDb(), id)).inquiry, demo: false, hak: { kelola } }));
    },

    async buatInquiry(pelaku, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await buatInquiry(ambilDb(), pelaku, isi, { perangkat: "Web manajemen" })).inquiry);
    },

    async ubahInquiry(pelaku, id, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await ubahInquiry(ambilDb(), pelaku, id, isi, { perangkat: "Web manajemen" })).inquiry);
    },

    async buat(pelaku, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await buatPenawaran(ambilDb(), pelaku, isi, { perangkat: "Web manajemen" })).penawaran);
    },

    async ubah(pelaku, id, isi) {
      if (!(await boleh(pelaku, "PNW", "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await ubahPenawaran(ambilDb(), pelaku, id, isi, { perangkat: "Web manajemen" })).penawaran);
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
