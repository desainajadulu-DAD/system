import { normalisasiNomorWhatsApp } from "@/komponen/tautan-whatsapp";
import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/pelanggan/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/pelanggan/contoh/detail-berhasil.json";
import {
  skemaDetailPelanggan,
  skemaKueriCekWhatsapp,
  skemaKueriDaftarPelanggan,
  skemaPermintaanBuatPelanggan,
  skemaPermintaanUbahPelanggan,
  skemaRingkasanPelanggan,
  type AlamatPelanggan,
  type DetailPelanggan,
  type Izin,
  type KueriDaftarPelanggan,
  type PermintaanBuatPelanggan,
  type PermintaanUbahPelanggan,
  type RingkasanPelanggan,
} from "@/kontrak/pelanggan/kontrak";
import { bacaTitikMaps } from "@/umum/titik-maps";
import type { PeranInternal } from "../../_umum/menu-peran";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPelangganServer } from "./repositori-pelanggan-server";

/**
 * Repositori pelanggan untuk tahap frontend TASK-025a (F-021). Data awal dari contoh kontrak; setiap jawaban
 * diperiksa skema kontrak agar layar tidak pernah menerima bentuk yang tidak akan dikirim API.
 * Sumber `api` (TASK-024): layanan server `/api/v1/pelanggan`, lihat `repositori-pelanggan-server.ts`.
 */
export interface RepositoriPelanggan {
  daftar(pelaku: Pelaku, kueri: KueriDaftarPelanggan): Promise<HasilApi<RingkasanPelanggan[]>>;
  cekWhatsapp(pelaku: Pelaku, nomor: string): Promise<HasilApi<{ terdaftar: { id: string; nama: string } | null }>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPelanggan>>;
  buat(pelaku: Pelaku, isi: PermintaanBuatPelanggan): Promise<HasilApi<DetailPelanggan>>;
  ubah(pelaku: Pelaku, id: string, isi: PermintaanUbahPelanggan): Promise<HasilApi<DetailPelanggan>>;
}

/** Matriks hak akses migrasi 0005 untuk modul PLG: Owner dan Admin mengelola, Manager hanya melihat. */
const BOLEH_LIHAT: ReadonlySet<PeranInternal> = new Set(["OWNER", "ADMIN", "MANAGER"]);
const BOLEH_KELOLA: ReadonlySet<PeranInternal> = new Set(["OWNER", "ADMIN"]);

export function bolehKelolaPelanggan(peran: PeranInternal): boolean {
  return BOLEH_KELOLA.has(peran);
}

const IZIN_BELUM_DIUBAH: Izin = { aktif: false, diubahPada: null, sumber: null };

/** Angka saja, dalam bentuk `62…`, agar `0812…`, `62812…`, dan `0812 0000…` cocok satu sama lain. */
function digitPencarian(teks: string): string {
  const angka = teks.replace(/\D/g, "");
  return angka.startsWith("0") ? `62${angka.slice(1)}` : angka;
}

function cocok(p: RingkasanPelanggan, cari: string): boolean {
  const kata = cari.trim().toLocaleLowerCase("id");
  if (kata === "") return true;
  if (p.nama.toLocaleLowerCase("id").includes(kata)) return true;
  if (p.namaUsaha?.toLocaleLowerCase("id").includes(kata) === true) return true;
  // Pencarian nomor hanya bila yang diketik memang angka (minimal 4 digit), bukan nama.
  if (!/^[\d\s+()-]+$/.test(kata)) return false;
  const digit = kata.replace(/\D/g, "");
  if (digit.length < 4) return false;
  return p.whatsapp.includes(digit) || p.whatsapp.includes(digitPencarian(kata));
}

function ringkas(d: DetailPelanggan): RingkasanPelanggan {
  const { id, nama, namaUsaha, whatsapp, jenis, sumber, jumlahPesanan, saldoRp, terakhirTransaksi } = d;
  return { id, nama, namaUsaha, whatsapp, jenis, sumber, jumlahPesanan, saldoRp, terakhirTransaksi };
}

