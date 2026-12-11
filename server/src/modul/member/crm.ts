import {
  KOLOM_WAJIB_PROGRAM,
  programLengkap,
  skemaKampanye,
  skemaProgramStaf,
  type EntriPersetujuan,
  type Kampanye,
  type KanalPromosi,
  type KodeSegmen,
  type PelangganCrm,
  type PermintaanBuatKampanye,
  type PermintaanSaran,
  type PermintaanSimpanProgram,
  type ProgramStaf,
  type PusatPersetujuan,
  type SaranKampanye,
  type Segmen,
  type StafCrm,
} from "@/kontrak/member-crm/kontrak";
import { GalatToko } from "@/modul/toko/galat";

/**
 * Logika murni panel member dan CRM (TASK-133). Dipakai repositori contoh sekarang dan server nanti
 * (TASK-136 sampai TASK-138), sehingga aturan hak akses dan persetujuan sama di kedua tempat.
 */

/** Panel CRM dibuka Owner dan Manager (keputusan T9). */
export const PERAN_CRM = ["OWNER", "MANAGER"] as const;

export function bolehCrm(pelaku: StafCrm): boolean {
  return (PERAN_CRM as readonly string[]).includes(pelaku.peran);
}

function wajibCrm(pelaku: StafCrm): void {
  if (!bolehCrm(pelaku)) throw new GalatToko("AKSES_DITOLAK");
}

function wajibOwner(pelaku: StafCrm, pesan: string): void {
  if (pelaku.peran !== "OWNER") throw new GalatToko("AKSES_DITOLAK", pesan);
}

// ---------------------------------------------------------------------------------------------
// Program member
// ---------------------------------------------------------------------------------------------

export const LABEL_KOLOM_PROGRAM: Record<(typeof KOLOM_WAJIB_PROGRAM)[number], string> = {
  setiapBelanjaRp: "Kelipatan belanja yang mendapat poin",
  poinPerKelipatan: "Poin per kelipatan",
  nilaiTukarPoinRp: "Nilai tukar satu poin",
  minimumTransaksiRp: "Minimum transaksi",
  plafonPemakaianBp: "Batas pemakaian poin per transaksi",
  masaBerlakuPoinBulan: "Masa berlaku poin",
  syaratTerbit: "Syarat poin terbit",
  bolehGabungVoucher: "Boleh digabung dengan voucher",
};

export interface ButirKelengkapan {
  kolom: string;
  label: string;
  terisi: boolean;
}

/** Daftar kolom wajib dan tanggal berlaku beserta status terisinya, untuk langkah tinjau di wizard. */
export function kelengkapanProgram(aturan: ProgramStaf["aturan"], berlakuMulai: string | null): ButirKelengkapan[] {
  return [
    ...KOLOM_WAJIB_PROGRAM.map((k) => ({ kolom: k, label: LABEL_KOLOM_PROGRAM[k], terisi: aturan[k] !== null })),
    { kolom: "berlakuMulai", label: "Tanggal mulai berlaku", terisi: berlakuMulai !== null },
  ];
}

/**
 * Simpan aturan program. Hanya Owner, karena isinya angka bisnis. Program aktif hanya bila lengkap;
 * menyimpan tanpa `aktifkan` membuat program nonaktif (draf) sehingga poin tidak bertambah.
 */
export function simpanProgram(
  program: ProgramStaf,
  permintaan: PermintaanSimpanProgram,
  pelaku: StafCrm,
  waktu: string,
): ProgramStaf {
  wajibCrm(pelaku);
  wajibOwner(pelaku, "Aturan program member hanya bisa diubah Owner.");
  if (permintaan.aktifkan && !programLengkap(permintaan.aturan, permintaan.berlakuMulai)) {
    throw new GalatToko("VALIDASI_GAGAL", "Lengkapi semua kolom wajib dan tanggal berlaku sebelum mengaktifkan program.");
  }
  return skemaProgramStaf.parse({
    ...program,
    aktif: permintaan.aktifkan,
    aturan: permintaan.aturan,
    tier: permintaan.tier,
    berlakuMulai: permintaan.berlakuMulai,
    diubah: { oleh: pelaku, pada: waktu },
  });
}

