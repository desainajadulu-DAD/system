import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { buatPelanggan, cekWhatsappPelanggan, daftarPelanggan, detailPelanggan, ubahPelanggan } from "@/modul/pelanggan/pelanggan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPelanggan } from "./repositori-pelanggan";

/**
 * Repositori pelanggan untuk sumber data `api` (TASK-024, KB-K): layar memanggil layanan server yang sama dengan
 * `/api/v1/pelanggan/*`, dengan hak akses yang sama (PLG LIHAT dan KELOLA), tanpa lompatan HTTP ke server sendiri.
 * Pelaku selalu berasal dari sesi login (`wajibPelaku`), bukan dari cookie peran contoh.
 */

async function jalankan<T>(kerja: () => Promise<T>, status = 200): Promise<HasilApi<T>> {
  try {
    return berhasil(await kerja(), status);
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

function boleh(pelaku: Pelaku, tindakan: "LIHAT" | "KELOLA"): Promise<boolean> {
  return punyaHak(ambilDb(), pelaku.peran, "PLG", tindakan);
}

export function buatRepositoriPelangganServer(): RepositoriPelanggan {
  return {
    async daftar(pelaku, kueri) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await daftarPelanggan(ambilDb(), kueri)).pelanggan);
    },

    async cekWhatsapp(pelaku, nomor) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(() => cekWhatsappPelanggan(ambilDb(), { nomor }));
    },

    async detail(pelaku, id) {
      if (!(await boleh(pelaku, "LIHAT"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await detailPelanggan(ambilDb(), id)).pelanggan);
    },

    async buat(pelaku, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await buatPelanggan(ambilDb(), pelaku, isi)).pelanggan, 201);
    },

    async ubah(pelaku, id, isi) {
      if (!(await boleh(pelaku, "KELOLA"))) return gagal("AKSES_DITOLAK");
      return jalankan(async () => (await ubahPelanggan(ambilDb(), pelaku, id, isi)).pelanggan);
    },
  };
}
