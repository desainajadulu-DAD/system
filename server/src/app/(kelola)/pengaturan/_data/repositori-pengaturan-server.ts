import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { daftarPengaturan, riwayatPengaturan } from "@/modul/pengaturan/baca";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPengaturan } from "./repositori-pengaturan";

/**
 * Repositori pengaturan sistem untuk sumber `api` (TASK-016 KB-K, keputusan N28): memanggil layanan server yang
 * sama dengan `/api/v1/pengaturan`, dengan hak akses yang sama (PGT LIHAT dan PGT KELOLA, hanya Owner).
 */
async function jalankan<T>(pelaku: Pelaku, tindakan: "LIHAT" | "KELOLA", kerja: () => Promise<T>): Promise<HasilApi<T>> {
  if (!(await punyaHak(ambilDb(), pelaku.peran, "PGT", tindakan))) return gagal("AKSES_DITOLAK");
  try {
    return berhasil(await kerja());
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

export function buatRepositoriPengaturanServer(): RepositoriPengaturan {
  return {
    daftar: (pelaku) => jalankan(pelaku, "LIHAT", () => daftarPengaturan(ambilDb(), new Date())),
    ubah: (pelaku, kunci, isi) => jalankan(pelaku, "KELOLA", () => ubahPengaturan(ambilDb(), { id: pelaku.id }, kunci, isi)),
    riwayat: (pelaku) => jalankan(pelaku, "LIHAT", () => riwayatPengaturan(ambilDb())),
  };
}
