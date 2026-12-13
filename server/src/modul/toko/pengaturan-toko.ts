import {
  BAGIAN_KHUSUS_OWNER,
  type BagianPengaturan,
  type OpsiProdukToko,
  type PengaturanToko,
  type PermintaanUbahPengaturanToko,
  type PermintaanUbahProdukToko,
  type ProdukTokoStaf,
  type RiwayatPengaturanToko,
} from "@/kontrak/toko-pengaturan/kontrak";
import type { KeadaanHarga, Produk } from "@/kontrak/master/kontrak";
import type { StafPelaku } from "@/kontrak/toko-staf/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { KodeGalat } from "@/umum/galat";
import { GalatToko } from "./galat";

/**
 * Aturan pengaturan toko online dan isi produk toko (TASK-134; keputusan N31). Fungsi murni: dipakai
 * repositori contoh di web manajemen dan nanti oleh server, agar aturannya sama.
 */

function tolak(kode: KodeGalat, pesan?: string): never {
  throw new GalatToko(kode, pesan);
}

export const LABEL_BAGIAN: Record<BagianPengaturan, string> = {
  IDENTITAS_KONTAK: "Identitas dan kontak",
  PENGAMBILAN: "Pengambilan pesanan",
  UNGGAHAN: "Unggahan berkas pelanggan",
  PEMBAYARAN: "Pembayaran",
  CHECKOUT: "Checkout",
};

export function bolehLihatPengaturanToko(peran: StafPelaku["peran"]): boolean {
  return peran === "OWNER" || peran === "MANAGER";
}

export function khususOwner(bagian: BagianPengaturan): boolean {
  return (BAGIAN_KHUSUS_OWNER as readonly string[]).includes(bagian);
}

/** Nomor rekening untuk riwayat dan layar ringkas: hanya empat angka terakhir. */
export function samarkanRekening(nomor: string): string {
  return `••••${nomor.slice(-4)}`;
}

/**
 * Syarat checkout terbuka. Mode DEMO cukup dibuka Owner (pesanan ditandai uji coba). Mode PRODUKSI juga butuh
 * rekening atau QRIS resmi, WhatsApp resmi, alamat pengambilan, batas waktu bayar, dan teks kebijakan.
 */
export function alasanCheckoutTertutup(
  p: Omit<PengaturanToko, "checkoutTerbuka" | "alasanCheckoutTertutup">,
  kebijakanTersedia: boolean,
): string[] {
  const alasan: string[] = [];
  if (!p.checkout.dibuka) alasan.push("Checkout ditutup Owner.");
  if (p.checkout.mode === "DEMO") return alasan;
  if (p.pembayaran.transfer === null && p.pembayaran.qris === null) alasan.push("Rekening bank atau QRIS resmi belum diatur.");
  if (p.identitasKontak.whatsapp === null) alasan.push("WhatsApp resmi toko belum diatur.");
  if (p.pengambilan.ambilDiTempat && p.identitasKontak.alamat === null) alasan.push("Alamat pengambilan belum diatur.");
  if (p.pembayaran.batasWaktuBayarJam === null) alasan.push("Batas waktu bayar belum diatur.");
  if (!kebijakanTersedia) alasan.push("Teks syarat, pembatalan, dan refund belum diatur.");
  return alasan;
}

function nilaiAtauBelum(nilai: string | number | null, akhiran = ""): string {
  return nilai === null ? "belum diatur" : `${String(nilai)}${akhiran}`;
}

