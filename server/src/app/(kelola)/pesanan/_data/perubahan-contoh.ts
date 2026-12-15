import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, periksaIsi, waktuWib } from "@/contoh/repositori";
import contohBaca from "@/kontrak/perubahan-order/contoh/baca-berhasil.json";
import {
  skemaPerubahanOrder,
  skemaPermintaanCatatPerubahan,
  skemaPermintaanTindakanPerubahan,
  type PerubahanOrder,
  type ResponsPerubahanOrder,
  type TindakanPerubahan,
} from "@/kontrak/perubahan-order/kontrak";
import type { DetailPesanan } from "@/kontrak/pesanan/kontrak";
import { alasanPesananTidakBolehUbah, STATUS_PERUBAHAN_TUTUP, statusPerubahan, tindakanPerubahan, type HakPerubahan } from "@/modul/pesanan/perubahan-aturan";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Permintaan perubahan order untuk sumber data contoh (TASK-043b-2; PSN-06; N67). Status dan tindakan dihitung dengan
 * aturan yang sama dengan server (`modul/pesanan/perubahan-aturan.ts`). Batasan data contoh, sengaja dan diberi label:
 * - draf revisi tidak bisa disunting dan dikirim dari sini (di server lewat halaman penawaran), jadi tetap "draf";
 * - antrean persetujuan contoh tidak memutuskan apa pun, jadi pengajuan Admin atau Manager tetap menunggu Owner;
 * - menerapkan perubahan hanya menutup permintaan; item dan harga pesanan contoh tidak ikut berubah.
 */

export interface HakPerubahanContoh extends HakPerubahan {
  lihat: boolean;
  lihatUang: boolean;
}

export interface AksesPerubahanContoh {
  cari(id: string): DetailPesanan | undefined;
  simpan(p: DetailPesanan): DetailPesanan;
  hak(pelaku: Pelaku, p: DetailPesanan): HakPerubahanContoh;
}

export interface PerubahanContoh {
  baca(pelaku: Pelaku, id: string): HasilApi<ResponsPerubahanOrder>;
  catat(pelaku: Pelaku, id: string, isi: unknown): HasilApi<ResponsPerubahanOrder>;
  tindakan(pelaku: Pelaku, id: string, isi: unknown): HasilApi<ResponsPerubahanOrder>;
}

/** Keadaan tersimpan satu permintaan; status dan tindakan dihitung ulang setiap kali dibaca. */
type Tersimpan = Omit<PerubahanOrder, "status" | "tindakan" | "tindakanTertahan">;

const ANDA = (pelaku: Pelaku) => ({ id: pelaku.id, nama: "Anda (DEMO)" });

function benih(): Map<string, Tersimpan[]> {
  const a = skemaPerubahanOrder.parse(contohBaca.aktif);
  const simpan: Tersimpan = {
    id: a.id,
    nomor: a.nomor,
    permintaan: a.permintaan,
    dicatat: a.dicatat,
    penilaian: a.penilaian,
    revisi: a.revisi,
    persetujuan: a.persetujuan,
    diterapkan: a.diterapkan,
    dibatalkan: a.dibatalkan,
    versiData: a.versiData,
  };
  return new Map([[contohBaca.pesanan.id, [simpan]]]);
}

