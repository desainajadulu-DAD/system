import type { z } from "zod";
import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, type Sinkron } from "@/contoh/repositori";
import contohSesiOwner from "@/kontrak/akses/contoh/dua-langkah-berhasil.json";
import contohMasukOwner from "@/kontrak/akses/contoh/masuk-permintaan-owner.json";
import contohMasukAdmin from "@/kontrak/akses/contoh/masuk-permintaan-admin.json";
import contohMasukSelesai from "@/kontrak/akses/contoh/masuk-selesai.json";
import contohPendaftaran from "@/kontrak/akses/contoh/pendaftaran-dua-langkah-berhasil.json";
import {
  skemaPermintaanDuaLangkah,
  skemaPermintaanMasuk,
  skemaPermintaanPendaftaranDuaLangkah,
  skemaResponsPendaftaranDuaLangkah,
  skemaSesiBaru,
  type ResponsMasuk,
  type SesiBaru,
} from "@/kontrak/akses/kontrak";
import { buatRepositoriMasukServer } from "./repositori-masuk-server";

export type PendaftaranDuaLangkah = z.infer<typeof skemaResponsPendaftaranDuaLangkah>;

/**
 * Repositori halaman masuk (TASK-143). Pada data contoh, akun DEMO berasal dari contoh kontrak `akses`
 * (ditambah satu Manager DEMO); pada sumber data `api` dipenuhi layanan `src/modul/akses/`
 * (`repositori-masuk-server.ts`) tanpa mengubah layar.
 */
export interface RepositoriMasuk {
  masuk(isi: unknown): Promise<HasilApi<ResponsMasuk>>;
  daftarDuaLangkah(isi: unknown): Promise<HasilApi<PendaftaranDuaLangkah>>;
  verifikasiDuaLangkah(isi: unknown): Promise<HasilApi<SesiBaru>>;
}

interface AkunDemo {
  nomorHp: string;
  kataSandi: string;
  sesi: SesiBaru;
  /** `null` = tanpa dua langkah (peran selain Owner dan Manager). */
  duaLangkah: "AKTIF" | "BELUM_AKTIF" | null;
}

/** Kode TOTP DEMO dari contoh kontrak `dua-langkah-permintaan.json`. */
export const KODE_TOTP_DEMO = "246810";
const BATAS_GAGAL = 5;

/** Nomor HP disamakan ke bentuk 08… agar 628… dan +628… dikenali sama. */
function normalkanNomor(nomor: string): string {
  return nomor.replace(/^\+?62/, "0");
}

export function buatRepositoriMasukContoh(): RepositoriMasuk {
  const akun: AkunDemo[] = [
    {
      ...contohMasukOwner,
      sesi: skemaSesiBaru.parse(contohSesiOwner),
      duaLangkah: "AKTIF",
    },
    {
      nomorHp: "081200000002",
      kataSandi: "contoh-sandi-manager",
      sesi: {
        token: "contoh-token-sesi-manager-bukan-rahasia-0001",
        kedaluwarsa: "2027-01-07T08:00:00+07:00",
        pengguna: { id: "contoh-pengguna-manager", nama: "Manager Contoh", peran: "MANAGER" },
      },
      // DEMO: Manager belum mendaftarkan autentikator, untuk memperlihatkan langkah pendaftaran.
      duaLangkah: "BELUM_AKTIF",
    },
    { ...contohMasukAdmin, sesi: skemaSesiBaru.parse(contohMasukSelesai.sesi), duaLangkah: null },
  ];
  const gagalBeruntun = new Map<string, number>();
  /** Token tantangan → akun; satu kali pakai. */
  const tantangan = new Map<string, AkunDemo>();
  /** Token tantangan yang sudah melihat pendaftaran (DEMO: pendaftaran berlaku untuk tantangan itu saja). */
  const terdaftar = new Set<string>();
  let urut = 0;

  function catatGagal(a: AkunDemo): HasilApi<never> | null {
    const n = (gagalBeruntun.get(a.nomorHp) ?? 0) + 1;
    gagalBeruntun.set(a.nomorHp, n);
    return n >= BATAS_GAGAL ? gagal("AKUN_TERKUNCI") : null;
  }

  const sinkron: Sinkron<RepositoriMasuk> = {
    masuk(isi) {
      const cek = periksaIsi(skemaPermintaanMasuk, isi);
      if (!cek.ok) return cek;
      const nomor = normalkanNomor(cek.data.nomorHp);
      const a = akun.find((x) => x.nomorHp === nomor);
      if (!a) return gagal("KREDENSIAL_SALAH");
      if ((gagalBeruntun.get(a.nomorHp) ?? 0) >= BATAS_GAGAL) return gagal("AKUN_TERKUNCI");
      if (a.kataSandi !== cek.data.kataSandi) return catatGagal(a) ?? gagal("KREDENSIAL_SALAH");
      gagalBeruntun.delete(a.nomorHp);
      if (a.duaLangkah === null) return berhasil({ langkah: "selesai", sesi: a.sesi });
      urut += 1;
      const token = `contoh-token-tantangan-bukan-rahasia-${String(urut).padStart(4, "0")}`;
      tantangan.set(token, a);
      return berhasil({ langkah: "verifikasi_dua_langkah", tokenTantangan: token, kedaluwarsa: "2027-01-07T08:05:00+07:00" });
    },

    daftarDuaLangkah(isi) {
      const cek = periksaIsi(skemaPermintaanPendaftaranDuaLangkah, isi);
      if (!cek.ok) return cek;
      const a = tantangan.get(cek.data.tokenTantangan);
      if (!a) return gagal("TANTANGAN_KEDALUWARSA");
      if (a.duaLangkah === "AKTIF" || terdaftar.has(cek.data.tokenTantangan)) return gagal("DUA_LANGKAH_SUDAH_AKTIF");
      terdaftar.add(cek.data.tokenTantangan);
      return berhasil(skemaResponsPendaftaranDuaLangkah.parse(contohPendaftaran));
    },

    verifikasiDuaLangkah(isi) {
      const cek = periksaIsi(skemaPermintaanDuaLangkah, isi);
      if (!cek.ok) return cek;
      const a = tantangan.get(cek.data.tokenTantangan);
      if (!a) return gagal("TANTANGAN_KEDALUWARSA");
      if (a.duaLangkah !== "AKTIF" && !terdaftar.has(cek.data.tokenTantangan)) return gagal("DUA_LANGKAH_BELUM_AKTIF");
      if (cek.data.kode !== KODE_TOTP_DEMO) return catatGagal(a) ?? gagal("KODE_VERIFIKASI_SALAH");
      gagalBeruntun.delete(a.nomorHp);
      tantangan.delete(cek.data.tokenTantangan);
      return berhasil(a.sesi);
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori sesuai sumber data: akun DEMO pada `contoh`, layanan akses dan basis data pada `api`. */
export function repositoriMasuk(): RepositoriMasuk {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriMasukServer();
  return simpanGlobal("dad:repositori-masuk", () => buatRepositoriMasukContoh());
}
