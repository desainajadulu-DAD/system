import type { ProdukToko, ProfilToko, TopikBantuan } from "@/kontrak/toko/kontrak";
import type {
  ButirChecklist,
  Checklist,
  KasusPesanan,
  PermintaanBuktiWhatsapp,
  PermintaanKasus,
  PermintaanVerifikasi,
  PembayaranOnline,
  PesananStaf,
  Rekonsiliasi,
  StafPelaku,
} from "@/kontrak/toko-staf/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { tanggalWib } from "@/umum/waktu";
import { GalatToko } from "./galat";
import { bolehUnggahBukti, terapkanBukti } from "./pembayaran";

/**
 * Aturan panel staf toko online (TASK-132; dipakai server di TASK-135).
 * Sumber: `docs/toko-online.md` bagian 3.3 (empat hasil verifikasi, keputusan T10) dan
 * `docs/alur-pembayaran.md` (pencatat bukan pemverifikasi, kasus khusus, refund oleh Owner).
 */

type Peran = StafPelaku["peran"];

/** Peran yang membuka panel toko online: mencatat, memantau, membuka kasus, menulis catatan. */
export const PERAN_PANEL_TOKO: readonly Peran[] = ["OWNER", "MANAGER", "ADMIN"];
/** Peran yang memverifikasi pembayaran dan menutup kasus (Ananda sebagai Manager; Owner). */
export const PERAN_VERIFIKASI: readonly Peran[] = ["OWNER", "MANAGER"];

export const LABEL_HASIL_VERIFIKASI = {
  TERVERIFIKASI: "Terverifikasi",
  NOMINAL_TIDAK_COCOK: "Nominal Tidak Cocok",
  BELUM_MASUK: "Belum Masuk",
  PERLU_PEMERIKSAAN: "Perlu Pemeriksaan",
} as const;

export const LABEL_JENIS_KASUS = {
  KURANG_BAYAR: "Kurang bayar",
  LEBIH_BAYAR: "Lebih bayar",
  BAYAR_GANDA: "Bayar ganda",
  PEMBATALAN: "Pembatalan",
  REFUND: "Refund",
} as const;

export const LABEL_STATUS_KASUS = {
  TERBUKA: "Terbuka",
  MENUNGGU_PERSETUJUAN_OWNER: "Menunggu persetujuan Owner",
  SELESAI: "Selesai",
} as const;

function pastikanPeran(pelaku: StafPelaku, daftar: readonly Peran[]): void {
  if (!daftar.includes(pelaku.peran)) throw new GalatToko("AKSES_DITOLAK");
}

function riwayat(s: PesananStaf, waktu: Date, peristiwa: string, oleh: StafPelaku | null): PesananStaf["riwayat"] {
  return [...s.riwayat, { waktu: waktu.toISOString(), peristiwa, oleh }];
}

/** `DEMO-TK-0102` → `PB-0102-<n>`, `DEMO-PR-0001` → `PB-PR0001-<n>` (sama dengan data contoh). */
function idPembayaranBaru(s: PesananStaf): string {
  const inti = s.pesanan.nomor.replace(/^DEMO-/, "").replace(/^TK-/, "").replaceAll("-", "");
  return `PB-${inti}-${String(s.pembayaran.length + 1)}`;
}

/**
 * Mencatat bukti yang dikirim pelanggan lewat WhatsApp (TASK-142). Hanya membuat pembayaran
 * `MENUNGGU_VERIFIKASI` atas nama pencatat; dana terverifikasi, status pesanan, dan antrean kasir tidak
 * berubah. Pencatat tidak bisa memverifikasinya sendiri (aturan di {@link verifikasiPembayaran}).
 */