export function buatPerubahanContoh(akses: AksesPerubahanContoh): PerubahanContoh {
  const data = benih();
  const jawabanKunci = new Map<string, HasilApi<ResponsPerubahanOrder>>();
  let urutan = 0;

  const statusDari = (o: Tersimpan) =>
    statusPerubahan({
      dibatalkan: o.dibatalkan !== null,
      diterapkan: o.diterapkan !== null,
      dinilai: o.penilaian !== null,
      statusVersi: o.revisi?.statusVersi ?? null,
      statusPersetujuan: o.persetujuan?.status ?? null,
    });

  const alasanPesanan = (p: DetailPesanan) => alasanPesananTidakBolehUbah(p.status, p.pekerjaan);

  const petakan = (o: Tersimpan, hak: HakPerubahanContoh, p: DetailPesanan): PerubahanOrder => {
    const status = statusDari(o);
    const { tindakan, tindakanTertahan } = tindakanPerubahan(status, hak, alasanPesanan(p));
    const revisi = o.revisi === null ? null : { ...o.revisi, uang: hak.lihatUang ? o.revisi.uang : null };
    return { ...o, status, revisi, tindakan, tindakanTertahan };
  };

  const susun = (pelaku: Pelaku, p: DetailPesanan): ResponsPerubahanOrder => {
    const hak = akses.hak(pelaku, p);
    const semua = (data.get(p.id) ?? []).map((o) => petakan(o, hak, p));
    const aktif = semua.find((o) => !STATUS_PERUBAHAN_TUTUP.includes(o.status)) ?? null;
    const riwayat = semua.filter((o) => STATUS_PERUBAHAN_TUTUP.includes(o.status)).toReversed().slice(0, 20);
    const alasan = !hak.kelola
      ? "Hanya Owner, Manager, atau Admin yang mencatat permintaan perubahan."
      : aktif !== null
        ? `Masih ada permintaan perubahan ${aktif.nomor} yang belum selesai.`
        : alasanPesanan(p);
    return {
      demo: p.demo,
      pesanan: {
        id: p.id,
        nomor: p.nomor,
        judul: p.judul,
        status: p.status,
        versiData: p.versiData,
        jalur: [...new Set(p.pekerjaan.map((k) => k.jalur))],
        pelanggan: p.pelanggan,
      },
      aktif,
      riwayat,
      bolehDicatat: alasan === null,
      alasanTidakBoleh: alasan,
    };
  };

  /** Satu jawaban per kunci idempotensi, seperti server. */
  const sekali = (pelaku: Pelaku, kunci: string, kerja: () => HasilApi<ResponsPerubahanOrder>): HasilApi<ResponsPerubahanOrder> => {
    const k = `${pelaku.id}:${kunci}`;
    const lama = jawabanKunci.get(k);
    if (lama !== undefined) return lama;
    const hasil = kerja();
    jawabanKunci.set(k, hasil);
    return hasil;
  };

  const ganti = (pesananId: string, baru: Tersimpan): void => {
    data.set(
      pesananId,
      (data.get(pesananId) ?? []).map((o) => (o.id === baru.id ? { ...baru, versiData: o.versiData + 1 } : o)),
    );
  };

  return {
    baca(pelaku, id) {
      const p = akses.cari(id);
      if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
      if (!akses.hak(pelaku, p).lihat) return gagal("AKSES_DITOLAK");
      return berhasil(susun(pelaku, p));
    },

    catat(pelaku, id, isiMentah) {
      const cek = periksaIsi(skemaPermintaanCatatPerubahan, isiMentah);
      if (!cek.ok) return cek;
      const isi = cek.data;
      return sekali(pelaku, isi.kunciIdempotensi, () => {
        const p = akses.cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
        if (!akses.hak(pelaku, p).kelola) return gagal("AKSES_DITOLAK", "Hanya Owner, Manager, atau Admin yang mencatat permintaan perubahan.");
        if (p.versiData !== isi.versiData) return gagal("PESANAN_SUDAH_DIUBAH");
        const r = susun(pelaku, p);
        if (!r.bolehDicatat) return gagal("TRANSISI_TIDAK_SAH", r.alasanTidakBoleh ?? undefined);
        urutan += 1;
        const nomor = `PRB-DEMO-${String(urutan + 100).padStart(4, "0")}`;
        const baru: Tersimpan = {
          id: `prb-demo-${String(urutan + 100)}`,
          nomor,
          permintaan: isi.permintaan.trim(),
          dicatat: { oleh: ANDA(pelaku), pada: waktuWib(new Date()) },
          penilaian: null,
          revisi: null,
          persetujuan: null,
          diterapkan: null,
          dibatalkan: null,
          versiData: 1,
        };
        data.set(p.id, [...(data.get(p.id) ?? []), baru]);
        return berhasil(susun(pelaku, p), 201);
      });
    },

    tindakan(pelaku, id, isiMentah) {
      const cek = periksaIsi(skemaPermintaanTindakanPerubahan, isiMentah);
      if (!cek.ok) return cek;
      const isi = cek.data;
      return sekali(pelaku, isi.kunciIdempotensi, () => {
        const p = akses.cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
        const hak = akses.hak(pelaku, p);
        if (!hak.lihat) return gagal("AKSES_DITOLAK");
        const o = (data.get(p.id) ?? []).find((x) => x.id === isi.perubahanId);
        if (o === undefined) return gagal("TIDAK_DITEMUKAN", "Permintaan perubahan tidak ditemukan.");
        if (o.versiData !== isi.versiData) return gagal("PERUBAHAN_SUDAH_DIUBAH");
        const sekarang = petakan(o, hak, p);
        const t: TindakanPerubahan = isi.tindakan;
        if (!sekarang.tindakan.includes(t)) {
          const tertahan = sekarang.tindakanTertahan.find((x) => x.tindakan === t);
          if (tertahan === undefined) return gagal(hak.kelola || hak.menilai ? "TRANSISI_TIDAK_SAH" : "AKSES_DITOLAK");
          return gagal(t === "TERAPKAN" && tertahan.alasan.includes("Owner") ? "PERSETUJUAN_BELUM_DISETUJUI" : "TRANSISI_TIDAK_SAH", tertahan.alasan);
        }
        const jejak = { oleh: ANDA(pelaku), pada: waktuWib(new Date()) };
        switch (isi.tindakan) {
          case "NILAI_DAMPAK":
            ganti(p.id, { ...o, penilaian: { ...isi.penilaian, ...jejak } });
            break;
          case "BUAT_REVISI": {
            const total = p.pembayaran?.totalRp ?? 0;
            const dp = p.pembayaran?.dpSyaratRp ?? 0;
            ganti(p.id, {
              ...o,
              revisi: {
                penawaranId: p.penawaran?.id ?? `${p.id}-pnw`,
                nomorPenawaran: p.penawaran?.nomor ?? "PNW-DEMO",
                versiId: `${o.id}-vpn`,
                nomorVersi: (p.penawaran?.versi ?? 1) + 1,
                statusVersi: "DRAF",
                uang: { totalLamaRp: total, totalBaruRp: total, selisihRp: 0, dpSyaratLamaRp: dp, dpSyaratBaruRp: dp },
              },
            });
            break;
          }
          case "AJUKAN_OWNER":
            urutan += 1;
            ganti(p.id, {
              ...o,
              persetujuan: { id: `apv-demo-${String(urutan)}`, nomor: `APV-DEMO-${String(urutan).padStart(4, "0")}`, status: "MENUNGGU", alasanDitolak: null },
            });
            break;
          case "TERAPKAN":
            ganti(p.id, { ...o, diterapkan: jejak });
            akses.simpan({ ...p, versiData: p.versiData + 1, diubahPada: jejak.pada });
            break;
          case "BATALKAN":
            ganti(p.id, { ...o, dibatalkan: { ...jejak, alasan: isi.alasan.trim() } });
            break;
        }
        return berhasil(susun(pelaku, akses.cari(p.id) ?? p));
      });
    },
  };
}