/** Ringkasan perubahan untuk riwayat; tidak memuat nomor rekening utuh. */
export function ringkasanBagian(p: PengaturanToko, bagian: BagianPengaturan): string {
  switch (bagian) {
    case "IDENTITAS_KONTAK": {
      const k = p.identitasKontak;
      return `${k.nama}; WhatsApp ${nilaiAtauBelum(k.whatsapp)}; alamat ${k.alamat === null ? "belum diatur" : "terisi"}`;
    }
    case "PENGAMBILAN":
      return [p.pengambilan.ambilDiTempat ? "ambil di tempat" : null, p.pengambilan.kirim ? "kirim" : null]
        .filter(Boolean)
        .join(" dan ");
    case "UNGGAHAN":
      return `maksimal ${String(p.unggahan.jumlahMaksimal)} berkas; ukuran ${
        p.unggahan.ukuranMaksimalByte === null
          ? "belum diatur"
          : `${String(Math.round(p.unggahan.ukuranMaksimalByte / 1_000_000))} MB`
      }`;
    case "PEMBAYARAN": {
      const b = p.pembayaran;
      const transfer =
        b.transfer === null
          ? "rekening belum diatur"
          : `${b.transfer.bank} ${samarkanRekening(b.transfer.nomorRekening)} a.n. ${b.transfer.atasNama}`;
      const qris = b.qris === null ? "QRIS belum diatur" : `QRIS ${b.qris.namaMerchant}`;
      return `${transfer}; ${qris}; batas bayar ${nilaiAtauBelum(b.batasWaktuBayarJam, " jam")}`;
    }
    case "CHECKOUT":
      return `mode ${p.checkout.mode === "DEMO" ? "DEMO" : "produksi"}; checkout ${p.checkout.dibuka ? "dibuka" : "ditutup"}`;
  }
}

/** Ubah satu bagian pengaturan; mengembalikan pengaturan baru dan satu baris riwayat. */
export function ubahPengaturanToko(
  lama: PengaturanToko,
  riwayat: readonly RiwayatPengaturanToko[],
  permintaan: PermintaanUbahPengaturanToko,
  pelaku: StafPelaku,
  waktu: string,
  kebijakanTersedia: boolean,
): { pengaturan: PengaturanToko; entri: RiwayatPengaturanToko } {
  if (!bolehLihatPengaturanToko(pelaku.peran)) tolak("AKSES_DITOLAK");
  const { bagian } = permintaan.perubahan;
  if (khususOwner(bagian) && pelaku.peran !== "OWNER") {
    tolak("AKSES_DITOLAK", `${LABEL_BAGIAN[bagian]} hanya boleh diubah Owner.`);
  }

  const dasar = { ...lama, diubah: { oleh: pelaku, pada: waktu } };
  const p = permintaan.perubahan;
  const baru = {
    ...dasar,
    identitasKontak: p.bagian === "IDENTITAS_KONTAK" ? p.nilai : dasar.identitasKontak,
    pengambilan: p.bagian === "PENGAMBILAN" ? p.nilai : dasar.pengambilan,
    unggahan: p.bagian === "UNGGAHAN" ? p.nilai : dasar.unggahan,
    pembayaran: p.bagian === "PEMBAYARAN" ? p.nilai : dasar.pembayaran,
    checkout: p.bagian === "CHECKOUT" ? p.nilai : dasar.checkout,
  };
  const alasan = alasanCheckoutTertutup(baru, kebijakanTersedia);
  if (p.bagian === "CHECKOUT" && p.nilai.dibuka && p.nilai.mode === "PRODUKSI" && alasan.length > 0) {
    tolak("CHECKOUT_TERTUTUP", `Checkout produksi belum bisa dibuka: ${alasan.join(" ")}`);
  }
  const pengaturan: PengaturanToko = {
    ...baru,
    checkoutTerbuka: alasan.length === 0,
    alasanCheckoutTertutup: alasan,
  };
  const entri: RiwayatPengaturanToko = {
    id: `RPT-${String(riwayat.length + 1)}`,
    bagian,
    ringkasan: ringkasanBagian(pengaturan, bagian),
    alasan: permintaan.alasan,
    oleh: pelaku,
    pada: waktu,
  };
  return { pengaturan, entri };
}

// ---------------------------------------------------------------------------------------------
// Produk toko
// ---------------------------------------------------------------------------------------------

export interface KonteksProdukToko {
  /** Checkout toko terbuka menurut pengaturan. */
  checkoutTerbuka: boolean;
  /** DP minimal dari pengaturan sistem `dp_persen` (basis poin); `null` bila belum diatur. */
  dpMinimalBp: number | null;
}