export function catatBuktiWhatsapp(
  s: PesananStaf,
  permintaan: PermintaanBuktiWhatsapp,
  pelaku: StafPelaku,
  waktu: Date,
): PesananStaf {
  pastikanPeran(pelaku, PERAN_PANEL_TOKO);
  if (!bolehUnggahBukti(s.pesanan)) throw new GalatToko("PEMBAYARAN_SUDAH_DIVERIFIKASI");
  if (new Date(permintaan.waktuBayarDiklaim).getTime() > waktu.getTime() + 5 * 60_000) {
    throw new GalatToko("VALIDASI_GAGAL", "Waktu bayar tidak boleh di masa depan.");
  }
  const id = idPembayaranBaru(s);
  const pada = waktu.toISOString();
  const bayar: PembayaranOnline = {
    id,
    metode: permintaan.metode,
    nominalDiklaimRp: permintaan.nominalDiklaimRp,
    waktuBayarDiklaim: permintaan.waktuBayarDiklaim,
    namaPengirim: permintaan.namaPengirim,
    idBerkas: permintaan.idBerkas,
    diunggahPada: pada,
    dicatatOleh: pelaku,
    saluran: "WHATSAPP",
    status: "MENUNGGU_VERIFIKASI",
    perluPemeriksaan: false,
    riwayatVerifikasi: [],
  };
  return {
    ...s,
    pesanan: terapkanBukti(s.pesanan, {
      metode: permintaan.metode,
      nominalDibayarRp: permintaan.nominalDiklaimRp,
      waktu,
    }),
    pembayaran: [...s.pembayaran, bayar],
    riwayat: riwayat(s, waktu, `Bukti dari WhatsApp dicatat (${id}), menunggu verifikasi`, pelaku),
  };
}

/**
 * Mencatat hasil verifikasi satu pembayaran. Hanya `TERVERIFIKASI` menambah dana terverifikasi, menaikkan
 * status pesanan, dan mengirim pesanan ke antrean kasir. Idempotensi (kunci yang sama) ditangani pemanggil.
 */
