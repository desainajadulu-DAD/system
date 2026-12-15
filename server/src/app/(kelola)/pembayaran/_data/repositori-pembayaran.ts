import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, tanggalWib, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/pembayaran/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/pembayaran/contoh/detail-berhasil.json";
import contohDetailSendiri from "@/kontrak/pembayaran/contoh/detail-pencatat-sendiri.json";
import contohDetailTerverifikasi from "@/kontrak/pembayaran/contoh/detail-terverifikasi.json";
import contohKeuangan from "@/kontrak/pembayaran/contoh/keuangan-berhasil.json";
import contohKeuanganBelumDiatur from "@/kontrak/pembayaran/contoh/keuangan-belum-diatur.json";
import contohRefund from "@/kontrak/pembayaran/contoh/refund-detail-berhasil.json";
import {
  skemaDetailPembayaran,
  skemaDetailRefund,
  skemaKeuanganPesanan,
  skemaKueriDaftarPembayaran,
  skemaPermintaanAjukanRefund,
  skemaPermintaanBalik,
  skemaPermintaanCatatPembayaran,
  skemaPermintaanCatatTransferRefund,
  skemaPermintaanVerifikasi,
  skemaResponsDaftarPembayaran,
  TIPE_BERKAS_BUKTI,
  type DetailPembayaran,
  type DetailRefund,
  type KeuanganPesanan,
  type RingkasPembayaran,
} from "@/kontrak/pembayaran/kontrak";
import contohDaftarPesanan from "@/kontrak/pesanan/contoh/daftar-berhasil.json";
import { skemaResponsDaftarPesanan } from "@/kontrak/pesanan/kontrak";
import type { z } from "zod";
import type { PeranInternal } from "../../_umum/menu-peran";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPembayaranServer } from "./repositori-pembayaran-server";
import type { KueriDaftarPembayaran } from "./saringan-pembayaran";

/**
 * Repositori pembayaran untuk web manajemen (TASK-042b; kontrak `pembayaran` dari TASK-041).
 *
 * Sumber data `api` memakai layanan server pembayaran (TASK-036 sampai TASK-038; `repositori-pembayaran-server.ts`).
 * Sumber data `contoh` memakai **data contoh** berlabel DEMO untuk pengembangan dan tinjauan Owner. Repositori
 * contoh ini meniru aturan server, sama dengan repositori palsu Android (`FakePembayaranRepository`):
 * - LIHAT dan KELOLA (catat, foto bukti, ajukan refund): Owner, Manager, Admin. SETUJUI (verifikasi, tolak,
 *   balik, catat transfer refund): Owner dan Manager (matriks hak migrasi 0005).
 * - Pencatat tidak boleh memverifikasi pembayaran yang sama (R07); yang dicatat Manager diverifikasi Owner.
 * - Bukti foto tidak pernah mengubah status. Pembayaran baru selalu `MENUNGGU_VERIFIKASI`.
 * - Ringkasan dana dihitung ulang dari pembayaran dan refund dengan rumus kontrak (BYR-11).
 * - Kunci idempotensi yang sama mengembalikan jawaban pertama tanpa memproses ulang.
 * Foto belum disimpan di tahap ini: yang dicatat hanya tipe dan ukurannya (penyimpanan berkas di TASK-050).
 */
