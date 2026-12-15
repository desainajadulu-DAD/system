import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, tanggalWib, waktuWib, type Sinkron } from "@/contoh/repositori";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import contohDaftar from "@/kontrak/pesanan/contoh/daftar-berhasil.json";
import contohDetail from "@/kontrak/pesanan/contoh/detail-berhasil.json";
import contohDetailMenungguDp from "@/kontrak/pesanan/contoh/detail-menunggu-dp.json";
import {
  skemaDetailPesanan,
  skemaPermintaanTindakanPesanan,
  skemaPermintaanUbahCatatan,
  skemaResponsDaftarPesanan,
  type DetailPesanan,
  type KueriDaftarPesanan,
  type PermintaanTindakanPesanan,
  type PermintaanUbahCatatan,
  type ResponsDaftarPesanan,
  type RingkasPesanan,
} from "@/kontrak/pesanan/kontrak";
import type { ResponsPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import type { ResponsPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import type { KodeModul } from "@/modul/akses/izin";
import { ATURAN_TINDAKAN, alasanTertahan, bolehPeran, statusGabungan, susunTindakan } from "@/modul/pesanan/mesin-status";
import type { PeranInternal } from "../../_umum/menu-peran";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatPembatalanContoh } from "./pembatalan-contoh";
import { buatPerubahanContoh } from "./perubahan-contoh";
import { buatRepositoriPesananServer } from "./repositori-pesanan-server";

/**
 * Repositori pesanan untuk web manajemen (TASK-042a; kontrak `pesanan`, dipenuhi server di TASK-034).
 * Sumber `api`: layanan server yang sama dengan `/api/v1/pesanan/*` (lihat `repositori-pesanan-server.ts`).
 * Sumber `contoh`: data contoh kontrak berlabel DEMO; tindakan dihitung dengan mesin status server
 * (`modul/pesanan/mesin-status.ts`) agar tombol yang tampil sama dengan yang akan dikirim server.
 */
export interface RepositoriPesanan {
  daftar(pelaku: Pelaku, kueri: KueriDaftarPesanan): Promise<HasilApi<ResponsDaftarPesanan>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPesanan>>;
  tindakan(pelaku: Pelaku, id: string, isi: PermintaanTindakanPesanan): Promise<HasilApi<DetailPesanan>>;
  ubahCatatan(pelaku: Pelaku, id: string, isi: PermintaanUbahCatatan): Promise<HasilApi<DetailPesanan>>;
  /** Pembatalan pesanan (TASK-043a; PSN-07): pratinjau, ajukan ke Owner, jalankan setelah disetujui. */
  pratinjauPembatalan(pelaku: Pelaku, id: string): Promise<HasilApi<ResponsPembatalan>>;
  ajukanPembatalan(pelaku: Pelaku, id: string, isi: unknown): Promise<HasilApi<ResponsPembatalan>>;
  jalankanPembatalan(pelaku: Pelaku, id: string, isi: unknown): Promise<HasilApi<ResponsPembatalan>>;
  /** Permintaan perubahan order (TASK-043b; PSN-06; N67): baca, catat, dan tindakan langkah demi langkah. */
  bacaPerubahan(pelaku: Pelaku, id: string): Promise<HasilApi<ResponsPerubahanOrder>>;
  catatPerubahan(pelaku: Pelaku, id: string, isi: unknown): Promise<HasilApi<ResponsPerubahanOrder>>;
  tindakanPerubahan(pelaku: Pelaku, id: string, isi: unknown): Promise<HasilApi<ResponsPerubahanOrder>>;
}

/** Matriks hak migrasi 0005 yang menyangkut pesanan, untuk sumber data contoh. Server membaca tabel `hak_akses`. */
const KELOLA: Record<PeranInternal, readonly KodeModul[]> = {
  OWNER: ["PSN", "DSN", "SPK", "QC", "BYR"],
  MANAGER: ["PSN", "BYR"],
  ADMIN: ["PSN", "SPK", "QC", "BYR"],
  DESAINER: ["DSN", "SPK"],
  PERIKLANAN: [],
  KEPALA_PRODUKSI: ["SPK", "QC"],
  PRODUKSI: ["SPK"],
};
const LIHAT_PESANAN: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI"]);
const LIHAT_UANG: ReadonlySet<PeranInternal> = new Set(["OWNER", "MANAGER", "ADMIN"]);

/** Hak mengubah catatan internal (PSN KELOLA): Owner, Manager, Admin. */
export function bolehUbahCatatanPesanan(peran: PeranInternal): boolean {
  return KELOLA[peran].includes("PSN");
}

const STATUS_TUTUP: ReadonlySet<StatusPesanan> = new Set(["SELESAI", "DIBATALKAN"]);
const PELAKU_CONTOH = { id: "pgn-demo-anda", nama: "Anda (DEMO)" };

function tambahHari(tanggal: string, hari: number): string {
  return new Date(Date.parse(`${tanggal}T00:00:00Z`) + hari * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function cocok(p: RingkasPesanan, k: KueriDaftarPesanan, hariIni: string): boolean {
  if (k.status === undefined ? STATUS_TUTUP.has(p.status) : p.status !== k.status) return false;
  if (k.jalur !== undefined && p.jalur !== k.jalur && !p.pekerjaan.some((x) => x.jalur === k.jalur)) return false;
  if (k.penanggungJawab !== undefined && p.penanggungJawab?.id !== k.penanggungJawab) return false;
  if (k.tenggat === "HARI_INI" && p.tenggat !== hariIni) return false;
  if (k.tenggat === "TUJUH_HARI" && (p.tenggat === null || p.tenggat < hariIni || p.tenggat > tambahHari(hariIni, 7)))
    return false;
  if (k.terlambat === "ya" && !p.terlambat) return false;
  const kata = (k.cari ?? "").trim().toLocaleLowerCase("id");
  return kata === "" || [p.nomor, p.judul, p.pelanggan.nama].some((t) => t.toLocaleLowerCase("id").includes(kata));
}

/** Detail untuk pesanan contoh yang tidak punya berkas detail sendiri, dirakit dari ringkasannya. */
function rakitDetail(r: RingkasPesanan): DetailPesanan {
  const bayar = r.pembayaran ?? { totalRp: 0, sisaRp: 0, dpTerverifikasi: false };
  const terverifikasi = bayar.totalRp - bayar.sisaRp;
  return {
    id: r.id,
    nomor: r.nomor,
    demo: r.demo,
    versiData: 1,
    jalur: r.jalur,
    judul: r.judul,
    asal: "PENAWARAN",
    penawaran: { id: `${r.id}-pnw`, nomor: "PNW-DEMO", versi: 1 },
    pelanggan: r.pelanggan,
    status: r.status,
    tenggat: r.tenggat,
    terlambat: r.terlambat,
    penanggungJawab: r.penanggungJawab,
    pekerjaan: r.pekerjaan.map((k, i) => ({
      id: `${r.id}-${k.jalur.toLowerCase()}`,
      jalur: k.jalur,
      status: k.status,
      penanggungJawab: r.penanggungJawab,
      item: [{ id: `${r.id}-itm-${String(i + 1)}`, nama: r.judul, spesifikasi: null, jumlah: "1 pesanan", subtotalRp: i === 0 ? bayar.totalRp : 0 }],
    })),
    riwayat: [{ status: r.status, jalur: null, pada: r.diubahPada, oleh: null, catatan: null }],
    pembayaran: {
      totalRp: bayar.totalRp,
      biayaTambahanRp: 0,
      diskonRp: 0,
      terverifikasiRp: terverifikasi,
      menungguVerifikasiRp: 0,
      sisaRp: bayar.sisaRp,
      dpSyaratRp: bayar.dpTerverifikasi ? terverifikasi : bayar.totalRp,
      dpTerverifikasi: bayar.dpTerverifikasi,
      riwayat:
        terverifikasi > 0
          ? [{ id: `${r.id}-byr-1`, jenis: "DP", nominalRp: terverifikasi, metode: "TRANSFER", status: "TERVERIFIKASI", dicatatPada: r.diubahPada }]
          : [],
    },
    tindakan: [],
    catatan: null,
    bolehUbahCatatan: true,
    dibuatPada: r.diubahPada,
    diubahPada: r.diubahPada,
  };
}

function buatRepositoriContoh(): Sinkron<RepositoriPesanan> {
  const daftarAwal = skemaResponsDaftarPesanan.parse(contohDaftar);
  const ringkas = new Map(daftarAwal.pesanan.map((p) => [p.id, p]));
  const detail = new Map<string, DetailPesanan>();
  for (const mentah of [contohDetail.pesanan, contohDetailMenungguDp.pesanan]) {
    const d = skemaDetailPesanan.parse(mentah);
    detail.set(d.id, d);
  }
  const jawabanKunci = new Map<string, HasilApi<DetailPesanan>>();

  const cari = (id: string): DetailPesanan | undefined => {
    const ada = detail.get(id);
    if (ada !== undefined) return ada;
    const r = ringkas.get(id);
    if (r === undefined) return undefined;
    const baru = rakitDetail(r);
    detail.set(id, baru);
    return baru;
  };

  /** Meniru penyaringan server menurut peran: uang disembunyikan, tindakan dihitung dari hak `KELOLA` peran. */
  const untukPeran = (p: DetailPesanan, peran: PeranInternal): DetailPesanan => {
    const lihatUang = LIHAT_UANG.has(peran);
    return {
      ...p,
      pembayaran: lihatUang ? p.pembayaran : null,
      pekerjaan: lihatUang ? p.pekerjaan : p.pekerjaan.map((k) => ({ ...k, item: k.item.map((i) => ({ ...i, subtotalRp: null })) })),
      tindakan: susunTindakan({
        status: p.status,
        pekerjaan: p.pekerjaan,
        modulKelola: new Set(KELOLA[peran]),
        dpTerverifikasi: p.pembayaran?.dpTerverifikasi ?? false,
        sisaRp: p.pembayaran?.sisaRp ?? 0,
      }),
      bolehUbahCatatan: bolehUbahCatatanPesanan(peran),
    };
  };

  const simpan = (p: DetailPesanan): DetailPesanan => {
    detail.set(p.id, p);
    const r = ringkas.get(p.id);
    if (r !== undefined) {
      ringkas.set(p.id, {
        ...r,
        status: p.status,
        pekerjaan: p.pekerjaan.map((k) => ({ jalur: k.jalur, status: k.status })),
        diubahPada: p.diubahPada,
      });
    }
    return p;
  };

  const jalankan = (pelaku: Pelaku, id: string, isi: PermintaanTindakanPesanan): HasilApi<DetailPesanan> => {
    const lama = cari(id);
    if (lama === undefined) return gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
    if (lama.versiData !== isi.versiData) return gagal("PESANAN_SUDAH_DIUBAH");
    const modul = new Set(KELOLA[pelaku.peran]);
    if (!bolehPeran(isi.kode, modul)) return gagal("AKSES_DITOLAK");
    const pekerjaan = isi.pekerjaanId === null ? null : lama.pekerjaan.find((k) => k.id === isi.pekerjaanId);
    if (pekerjaan === undefined) return gagal("VALIDASI_GAGAL", "Pekerjaan tidak ditemukan di pesanan ini.");
    const aturan = ATURAN_TINDAKAN[isi.kode];
    if (isi.kode === "AJUKAN_PEMBATALAN") {
      return gagal("TRANSISI_TIDAK_SAH", "Pembatalan diajukan lewat formulir pembatalan agar alasan dan biaya tercatat.");
    }
    const tersedia = untukPeran(lama, pelaku.peran).tindakan.find((t) => t.kode === isi.kode && t.pekerjaanId === isi.pekerjaanId);
    if (tersedia === undefined) return gagal("TRANSISI_TIDAK_SAH");
    const konteks = { dpTerverifikasi: lama.pembayaran?.dpTerverifikasi ?? false, sisaRp: lama.pembayaran?.sisaRp ?? 0 };
    const tertahan = alasanTertahan(isi.kode, konteks);
    if (tertahan !== null) return gagal(tertahan === ATURAN_TINDAKAN[isi.kode].ditahan ? "TRANSISI_TIDAK_SAH" : "DP_BELUM_TERVERIFIKASI", tertahan);
    if (aturan.butuhAlasan && (isi.alasan ?? "").trim().length < 5) return gagal("VALIDASI_GAGAL", "Tulis alasan minimal 5 huruf.");
    const tujuan = aturan.tujuan(konteks);
    const daftarKerja = lama.pekerjaan.map((k) => (pekerjaan === null || k.id === pekerjaan.id ? { ...k, status: tujuan } : k));
    const waktu = waktuWib(new Date());
    return berhasil(
      untukPeran(
        simpan({
          ...lama,
          pekerjaan: daftarKerja,
          status: statusGabungan(daftarKerja.map((k) => k.status)),
          riwayat: [...lama.riwayat, { status: tujuan, jalur: pekerjaan?.jalur ?? null, pada: waktu, oleh: PELAKU_CONTOH, catatan: isi.alasan?.trim() || null }],
          versiData: lama.versiData + 1,
          diubahPada: waktu,
        }),
        pelaku.peran,
      ),
    );
  };

  const pembatalan = buatPembatalanContoh({ cari, simpan, bolehKelola: (pelaku) => KELOLA[pelaku.peran].includes("PSN") });
  const perubahan = buatPerubahanContoh({
    cari,
    simpan,
    hak: (pelaku, p) => {
      const kelola = KELOLA[pelaku.peran];
      const jalur = new Set(p.pekerjaan.map((k) => k.jalur));
      const bolehKelola = kelola.includes("PSN");
      return {
        lihat: LIHAT_PESANAN.has(pelaku.peran),
        lihatUang: LIHAT_UANG.has(pelaku.peran),
        kelola: bolehKelola,
        menilai: bolehKelola || (kelola.includes("DSN") && jalur.has("CETAK")) || (kelola.includes("SPK") && jalur.has("PROYEK")),
        owner: pelaku.peran === "OWNER",
      };
    },
  });

  return {
    pratinjauPembatalan: (pelaku, id) => pembatalan.pratinjau(pelaku, id),
    ajukanPembatalan: (pelaku, id, isi) => pembatalan.ajukan(pelaku, id, isi),
    jalankanPembatalan: (pelaku, id, isi) => pembatalan.jalankan(pelaku, id, isi),
    bacaPerubahan: (pelaku, id) => perubahan.baca(pelaku, id),
    catatPerubahan: (pelaku, id, isi) => perubahan.catat(pelaku, id, isi),
    tindakanPerubahan: (pelaku, id, isi) => perubahan.tindakan(pelaku, id, isi),

    daftar(pelaku, kueri) {
      if (!LIHAT_PESANAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const hariIni = tanggalWib(new Date());
      const lihatUang = LIHAT_UANG.has(pelaku.peran);
      const pesanan = [...ringkas.values()]
        .filter((p) => cocok(p, kueri, hariIni))
        .toSorted((a, b) => b.diubahPada.localeCompare(a.diubahPada))
        .map((p) => (lihatUang ? p : { ...p, pembayaran: null }));
      return berhasil({ pesanan, kursorBerikutnya: null, pilihanPenanggungJawab: daftarAwal.pilihanPenanggungJawab });
    },

    detail(pelaku, id) {
      if (!LIHAT_PESANAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const p = cari(id);
      return p === undefined ? gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.") : berhasil(untukPeran(p, pelaku.peran));
    },

    tindakan(pelaku, id, isiMentah) {
      if (!LIHAT_PESANAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanTindakanPesanan, isiMentah);
      if (!cek.ok) return cek;
      const kunci = `${pelaku.id}:${cek.data.kunciIdempotensi}`;
      const lama = jawabanKunci.get(kunci);
      if (lama !== undefined) return lama;
      const hasil = jalankan(pelaku, id, cek.data);
      jawabanKunci.set(kunci, hasil);
      return hasil;
    },

    ubahCatatan(pelaku, id, isiMentah) {
      if (!bolehUbahCatatanPesanan(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const cek = periksaIsi(skemaPermintaanUbahCatatan, isiMentah);
      if (!cek.ok) return cek;
      const kunci = `${pelaku.id}:${cek.data.kunciIdempotensi}`;
      const tersimpan = jawabanKunci.get(kunci);
      if (tersimpan !== undefined) return tersimpan;
      const lama = cari(id);
      let hasil: HasilApi<DetailPesanan>;
      if (lama === undefined) hasil = gagal("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
      else if (lama.versiData !== cek.data.versiData) hasil = gagal("PESANAN_SUDAH_DIUBAH");
      else {
        const catatan = (cek.data.catatan ?? "").trim();
        const waktu = waktuWib(new Date());
        hasil = berhasil(
          untukPeran(simpan({ ...lama, catatan: catatan === "" ? null : catatan, versiData: lama.versiData + 1, diubahPada: waktu }), pelaku.peran),
        );
      }
      jawabanKunci.set(kunci, hasil);
      return hasil;
    },
  };
}

/** Repositori yang dipakai layar: basis data pada sumber `api`; selain itu data contoh satu per proses server. */
export function repositoriPesanan(): RepositoriPesanan {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPesananServer();
  return jadikanJanji(simpanGlobal("__dadRepositoriPesananWeb", buatRepositoriContoh));
}