export function verifikasiPembayaran(
  s: PesananStaf,
  permintaan: PermintaanVerifikasi,
  pelaku: StafPelaku,
  waktu: Date,
): PesananStaf {
  pastikanPeran(pelaku, PERAN_VERIFIKASI);
  const bayar = s.pembayaran.find((p) => p.id === permintaan.idPembayaran);
  if (bayar === undefined) throw new GalatToko("TIDAK_DITEMUKAN", "Pembayaran tidak ditemukan di pesanan ini.");
  if (bayar.status !== "MENUNGGU_VERIFIKASI") throw new GalatToko("PEMBAYARAN_SUDAH_DIVERIFIKASI");
  if (bayar.dicatatOleh?.id === pelaku.id) {
    throw new GalatToko("TIDAK_BOLEH_MENYETUJUI_SENDIRI", "Pembayaran yang Anda catat harus diverifikasi orang lain.");
  }

  const { hasil, nominalMasukRp } = permintaan;
  const { tagihan } = s.pesanan;
  // Sebelum ada dana terverifikasi yang ditagih adalah DP atau pembayaran penuh; sesudahnya sisa.
  const belumAdaDana = tagihan.terverifikasiRp === 0;
  const diminta = belumAdaDana ? tagihan.nominalDimintaRp : tagihan.sisaRp;
  if (hasil === "TERVERIFIKASI" && diminta === 0) {
    throw new GalatToko("VALIDASI_GAGAL", "Pesanan sudah lunas. Catat dana ini sebagai kasus bayar ganda.");
  }
  if (hasil === "TERVERIFIKASI" && nominalMasukRp !== diminta) {
    throw new GalatToko(
      "VALIDASI_GAGAL",
      `Dana masuk berbeda dengan tagihan ${teksRupiah(diminta)}. Pilih "Nominal Tidak Cocok".`,
    );
  }
  if (hasil === "NOMINAL_TIDAK_COCOK" && nominalMasukRp === diminta) {
    throw new GalatToko("VALIDASI_GAGAL", 'Dana masuk sama dengan tagihan. Pilih "Terverifikasi".');
  }

  const pada = waktu.toISOString();
  const entri = {
    hasil,
    nominalMasukRp: hasil === "TERVERIFIKASI" || hasil === "NOMINAL_TIDAK_COCOK" ? nominalMasukRp : null,
    referensi: permintaan.referensi,
    catatan: permintaan.catatan,
    oleh: pelaku,
    pada,
  };
  const statusBayarOnline: PembayaranOnline["status"] =
    hasil === "PERLU_PEMERIKSAAN" ? "MENUNGGU_VERIFIKASI" : hasil === "TERVERIFIKASI" ? "TERVERIFIKASI" : "DITOLAK";
  const pembayaran = s.pembayaran.map((p) =>
    p.id === bayar.id
      ? {
          ...p,
          status: statusBayarOnline,
          perluPemeriksaan: hasil === "PERLU_PEMERIKSAAN",
          riwayatVerifikasi: [...p.riwayatVerifikasi, entri],
        }
      : p,
  );
  let hasilBaru: PesananStaf = {
    ...s,
    pembayaran,
    riwayat: riwayat(s, waktu, `Verifikasi ${bayar.id}: ${LABEL_HASIL_VERIFIKASI[hasil]}`, pelaku),
  };

  if (hasil === "PERLU_PEMERIKSAAN") return hasilBaru;

  if (hasil === "BELUM_MASUK" || hasil === "NOMINAL_TIDAK_COCOK") {
    // Status yang dilihat pelanggan hanya turun ke "ditolak" bila belum ada dana terverifikasi.
    if (belumAdaDana) {
      hasilBaru = {
        ...hasilBaru,
        pesanan: {
          ...s.pesanan,
          pembayaran: { ...s.pesanan.pembayaran, statusBayar: "DITOLAK", alasanDitolak: hasil },
        },
      };
    }
    if (hasil === "NOMINAL_TIDAK_COCOK" && nominalMasukRp !== null) {
      const kurang = nominalMasukRp < diminta;
      const selisih = Math.abs(nominalMasukRp - diminta);
      const kasus: KasusPesanan = {
        id: `${s.pesanan.nomor}-K${String(s.kasus.length + 1)}`,
        jenis: kurang ? "KURANG_BAYAR" : "LEBIH_BAYAR",
        status: "TERBUKA",
        nominalRp: selisih,
        keterangan: `Dana masuk ${teksRupiah(nominalMasukRp)}, tagihan ${teksRupiah(diminta)}, selisih ${teksRupiah(selisih)} (${permintaan.referensi ?? "tanpa referensi"}).`,
        dibuka: { oleh: pelaku, pada },
        selesai: null,
      };
      hasilBaru = {
        ...hasilBaru,
        kasus: [...s.kasus, kasus],
        riwayat: riwayat(hasilBaru, waktu, `Kasus ${LABEL_JENIS_KASUS[kasus.jenis].toLowerCase()} dibuka otomatis`, pelaku),
      };
    }
    return hasilBaru;
  }

  // TERVERIFIKASI
  const terverifikasiRp = tagihan.terverifikasiRp + diminta;
  const sisaRp = s.pesanan.totalRp - terverifikasiRp;
  const naik = s.pesanan.status === "MENUNGGU_DP";
  hasilBaru = {
    ...hasilBaru,
    pesanan: {
      ...s.pesanan,
      status: naik ? "PROSES_DESAIN" : s.pesanan.status,
      tagihan: { ...s.pesanan.tagihan, terverifikasiRp, sisaRp },
      pembayaran: {
        ...s.pesanan.pembayaran,
        statusBayar: sisaRp === 0 ? "LUNAS" : "DP_TERVERIFIKASI",
        alasanDitolak: null,
      },
    },
  };
  if (naik) hasilBaru = { ...hasilBaru, riwayat: riwayat(hasilBaru, waktu, "Status pesanan: Menunggu DP → Proses desain", pelaku) };
  if (s.antreanKasir.status === "BELUM") {
    hasilBaru = {
      ...hasilBaru,
      // Kunci kiriman tetap per pesanan dan pembayaran, sehingga kiriman ulang tidak menggandakan antrean.
      antreanKasir: { ...s.antreanKasir, status: "MASUK", pada, kunciKiriman: `${s.pesanan.nomor}:${bayar.id}` },
      riwayat: riwayat(hasilBaru, waktu, "Masuk antrean kasir DAD", null),
    };
  }
  return hasilBaru;
}