export interface RepositoriPembayaran {
  daftar(pelaku: Pelaku, kueri: KueriDaftarPembayaran): Promise<HasilApi<ResponsDaftar>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPembayaran>>;
  verifikasi(pelaku: Pelaku, id: string, isi: z.input<typeof skemaPermintaanVerifikasi>): Promise<HasilApi<DetailPembayaran>>;
  balik(pelaku: Pelaku, id: string, isi: z.input<typeof skemaPermintaanBalik>): Promise<HasilApi<DetailPembayaran>>;
  keuangan(pelaku: Pelaku, pesananId: string): Promise<HasilApi<KeuanganPesanan>>;
  catat(pelaku: Pelaku, pesananId: string, isi: z.input<typeof skemaPermintaanCatatPembayaran>): Promise<HasilApi<DetailPembayaran>>;
  unggahBukti(pelaku: Pelaku, jenis: JenisBukti, id: string, berkas: BerkasBukti): Promise<HasilApi<{ jumlahBukti: number }>>;
  ajukanRefund(pelaku: Pelaku, pesananId: string, isi: z.input<typeof skemaPermintaanAjukanRefund>): Promise<HasilApi<DetailRefund>>;
  detailRefund(pelaku: Pelaku, id: string): Promise<HasilApi<DetailRefund>>;
  catatTransferRefund(pelaku: Pelaku, id: string, isi: z.input<typeof skemaPermintaanCatatTransferRefund>): Promise<HasilApi<DetailRefund>>;
}

export type ResponsDaftar = z.output<typeof skemaResponsDaftarPembayaran>;
export type JenisBukti = "PEMBAYARAN" | "REFUND";
export interface BerkasBukti {
  tipe: string;
  ukuranByte: number;
}

type Orang = { id: string; nama: string };
type RingkasRefund = DetailRefund["refund"];
type RingkasPesananBayar = DetailPembayaran["pesanan"];

/** Hak per peran (migrasi 0005, modul BYR). */
const PERAN_LIHAT: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);
const PERAN_SETUJUI: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER"]);

/** Orang contoh di data kontrak pembayaran, per peran web (agar aturan "pencatat sendiri" bisa dicoba). */
const ORANG_CONTOH = {
  OWNER: { id: "pgn-demo-surya", nama: "Surya (DEMO)" },
  MANAGER: { id: "pgn-demo-ananda", nama: "Ananda Syafira" },
  ADMIN: { id: "pgn-demo-ayura", nama: "Ayura" },
} as const satisfies Partial<Record<PeranInternal, Orang>>;
const ORANG_PER_PERAN: Partial<Record<PeranInternal, Orang>> = ORANG_CONTOH;
const PERAN_ORANG_CONTOH = new Map<string, PeranInternal>([
  [ORANG_CONTOH.OWNER.id, "OWNER"],
  [ORANG_CONTOH.MANAGER.id, "MANAGER"],
  [ORANG_CONTOH.ADMIN.id, "ADMIN"],
]);

const UKURAN_HALAMAN = 30;
const ALASAN_TANPA_HAK = "Verifikasi pembayaran hanya untuk Manager dan Owner.";
const ALASAN_SENDIRI = "Anda yang mencatat pembayaran ini. Verifikasi harus dilakukan orang lain.";
const ALASAN_PERLU_OWNER = "Pembayaran yang dicatat Manager hanya bisa diverifikasi Owner.";
const ALASAN_TANPA_DANA = "Belum ada dana terverifikasi yang bisa dikembalikan.";

function orangPelaku(pelaku: Pelaku): Orang {
  return ORANG_PER_PERAN[pelaku.peran] ?? { id: pelaku.id, nama: pelaku.nama };
}

function jumlah<T>(daftar: readonly T[], nilai: (x: T) => number): number {
  return daftar.reduce((total, x) => total + nilai(x), 0);
}

/** Alasan pelaku belum boleh memverifikasi pembayaran yang menunggu; `null` bila boleh. */
function alasanTidakBolehVerifikasi(d: DetailPembayaran, pelaku: Pelaku): string | null {
  if (!PERAN_SETUJUI.has(pelaku.peran)) return ALASAN_TANPA_HAK;
  if (d.dicatatOleh.id === orangPelaku(pelaku).id) return ALASAN_SENDIRI;
  if (PERAN_ORANG_CONTOH.get(d.dicatatOleh.id) === "MANAGER" && pelaku.peran !== "OWNER") return ALASAN_PERLU_OWNER;
  return null;
}

