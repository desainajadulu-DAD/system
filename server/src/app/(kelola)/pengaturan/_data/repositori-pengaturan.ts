import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, tanggalWib, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/pengaturan/contoh/daftar-berhasil.json";
import contohRiwayat from "@/kontrak/pengaturan/contoh/riwayat-berhasil.json";
import {
  nilaiSesuaiJenis,
  skemaPengaturan,
  skemaPermintaanUbahPengaturan,
  skemaRiwayatPengaturan,
  type Pengaturan,
  type RiwayatPengaturan,
} from "@/kontrak/pengaturan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPengaturanServer } from "./repositori-pengaturan-server";

/**
 * Repositori pengaturan untuk tahap frontend TASK-018 (F-015; PGT-01 sampai PGT-03). Nilai awal dari
 * contoh kontrak, yang bersumber dari keputusan Owner; pengaturan yang belum diputuskan tetap `null`.
 */
export interface RepositoriPengaturan {
  daftar(pelaku: Pelaku): Promise<HasilApi<Pengaturan[]>>;
  ubah(
    pelaku: Pelaku,
    kunci: string,
    isi: { nilai: unknown; berlakuMulai: string; alasan: string },
  ): Promise<HasilApi<Pengaturan>>;
  riwayat(pelaku: Pelaku): Promise<HasilApi<RiwayatPengaturan[]>>;
}

export function buatRepositoriPengaturanContoh(sekarang: () => Date = () => new Date()): RepositoriPengaturan {
  const data = new Map<string, Pengaturan>(
    contohDaftar.pengaturan.map((p) => {
      const item = skemaPengaturan.parse(p);
      return [item.kunci, item];
    }),
  );
  const riwayat: RiwayatPengaturan[] = contohRiwayat.riwayat.map((r) => skemaRiwayatPengaturan.parse(r));
  let nomorRiwayat = riwayat.length;

  /** Perubahan terjadwal yang tanggalnya sudah tiba menggantikan nilai berlaku (PGT-02). */
  function terapkanJadwal(): void {
    const hariIni = tanggalWib(sekarang());
    for (const item of data.values()) {
      const jadwal = item.terjadwal;
      if (jadwal === null || jadwal.berlakuMulai > hariIni) continue;
      data.set(
        item.kunci,
        skemaPengaturan.parse({
          ...item,
          nilai: jadwal.nilai,
          berlakuSejak: jadwal.berlakuMulai,
          diubahOleh: jadwal.diubahOleh,
          diubahPada: jadwal.diubahPada,
          terjadwal: null,
        }),
      );
    }
  }

  const sinkron: Sinkron<RepositoriPengaturan> = {
    daftar(pelaku) {
      if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
      terapkanJadwal();
      return berhasil(structuredClone([...data.values()]));
    },

    ubah(pelaku, kunci, isi) {
      if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahPengaturan, isi);
      if (!cek.ok) return cek;
      terapkanJadwal();
      const item = data.get(kunci);
      if (item === undefined) return gagal("TIDAK_DITEMUKAN");
      if (!nilaiSesuaiJenis(item.jenis, cek.data.nilai)) {
        return gagal("VALIDASI_GAGAL", "Nilai tidak sesuai jenis pengaturan ini.");
      }
      const waktu = sekarang();
      const hariIni = tanggalWib(waktu);
      if (cek.data.berlakuMulai < hariIni) {
        return gagal("VALIDASI_GAGAL", "Tanggal berlaku tidak boleh sebelum hari ini.");
      }

      const oleh = { id: pelaku.id, nama: pelaku.nama };
      const diubahPada = waktuWib(waktu);
      const langsung = cek.data.berlakuMulai === hariIni;
      // Perubahan langsung mengganti nilai berlaku; perubahan mendatang menggantikan jadwal sebelumnya.
      const baru = skemaPengaturan.parse(
        langsung
          ? { ...item, nilai: cek.data.nilai, berlakuSejak: hariIni, diubahOleh: oleh, diubahPada }
          : { ...item, terjadwal: { nilai: cek.data.nilai, berlakuMulai: cek.data.berlakuMulai, diubahOleh: oleh, diubahPada } },
      );
      data.set(kunci, baru);

      nomorRiwayat += 1;
      riwayat.unshift(
        skemaRiwayatPengaturan.parse({
          id: `rwy-${String(nomorRiwayat).padStart(3, "0")}`,
          kunci: item.kunci,
          label: item.label,
          jenis: item.jenis,
          nilaiLama: item.nilai,
          nilaiBaru: cek.data.nilai,
          pengubah: oleh,
          waktu: diubahPada,
          berlakuMulai: cek.data.berlakuMulai,
          alasan: cek.data.alasan,
        }),
      );
      return berhasil(structuredClone(baru));
    },

    riwayat(pelaku) {
      if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
      return berhasil(structuredClone(riwayat));
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori yang dipakai layar: satu per proses server. */
export function repositoriPengaturan(): RepositoriPengaturan {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPengaturanServer();
  return simpanGlobal("dad:repositori-pengaturan", () => buatRepositoriPengaturanContoh());
}
