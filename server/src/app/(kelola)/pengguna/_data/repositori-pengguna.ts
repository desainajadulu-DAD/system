import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohBlokir from "@/kontrak/pengguna/contoh/blokir-berhasil.json";
import contohDaftar from "@/kontrak/pengguna/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/pengguna/contoh/detail-berhasil.json";
import contohNonaktif from "@/kontrak/pengguna/contoh/nonaktifkan-berhasil.json";
import {
  skemaDetailPengguna,
  skemaPermintaanAlasan,
  skemaPermintaanBuatPengguna,
  skemaPermintaanUbahPengguna,
  skemaRingkasanPengguna,
  type DetailPengguna,
  type PermintaanBuatPengguna,
  type PermintaanUbahPengguna,
  type RingkasanPengguna,
} from "@/kontrak/pengguna/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Repositori pengguna untuk tahap frontend TASK-018 (F-012). Data awal dari contoh kontrak; setiap
 * jawaban diperiksa skema kontrak agar layar tidak pernah menerima bentuk yang tidak akan dikirim API.
 * Di tahap backend antarmuka ini dipenuhi oleh pemanggil API `/api/v1/pengguna`.
 */
export interface RepositoriPengguna {
  daftar(pelaku: Pelaku): Promise<HasilApi<RingkasanPengguna[]>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPengguna>>;
  buat(
    pelaku: Pelaku,
    isi: PermintaanBuatPengguna,
  ): Promise<HasilApi<{ pengguna: DetailPengguna; kataSandiSementara: string }>>;
  ubah(pelaku: Pelaku, id: string, isi: PermintaanUbahPengguna): Promise<HasilApi<DetailPengguna>>;
  blokir(pelaku: Pelaku, id: string, alasan: string): Promise<HasilApi<DetailPengguna>>;
  bukaBlokir(pelaku: Pelaku, id: string, alasan: string): Promise<HasilApi<DetailPengguna>>;
  nonaktifkan(pelaku: Pelaku, id: string, alasan: string): Promise<HasilApi<DetailPengguna>>;
  cabutSesi(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPengguna>>;
}

/** Satu nomor HP untuk satu akun: `+628…`, `628…`, dan `08…` dianggap nomor yang sama. */
export function normalisasiNomorHp(nomor: string): string {
  return nomor.replace(/^\+?62/, "0");
}

/** Huruf dan angka yang tidak mudah tertukar saat dibacakan (tanpa 0/O, 1/l/I). */
const HURUF_SANDI = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function buatKataSandiSementara(panjang = 12): string {
  const acak = crypto.getRandomValues(new Uint32Array(panjang));
  return Array.from(acak, (n) => HURUF_SANDI[n % HURUF_SANDI.length]).join("");
}

/** Detail lengkap tiap akun contoh. Sesi perangkat dibuat dari ringkasan bila kontrak tidak memuat rinciannya. */
function dataAwal(): Map<string, DetailPengguna> {
  const peta = new Map<string, DetailPengguna>();
  for (const mentah of contohDaftar.pengguna) {
    const ringkasan = skemaRingkasanPengguna.parse(mentah);
    let detail: DetailPengguna;
    if (ringkasan.id === contohDetail.pengguna.id) {
      detail = skemaDetailPengguna.parse(contohDetail.pengguna);
    } else {
      const alasanStatus =
        ringkasan.status === "DIBLOKIR"
          ? contohBlokir.pengguna.alasanStatus
          : ringkasan.status === "NONAKTIF"
            ? contohNonaktif.pengguna.alasanStatus
            : null;
      detail = skemaDetailPengguna.parse({
        ...ringkasan,
        dibuat: "2026-12-01T09:00:00+07:00",
        alasanStatus,
        sesi: Array.from({ length: ringkasan.sesiAktif }, (_, i) => ({
          id: `ses-${ringkasan.id}-${String(i + 1)}`,
          namaPerangkat: i === 0 ? "HP utama" : `Perangkat ${String(i + 1)}`,
          dibuat: "2026-12-01T09:05:00+07:00",
          terakhirDipakai: ringkasan.terakhirAktif ?? "2026-12-01T09:05:00+07:00",
        })),
      });
    }
    peta.set(detail.id, detail);
  }
  return peta;
}

function ringkas(detail: DetailPengguna): RingkasanPengguna {
  const { id, nama, nomorHp, peran, status, sesiAktif, terakhirAktif } = detail;
  return { id, nama, nomorHp, peran, status, sesiAktif, terakhirAktif };
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriPengguna}. */
export function buatRepositoriPenggunaContoh(sekarang: () => Date = () => new Date()): RepositoriPengguna {
  const data = dataAwal();

  /** Pintu bersama setiap tindakan pada satu akun: hak akses, alasan, dan keberadaan akun. */
  function siapkan(pelaku: Pelaku, id: string, alasan?: string) {
    if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
    if (alasan !== undefined) {
      const cek = periksaIsi(skemaPermintaanAlasan, { alasan });
      if (!cek.ok) return cek;
    }
    const akun = data.get(id);
    if (!akun) return gagal("TIDAK_DITEMUKAN");
    return { ok: true as const, akun };
  }

  function simpan(akun: DetailPengguna): HasilApi<DetailPengguna> {
    const valid = skemaDetailPengguna.parse(akun);
    data.set(valid.id, valid);
    return berhasil(structuredClone(valid));
  }

  /** Ubah status akun; blokir dan nonaktif sekaligus mencabut semua sesi (AKS-04, AKS-07). */
  function gantiStatus(
    pelaku: Pelaku,
    id: string,
    alasan: string,
    dari: DetailPengguna["status"],
    ke: DetailPengguna["status"],
  ): HasilApi<DetailPengguna> {
    const siap = siapkan(pelaku, id, alasan);
    if (!siap.ok) return siap;
    if (id === pelaku.id) return gagal("TIDAK_BOLEH_AKUN_SENDIRI");
    // Nonaktif boleh dari aktif maupun diblokir; blokir dan buka blokir hanya dari status asalnya.
    const bolehDari = ke === "NONAKTIF" ? siap.akun.status !== "NONAKTIF" : siap.akun.status === dari;
    if (!bolehDari) return gagal("STATUS_AKUN_TIDAK_SESUAI");
    return simpan({
      ...siap.akun,
      status: ke,
      alasanStatus: ke === "AKTIF" ? null : alasan.trim(),
      sesi: ke === "AKTIF" ? siap.akun.sesi : [],
      sesiAktif: ke === "AKTIF" ? siap.akun.sesiAktif : 0,
    });
  }

  const sinkron: Sinkron<RepositoriPengguna> = {
    daftar(pelaku) {
      if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
      return berhasil([...data.values()].map(ringkas));
    },

    detail(pelaku, id) {
      const siap = siapkan(pelaku, id);
      if (!siap.ok) return siap;
      return berhasil(structuredClone(siap.akun));
    },

    buat(pelaku, isi) {
      if (pelaku.peran !== "OWNER") return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBuatPengguna, isi);
      if (!cek.ok) return cek;
      const nomorHp = normalisasiNomorHp(cek.data.nomorHp);
      if ([...data.values()].some((p) => normalisasiNomorHp(p.nomorHp) === nomorHp)) {
        return gagal("NOMOR_HP_SUDAH_DIPAKAI");
      }
      const hasil = simpan({
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        nama: cek.data.nama,
        nomorHp,
        peran: cek.data.peran,
        status: "AKTIF",
        sesiAktif: 0,
        terakhirAktif: null,
        dibuat: waktuWib(sekarang()),
        alasanStatus: null,
        sesi: [],
      });
      if (!hasil.ok) return hasil;
      return berhasil({ pengguna: hasil.data, kataSandiSementara: buatKataSandiSementara() }, 201);
    },

    ubah(pelaku, id, isi) {
      const siap = siapkan(pelaku, id);
      if (!siap.ok) return siap;
      const cek = periksaIsi(skemaPermintaanUbahPengguna, isi);
      if (!cek.ok) return cek;
      if (id === pelaku.id && cek.data.peran !== undefined && cek.data.peran !== siap.akun.peran) {
        return gagal("TIDAK_BOLEH_AKUN_SENDIRI");
      }
      return simpan({ ...siap.akun, nama: cek.data.nama ?? siap.akun.nama, peran: cek.data.peran ?? siap.akun.peran });
    },

    blokir(pelaku, id, alasan) {
      return gantiStatus(pelaku, id, alasan, "AKTIF", "DIBLOKIR");
    },

    bukaBlokir(pelaku, id, alasan) {
      return gantiStatus(pelaku, id, alasan, "DIBLOKIR", "AKTIF");
    },

    nonaktifkan(pelaku, id, alasan) {
      return gantiStatus(pelaku, id, alasan, "AKTIF", "NONAKTIF");
    },

    cabutSesi(pelaku, id) {
      const siap = siapkan(pelaku, id);
      if (!siap.ok) return siap;
      return simpan({ ...siap.akun, sesi: [], sesiAktif: 0 });
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori yang dipakai layar: satu per proses server, data contoh bertahan selama server hidup. */
export function repositoriPengguna(): RepositoriPengguna {
  return simpanGlobal("dad:repositori-pengguna", () => buatRepositoriPenggunaContoh());
}