function ringkasDari(d: DetailPembayaran, pelaku: Pelaku): RingkasPembayaran {
  const menunggu = d.status === "MENUNGGU_VERIFIKASI";
  const alasan = menunggu ? alasanTidakBolehVerifikasi(d, pelaku) : null;
  return {
    id: d.id,
    demo: d.demo,
    pesanan: d.pesanan,
    jenis: d.jenis,
    metode: d.metode,
    nominalRp: d.nominalRp,
    tanggalBayar: d.tanggalBayar,
    status: d.status,
    dibalik: d.pembalik !== null,
    jumlahBukti: d.bukti.length,
    dicatatOleh: d.dicatatOleh,
    dicatatPada: d.dicatatPada,
    bolehVerifikasi: menunggu && alasan === null,
    alasanTidakBolehVerifikasi: alasan,
  };
}

/** Tindakan dihitung untuk pelaku, seperti server menghitungnya per peran. */
function untukPelaku(d: DetailPembayaran, pelaku: Pelaku): DetailPembayaran {
  if (!PERAN_SETUJUI.has(pelaku.peran)) return { ...d, tindakan: [] };
  if (d.status === "MENUNGGU_VERIFIKASI") {
    const alasan = alasanTidakBolehVerifikasi(d, pelaku);
    return {
      ...d,
      tindakan: [
        { kode: "VERIFIKASI", label: "Verifikasi", butuhAlasan: false, boleh: alasan === null, alasanTidakBoleh: alasan },
        { kode: "TOLAK", label: "Tolak", butuhAlasan: true, boleh: alasan === null, alasanTidakBoleh: alasan },
      ],
    };
  }
  const bisaDibalik = d.status === "TERVERIFIKASI" && d.pembalik === null;
  return {
    ...d,
    tindakan: bisaDibalik ? [{ kode: "BALIK", label: "Balik pembayaran", butuhAlasan: true, boleh: true, alasanTidakBoleh: null }] : [],
  };
}

function refundUntukPelaku(r: DetailRefund, pelaku: Pelaku): DetailRefund {
  const boleh = PERAN_SETUJUI.has(pelaku.peran) && r.refund.status === "DISETUJUI";
  return {
    ...r,
    tindakan: boleh ? [{ kode: "CATAT_TRANSFER", label: "Catat transfer refund", butuhAlasan: false, boleh: true, alasanTidakBoleh: null }] : [],
  };
}

/** Bagian ringkasan dana yang tidak dihitung dari pembayaran: total, syarat DP, metode, dan rekening resmi. */
interface DasarKeuangan {
  pesanan: RingkasPesananBayar;
  totalRp: number;
  dpSyaratRp: number;
  metode: KeuanganPesanan["metode"];
  rekeningTujuan: KeuanganPesanan["rekeningTujuan"];
  bolehCatat: boolean;
  alasanTidakBolehCatat: string | null;
}

/** Detail untuk pembayaran yang di data contoh hanya ada ringkasannya. */
function rakit(r: RingkasPembayaran, rekening: KeuanganPesanan["rekeningTujuan"]): DetailPembayaran {
  const tujuan = r.metode === "TUNAI" ? null : (rekening.find((x) => x.id.startsWith(r.metode === "QRIS" ? "qris" : "rek")) ?? rekening.at(0) ?? null);
  const pemverifikasi = ORANG_CONTOH.MANAGER;
  return {
    id: r.id,
    demo: r.demo,
    versiData: 1,
    pesanan: r.pesanan,
    jenis: r.jenis,
    metode: r.metode,
    nominalRp: r.nominalRp,
    tanggalBayar: r.tanggalBayar,
    rekeningTujuan: tujuan,
    namaPengirim: null,
    catatan: null,
    bukti: Array.from({ length: r.jumlahBukti }, (_, i) => ({
      id: `bkt-${r.id}-${String(i + 1)}`,
      tipe: "image/jpeg" as const,
      ukuranByte: 284_512,
      url: `/api/v1/pembayaran/${r.id}/bukti/${String(i + 1)}`,
      diunggahPada: r.dicatatPada,
    })),
    status: r.status,
    dicatatOleh: r.dicatatOleh,
    dicatatPada: r.dicatatPada,
    verifikasi:
      r.status === "MENUNGGU_VERIFIKASI"
        ? null
        : {
            oleh: pemverifikasi,
            pada: r.dicatatPada,
            sumber: r.status === "TERVERIFIKASI" ? "MUTASI_REKENING" : null,
            alasanTolak: r.status === "DITOLAK" ? "Dana tidak ditemukan di mutasi." : null,
          },
    pembalik: null,
    tindakan: [],
  };
}