/** Alasan produk belum bisa dibeli langsung; kosong = bisa dibeli lewat checkout (MST-08, keputusan T3). */
export function alasanProdukTidakBisaDibeli(
  p: Omit<ProdukTokoStaf, "alasanTidakBisaDibeli">,
  konteks: KonteksProdukToko,
): string[] {
  const alasan: string[] = [];
  if (!p.tampilDiToko) alasan.push("Belum ditampilkan di toko.");
  if (p.statusKatalog !== "AKTIF") alasan.push("Produk belum aktif di katalog.");
  if (p.jenisJual === "PENAWARAN") alasan.push("Dijual lewat penawaran.");
  if (p.hargaKatalog === "PENAWARAN") alasan.push("Belum ada harga katalog yang disetujui Owner.");
  if (p.aturanBayar === null) alasan.push("Aturan bayar belum diatur.");
  if (p.opsi.some((o) => o.wajib && o.pilihan.some((x) => x.tambahanRp === null)))
    alasan.push("Ada pilihan opsi wajib tanpa harga.");
  if (p.ringkasan === null || p.deskripsi === null) alasan.push("Ringkasan atau deskripsi belum diisi.");
  if (!konteks.checkoutTerbuka) alasan.push("Checkout toko sedang tertutup.");
  return alasan;
}

function pastikanKodeUnik(kode: readonly string[], apa: string): void {
  if (new Set(kode).size !== kode.length) tolak("VALIDASI_GAGAL", `Kode ${apa} tidak boleh sama.`);
}

/** Ubah isi (Owner dan Manager) atau penjualan (hanya Owner) satu produk toko. */
export function ubahProdukToko(
  lama: ProdukTokoStaf,
  permintaan: PermintaanUbahProdukToko,
  pelaku: StafPelaku,
  waktu: string,
  konteks: KonteksProdukToko,
): ProdukTokoStaf {
  if (!bolehLihatPengaturanToko(pelaku.peran)) tolak("AKSES_DITOLAK");
  const p = permintaan.perubahan;
  let baru: Omit<ProdukTokoStaf, "alasanTidakBisaDibeli">;

  if (p.bagian === "ISI") {
    pastikanKodeUnik(
      p.opsi.map((o) => o.kode),
      "opsi",
    );
    const opsi: OpsiProdukToko[] = p.opsi.map((o) => {
      pastikanKodeUnik(
        o.pilihan.map((x) => x.kode),
        `pilihan pada opsi ${o.nama}`,
      );
      const opsiLama = lama.opsi.find((x) => x.kode === o.kode);
      return {
        ...o,
        pilihan: o.pilihan.map((x) => ({
          ...x,
          tambahanRp: opsiLama?.pilihan.find((y) => y.kode === x.kode)?.tambahanRp ?? null,
        })),
      };
    });
    if (p.tampilDiToko && lama.statusKatalog !== "AKTIF") {
      tolak("VALIDASI_GAGAL", "Produk yang belum aktif di katalog tidak bisa ditampilkan di toko.");
    }
    baru = {
      ...lama,
      tampilDiToko: p.tampilDiToko,
      ringkasan: p.ringkasan,
      deskripsi: p.deskripsi,
      foto: p.foto,
      opsi,
      kebutuhanBerkas: p.kebutuhanBerkas,
      diubah: { oleh: pelaku, pada: waktu },
    };
  } else {
    if (pelaku.peran !== "OWNER") tolak("AKSES_DITOLAK", "Jenis jual, aturan bayar, dan harga opsi hanya boleh diubah Owner.");
    if (p.aturanBayar?.jenis === "DP") {
      if (konteks.dpMinimalBp === null) tolak("VALIDASI_GAGAL", "DP minimal belum diatur di pengaturan sistem.");
      if (p.aturanBayar.dpBp < konteks.dpMinimalBp) {
        tolak("VALIDASI_GAGAL", `DP tidak boleh kurang dari ${String(konteks.dpMinimalBp / 100)}% (pengaturan sistem).`);
      }
    }
    for (const h of p.hargaTambahan) {
      const opsi = lama.opsi.find((o) => o.kode === h.kodeOpsi);
      if (opsi?.pilihan.some((x) => x.kode === h.kodePilihan) !== true) {
        tolak("VALIDASI_GAGAL", `Pilihan ${h.kodeOpsi}/${h.kodePilihan} tidak dikenal.`);
      }
    }
    const harga = new Map(p.hargaTambahan.map((h) => [`${h.kodeOpsi}/${h.kodePilihan}`, h.tambahanRp]));
    baru = {
      ...lama,
      jenisJual: p.jenisJual,
      aturanBayar: p.aturanBayar,
      opsi: lama.opsi.map((o) => ({
        ...o,
        pilihan: o.pilihan.map((x) => {
          const kunci = `${o.kode}/${x.kode}`;
          return {
            ...x,
            tambahanRp: harga.has(kunci) ? (harga.get(kunci) ?? null) : x.tambahanRp,
          };
        }),
      })),
      diubah: { oleh: pelaku, pada: waktu },
    };
  }
  return {
    ...baru,
    alasanTidakBisaDibeli: alasanProdukTidakBisaDibeli(baru, konteks),
  };
}

