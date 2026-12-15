import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, periksaIsi, waktuWib } from "@/contoh/repositori";
import {
  skemaPermintaanAjukanPembatalan,
  skemaPermintaanJalankanPembatalan,
  type Pembatalan,
  type ResponsPembatalan,
} from "@/kontrak/pembatalan-pesanan/kontrak";
import type { DetailPesanan } from "@/kontrak/pesanan/kontrak";
import { alasanTidakBolehBatal, hitungRingkasanPembatalan, tentukanLangkah } from "@/modul/pesanan/pembatalan-aturan";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Pembatalan pesanan untuk sumber data contoh (TASK-043a; PSN-07). Aturannya sama dengan server
 * (`modul/pesanan/pembatalan-aturan.ts`). Data contoh tidak punya antrean persetujuan, jadi pengajuan Admin atau
 * Manager tetap "Menunggu persetujuan"; Owner membatalkan langsung seperti di server.
 */

export interface AksesPesananContoh {
  cari(id: string): DetailPesanan | undefined;
  simpan(p: DetailPesanan): DetailPesanan;
  bolehKelola(pelaku: Pelaku): boolean;
}

export interface PembatalanContoh {
  pratinjau(pelaku: Pelaku, id: string): HasilApi<ResponsPembatalan>;
  ajukan(pelaku: Pelaku, id: string, isi: unknown): HasilApi<ResponsPembatalan>;
  jalankan(pelaku: Pelaku, id: string, isi: unknown): HasilApi<ResponsPembatalan>;
}