export function tambahCatatan(s: PesananStaf, isi: string, pelaku: StafPelaku, waktu: Date): PesananStaf {
  pastikanPeran(pelaku, PERAN_PANEL_TOKO);
  const catatan = {
    id: `${s.pesanan.nomor}-C${String(s.catatanInternal.length + 1)}`,
    waktu: waktu.toISOString(),
    oleh: pelaku,
    isi: isi.trim(),
  };
  return { ...s, catatanInternal: [...s.catatanInternal, catatan] };
}

/** Refund selalu menunggu persetujuan Owner (alur-pembayaran bagian 7); kasus lain langsung terbuka. */
export function bukaKasus(s: PesananStaf, permintaan: PermintaanKasus, pelaku: StafPelaku, waktu: Date): PesananStaf {
  pastikanPeran(pelaku, PERAN_PANEL_TOKO);
  const kasus: KasusPesanan = {
    id: `${s.pesanan.nomor}-K${String(s.kasus.length + 1)}`,
    jenis: permintaan.jenis,
    status: permintaan.jenis === "REFUND" ? "MENUNGGU_PERSETUJUAN_OWNER" : "TERBUKA",
    nominalRp: permintaan.nominalRp,
    keterangan: permintaan.keterangan.trim(),
    dibuka: { oleh: pelaku, pada: waktu.toISOString() },
    selesai: null,
  };
  return {
    ...s,
    kasus: [...s.kasus, kasus],
    riwayat: riwayat(s, waktu, `Kasus ${LABEL_JENIS_KASUS[kasus.jenis].toLowerCase()} dibuka`, pelaku),
  };
}

/**
 * Menutup kasus. Admin hanya membuka; menutup oleh Manager atau Owner. Refund hanya ditutup Owner.
 * Selain Owner, pembuka kasus tidak boleh menutup kasusnya sendiri.
 */
export function selesaikanKasus(
  s: PesananStaf,
  idKasus: string,
  penyelesaian: string,
  pelaku: StafPelaku,
  waktu: Date,
): PesananStaf {
  pastikanPeran(pelaku, PERAN_VERIFIKASI);
  const kasus = s.kasus.find((k) => k.id === idKasus);
  if (kasus === undefined) throw new GalatToko("TIDAK_DITEMUKAN", "Kasus tidak ditemukan di pesanan ini.");
  if (kasus.status === "SELESAI") throw new GalatToko("PERSETUJUAN_SUDAH_DIPUTUSKAN", "Kasus ini sudah diselesaikan.");
  if (kasus.status === "MENUNGGU_PERSETUJUAN_OWNER" && pelaku.peran !== "OWNER") {
    throw new GalatToko("AKSES_DITOLAK", "Refund hanya bisa disetujui dan ditutup Owner.");
  }
  if (pelaku.peran !== "OWNER" && kasus.dibuka.oleh.id === pelaku.id) {
    throw new GalatToko("TIDAK_BOLEH_MENYETUJUI_SENDIRI", "Kasus yang Anda buka harus ditutup orang lain.");
  }
  const pada = waktu.toISOString();
  return {
    ...s,
    kasus: s.kasus.map((k) =>
      k.id === idKasus
        ? { ...k, status: "SELESAI" as const, selesai: { oleh: pelaku, pada, penyelesaian: penyelesaian.trim() } }
        : k,
    ),
    riwayat: riwayat(s, waktu, `Kasus ${LABEL_JENIS_KASUS[kasus.jenis].toLowerCase()} selesai`, pelaku),
  };
}