/** Teks harga tambahan satu pilihan untuk layar. */
export function teksTambahan(tambahanRp: number | null): string {
  if (tambahanRp === null) return "Belum diatur";
  return tambahanRp === 0 ? "Tanpa tambahan" : `+ ${teksRupiah(tambahanRp)}`;
}

// ---------------------------------------------------------------------------------------------
// Keadaan awal (sebelum Owner mengisi apa pun)
// ---------------------------------------------------------------------------------------------

/**
 * Pengaturan awal: hanya nama dan keterangan usaha yang sudah pasti; kontak, rekening, QRIS, batas bayar, dan
 * ukuran unggahan bernilai `null` ("Belum diatur"). Checkout mode DEMO agar pesanan uji tidak diproses.
 */
export function buatPengaturanTokoAwal(kebijakanTersedia: boolean): PengaturanToko {
  const dasar = {
    identitasKontak: {
      nama: "Desain Aja Dulu",
      keterangan: "Workshop & Printshop · Tebing Tinggi",
      whatsapp: null,
      email: null,
      alamat: null,
      jamOperasional: null,
      tautanPeta: null,
    },
    pengambilan: { ambilDiTempat: true, kirim: false },
    unggahan: {
      ukuranMaksimalByte: null,
      jumlahMaksimal: 5,
      tipeDiizinkan: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    },
    pembayaran: { transfer: null, qris: null, batasWaktuBayarJam: null },
    checkout: { mode: "DEMO", dibuka: true },
    diubah: null,
  } satisfies Omit<PengaturanToko, "checkoutTerbuka" | "alasanCheckoutTertutup">;
  const alasan = alasanCheckoutTertutup(dasar, kebijakanTersedia);
  return {
    ...dasar,
    checkoutTerbuka: alasan.length === 0,
    alasanCheckoutTertutup: alasan,
  };
}

/** Produk toko awal dari katalog: belum tampil, isi kosong, dijual lewat penawaran sampai Owner mengatur. */
export function buatProdukTokoAwal(
  katalog: readonly Produk[],
  hargaKatalog: (kode: string) => KeadaanHarga,
  konteks: KonteksProdukToko,
): ProdukTokoStaf[] {
  return katalog.map((p) => {
    const dasar: Omit<ProdukTokoStaf, "alasanTidakBisaDibeli"> = {
      kode: p.kode,
      nama: p.nama,
      kategori: p.kategori,
      jalur: p.jalur,
      statusKatalog: p.status,
      hargaKatalog: hargaKatalog(p.kode),
      tampilDiToko: false,
      ringkasan: null,
      deskripsi: null,
      foto: [],
      opsi: [],
      kebutuhanBerkas: null,
      jenisJual: "PENAWARAN",
      aturanBayar: null,
      diubah: null,
    };
    return {
      ...dasar,
      alasanTidakBisaDibeli: alasanProdukTidakBisaDibeli(dasar, konteks),
    };
  });
}