// ---------------------------------------------------------------------------------------------
// Segmen
// ---------------------------------------------------------------------------------------------

/** Definisi segmen: dasar tertulis tanpa angka ambang karangan. Segmen berbasis waktu menunggu angka Owner. */
export const DEFINISI_SEGMEN: Record<KodeSegmen, { nama: string; dasar: string; anggota: (p: PelangganCrm) => boolean }> = {
  BELUM_BELANJA: {
    nama: "Belum pernah belanja",
    dasar: "Punya akun tetapi belum ada pesanan selesai.",
    anggota: (p) => p.jumlahPesananSelesai === 0,
  },
  SEKALI_BELANJA: {
    nama: "Belanja sekali",
    dasar: "Tepat satu pesanan selesai.",
    anggota: (p) => p.jumlahPesananSelesai === 1,
  },
  BERULANG: {
    nama: "Pelanggan berulang",
    dasar: "Dua pesanan selesai atau lebih.",
    anggota: (p) => p.jumlahPesananSelesai >= 2,
  },
  PENAWARAN_TERBUKA: {
    nama: "Penawaran belum diputuskan",
    dasar: "Ada penawaran yang belum disetujui atau ditolak pelanggan.",
    anggota: (p) => p.penawaranTerbuka > 0,
  },
  PENAWARAN_DITOLAK: {
    nama: "Pernah menolak penawaran",
    dasar: "Pernah menolak setidaknya satu penawaran.",
    anggota: (p) => p.penawaranDitolak > 0,
  },
  SETUJU_PROMOSI: {
    nama: "Setuju menerima promosi",
    dasar: "Mengaktifkan promosi WhatsApp atau email.",
    anggota: (p) => p.persetujuan.promosiWhatsapp.aktif || p.persetujuan.promosiEmail.aktif,
  },
};

export const URUTAN_SEGMEN = Object.keys(DEFINISI_SEGMEN) as KodeSegmen[];

/** Pelanggan boleh dihubungi untuk promosi hanya di kanal yang ia setujui (email juga harus ada). */
export function bolehDihubungi(p: PelangganCrm, kanal: KanalPromosi): boolean {
  return kanal === "WHATSAPP" ? p.persetujuan.promosiWhatsapp.aktif : p.email !== null && p.persetujuan.promosiEmail.aktif;
}

export function segmenPelanggan(p: PelangganCrm): KodeSegmen[] {
  return URUTAN_SEGMEN.filter((k) => DEFINISI_SEGMEN[k].anggota(p));
}

export function hitungSegmen(daftar: readonly PelangganCrm[]): Segmen[] {
  return URUTAN_SEGMEN.map((kode) => {
    const d = DEFINISI_SEGMEN[kode];
    const anggota = daftar.filter(d.anggota);
    return {
      kode,
      nama: d.nama,
      dasar: d.dasar,
      jumlahAnggota: anggota.length,
      bolehWhatsapp: anggota.filter((p) => bolehDihubungi(p, "WHATSAPP")).length,
      bolehEmail: anggota.filter((p) => bolehDihubungi(p, "EMAIL")).length,
    };
  });
}

export function penerimaKampanye(kanal: KanalPromosi, segmen: KodeSegmen, daftar: readonly PelangganCrm[]): PelangganCrm[] {
  return daftar.filter((p) => DEFINISI_SEGMEN[segmen].anggota(p) && bolehDihubungi(p, kanal));
}

// ---------------------------------------------------------------------------------------------
// Persetujuan
// ---------------------------------------------------------------------------------------------

export function pusatPersetujuan(daftar: readonly PelangganCrm[], riwayat: readonly EntriPersetujuan[]): PusatPersetujuan {
  return {
    jumlahPelanggan: daftar.length,
    promosiWhatsapp: daftar.filter((p) => bolehDihubungi(p, "WHATSAPP")).length,
    promosiEmail: daftar.filter((p) => bolehDihubungi(p, "EMAIL")).length,
    riwayat: [...riwayat].sort((a, b) => b.waktu.localeCompare(a.waktu)),
  };
}

