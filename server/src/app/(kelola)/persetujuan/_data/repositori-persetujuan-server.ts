import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal } from "@/contoh/repositori";
import { ambilDb } from "@/db/koneksi";
import { punyaHak } from "@/modul/akses/izin";
import { daftarPersetujuan, detailPersetujuan } from "@/modul/persetujuan/baca";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { GalatAplikasi } from "@/umum/galat";
import type { Pelaku } from "../../_umum/peran-contoh";
import type { RepositoriPersetujuan } from "./repositori-persetujuan";

/**
 * Repositori antrean persetujuan untuk sumber `api` (TASK-016, KB-K): memanggil layanan server yang sama dengan
 * `/api/v1/persetujuan`, dengan hak akses yang sama (APV LIHAT untuk membuka, APV SETUJUI untuk memutuskan),
 * tanpa lompatan HTTP ke server sendiri.
 */
async function jalankan<T>(pelaku: Pelaku, tindakan: "LIHAT" | "SETUJUI", kerja: () => Promise<T>): Promise<HasilApi<T>> {
  if (!(await punyaHak(ambilDb(), pelaku.peran, "APV", tindakan))) return gagal("AKSES_DITOLAK");
  try {
    return berhasil(await kerja());
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return { ok: false, status: galat.status, galat: { kode: galat.kode, pesan: galat.pesan } };
    throw galat;
  }
}

export function buatRepositoriPersetujuanServer(): RepositoriPersetujuan {
  return {
    daftar: (pelaku) => jalankan(pelaku, "LIHAT", () => daftarPersetujuan(ambilDb(), pelaku)),
    detail: (pelaku, id) => jalankan(pelaku, "LIHAT", () => detailPersetujuan(ambilDb(), pelaku, id)),
    putuskan: (pelaku, id, isi) =>
      jalankan(pelaku, "SETUJUI", () => putuskanPersetujuan(ambilDb(), { ...pelaku, perangkat: "Web manajemen" }, id, isi)),
  };
}