export function buatPembatalanContoh(akses: AksesPesananContoh): PembatalanContoh {
  const terakhir = new Map<string, Pembatalan>();
  const jawabanKunci = new Map<string, HasilApi<ResponsPembatalan>>();
  let urutanApv = 0;

  const ringkasan = (p: DetailPesanan) =>
    hitungRingkasanPembatalan({
      pekerjaan: p.pekerjaan.map((k) => ({ jalur: k.jalur, status: k.status })),
      totalRp: p.pembayaran?.totalRp ?? 0,
      dpSyaratRp: p.pembayaran?.dpSyaratRp ?? 0,
      terverifikasiRp: p.pembayaran?.terverifikasiRp ?? 0,
      menungguVerifikasiRp: p.pembayaran?.menungguVerifikasiRp ?? 0,
    });

  const susun = (pelaku: Pelaku, p: DetailPesanan): ResponsPembatalan => {
    const r = ringkasan(p);
    const b = terakhir.get(p.id) ?? null;
    const { langkah, alasanTidakBoleh } = tentukanLangkah(p.status, b?.status ?? null, alasanTidakBolehBatal(p.status, r.pekerjaan, r.menungguVerifikasiRp));
    return {
      demo: p.demo,
      pesanan: { id: p.id, nomor: p.nomor, judul: p.judul, status: p.status, versiData: p.versiData, pelanggan: p.pelanggan },
      ringkasan: r,
      butuhPersetujuan: pelaku.peran !== "OWNER",
      langkah,
      alasanTidakBoleh,
      terakhir: b,
    };
  };

  const batalkan = (p: DetailPesanan, alasan: string): DetailPesanan => {
    const waktu = waktuWib(new Date());
    const oleh = { id: "pgn-demo-anda", nama: "Anda (DEMO)" };
    return akses.simpan({
      ...p,
      status: "DIBATALKAN",
      pekerjaan: p.pekerjaan.map((k) => ({ ...k, status: "DIBATALKAN" })),
      riwayat: [...p.riwayat, { status: "DIBATALKAN", jalur: null, pada: waktu, oleh, catatan: alasan }],
      tindakan: [],
      versiData: p.versiData + 1,
      diubahPada: waktu,
    });
  };

  /** Satu jawaban per kunci idempotensi, seperti server. */
  const sekali = (pelaku: Pelaku, kunci: string, kerja: () => HasilApi<ResponsPembatalan>): HasilApi<ResponsPembatalan> => {
    const k = `${pelaku.id}:${kunci}`;
    const lama = jawabanKunci.get(k);
    if (lama !== undefined) return lama;
    const hasil = kerja();
    jawabanKunci.set(k, hasil);
    return hasil;
  };

  return {
    pratinjau(pelaku, id) {
      if (!akses.bolehKelola(pelaku)) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      const p = akses.cari(id);
      return p === undefined ? gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.") : berhasil(susun(pelaku, p));
    },

    ajukan(pelaku, id, isiMentah) {
      if (!akses.bolehKelola(pelaku)) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      const cek = periksaIsi(skemaPermintaanAjukanPembatalan, isiMentah);
      if (!cek.ok) return cek;
      const isi = cek.data;
      return sekali(pelaku, isi.kunciIdempotensi, () => {
        const p = akses.cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
        if (p.versiData !== isi.versiData) return gagal("PESANAN_SUDAH_DIUBAH");
        if (p.status === "DIBATALKAN") return gagal("TRANSISI_TIDAK_SAH", "Pesanan ini sudah dibatalkan.");
        const lama = terakhir.get(p.id);
        if (lama?.status === "MENUNGGU_PERSETUJUAN") {
          return gagal("PERSETUJUAN_SUDAH_DIAJUKAN", `Pembatalan ${lama.persetujuan?.nomor ?? ""} masih menunggu keputusan Owner.`);
        }
        if (lama?.status === "DISETUJUI") return gagal("TRANSISI_TIDAK_SAH", "Pembatalan sudah disetujui Owner. Jalankan pembatalannya.");
        const r = ringkasan(p);
        const alasan = alasanTidakBolehBatal(p.status, r.pekerjaan, r.menungguVerifikasiRp);
        if (alasan !== null) return gagal("TRANSISI_TIDAK_SAH", alasan);
        const owner = pelaku.peran === "OWNER";
        const waktu = waktuWib(new Date());
        urutanApv += 1;
        const nomorApv = `APV-DEMO-${String(urutanApv).padStart(4, "0")}`;
        const catatanBiaya = isi.catatanBiaya === null || isi.catatanBiaya === "" ? null : isi.catatanBiaya;
        terakhir.set(p.id, {
          id: `btl-demo-${String(urutanApv)}`,
          status: owner ? "SELESAI" : "MENUNGGU_PERSETUJUAN",
          dasar: owner ? "OWNER" : "PERSETUJUAN",
          alasan: isi.alasan,
          biayaKeluarRp: isi.biayaKeluarRp,
          catatanBiaya,
          ringkasan: r,
          persetujuan: owner ? null : { id: `apv-demo-${String(urutanApv)}`, nomor: nomorApv, status: "MENUNGGU", alasanDitolak: null },
          diajukan: { oleh: { id: pelaku.id, nama: "Anda (DEMO)" }, pada: waktu },
          dijalankan: owner ? { oleh: { id: pelaku.id, nama: "Anda (DEMO)" }, pada: waktu } : null,
        });
        const sesudah = owner ? batalkan(p, isi.alasan) : p;
        return berhasil(susun(pelaku, sesudah), 201);
      });
    },

    jalankan(pelaku, id, isiMentah) {
      if (!akses.bolehKelola(pelaku)) return gagal("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
      const cek = periksaIsi(skemaPermintaanJalankanPembatalan, isiMentah);
      if (!cek.ok) return cek;
      const isi = cek.data;
      return sekali(pelaku, isi.kunciIdempotensi, () => {
        const p = akses.cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
        if (p.versiData !== isi.versiData) return gagal("PESANAN_SUDAH_DIUBAH");
        if (p.status === "DIBATALKAN") return gagal("TRANSISI_TIDAK_SAH", "Pesanan ini sudah dibatalkan.");
        const b = terakhir.get(p.id);
        if (b?.status !== "DISETUJUI") {
          return gagal("PERSETUJUAN_BELUM_DISETUJUI", "Belum ada pembatalan yang disetujui Owner untuk pesanan ini. Ajukan pembatalan dulu.");
        }
        const waktu = waktuWib(new Date());
        terakhir.set(p.id, { ...b, status: "SELESAI", dijalankan: { oleh: { id: pelaku.id, nama: "Anda (DEMO)" }, pada: waktu } });
        return berhasil(susun(pelaku, batalkan(p, b.alasan)));
      });
    },
  };
}