function dataAwal(): Map<string, DetailPelanggan> {
  const peta = new Map<string, DetailPelanggan>();
  for (const mentah of contohDaftar.pelanggan) {
    const ringkasan = skemaRingkasanPelanggan.parse(mentah);
    const detail =
      ringkasan.id === contohDetail.pelanggan.id
        ? skemaDetailPelanggan.parse(contohDetail.pelanggan)
        : skemaDetailPelanggan.parse({
            ...ringkasan,
            dibuat: "2026-12-01T08:45:00+07:00",
            diubah: "2026-12-01T08:45:00+07:00",
            alamat: [],
            izin: { promosiWhatsapp: IZIN_BELUM_DIUBAH, portofolio: IZIN_BELUM_DIUBAH },
            riwayat: [],
          });
    peta.set(detail.id, detail);
  }
  return peta;
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriPelanggan}. */
export function buatRepositoriPelangganContoh(sekarang: () => Date = () => new Date()): RepositoriPelanggan {
  const data = dataAwal();
  /** Hasil `buat` per kunci idempotensi: kiriman ulang yang sama tidak membuat pelanggan ganda. */
  const sudahDibuat = new Map<string, string>();
  let urutan = data.size;

  function bolehLihat(pelaku: Pelaku): boolean {
    return BOLEH_LIHAT.has(pelaku.peran);
  }

  function pemilikNomor(nomor62: string, kecualiId?: string): DetailPelanggan | undefined {
    return [...data.values()].find((p) => p.id !== kecualiId && normalisasiNomorWhatsApp(p.whatsapp) === nomor62);
  }

  /** Izin berubah: catat waktu dan sumber STAF. Tidak berubah: biarkan catatan lamanya. */
  function izinBaru(lama: Izin, aktif: boolean, waktu: string): Izin {
    if (lama.aktif === aktif) return lama;
    return { aktif, diubahPada: waktu, sumber: "STAF" };
  }

  function alamatBaru(isi: PermintaanUbahPelanggan["alamat"]): AlamatPelanggan[] {
    return isi.map((a) => {
      urutan += 1;
      const titik = a.tautanMaps === null ? null : bacaTitikMaps(a.tautanMaps);
      return {
        id: `alm-${String(urutan)}-${crypto.randomUUID().slice(0, 6)}`,
        label: a.label,
        alamat: a.alamat,
        tautanMaps: a.tautanMaps,
        titik: titik?.ok === true ? titik.titik : null,
      };
    });
  }

  function simpan(pelanggan: DetailPelanggan, status = 200): HasilApi<DetailPelanggan> {
    const valid = skemaDetailPelanggan.parse(pelanggan);
    data.set(valid.id, valid);
    return berhasil(structuredClone(valid), status);
  }

  const sinkron: Sinkron<RepositoriPelanggan> = {
    daftar(pelaku, kueri) {
      if (!bolehLihat(pelaku)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaKueriDaftarPelanggan, kueri);
      if (!cek.ok) return cek;
      const { cari = "", jenis } = cek.data;
      const hasil = [...data.values()]
        .map(ringkas)
        .filter((p) => (jenis === undefined || p.jenis === jenis) && cocok(p, cari))
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
      return berhasil(hasil);
    },

    cekWhatsapp(pelaku, nomor) {
      if (!bolehLihat(pelaku)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaKueriCekWhatsapp, { nomor });
      if (!cek.ok) return cek;
      const pemilik = pemilikNomor(normalisasiNomorWhatsApp(cek.data.nomor) ?? cek.data.nomor);
      return berhasil({ terdaftar: pemilik === undefined ? null : { id: pemilik.id, nama: pemilik.nama } });
    },

    detail(pelaku, id) {
      if (!bolehLihat(pelaku)) return gagal("AKSES_DITOLAK");
      const pelanggan = data.get(id);
      if (!pelanggan) return gagal("TIDAK_DITEMUKAN");
      return berhasil(structuredClone(pelanggan));
    },

    buat(pelaku, isi) {
      if (!BOLEH_KELOLA.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBuatPelanggan, isi);
      if (!cek.ok) return cek;
      const lama = sudahDibuat.get(cek.data.kunciIdempotensi);
      const sudahAda = lama === undefined ? undefined : data.get(lama);
      if (sudahAda) return berhasil(structuredClone(sudahAda), 201);

      const whatsapp = normalisasiNomorWhatsApp(cek.data.whatsapp) ?? cek.data.whatsapp;
      if (pemilikNomor(whatsapp)) return gagal("NOMOR_WA_SUDAH_TERDAFTAR");
      const waktu = waktuWib(sekarang());
      urutan += 1;
      const hasil = simpan(
        {
          id: `plg-${String(urutan).padStart(2, "0")}-${crypto.randomUUID().slice(0, 6)}`,
          nama: cek.data.nama,
          namaUsaha: cek.data.namaUsaha,
          whatsapp,
          jenis: cek.data.jenis,
          sumber: cek.data.sumber,
          jumlahPesanan: 0,
          saldoRp: 0,
          terakhirTransaksi: null,
          dibuat: waktu,
          diubah: waktu,
          alamat: alamatBaru(cek.data.alamat),
          izin: {
            promosiWhatsapp: izinBaru(IZIN_BELUM_DIUBAH, cek.data.izin.promosiWhatsapp, waktu),
            portofolio: izinBaru(IZIN_BELUM_DIUBAH, cek.data.izin.portofolio, waktu),
          },
          riwayat: [],
        },
        201,
      );
      if (hasil.ok) sudahDibuat.set(cek.data.kunciIdempotensi, hasil.data.id);
      return hasil;
    },

    ubah(pelaku, id, isi) {
      if (!BOLEH_KELOLA.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const lama = data.get(id);
      if (!lama) return gagal("TIDAK_DITEMUKAN");
      const cek = periksaIsi(skemaPermintaanUbahPelanggan, isi);
      if (!cek.ok) return cek;
      const whatsapp = normalisasiNomorWhatsApp(cek.data.whatsapp) ?? cek.data.whatsapp;
      if (pemilikNomor(whatsapp, id)) return gagal("NOMOR_WA_SUDAH_TERDAFTAR");
      const waktu = waktuWib(sekarang());
      return simpan({
        ...lama,
        nama: cek.data.nama,
        namaUsaha: cek.data.namaUsaha,
        whatsapp,
        jenis: cek.data.jenis,
        sumber: cek.data.sumber,
        diubah: waktu,
        alamat: alamatBaru(cek.data.alamat),
        izin: {
          promosiWhatsapp: izinBaru(lama.izin.promosiWhatsapp, cek.data.izin.promosiWhatsapp, waktu),
          portofolio: izinBaru(lama.izin.portofolio, cek.data.izin.portofolio, waktu),
        },
      });
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori yang dipakai layar: basis data pada sumber `api`; selain itu data contoh satu per proses server. */
export function repositoriPelanggan(): RepositoriPelanggan {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPelangganServer();
  return simpanGlobal("dad:repositori-pelanggan", () => buatRepositoriPelangganContoh());
}