/** Rekonsiliasi harian: pembayaran yang diverifikasi pada tanggal WIB itu, dikelompokkan per metode. */
export function buatRekonsiliasi(daftar: readonly PesananStaf[], tanggal: string): Rekonsiliasi {
  const baris = daftar
    .flatMap((s) =>
      s.pembayaran.flatMap((p) =>
        p.riwayatVerifikasi
          .filter((v) => v.hasil === "TERVERIFIKASI" && v.nominalMasukRp !== null && tanggalWib(new Date(v.pada)) === tanggal)
          .map((v) => ({
            waktu: v.pada,
            nomorPesanan: s.pesanan.nomor,
            idPembayaran: p.id,
            metode: p.metode,
            nominalRp: v.nominalMasukRp ?? 0,
            referensi: v.referensi ?? "-",
            oleh: v.oleh.nama,
          })),
      ),
    )
    .sort((a, b) => a.waktu.localeCompare(b.waktu));
  const menunggu = daftar.flatMap((s) => s.pembayaran.filter((p) => p.status === "MENUNGGU_VERIFIKASI"));
  return {
    tanggal,
    demo: daftar.some((s) => s.pesanan.demo),
    baris,
    totalPerMetode: {
      TRANSFER: baris.filter((b) => b.metode === "TRANSFER").reduce((t, b) => t + b.nominalRp, 0),
      QRIS: baris.filter((b) => b.metode === "QRIS").reduce((t, b) => t + b.nominalRp, 0),
    },
    menungguVerifikasi: { jumlah: menunggu.length, nominalDiklaimRp: menunggu.reduce((t, p) => t + p.nominalDiklaimRp, 0) },
    kasusTerbuka: daftar.reduce((t, s) => t + s.kasus.filter((k) => k.status !== "SELESAI").length, 0),
  };
}

/** Sel CSV aman: dikutip, dan sel yang diawali = + - @ diberi tanda kutip agar tidak dijalankan sebagai rumus. */
function selCsv(nilai: string | number): string {
  let teks = String(nilai);
  if (typeof nilai === "string" && /^[=+\-@\t\r]/.test(teks)) teks = `'${teks}`;
  return `"${teks.replaceAll('"', '""')}"`;
}

export function csvRekonsiliasi(r: Rekonsiliasi): string {
  const kepala = ["Waktu verifikasi", "Nomor pesanan", "ID pembayaran", "Metode", "Nominal (Rp)", "Referensi", "Diverifikasi oleh"];
  const isi = r.baris.map((b) => [b.waktu, b.nomorPesanan, b.idPembayaran, b.metode, b.nominalRp, b.referensi, b.oleh]);
  const ringkas = [
    [],
    ["Total TRANSFER", "", "", "", r.totalPerMetode.TRANSFER],
    ["Total QRIS", "", "", "", r.totalPerMetode.QRIS],
  ];
  // BOM agar Excel membaca huruf Indonesia dengan benar; pemisah koma sesuai standar RFC 4180.
  return `﻿${[kepala, ...isi, ...ringkas].map((b) => b.map(selCsv).join(",")).join("\r\n")}\r\n`;
}

/** Keadaan di luar profil toko yang belum bisa dibaca sistem; semuanya `false` sampai dikonfigurasi. */
export interface LingkunganToko {
  hostingSiap: boolean;
  kanalNotifikasi: boolean;
  posEksternal: boolean;
  persetujuanOwner: boolean;
}

export const LINGKUNGAN_BELUM_DIKONFIGURASI: LingkunganToko = {
  hostingSiap: false,
  kanalNotifikasi: false,
  posEksternal: false,
  persetujuanOwner: false,
};

