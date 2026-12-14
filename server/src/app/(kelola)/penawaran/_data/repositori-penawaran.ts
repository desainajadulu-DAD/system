import type { z } from "zod";
import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, tanggalWib, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/penawaran/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/penawaran/contoh/detail-berhasil.json";
import {
  skemaPenawaran,
  skemaPermintaanTanpaIsi,
  skemaPermintaanTautanBaru,
  skemaResponsDaftarPenawaran,
  type KueriDaftarPenawaran,
  type ResponsDaftarPenawaran,
  type RingkasPenawaran,
} from "@/kontrak/penawaran/kontrak";
import { skemaPermintaanBuatPesanan, type PermintaanBuatPesanan } from "@/kontrak/pesanan/kontrak";
import { alasanTidakBisaDikirim } from "@/modul/penjualan/penawaran/baca";
import type { KonteksPenawaran } from "@/modul/penjualan/penawaran/daftar";
import type { PeranInternal } from "../../_umum/menu-peran";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPenawaranServer } from "./repositori-penawaran-server";

/**
 * Repositori penawaran untuk web manajemen (TASK-042a; kontrak `penawaran`, dipenuhi server di TASK-031).
 * Sumber `api`: layanan server yang sama dengan `/api/v1/penawaran/*` (lihat `repositori-penawaran-server.ts`).
 * Sumber `contoh`: data contoh kontrak berlabel DEMO; alasan tombol kirim memakai fungsi server yang sama
 * (`alasanTidakBisaDikirim`) agar layar contoh dan layar tersambung berperilaku sama.
 */

export type Penawaran = z.infer<typeof skemaPenawaran>;
export type PermintaanTanpaIsi = z.infer<typeof skemaPermintaanTanpaIsi>;
export type PermintaanTautanBaru = z.infer<typeof skemaPermintaanTautanBaru>;

export interface DetailPenawaranWeb {
  penawaran: Penawaran;
  konteks: KonteksPenawaran;
  /** `true` untuk data contoh; layar memberi label DEMO. */
  demo: boolean;
  /** `kelola`: kirim, versi baru, tautan baru (PNW KELOLA). `buatPesanan`: PSN KELOLA. */
  hak: { kelola: boolean; buatPesanan: boolean };
}

export interface RepositoriPenawaran {
  daftar(pelaku: Pelaku, kueri: KueriDaftarPenawaran): Promise<HasilApi<ResponsDaftarPenawaran & { demo: boolean }>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPenawaranWeb>>;
  kirim(pelaku: Pelaku, id: string, isi: PermintaanTanpaIsi): Promise<HasilApi<Penawaran>>;
  versiBaru(pelaku: Pelaku, id: string, isi: PermintaanTanpaIsi): Promise<HasilApi<Penawaran>>;
  tautanBaru(pelaku: Pelaku, id: string, isi: PermintaanTautanBaru): Promise<HasilApi<Penawaran>>;
  /** `penawaranId` adalah id penawaran (bukan id versi), seperti `POST /api/v1/penawaran/{id}/pesanan`. */
  buatPesanan(pelaku: Pelaku, penawaranId: string, isi: PermintaanBuatPesanan): Promise<HasilApi<{ id: string; nomor: string }>>;
}

/** Matriks hak migrasi 0005 untuk sumber data contoh. Server membaca tabel `hak_akses`. */
const LIHAT_PNW: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);
const KELOLA_PNW: ReadonlySet<PeranInternal> = new Set(["OWNER", "ADMIN"]);
const KELOLA_PSN: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);

const TIDAK_DITEMUKAN = "Penawaran tidak ditemukan.";

function cocok(p: RingkasPenawaran, k: KueriDaftarPenawaran): boolean {
  if (k.status !== undefined && p.status !== k.status) return false;
  if (k.jalur !== undefined && !p.jalur.includes(k.jalur)) return false;
  const kata = (k.cari ?? "").trim().toLocaleLowerCase("id");
  return kata === "" || [p.nomor, p.inquiry.nomor, p.pelanggan.nama, p.pelanggan.namaUsaha ?? ""].some((t) => t.toLocaleLowerCase("id").includes(kata));
}