// ---------------------------------------------------------------------------------------------
// Kampanye
// ---------------------------------------------------------------------------------------------

/** Hitung ulang penerima saat dibaca, karena persetujuan pelanggan bisa berubah setelah draf dibuat. */
export function segarkanPenerima(k: Kampanye, daftar: readonly PelangganCrm[]): Kampanye {
  return { ...k, perkiraanPenerima: penerimaKampanye(k.kanal, k.segmen, daftar).length };
}

export function buatDrafKampanye(
  permintaan: PermintaanBuatKampanye,
  pelaku: StafCrm,
  waktu: string,
  id: string,
  daftar: readonly PelangganCrm[],
  demo: boolean,
): Kampanye {
  wajibCrm(pelaku);
  return skemaKampanye.parse({
    id,
    demo,
    judul: permintaan.judul,
    kanal: permintaan.kanal,
    segmen: permintaan.segmen,
    isi: permintaan.isi,
    sumber: permintaan.sumber,
    status: "DRAF",
    disusun: { oleh: pelaku, pada: waktu },
    disetujui: null,
    perkiraanPenerima: penerimaKampanye(permintaan.kanal, permintaan.segmen, daftar).length,
  });
}

/**
 * Owner menyetujui draf. Persetujuan tidak mengirim apa pun: kanal resmi belum dikonfigurasi (T7).
 * Draf tanpa penerima yang setuju promosi ditolak supaya tidak ada kampanye ke orang yang tidak setuju.
 */
export function setujuiKampanye(k: Kampanye, pelaku: StafCrm, waktu: string, daftar: readonly PelangganCrm[]): Kampanye {
  wajibCrm(pelaku);
  wajibOwner(pelaku, "Kampanye hanya bisa disetujui Owner.");
  if (k.status !== "DRAF") throw new GalatToko("PERSETUJUAN_SUDAH_DIPUTUSKAN", "Kampanye ini sudah disetujui.");
  const segar = segarkanPenerima(k, daftar);
  if (segar.perkiraanPenerima === 0) {
    throw new GalatToko("VALIDASI_GAGAL", "Tidak ada pelanggan di segmen ini yang menyetujui promosi lewat kanal tersebut.");
  }
  return skemaKampanye.parse({ ...segar, status: "DISETUJUI", disetujui: { oleh: pelaku, pada: waktu } });
}

export const PERINGATAN_SARAN =
  "Saran otomatis. Periksa dan ubah sebelum disimpan. Jangan menambah harga, diskon, atau janji yang belum ditetapkan Owner.";

/**
 * Saran isi kampanye (mode DEMO: templat tetap, belum memanggil model AI). Saran tidak pernah memuat
 * angka harga atau diskon dan tidak tersimpan sampai staf menyimpannya sebagai draf.
 */
export function saranKampanye(permintaan: PermintaanSaran, pelaku: StafCrm): SaranKampanye {
  wajibCrm(pelaku);
  const nama = DEFINISI_SEGMEN[permintaan.segmen].nama.toLowerCase();
  const sapaan = permintaan.kanal === "WHATSAPP" ? "Halo Kak," : "Halo,";
  return {
    judul: `Sapaan untuk ${nama}`,
    isi: `${sapaan} terima kasih sudah mempercayakan kebutuhan desain dan cetak ke Desain Aja Dulu. Bila ada rencana cetak atau proyek berikutnya, balas pesan ini dan tim kami bantu siapkan penawarannya.`,
    sumber: "SARAN_AI",
    peringatan: PERINGATAN_SARAN,
  };
}

export const LABEL_KANAL: Record<KanalPromosi, string> = { WHATSAPP: "WhatsApp", EMAIL: "Email" };
export const LABEL_SUMBER_PERSETUJUAN: Record<EntriPersetujuan["sumber"], string> = {
  CHECKOUT: "Checkout",
  PERMINTAAN_PENAWARAN: "Permintaan penawaran",
  AKUN: "Halaman akun",
  STAF: "Dicatat staf",
};
