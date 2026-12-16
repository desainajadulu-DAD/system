import type { z } from "zod";
import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, tanggalWib, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/penawaran/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/penawaran/contoh/detail-berhasil.json";
import contohInquiry from "@/kontrak/penawaran/contoh/detail-inquiry-berhasil.json";
import {
  skemaInquiry,
  skemaPenawaran,
  skemaPermintaanBuatInquiry,
  skemaPermintaanBuatPenawaran,
  skemaPermintaanUbahInquiry,
  skemaPermintaanUbahPenawaran,
  skemaPermintaanTanpaIsi,
  skemaPermintaanTautanBaru,
  skemaResponsDaftarPenawaran,
  type KueriDaftarPenawaran,
  type PermintaanBuatInquiry,
  type PermintaanUbahInquiry,
  type ResponsDaftarPenawaran,
  type RingkasPenawaran,
} from "@/kontrak/penawaran/kontrak";
import { skemaPermintaanBuatPesanan, type PermintaanBuatPesanan } from "@/kontrak/pesanan/kontrak";
import { alasanTidakBisaDikirim } from "@/modul/penjualan/penawaran/baca";
import { hitungPenawaran } from "@/modul/penjualan/penawaran/hitung";
import { KETENTUAN_PEMBATALAN_G2 } from "@/modul/penjualan/penawaran/simpan";
import type { KonteksPenawaran } from "@/modul/penjualan/penawaran/daftar";
import type { PeranInternal } from "../../_umum/menu-peran";
import type { Pelaku } from "../../_umum/peran-contoh";
import { repositoriPelanggan } from "../../pelanggan/_data/repositori-pelanggan";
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
export type Inquiry = z.infer<typeof skemaInquiry>;
export type PermintaanBuatPenawaran = z.infer<typeof skemaPermintaanBuatPenawaran>;
export type PermintaanUbahPenawaran = z.infer<typeof skemaPermintaanUbahPenawaran>;
export type { PermintaanBuatInquiry, PermintaanUbahInquiry };

export interface DetailInquiryWeb {
  inquiry: Inquiry;
  demo: boolean;
  /** Ubah inquiry dan susun penawaran (PNW KELOLA). */
  hak: { kelola: boolean };
}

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
  /** TASK-042c: formulir inquiry dan penawaran web (kontrak `buatInquiry`, `ubahInquiry`, `buatPenawaran`, `ubahPenawaran`). */
  detailInquiry(pelaku: Pelaku, id: string): Promise<HasilApi<DetailInquiryWeb>>;
  buatInquiry(pelaku: Pelaku, isi: PermintaanBuatInquiry): Promise<HasilApi<Inquiry>>;
  ubahInquiry(pelaku: Pelaku, id: string, isi: PermintaanUbahInquiry): Promise<HasilApi<Inquiry>>;
  buat(pelaku: Pelaku, isi: PermintaanBuatPenawaran): Promise<HasilApi<Penawaran>>;
  /** `id` adalah id versi; hanya versi draf yang bisa diubah. */
  ubah(pelaku: Pelaku, id: string, isi: PermintaanUbahPenawaran): Promise<HasilApi<Penawaran>>;
}

type RingkasPelanggan = Inquiry["pelanggan"];

/** Matriks hak migrasi 0005 untuk sumber data contoh. Server membaca tabel `hak_akses`. */
const LIHAT_PNW: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);
const KELOLA_PNW: ReadonlySet<PeranInternal> = new Set(["OWNER", "ADMIN"]);
const KELOLA_PSN: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);

const TIDAK_DITEMUKAN = "Penawaran tidak ditemukan.";
const INQUIRY_TIDAK_DITEMUKAN = "Inquiry tidak ditemukan.";

type IsiPenawaranMasukan = PermintaanUbahPenawaran["isi"];

/** Bagian penawaran yang dihitung dari isi formulir, dengan rumus dan bawaan yang sama dengan server. */
function dariIsi(idVersi: string, isi: IsiPenawaranMasukan): Pick<
  Penawaran,
  "baris" | "biayaTambahan" | "subtotalRp" | "diskon" | "totalRp" | "termin" | "berlakuSampai" | "ketentuan" | "catatan"