/** Rincian untuk penawaran contoh tanpa berkas rincian sendiri: satu baris per jalur, termin DP 50% dan pelunasan. */
function rakitDetail(r: RingkasPenawaran, hariIni: string): Penawaran {
  const porsi = r.jalur.length === 2 ? [Math.round(r.totalRp * 0.7), r.totalRp - Math.round(r.totalRp * 0.7)] : [r.totalRp];
  const dp = Math.round(r.totalRp / 2);
  const alasan = alasanTidakBisaDikirim(r.status, [], r.berlakuSampai, hariIni);
  return {
    id: r.id,
    nomor: r.nomor,
    versi: r.versi,
    versiData: 1,
    status: r.status,
    inquiry: r.inquiry,
    pelanggan: r.pelanggan,
    baris: r.jalur.map((jalur, i) => ({
      id: `${r.id}-brs-${String(i + 1)}`,
      itemInquiryId: null,
      jalur,
      kodeProduk: null,
      idVarian: null,
      deskripsi: jalur === "CETAK" ? "Cetak spanduk dan stiker (DEMO)" : "Pekerjaan papan nama (DEMO)",
      spesifikasi: null,
      ukuran: null,
      jumlah: 1,
      satuan: "paket",
      hargaSatuanRp: porsi[i],
      subtotalRp: porsi[i],
      sumberHarga: "MANUAL",
    })),
    biayaTambahan: [],
    subtotalRp: r.totalRp,
    diskon: null,
    totalRp: r.totalRp,
    termin: [
      { urutan: 1, nama: "DP", persenBp: 5000, nominalRp: dp, syarat: "Penawaran disetujui pelanggan", wajibFotoBukti: false },
      { urutan: 2, nama: "Pelunasan", persenBp: 5000, nominalRp: r.totalRp - dp, syarat: "Sebelum barang diserahkan", wajibFotoBukti: false },
    ],
    berlakuSampai: r.berlakuSampai,
    ketentuan: { estimasiPengerjaan: "Sekitar 7 hari kerja (DEMO)", jatahRevisi: 2, pengecualian: null, garansi: null, ketentuanPembatalan: null },
    catatan: null,
    persetujuan: [],
    tautan: r.status === "DRAF" ? null : { url: `https://desainajadulu.com/p/DEMO${r.nomor.replace(/\D/g, "")}aBcDeFgH`, dibuatPada: r.diubahPada },
    bolehDikirim: alasan === null,
    alasanTidakBisaDikirim: alasan,
    dibuatPada: r.diubahPada,
    diubahPada: r.diubahPada,
  };
}

