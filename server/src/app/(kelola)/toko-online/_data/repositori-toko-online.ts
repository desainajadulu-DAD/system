import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, type Sinkron } from "@/contoh/repositori";
import contohBantuan from "@/kontrak/toko/contoh/bantuan-berhasil.json";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import { skemaProdukToko, skemaProfilToko, skemaTopikBantuan } from "@/kontrak/toko/kontrak";
import contohDaftar from "@/kontrak/toko-staf/contoh/daftar-berhasil.json";
import contohPermintaan from "@/kontrak/toko-staf/contoh/permintaan-penawaran-berhasil.json";
import {
  skemaPermintaanBuktiWhatsapp,
  skemaPermintaanCatatan,
  skemaPermintaanKasus,
  skemaPermintaanSelesaiKasus,
  skemaPermintaanVerifikasi,
  skemaPesananStaf,
  type Checklist,
  type PermintaanBuktiWhatsapp,
  type PermintaanCatatan,
  type PermintaanKasus,
  type PermintaanPenawaranStaf,
  type PermintaanSelesaiKasus,
  type PermintaanVerifikasi,
  type PesananStaf,
  type Rekonsiliasi,
} from "@/kontrak/toko-staf/kontrak";
import { GalatToko } from "@/modul/toko/galat";
import {
  bukaKasus,
  buatChecklist,
  buatRekonsiliasi,
  catatBuktiWhatsapp,
  PERAN_PANEL_TOKO,
  PERAN_VERIFIKASI,
  selesaikanKasus,
  tambahCatatan,
  verifikasiPembayaran,
} from "@/modul/toko/staf";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Repositori panel staf toko online untuk tahap frontend TASK-132. Data awal dari contoh kontrak
 * `toko-staf`; aturan dari `src/modul/toko/staf.ts`. Di TASK-135 antarmuka ini dipenuhi pemanggil API
 * `/api/v1/staf/toko/*` tanpa mengubah layar.
 */