/** Checklist sebelum mode produksi: dihitung dari data, bukan dicentang manual. */
export function buatChecklist(
  profil: ProfilToko,
  katalog: readonly ProdukToko[],
  bantuan: readonly TopikBantuan[],
  lingkungan: LingkunganToko = LINGKUNGAN_BELUM_DIKONFIGURASI,
): Checklist {
  const metode = [profil.transfer !== null ? "rekening" : null, profil.qris !== null ? "QRIS" : null].filter(
    (m): m is string => m !== null,
  );
  const kebijakanKosong = bantuan.filter((t) => t.isi === null).map((t) => t.judul);
  const produkDemo = katalog.filter((p) => p.demo).length;
  const siapBeliAsli = katalog.filter((p) => !p.demo && p.bisaDibeli).length;
  const butir: ButirChecklist[] = [
    {
      kode: "METODE_BAYAR",
      judul: "Rekening atau QRIS resmi atas nama usaha",
      terpenuhi: metode.length > 0,
      wajib: true,
      keterangan: metode.length > 0 ? `Sudah diisi: ${metode.join(" dan ")}.` : "Belum ada rekening maupun QRIS resmi.",
      keputusan: "G1",
    },
    {
      kode: "KONTAK_ALAMAT",
      judul: "WhatsApp resmi dan alamat pengambilan",
      terpenuhi: profil.kontak.whatsapp !== null && profil.kontak.alamat !== null,
      wajib: true,
      keterangan: "Tampil di toko, invoice, dan tautan status.",
      keputusan: "T2",
    },
    {
      kode: "BATAS_WAKTU_BAYAR",
      judul: "Batas waktu bayar setelah checkout",
      terpenuhi: profil.batasWaktuBayarJam !== null,
      wajib: true,
      keterangan:
        profil.batasWaktuBayarJam === null ? "Belum diatur." : `${String(profil.batasWaktuBayarJam)} jam setelah pesanan dibuat.`,
      keputusan: "T4",
    },
    {
      kode: "KEBIJAKAN",
      judul: "Teks kebijakan di Bantuan",
      terpenuhi: kebijakanKosong.length === 0,
      wajib: true,
      keterangan: kebijakanKosong.length === 0 ? "Semua topik terisi." : `Belum diisi: ${kebijakanKosong.join(", ")}.`,
      keputusan: "T6",
    },
    {
      kode: "TANPA_DATA_DEMO",
      judul: "Produk contoh DEMO dinonaktifkan",
      terpenuhi: produkDemo === 0,
      wajib: true,
      keterangan: produkDemo === 0 ? "Tidak ada produk DEMO aktif." : `${String(produkDemo)} produk DEMO masih aktif.`,
      keputusan: null,
    },
    {
      kode: "PRODUK_SIAP_BELI",
      judul: "Produk siap beli dengan harga resmi",
      terpenuhi: siapBeliAsli > 0,
      wajib: false,
      keterangan:
        siapBeliAsli > 0
          ? `${String(siapBeliAsli)} produk bisa dibeli langsung.`
          : "Belum ada; toko tetap bisa menerima permintaan penawaran.",
      keputusan: "T3",
    },
    {
      kode: "HOSTING",
      judul: "Alamat publik toko dan server produksi",
      terpenuhi: lingkungan.hostingSiap,
      wajib: true,
      keterangan: lingkungan.hostingSiap ? "Siap." : "Belum dikonfigurasi.",
      keputusan: "D2",
    },
    {
      kode: "KANAL_NOTIFIKASI",
      judul: "Kanal pemberitahuan WhatsApp atau email",
      terpenuhi: lingkungan.kanalNotifikasi,
      wajib: false,
      keterangan: lingkungan.kanalNotifikasi ? "Siap." : "Belum dikonfigurasi; staf memberi tahu pelanggan secara manual.",
      keputusan: "T7",
    },
    {
      kode: "POS_EKSTERNAL",
      judul: "Integrasi POS eksternal",
      terpenuhi: lingkungan.posEksternal,
      wajib: false,
      keterangan: lingkungan.posEksternal
        ? "Tersambung."
        : "Integrasi POS eksternal belum dikonfigurasi. Pesanan terverifikasi masuk antrean kasir DAD.",
      keputusan: "T8",
    },
    {
      kode: "PERSETUJUAN_OWNER",
      judul: "Owner menyetujui pembukaan toko",
      terpenuhi: lingkungan.persetujuanOwner,
      wajib: true,
      keterangan: "Toko tidak dibuka ke publik dan transaksi sungguhan tidak diterima tanpa persetujuan Owner.",
      keputusan: null,
    },
  ];
  return { siapProduksi: butir.every((b) => !b.wajib || b.terpenuhi), butir };
}