> {
  const hitung = hitungPenawaran(isi);
  return {
    baris: isi.baris.map((b, i) => ({ ...b, id: `${idVersi}-brs-${String(i + 1)}`, subtotalRp: b.hargaSatuanRp * b.jumlah })),
    biayaTambahan: isi.biayaTambahan,
    subtotalRp: hitung.subtotalRp,
    diskon: isi.diskon === null ? null : { jenis: isi.diskon.jenis, nilaiBp: isi.diskon.nilaiBp, nominalRp: hitung.diskonRp, alasan: isi.diskon.alasan },
    totalRp: hitung.totalRp,
    termin: isi.termin.map((t, i) => ({ ...t, urutan: i + 1, nominalRp: hitung.terminRp[i] ?? 0 })),
    berlakuSampai: isi.berlakuSampai,
    // Data contoh tidak membaca pengaturan jatah revisi (E4); server mengisinya dari pengaturan per jalur.
    ketentuan: { ...isi.ketentuan, ketentuanPembatalan: isi.ketentuan.ketentuanPembatalan ?? KETENTUAN_PEMBATALAN_G2 },
    catatan: isi.catatan,
  };
}

/** Inquiry contoh untuk penawaran contoh yang tidak punya berkas inquiry: dirakit dari baris versi terbarunya. */
function rakitInquiry(p: Penawaran): Inquiry {
  return {
    id: p.inquiry.id,
    nomor: p.inquiry.nomor,
    status: "DITAWARKAN",
    pelanggan: p.pelanggan,
    kanal: "WA",
    jalur: [...new Set(p.baris.map((b) => b.jalur))].toSorted(),
    kebutuhan: `Kebutuhan pelanggan untuk ${p.nomor} (DEMO).`,
    survei: null,
    tenggat: null,
    item: p.baris.map((b, i) => ({
      id: `${p.inquiry.id}-itm-${String(i + 1)}`,
      jalur: b.jalur,
      kodeProduk: b.kodeProduk,
      idVarian: b.idVarian,
      deskripsi: b.deskripsi,
      ukuran: b.ukuran,
      jumlah: b.jumlah,
      satuan: b.satuan,
      catatan: null,
    })),
    penawaranId: p.id,
    dibuatPada: p.dibuatPada,
    versi: 1,
  };
}

function cocok(p: RingkasPenawaran, k: KueriDaftarPenawaran): boolean {
  if (k.status !== undefined && p.status !== k.status) return false;
  if (k.jalur !== undefined && !p.jalur.includes(k.jalur)) return false;
  const kata = (k.cari ?? "").trim().toLocaleLowerCase("id");
  return kata === "" || [p.nomor, p.inquiry.nomor, p.pelanggan.nama, p.pelanggan.namaUsaha ?? ""].some((t) => t.toLocaleLowerCase("id").includes(kata));
}

/** Id penawaran contoh (bukan id versi): sama untuk semua versi satu nomor, seperti di server. */
const idPenawaranDemo = (nomor: string): string => `pnw-${nomor}`;