/**
 * Ringkasan dana untuk pesanan contoh yang tidak punya berkas keuangan sendiri, dirakit dari daftar pesanan
 * kontrak: satu DP terverifikasi sebesar total dikurangi sisa. Metode dan rekening mengikuti contoh utama.
 */
function rakitDasar(daftarPesanan: z.output<typeof skemaResponsDaftarPesanan>, acuan: KeuanganPesanan): { dasar: DasarKeuangan[]; bayar: RingkasPembayaran[] } {
  const dasar: DasarKeuangan[] = [];
  const bayar: RingkasPembayaran[] = [];
  for (const p of daftarPesanan.pesanan) {
    if (p.pembayaran === null) continue;
    const pesanan = { id: p.id, nomor: p.nomor, judul: p.judul, pelanggan: { id: p.pelanggan.id, nama: p.pelanggan.nama }, status: p.status };
    const terverifikasi = p.pembayaran.totalRp - p.pembayaran.sisaRp;
    dasar.push({
      pesanan,
      totalRp: p.pembayaran.totalRp,
      dpSyaratRp: p.pembayaran.dpTerverifikasi ? terverifikasi : p.pembayaran.totalRp,
      metode: acuan.metode,
      rekeningTujuan: acuan.rekeningTujuan,
      bolehCatat: acuan.bolehCatat,
      alasanTidakBolehCatat: acuan.alasanTidakBolehCatat,
    });
    if (terverifikasi > 0) {
      bayar.push({
        id: `byr-${p.id.replace("psn-", "")}-dp`,
        demo: true,
        pesanan,
        jenis: "DP",
        metode: "TRANSFER",
        nominalRp: terverifikasi,
        tanggalBayar: p.diubahPada.slice(0, 10),
        status: "TERVERIFIKASI",
        dibalik: false,
        jumlahBukti: 1,
        dicatatOleh: ORANG_CONTOH.ADMIN,
        dicatatPada: p.diubahPada,
        bolehVerifikasi: false,
        alasanTidakBolehVerifikasi: null,
      });
    }
  }
  return { dasar, bayar };
}