function buatRepositoriContoh(): Sinkron<RepositoriPenawaran> {
  const awal = skemaResponsDaftarPenawaran.parse(contohDaftar);
  /** Baris daftar per nomor penawaran: selalu versi terbaru. */
  const ringkas = new Map(awal.penawaran.map((p) => [p.nomor, p]));
  /** Id versi per nomor penawaran, terlama lebih dulu. */
  const versiPer = new Map(awal.penawaran.map((p) => [p.nomor, [p.id]]));
  const detail = new Map<string, Penawaran>();
  const pertama = skemaPenawaran.parse(contohDetail.penawaran);
  detail.set(pertama.id, pertama);
  const jawabanKunci = new Map<string, HasilApi<unknown>>();
  let nomorBaru = 0;

  const cari = (id: string): Penawaran | undefined => {
    const ada = detail.get(id);
    if (ada !== undefined) return ada;
    const r = [...ringkas.values()].find((p) => p.id === id);
    if (r === undefined) return undefined;
    const baru = rakitDetail(r, tanggalWib(new Date()));
    detail.set(id, baru);
    return baru;
  };

  const konteks = (p: Penawaran): KonteksPenawaran => ({
    penawaranId: `pnw-${p.nomor}`,
    versi: (versiPer.get(p.nomor) ?? [p.id])
      .map((id) => cari(id))
      .filter((v): v is Penawaran => v !== undefined)
      .map((v) => ({ id: v.id, versi: v.versi, status: v.status }))
      .toSorted((a, b) => b.versi - a.versi),
    pesanan: ringkas.get(p.nomor)?.pesanan ?? null,
  });

  /** Simpan versi dan perbarui baris daftar bila versi ini yang terbaru. */
  const simpan = (p: Penawaran): Penawaran => {
    const sah = skemaPenawaran.parse(p);
    detail.set(sah.id, sah);
    const r = ringkas.get(sah.nomor);
    if (r !== undefined && sah.versi >= r.versi) {
      ringkas.set(sah.nomor, { ...r, id: sah.id, versi: sah.versi, status: sah.status, totalRp: sah.totalRp, berlakuSampai: sah.berlakuSampai, diubahPada: sah.diubahPada });
    }
    return sah;
  };

  /** Jalankan sekali per kunci idempotensi per pelaku; kunci yang sama mengembalikan jawaban yang sama. */
  function sekali<T>(pelaku: Pelaku, kunci: string, kerja: () => HasilApi<T>): HasilApi<T> {
    const k = `${pelaku.id}:${kunci}`;
    const lama = jawabanKunci.get(k) as HasilApi<T> | undefined;
    if (lama !== undefined) return lama;
    const hasil = kerja();
    jawabanKunci.set(k, hasil);
    return hasil;
  }

  const tautanDemo = (): { url: string; dibuatPada: string } => {
    nomorBaru += 1;
    return { url: `https://desainajadulu.com/p/DEMObaru${String(nomorBaru).padStart(4, "0")}XyZw`, dibuatPada: waktuWib(new Date()) };
  };

  return {
    daftar(pelaku, kueri) {
      if (!LIHAT_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const penawaran = [...ringkas.values()].filter((p) => cocok(p, kueri)).toSorted((a, b) => b.diubahPada.localeCompare(a.diubahPada));
      return berhasil({ penawaran, kursorBerikutnya: null, demo: true });
    },

    detail(pelaku, id) {
      if (!LIHAT_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const p = cari(id);
      if (p === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
      return berhasil({ penawaran: p, konteks: konteks(p), demo: true, hak: { kelola: KELOLA_PNW.has(pelaku.peran), buatPesanan: KELOLA_PSN.has(pelaku.peran) } });
    },

    kirim(pelaku, id, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanTanpaIsi, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => {
        const p = cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
        if (p.status === "TERKIRIM") return berhasil(p);
        if (!p.bolehDikirim) return gagal("VALIDASI_GAGAL", p.alasanTidakBisaDikirim ?? "Penawaran belum bisa dikirim.");
        const waktu = waktuWib(new Date());
        return berhasil(
          simpan({
            ...p,
            status: "TERKIRIM",
            tautan: tautanDemo(),
            bolehDikirim: false,
            alasanTidakBisaDikirim: alasanTidakBisaDikirim("TERKIRIM", p.persetujuan, p.berlakuSampai, tanggalWib(new Date())),
            versiData: p.versiData + 1,
            diubahPada: waktu,
          }),
        );
      });
    },

    versiBaru(pelaku, id, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanTanpaIsi, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => {
        const p = cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
        const ids = versiPer.get(p.nomor) ?? [p.id];
        if (ids.at(-1) !== p.id) return gagal("VALIDASI_GAGAL", `Buat versi baru dari versi terakhir (versi ${String(ids.length)}).`);
        if (p.status === "DRAF" || p.status === "MENUNGGU_PERSETUJUAN_INTERNAL") {
          return gagal("VALIDASI_GAGAL", "Versi ini masih draf; ubah langsung tanpa versi baru.");
        }
        if (p.status === "DISETUJUI") return gagal("VALIDASI_GAGAL", "Penawaran yang sudah disetujui pelanggan tidak bisa dibuat versi baru.");
        const waktu = waktuWib(new Date());
        const versi = p.versi + 1;
        const idBaru = `${ids[0]}-v${String(versi)}`;
        const alasan = alasanTidakBisaDikirim("DRAF", [], p.berlakuSampai, tanggalWib(new Date()));
        versiPer.set(p.nomor, [...ids, idBaru]);
        return berhasil(
          simpan({
            ...p,
            id: idBaru,
            versi,
            versiData: 1,
            status: "DRAF",
            persetujuan: [],
            tautan: null,
            bolehDikirim: alasan === null,
            alasanTidakBisaDikirim: alasan,
            dibuatPada: waktu,
            diubahPada: waktu,
          }),
        );
      });
    },

    tautanBaru(pelaku, id, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanTautanBaru, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => {
        const p = cari(id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
        if (p.tautan === null) return gagal("VALIDASI_GAGAL", "Penawaran belum dikirim, jadi belum punya tautan.");
        return berhasil(simpan({ ...p, tautan: tautanDemo() }));
      });
    },

    buatPesanan(pelaku, penawaranId, isiMentah) {
      if (!KELOLA_PSN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBuatPesanan, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => {
        const r = [...ringkas.values()].find((p) => `pnw-${p.nomor}` === penawaranId);
        if (r === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
        if (r.pesanan !== null) return gagal("PESANAN_SUDAH_ADA");
        if (r.status !== "DISETUJUI") return gagal("PENAWARAN_BELUM_DISETUJUI");
        nomorBaru += 1;
        const pesanan = { id: `psn-demo-baru-${String(nomorBaru)}`, nomor: `PSN-DEMO-B${String(nomorBaru).padStart(3, "0")}` };
        ringkas.set(r.nomor, { ...r, pesanan, diubahPada: waktuWib(new Date()) });
        return berhasil(pesanan, 201);
      });
    },
  };
}

/** Repositori yang dipakai layar: basis data pada sumber `api`; selain itu data contoh satu per proses server. */
export function repositoriPenawaran(): RepositoriPenawaran {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPenawaranServer();
  return jadikanJanji(simpanGlobal("__dadRepositoriPenawaranWeb", buatRepositoriContoh));
}