/** Rincian untuk penawaran contoh tanpa berkas rincian sendiri: satu baris per jalur, termin DP 50% dan pelunasan. */
function rakitDetail(r: RingkasPenawaran, hariIni: string): Penawaran {
  const porsi = r.jalur.length === 2 ? [Math.round(r.totalRp * 0.7), r.totalRp - Math.round(r.totalRp * 0.7)] : [r.totalRp];
  const dp = Math.round(r.totalRp / 2);
  const alasan = alasanTidakBisaDikirim(r.status, [], r.berlakuSampai, hariIni);
  return {
    id: r.id,
    penawaranId: idPenawaranDemo(r.nomor),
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

type RepositoriContoh = Sinkron<Omit<RepositoriPenawaran, "buatInquiry">> & {
  /** Pelanggan dibaca dari repositori pelanggan (berjanji) lebih dulu, lalu inquiry dicatat di sini. */
  buatInquiryDengan(pelaku: Pelaku, isi: PermintaanBuatInquiry, pelanggan: RingkasPelanggan): HasilApi<Inquiry>;
};

function buatRepositoriContoh(): RepositoriContoh {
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
  /**
   * Inquiry contoh. Berkas kontrak `detail-inquiry-berhasil.json` dipakai dengan nomor DEMO sendiri karena nomornya
   * sudah dipakai penawaran contoh PNW-2026-0012; inquiry ini masih berstatus INQUIRY sehingga bisa disusun penawarannya.
   */
  const inquiry = new Map<string, Inquiry>();
  const inquiryAwal = skemaInquiry.parse({ ...contohInquiry.inquiry, id: "inq-contoh-32", nomor: "INQ-2026-0032" });
  inquiry.set(inquiryAwal.id, inquiryAwal);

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
    penawaranId: idPenawaranDemo(p.nomor),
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

  const cariInquiry = (id: string): Inquiry | undefined => {
    const ada = inquiry.get(id);
    if (ada !== undefined) return ada;
    const r = [...ringkas.values()].find((p) => p.inquiry.id === id);
    const p = r === undefined ? undefined : cari(r.id);
    if (p === undefined) return undefined;
    const baru = rakitInquiry(p);
    inquiry.set(id, baru);
    return baru;
  };

  const simpanInquiry = (i: Inquiry, status = 200): HasilApi<Inquiry> => {
    const sah = skemaInquiry.parse(i);
    inquiry.set(sah.id, sah);
    return berhasil(sah, status);
  };

  /** Item inquiry dari isi formulir; id item lama dipakai lagi bila urutannya masih ada. */
  const itemInquiry = (idInquiry: string, isi: PermintaanUbahInquiry["item"]): Inquiry["item"] =>
    isi.map((item, i) => ({ ...item, id: `${idInquiry}-itm-${String(i + 1)}` }));

  const surveiInquiry = (isi: PermintaanUbahInquiry["survei"]): Inquiry["survei"] =>
    isi === null ? null : { ...isi, status: "TERJADWAL", petugas: null };

  const tautanDemo = (): { url: string; dibuatPada: string } => {
    nomorBaru += 1;
    return { url: `https://desainajadulu.com/p/DEMObaru${String(nomorBaru).padStart(4, "0")}XyZw`, dibuatPada: waktuWib(new Date()) };
  };

  return {
    detailInquiry(pelaku, id) {
      if (!LIHAT_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const i = cariInquiry(id);
      if (i === undefined) return gagal("TIDAK_DITEMUKAN", INQUIRY_TIDAK_DITEMUKAN);
      return berhasil({ inquiry: i, demo: true, hak: { kelola: KELOLA_PNW.has(pelaku.peran) } });
    },

    buatInquiryDengan(pelaku, isi, pelanggan) {
      return sekali(pelaku, isi.kunciIdempotensi, () => {
        nomorBaru += 1;
        const id = `inq-demo-baru-${String(nomorBaru)}`;
        return simpanInquiry(
          {
            kanal: isi.kanal,
            jalur: isi.jalur,
            kebutuhan: isi.kebutuhan,
            tenggat: isi.tenggat,
            id,
            nomor: `INQ-DEMO-B${String(nomorBaru).padStart(3, "0")}`,
            status: "INQUIRY",
            pelanggan,
            survei: surveiInquiry(isi.survei),
            item: itemInquiry(id, isi.item),
            penawaranId: null,
            dibuatPada: waktuWib(new Date()),
            versi: 1,
          },
          201,
        );
      });
    },

    ubahInquiry(pelaku, id, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahInquiry, isiMentah);
      if (!cek.ok) return cek;
      const lama = cariInquiry(id);
      if (lama === undefined) return gagal("TIDAK_DITEMUKAN", INQUIRY_TIDAK_DITEMUKAN);
      if (lama.status !== "INQUIRY") return gagal("INQUIRY_TERKUNCI");
      if (lama.versi !== cek.data.versiData) return gagal("INQUIRY_SUDAH_DIUBAH");
      const b = cek.data;
      return simpanInquiry({
        ...lama,
        kanal: b.kanal,
        jalur: b.jalur,
        kebutuhan: b.kebutuhan,
        tenggat: b.tenggat,
        survei: surveiInquiry(b.survei),
        item: itemInquiry(id, b.item),
        versi: lama.versi + 1,
      });
    },

    buat(pelaku, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBuatPenawaran, isiMentah);
      if (!cek.ok) return cek;
      return sekali(pelaku, cek.data.kunciIdempotensi, () => {
        const inq = cariInquiry(cek.data.inquiryId);
        if (inq === undefined) return gagal("TIDAK_DITEMUKAN", INQUIRY_TIDAK_DITEMUKAN);
        if (inq.status !== "INQUIRY") return gagal("VALIDASI_GAGAL", "Inquiry ini sudah ditawarkan atau dibatalkan.");
        const idItem = new Set(inq.item.map((i) => i.id));
        if (cek.data.isi.baris.some((b) => b.itemInquiryId !== null && !idItem.has(b.itemInquiryId))) {
          return gagal("VALIDASI_GAGAL", "Item inquiry tidak dikenal atau bukan milik inquiry ini.");
        }
        nomorBaru += 1;
        const nomor = `PNW-DEMO-B${String(nomorBaru).padStart(3, "0")}`;
        const idVersi = `pnw-demo-baru-${String(nomorBaru)}`;
        const waktu = waktuWib(new Date());
        const isi = dariIsi(idVersi, cek.data.isi);
        const alasan = alasanTidakBisaDikirim("DRAF", [], isi.berlakuSampai, tanggalWib(new Date()));
        const baru = skemaPenawaran.parse({
          ...isi,
          id: idVersi,
          penawaranId: idPenawaranDemo(nomor),
          nomor,
          versi: 1,
          versiData: 1,
          status: "DRAF",
          inquiry: { id: inq.id, nomor: inq.nomor },
          pelanggan: inq.pelanggan,
          persetujuan: [],
          tautan: null,
          bolehDikirim: alasan === null,
          alasanTidakBisaDikirim: alasan,
          dibuatPada: waktu,
          diubahPada: waktu,
        });
        detail.set(baru.id, baru);
        versiPer.set(nomor, [baru.id]);
        ringkas.set(nomor, {
          id: baru.id,
          nomor,
          versi: 1,
          status: "DRAF",
          inquiry: baru.inquiry,
          pelanggan: baru.pelanggan,
          jalur: [...new Set(baru.baris.map((b) => b.jalur))].toSorted(),
          totalRp: baru.totalRp,
          berlakuSampai: baru.berlakuSampai,
          pesanan: null,
          diubahPada: waktu,
        });
        simpanInquiry({ ...inq, status: "DITAWARKAN", penawaranId: baru.id, versi: inq.versi + 1 });
        return berhasil(baru, 201);
      });
    },

    ubah(pelaku, id, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahPenawaran, isiMentah);
      if (!cek.ok) return cek;
      const p = cari(id);
      if (p === undefined) return gagal("TIDAK_DITEMUKAN", TIDAK_DITEMUKAN);
      if (p.status !== "DRAF" && p.status !== "MENUNGGU_PERSETUJUAN_INTERNAL") return gagal("PENAWARAN_TERKUNCI");
      if (p.versiData !== cek.data.versiData) return gagal("PENAWARAN_SUDAH_DIUBAH");
      const isi = dariIsi(p.id, cek.data.isi);
      const alasan = alasanTidakBisaDikirim(p.status === "DRAF" ? "DRAF" : p.status, p.persetujuan, isi.berlakuSampai, tanggalWib(new Date()));
      return berhasil(
        simpan({ ...p, ...isi, versiData: p.versiData + 1, bolehDikirim: alasan === null, alasanTidakBisaDikirim: alasan, diubahPada: waktuWib(new Date()) }),
      );
    },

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
  const contoh = simpanGlobal("__dadRepositoriPenawaranWeb2", buatRepositoriContoh);
  return {
    ...jadikanJanji<Omit<RepositoriPenawaran, "buatInquiry">>(contoh),
    async buatInquiry(pelaku, isiMentah) {
      if (!KELOLA_PNW.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanBuatInquiry, isiMentah);
      if (!cek.ok) return cek;
      const pelanggan = await repositoriPelanggan().detail(pelaku, cek.data.pelangganId);
      if (!pelanggan.ok) return pelanggan.status === 404 ? gagal("VALIDASI_GAGAL", "Pelanggan tidak ditemukan.") : pelanggan;
      const { id, nama, namaUsaha } = pelanggan.data;
      return contoh.buatInquiryDengan(pelaku, cek.data, { id, nama, namaUsaha });
    },
  };
}