export interface RepositoriTokoOnline {
  daftar(pelaku: Pelaku): Promise<HasilApi<PesananStaf[]>>;
  detail(pelaku: Pelaku, nomor: string): Promise<HasilApi<PesananStaf>>;
  verifikasi(pelaku: Pelaku, nomor: string, isi: PermintaanVerifikasi): Promise<HasilApi<PesananStaf>>;
  buktiWhatsapp(pelaku: Pelaku, nomor: string, isi: PermintaanBuktiWhatsapp): Promise<HasilApi<PesananStaf>>;
  catatan(pelaku: Pelaku, nomor: string, isi: PermintaanCatatan): Promise<HasilApi<PesananStaf>>;
  kasus(pelaku: Pelaku, nomor: string, isi: PermintaanKasus): Promise<HasilApi<PesananStaf>>;
  selesaiKasus(pelaku: Pelaku, nomor: string, idKasus: string, isi: PermintaanSelesaiKasus): Promise<HasilApi<PesananStaf>>;
  permintaanPenawaran(pelaku: Pelaku): Promise<HasilApi<PermintaanPenawaranStaf[]>>;
  rekonsiliasi(pelaku: Pelaku, tanggal: string): Promise<HasilApi<Rekonsiliasi>>;
  checklist(pelaku: Pelaku): Promise<HasilApi<Checklist>>;
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriTokoOnline}. */
export function buatRepositoriTokoOnlineContoh(sekarang: () => Date = () => new Date()): RepositoriTokoOnline {
  const data = new Map(contohDaftar.pesanan.map((p) => [p.pesanan.nomor, skemaPesananStaf.parse(p)]));
  /** Kunci idempotensi → nomor pesanan; kiriman ulang mengembalikan keadaan sekarang tanpa mengubah apa pun. */
  const kunciTerpakai = new Map<string, string>();

  function bolehPanel(pelaku: Pelaku): boolean {
    return PERAN_PANEL_TOKO.includes(pelaku.peran);
  }

  /** Jalankan satu perubahan: periksa peran, pesanan, idempotensi; ubah galat aturan menjadi galat API. */
  function ubah(
    pelaku: Pelaku,
    nomor: string,
    kunci: string,
    langkah: (s: PesananStaf, waktu: Date) => PesananStaf,
  ): HasilApi<PesananStaf> {
    if (!bolehPanel(pelaku)) return gagal("AKSES_DITOLAK");
    const s = data.get(nomor);
    if (!s) return gagal("TIDAK_DITEMUKAN");
    if (kunciTerpakai.get(kunci) === nomor) return berhasil(structuredClone(s));
    try {
      const baru = skemaPesananStaf.parse(langkah(s, sekarang()));
      data.set(nomor, baru);
      kunciTerpakai.set(kunci, nomor);
      return berhasil(structuredClone(baru));
    } catch (e) {
      if (e instanceof GalatToko) return gagal(e.kode, e.message);
      throw e;
    }
  }

  const sinkron: Sinkron<RepositoriTokoOnline> = {
    daftar(pelaku) {
      if (!bolehPanel(pelaku)) return gagal("AKSES_DITOLAK");
      const hasil = [...data.values()].sort((a, b) => b.pesanan.dibuatPada.localeCompare(a.pesanan.dibuatPada));
      return berhasil(structuredClone(hasil));
    },

    detail(pelaku, nomor) {
      if (!bolehPanel(pelaku)) return gagal("AKSES_DITOLAK");
      const s = data.get(nomor);
      return s ? berhasil(structuredClone(s)) : gagal("TIDAK_DITEMUKAN");
    },

    verifikasi(pelaku, nomor, isi) {
      const cek = periksaIsi(skemaPermintaanVerifikasi, isi);
      if (!cek.ok) return cek;
      return ubah(pelaku, nomor, cek.data.kunciIdempotensi, (s, w) => verifikasiPembayaran(s, cek.data, pelaku, w));
    },

    buktiWhatsapp(pelaku, nomor, isi) {
      const cek = periksaIsi(skemaPermintaanBuktiWhatsapp, isi);
      if (!cek.ok) return cek;
      return ubah(pelaku, nomor, cek.data.kunciIdempotensi, (s, w) => catatBuktiWhatsapp(s, cek.data, pelaku, w));
    },

    catatan(pelaku, nomor, isi) {
      const cek = periksaIsi(skemaPermintaanCatatan, isi);
      if (!cek.ok) return cek;
      return ubah(pelaku, nomor, cek.data.kunciIdempotensi, (s, w) => tambahCatatan(s, cek.data.isi, pelaku, w));
    },

    kasus(pelaku, nomor, isi) {
      const cek = periksaIsi(skemaPermintaanKasus, isi);
      if (!cek.ok) return cek;
      return ubah(pelaku, nomor, cek.data.kunciIdempotensi, (s, w) => bukaKasus(s, cek.data, pelaku, w));
    },

    selesaiKasus(pelaku, nomor, idKasus, isi) {
      const cek = periksaIsi(skemaPermintaanSelesaiKasus, isi);
      if (!cek.ok) return cek;
      return ubah(pelaku, nomor, cek.data.kunciIdempotensi, (s, w) =>
        selesaikanKasus(s, idKasus, cek.data.penyelesaian, pelaku, w),
      );
    },

    permintaanPenawaran(pelaku) {
      if (!bolehPanel(pelaku)) return gagal("AKSES_DITOLAK");
      return berhasil(structuredClone(contohPermintaan.permintaan) as PermintaanPenawaranStaf[]);
    },

    rekonsiliasi(pelaku, tanggal) {
      if (!PERAN_VERIFIKASI.includes(pelaku.peran)) return gagal("AKSES_DITOLAK");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return gagal("VALIDASI_GAGAL", "Tanggal tidak valid.");
      return berhasil(buatRekonsiliasi([...data.values()], tanggal));
    },

    checklist(pelaku) {
      if (!PERAN_VERIFIKASI.includes(pelaku.peran)) return gagal("AKSES_DITOLAK");
      return berhasil(
        buatChecklist(
          skemaProfilToko.parse(contohProfil.profil),
          contohKatalog.produk.map((p) => skemaProdukToko.parse(p)),
          contohBantuan.topik.map((t) => skemaTopikBantuan.parse(t)),
        ),
      );
    },
  };
  return jadikanJanji(sinkron);
}

export function repositoriTokoOnline(): RepositoriTokoOnline {
  return simpanGlobal("dad:repositori-toko-online", () => buatRepositoriTokoOnlineContoh());
}