export function buatRepositoriPembayaranContoh(sekarang: () => string = () => waktuWib(new Date())): Sinkron<RepositoriPembayaran> {
  const acuan = skemaKeuanganPesanan.parse(contohKeuangan.keuangan);
  const keuanganContoh = [acuan, skemaKeuanganPesanan.parse(contohKeuanganBelumDiatur.keuangan)];
  const rakitan = rakitDasar(skemaResponsDaftarPesanan.parse(contohDaftarPesanan), acuan);

  const dasar = new Map<string, DasarKeuangan>(rakitan.dasar.map((d) => [d.pesanan.id, d]));
  for (const k of keuanganContoh) {
    dasar.set(k.pesanan.id, {
      pesanan: k.pesanan,
      totalRp: k.totalRp,
      dpSyaratRp: k.dpSyaratRp,
      metode: k.metode,
      rekeningTujuan: k.rekeningTujuan,
      bolehCatat: k.bolehCatat,
      alasanTidakBolehCatat: k.alasanTidakBolehCatat,
    });
  }

  const bayar = new Map<string, DetailPembayaran>();
  const daftarContoh = skemaResponsDaftarPembayaran.parse(contohDaftar).pembayaran;
  const pesananBerkas = new Set(keuanganContoh.map((k) => k.pesanan.id));
  const ringkasAwal = [
    ...rakitan.bayar.filter((b) => !pesananBerkas.has(b.pesanan.id)),
    ...keuanganContoh.flatMap((k) => k.pembayaran),
    ...daftarContoh,
  ];
  for (const r of ringkasAwal) bayar.set(r.id, rakit(r, dasar.get(r.pesanan.id)?.rekeningTujuan ?? acuan.rekeningTujuan));
  for (const mentah of [contohDetail.pembayaran, contohDetailSendiri.pembayaran, contohDetailTerverifikasi.pembayaran]) {
    const d = skemaDetailPembayaran.parse(mentah);
    bayar.set(d.id, d);
  }

  const refund = new Map<string, DetailRefund>();
  const detailRefundContoh = skemaDetailRefund.parse(contohRefund.refund);
  refund.set(detailRefundContoh.refund.id, detailRefundContoh);

  const jawabanKunci = new Map<string, HasilApi<unknown>>();
  let nomorBaru = 0;
  const idBaru = (awalan: string): string => `${awalan}-demo-web-${String(++nomorBaru)}`;

  /** Satu jawaban per kunci idempotensi per pelaku; kunci yang sama mengembalikan jawaban pertama. */
  function sekali<T>(pelaku: Pelaku, kunci: string, jalankan: () => HasilApi<T>): HasilApi<T> {
    const k = `${pelaku.id}:${kunci}`;
    const lama = jawabanKunci.get(k);
    if (lama !== undefined) return lama as HasilApi<T>;
    const hasil = jalankan();
    jawabanKunci.set(k, hasil);
    return hasil;
  }

  function hitungKeuangan(pesananId: string, pelaku: Pelaku): KeuanganPesanan | undefined {
    const d = dasar.get(pesananId);
    if (d === undefined) return undefined;
    const daftarBayar = [...bayar.values()]
      .filter((b) => b.pesanan.id === pesananId)
      .toSorted((a, b) => Date.parse(a.dicatatPada) - Date.parse(b.dicatatPada))
      .map((b) => ringkasDari(b, pelaku));
    const daftarRefund = [...refund.values()].filter((r) => r.pesanan.id === pesananId).map((r) => r.refund);
    const terverifikasi = jumlah(daftarBayar.filter((b) => b.status === "TERVERIFIKASI" && !b.dibalik), (b) => b.nominalRp);
    const menunggu = jumlah(daftarBayar.filter((b) => b.status === "MENUNGGU_VERIFIKASI"), (b) => b.nominalRp);
    const direfund = jumlah(daftarRefund.filter((r) => r.status === "DITRANSFER"), (r) => r.nominalDisetujuiRp ?? 0);
    const bersih = terverifikasi - direfund;
    const berjalan = jumlah(
      daftarRefund.filter((r) => r.status === "MENUNGGU_PERSETUJUAN" || r.status === "DISETUJUI"),
      (r) => r.nominalDisetujuiRp ?? r.nominalUsulanRp,
    );
    const batas = Math.max(0, bersih - berjalan);
    return skemaKeuanganPesanan.parse({
      demo: true,
      ...d,
      terverifikasiRp: terverifikasi,
      menungguVerifikasiRp: menunggu,
      direfundRp: direfund,
      sisaRp: Math.max(0, d.totalRp - bersih),
      kelebihanRp: Math.max(0, bersih - d.totalRp),
      dpTerverifikasi: bersih >= d.dpSyaratRp,
      pembayaran: daftarBayar,
      refund: daftarRefund,
      bolehAjukanRefund: batas > 0,
      alasanTidakBolehRefund: batas > 0 ? null : ALASAN_TANPA_DANA,
      batasRefundRp: batas,
    });
  }

  function cocok(b: DetailPembayaran, kueri: z.output<typeof skemaKueriDaftarPembayaran>): boolean {
    if (b.status !== (kueri.status ?? "MENUNGGU_VERIFIKASI")) return false;
    if (kueri.metode !== undefined && b.metode !== kueri.metode) return false;
    const kata = (kueri.cari ?? "").toLocaleLowerCase("id");
    return kata === "" || [b.pesanan.nomor, b.pesanan.pelanggan.nama].some((t) => t.toLocaleLowerCase("id").includes(kata));
  }

  function jalankanVerifikasi(pelaku: Pelaku, id: string, isi: z.output<typeof skemaPermintaanVerifikasi>): HasilApi<DetailPembayaran> {
    const lama = bayar.get(id);
    if (lama === undefined) return gagal("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan.");
    if (!PERAN_SETUJUI.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
    if (lama.status !== "MENUNGGU_VERIFIKASI") return gagal("PEMBAYARAN_SUDAH_DIPUTUSKAN");
    const alasan = alasanTidakBolehVerifikasi(lama, pelaku);
    if (alasan === ALASAN_SENDIRI) return gagal("PENCATAT_TIDAK_BOLEH_VERIFIKASI");
    if (alasan === ALASAN_PERLU_OWNER) return gagal("VERIFIKASI_PERLU_OWNER");
    if (lama.versiData !== isi.versiData) return gagal("PEMBAYARAN_SUDAH_DIUBAH");
    const ditolak = isi.hasil === "DITOLAK";
    const baru: DetailPembayaran = {
      ...lama,
      versiData: lama.versiData + 1,
      status: isi.hasil,
      verifikasi: { oleh: orangPelaku(pelaku), pada: sekarang(), sumber: ditolak ? null : isi.sumber, alasanTolak: ditolak ? (isi.alasan?.trim() ?? null) : null },
    };
    bayar.set(id, baru);
    return berhasil(untukPelaku(baru, pelaku));
  }

  function jalankanBalik(pelaku: Pelaku, id: string, isi: z.output<typeof skemaPermintaanBalik>): HasilApi<DetailPembayaran> {
    const lama = bayar.get(id);
    if (lama === undefined) return gagal("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan.");
    if (!PERAN_SETUJUI.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
    if (lama.status !== "TERVERIFIKASI" || lama.pembalik !== null) return gagal("TRANSISI_TIDAK_SAH", "Hanya pembayaran terverifikasi yang belum dibalik yang bisa dibalik.");
    if (lama.versiData !== isi.versiData) return gagal("PEMBAYARAN_SUDAH_DIUBAH");
    const baru: DetailPembayaran = {
      ...lama,
      versiData: lama.versiData + 1,
      pembalik: { id: `${lama.id}-balik`, alasan: isi.alasan.trim(), oleh: orangPelaku(pelaku), pada: sekarang() },
    };
    bayar.set(id, baru);
    return berhasil(untukPelaku(baru, pelaku));
  }

  function jalankanCatat(pelaku: Pelaku, pesananId: string, isi: z.output<typeof skemaPermintaanCatatPembayaran>): HasilApi<DetailPembayaran> {
    const k = hitungKeuangan(pesananId, pelaku);
    if (k === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
    const metode = k.metode.find((m) => m.kode === isi.metode);
    if (!k.bolehCatat) return gagal("METODE_TIDAK_TERSEDIA", k.alasanTidakBolehCatat ?? undefined);
    if (metode === undefined || !metode.tersedia) return gagal("METODE_TIDAK_TERSEDIA", metode?.alasanTidakTersedia ?? undefined);
    const rekening = isi.rekeningTujuanId === null ? null : k.rekeningTujuan.find((r) => r.id === isi.rekeningTujuanId);
    if (rekening === undefined) return gagal("VALIDASI_GAGAL", "Rekening tujuan bukan rekening resmi dari pengaturan.");
    if (isi.tanggalBayar > tanggalWib(new Date(sekarang()))) return gagal("VALIDASI_GAGAL", "Tanggal bayar tidak boleh di masa depan.");
    const adaDana = k.pembayaran.some((p) => p.status !== "DITOLAK");
    const baru: DetailPembayaran = {
      id: idBaru("byr"),
      demo: true,
      versiData: 1,
      pesanan: k.pesanan,
      jenis: !adaDana ? "DP" : isi.nominalRp >= k.sisaRp ? "PELUNASAN" : "TERMIN",
      metode: isi.metode,
      nominalRp: isi.nominalRp,
      tanggalBayar: isi.tanggalBayar,
      rekeningTujuan: rekening,
      namaPengirim: isi.namaPengirim,
      catatan: isi.catatan,
      bukti: [],
      status: "MENUNGGU_VERIFIKASI",
      dicatatOleh: orangPelaku(pelaku),
      dicatatPada: sekarang(),
      verifikasi: null,
      pembalik: null,
      tindakan: [],
    };
    bayar.set(baru.id, skemaDetailPembayaran.parse(baru));
    return berhasil(untukPelaku(baru, pelaku), 201);
  }

  function jalankanAjukanRefund(pelaku: Pelaku, pesananId: string, isi: z.output<typeof skemaPermintaanAjukanRefund>): HasilApi<DetailRefund> {
    const k = hitungKeuangan(pesananId, pelaku);
    if (k === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
    if (!k.bolehAjukanRefund || isi.nominalUsulanRp > k.batasRefundRp) return gagal("REFUND_MELEBIHI_DANA");
    const ringkas: RingkasRefund = {
      id: idBaru("rfd"),
      demo: true,
      nominalUsulanRp: isi.nominalUsulanRp,
      nominalDisetujuiRp: null,
      alasan: isi.alasan.trim(),
      status: "MENUNGGU_PERSETUJUAN",
      diajukanOleh: orangPelaku(pelaku),
      diajukanPada: sekarang(),
    };
    const baru: DetailRefund = {
      refund: ringkas,
      versiData: 1,
      pesanan: k.pesanan,
      persetujuanId: idBaru("apv"),
      alasanDitolak: null,
      transfer: null,
      bukti: [],
      tindakan: [],
    };
    refund.set(ringkas.id, baru);
    return berhasil(refundUntukPelaku(baru, pelaku), 201);
  }

  function jalankanTransfer(pelaku: Pelaku, id: string, isi: z.output<typeof skemaPermintaanCatatTransferRefund>): HasilApi<DetailRefund> {
    const lama = refund.get(id);
    if (lama === undefined) return gagal("TIDAK_DITEMUKAN", "Refund tidak ditemukan.");
    if (!PERAN_SETUJUI.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
    if (lama.refund.status !== "DISETUJUI") return gagal("REFUND_BELUM_DISETUJUI");
    if (lama.versiData !== isi.versiData) return gagal("PEMBAYARAN_SUDAH_DIUBAH");
    if (isi.tanggalTransfer > tanggalWib(new Date(sekarang()))) return gagal("VALIDASI_GAGAL", "Tanggal transfer tidak boleh di masa depan.");
    const baru: DetailRefund = {
      ...lama,
      refund: { ...lama.refund, status: "DITRANSFER" },
      versiData: lama.versiData + 1,
      transfer: { oleh: orangPelaku(pelaku), pada: sekarang(), tanggalTransfer: isi.tanggalTransfer, catatan: isi.catatan },
      tindakan: [],
    };
    refund.set(id, baru);
    return berhasil(refundUntukPelaku(baru, pelaku));
  }

  return {
    daftar(pelaku, kueriMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaKueriDaftarPembayaran, kueriMentah);
      if (!cek.ok) return cek;
      const semua = [...bayar.values()]
        .filter((b) => cocok(b, cek.data))
        .toSorted((a, b) => Date.parse(a.dicatatPada) - Date.parse(b.dicatatPada) || a.id.localeCompare(b.id));
      const mulai = Number(/^h(\d+)$/.exec(cek.data.kursor ?? "")?.[1] ?? 0);
      const halaman = semua.slice(mulai, mulai + UKURAN_HALAMAN);
      return berhasil({
        pembayaran: halaman.map((b) => ringkasDari(b, pelaku)),
        kursorBerikutnya: mulai + UKURAN_HALAMAN < semua.length ? `h${String(mulai + UKURAN_HALAMAN)}` : null,
        ringkasan: { jumlah: semua.length, totalRp: jumlah(semua, (b) => b.nominalRp) },
      });
    },

    detail(pelaku, id) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const d = bayar.get(id);
      return d === undefined ? gagal("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan.") : berhasil(untukPelaku(d, pelaku));
    },

    verifikasi(pelaku, id, isiMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanVerifikasi, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => jalankanVerifikasi(pelaku, id, cek.data));
    },

    balik(pelaku, id, isiMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBalik, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => jalankanBalik(pelaku, id, cek.data));
    },

    keuangan(pelaku, pesananId) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const k = hitungKeuangan(pesananId, pelaku);
      return k === undefined ? gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.") : berhasil(k);
    },

    catat(pelaku, pesananId, isiMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanCatatPembayaran, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => jalankanCatat(pelaku, pesananId, cek.data));
    },

    unggahBukti(pelaku, jenis, id, berkas) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      if (!(TIPE_BERKAS_BUKTI as readonly string[]).includes(berkas.tipe)) return gagal("BERKAS_TIDAK_DIDUKUNG");
      if (!Number.isInteger(berkas.ukuranByte) || berkas.ukuranByte < 1) return gagal("VALIDASI_GAGAL", "Berkas foto kosong.");
      const tipe = berkas.tipe as (typeof TIPE_BERKAS_BUKTI)[number];
      if (jenis === "PEMBAYARAN") {
        const d = bayar.get(id);
        if (d === undefined) return gagal("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan.");
        const bukti = { id: idBaru("bkt"), tipe, ukuranByte: berkas.ukuranByte, url: `/api/v1/pembayaran/${id}/bukti/${String(d.bukti.length + 1)}`, diunggahPada: sekarang() };
        bayar.set(id, { ...d, bukti: [...d.bukti, bukti] });
        return berhasil({ jumlahBukti: d.bukti.length + 1 });
      }
      const r = refund.get(id);
      if (r === undefined) return gagal("TIDAK_DITEMUKAN", "Refund tidak ditemukan.");
      if (r.refund.status !== "DITRANSFER") return gagal("REFUND_BELUM_DISETUJUI", "Foto bukti dikirim sesudah transfer refund dicatat.");
      const bukti = { id: idBaru("bkt"), tipe, ukuranByte: berkas.ukuranByte, url: `/api/v1/refund/${id}/bukti/${String(r.bukti.length + 1)}`, diunggahPada: sekarang() };
      refund.set(id, { ...r, bukti: [...r.bukti, bukti] });
      return berhasil({ jumlahBukti: r.bukti.length + 1 });
    },

    ajukanRefund(pelaku, pesananId, isiMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanAjukanRefund, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => jalankanAjukanRefund(pelaku, pesananId, cek.data));
    },

    detailRefund(pelaku, id) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const r = refund.get(id);
      return r === undefined ? gagal("TIDAK_DITEMUKAN", "Refund tidak ditemukan.") : berhasil(refundUntukPelaku(r, pelaku));
    },

    catatTransferRefund(pelaku, id, isiMentah) {
      if (!PERAN_LIHAT.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanCatatTransferRefund, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => jalankanTransfer(pelaku, id, cek.data));
    },
  };
}

/** Repositori yang dipakai layar: layanan server untuk sumber `api`, data contoh satu per proses untuk `contoh`. */
export function repositoriPembayaran(): RepositoriPembayaran {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPembayaranServer();
  return jadikanJanji(simpanGlobal("__dadRepositoriPembayaranWeb", () => buatRepositoriPembayaranContoh()));
}
