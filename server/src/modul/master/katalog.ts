import {
  BUTIR_KONFIRMASI,
  type ButirChecklist,
  type ButirKonfirmasi,
  type DetailProduk,
  type HasilChecklist,
  type KeadaanHarga,
  type PelakuMaster,
  type PermintaanKeputusanHarga,
  type PermintaanKonfirmasi,
  type PermintaanUbahProduk,
  type PermintaanUbahStatus,
  type PermintaanUsulanHarga,
  type Produk,
  type RingkasanProduk,
  type StatusProduk,
  type TingkatHarga,
  type UsulanHarga,
  type Varian,
} from "@/kontrak/master/kontrak";
import { GalatToko } from "@/modul/toko/galat";
import type { KodeGalat } from "@/umum/galat";

/**
 * Aturan katalog dan harga (TASK-023; dipakai ulang server di TASK-019 sampai TASK-021). Fungsi murni: tanpa
 * basis data dan tanpa jam sistem; waktu dan tanggal WIB dikirim pemanggil.
 *
 * Hak per peran (keputusan N30, disetujui Owner 13 Desember 2026):
 * - Lihat: Owner, Manager, Admin, Periklanan (matriks hak akses MST di migrasi 0005).
 * - Ubah data produk dan varian, ajukan harga: Owner dan Manager (TASK-023). Produk AKTIF hanya diubah Owner.
 * - Status produk, konfirmasi checklist, dan keputusan harga: hanya Owner (MST-03, MST-05).
 */

type PeranMaster = PelakuMaster["peran"];

export function bolehLihatKatalog(peran: PeranMaster): boolean {
  return peran === "OWNER" || peran === "MANAGER" || peran === "ADMIN" || peran === "PERIKLANAN";
}

export function bolehKelolaKatalog(peran: PeranMaster): boolean {
  return peran === "OWNER" || peran === "MANAGER";
}

function tolak(kode: KodeGalat, pesan?: string): never {
  throw new GalatToko(kode, pesan);
}

function hanyaOwner(pelaku: PelakuMaster, tindakan: string): void {
  if (pelaku.peran !== "OWNER") tolak("AKSES_DITOLAK", `Hanya Owner yang boleh ${tindakan}.`);
}

export const LABEL_STATUS_PRODUK: Record<StatusProduk, string> = {
  DRAF: "Draf",
  PERLU_VERIFIKASI: "Perlu verifikasi",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
};

export const LABEL_BUTIR: Record<ButirChecklist, string> = {
  KODE_UNIK: "Kode produk unik",
  KATEGORI: "Kategori dan subkategori",
  SATUAN_JUAL: "Satuan jual",
  SATUAN_PRODUKSI: "Satuan produksi",
  SATUAN_PEMBELIAN: "Satuan pembelian bahan",
  KONVERSI: "Konversi satuan diverifikasi",
  VARIAN: "Ukuran dan varian lengkap",
  MOQ_KELIPATAN: "MOQ dan kelipatan order dibedakan",
  BOM: "BOM dan kebutuhan bahan tersedia",
  HPP: "HPP sudah dihitung",
  HARGA: "Harga jual disetujui Owner",
  ESTIMASI: "Estimasi pengerjaan",
  UJI_DOKUMEN: "Contoh penawaran/invoice sudah diuji",
};

function adalahButirKonfirmasi(butir: ButirChecklist): butir is ButirKonfirmasi {
  return (BUTIR_KONFIRMASI as readonly string[]).includes(butir);
}

function varianAktif(produk: Produk): Varian[] {
  return produk.varian.filter((v) => v.aktif);
}

/** Usulan disetujui yang berlaku pada `tanggal` (YYYY-MM-DD, WIB): mulai berlaku paling akhir, lalu diputuskan paling akhir. */
/** Nomor urut usulan dari kodenya (`HRG-P01-3` → 3). */
function nomorUsulan(u: UsulanHarga): number {
  return Number(u.id.slice(u.id.lastIndexOf("-") + 1));
}

/** Usulan diputuskan lebih akhir; waktu keputusan sama (detik yang sama) → nomor usulan lebih besar. */
function lebihBaru(a: UsulanHarga, b: UsulanHarga): boolean {
  const pa = a.keputusan?.pada ?? "";
  const pb = b.keputusan?.pada ?? "";
  return pa === pb ? nomorUsulan(a) > nomorUsulan(b) : pa > pb;
}

export function hargaBerlaku(riwayat: readonly UsulanHarga[], tanggal: string): UsulanHarga | null {
  let pilihan: UsulanHarga | null = null;
  for (const u of riwayat) {
    if (u.status !== "DISETUJUI" || u.berlakuMulai > tanggal) continue;
    if (pilihan === null || u.berlakuMulai > pilihan.berlakuMulai || (u.berlakuMulai === pilihan.berlakuMulai && lebihBaru(u, pilihan))) {
      pilihan = u;
    }
  }
  return pilihan;
}

export function keadaanHarga(riwayat: readonly UsulanHarga[], tanggal: string): KeadaanHarga {
  if (riwayat.some((u) => u.status === "MENUNGGU_PERSETUJUAN")) return "MENUNGGU";
  return hargaBerlaku(riwayat, tanggal) === null ? "PENAWARAN" : "BERLAKU";
}

/** Keterangan satu usulan di riwayat harga. */
export function keteranganUsulan(usulan: UsulanHarga, riwayat: readonly UsulanHarga[], tanggal: string): string {
  if (usulan.status === "MENUNGGU_PERSETUJUAN") return "Menunggu keputusan Owner";
  if (usulan.status === "DITOLAK") return "Ditolak Owner";
  if (hargaBerlaku(riwayat, tanggal)?.id === usulan.id) return "Berlaku sekarang";
  if (usulan.berlakuMulai > tanggal) return `Terjadwal mulai ${usulan.berlakuMulai}`;
  return "Tidak berlaku lagi (diganti harga yang lebih baru)";
}

/** Checklist aktivasi `02-master-satuan.md` bagian 9, dinilai dari data produk dan harga yang berlaku. */
export function nilaiChecklist(produk: Produk, berlaku: UsulanHarga | null): HasilChecklist[] {
  const aktif = varianAktif(produk);
  const tanpaSpesifikasi = aktif.filter((v) => v.spesifikasi === null).map((v) => v.nama);
  const tanpaMoq = aktif.filter((v) => v.moq === null || v.kelipatan === null).map((v) => v.nama);
  const berharga = new Set(berlaku?.tingkat.map((t) => t.idVarian) ?? []);
  const tanpaHarga = aktif.filter((v) => !berharga.has(v.id)).map((v) => v.nama);

  const otomatis = (terpenuhi: boolean, ya: string, tidak: string): [boolean, string] => [
    terpenuhi,
    terpenuhi ? ya : tidak,
  ];
  const nilai: Record<Exclude<ButirChecklist, ButirKonfirmasi>, [boolean, string]> = {
    KODE_UNIK: [true, `Kode ${produk.kode} dijaga unik oleh sistem.`],
    KATEGORI: otomatis(
      produk.subkategori !== null,
      `${produk.kategori} · ${produk.subkategori ?? ""}`,
      "Subkategori belum diatur.",
    ),
    SATUAN_JUAL: otomatis(
      produk.satuanJual !== null,
      `Satuan jual ${produk.satuanJual ?? ""}.`,
      "Satuan jual belum diatur.",
    ),
    SATUAN_PRODUKSI: otomatis(
      produk.satuanProduksi !== null,
      `Satuan produksi ${produk.satuanProduksi ?? ""}.`,
      "Satuan produksi belum diatur.",
    ),
    SATUAN_PEMBELIAN: otomatis(
      produk.satuanPembelian !== null,
      `Satuan pembelian ${produk.satuanPembelian ?? ""}.`,
      "Satuan pembelian bahan belum diatur.",
    ),
    VARIAN: otomatis(
      aktif.length > 0 && tanpaSpesifikasi.length === 0,
      `${String(aktif.length)} varian aktif dengan spesifikasi.`,
      aktif.length === 0 ? "Belum ada varian aktif." : `Spesifikasi belum diatur: ${tanpaSpesifikasi.join(", ")}.`,
    ),
    MOQ_KELIPATAN: otomatis(
      aktif.length > 0 && tanpaMoq.length === 0,
      "MOQ dan kelipatan order terisi di semua varian aktif.",
      `MOQ atau kelipatan belum diatur: ${tanpaMoq.join(", ") || "tidak ada varian aktif"}.`,
    ),
    HARGA: otomatis(
      berlaku !== null && tanpaHarga.length === 0,
      `Harga berlaku sejak ${berlaku?.berlakuMulai ?? ""}.`,
      berlaku === null
        ? "Belum ada harga disetujui (harga lewat penawaran)."
        : `Varian tanpa harga: ${tanpaHarga.join(", ")}.`,
    ),
    ESTIMASI: otomatis(produk.estimasi !== null, teksEstimasi(produk.estimasi), "Estimasi pengerjaan belum diatur."),
  };

  return (Object.keys(LABEL_BUTIR) as ButirChecklist[]).map((butir) => {
    if (adalahButirKonfirmasi(butir)) {
      const k = produk.konfirmasi.find((x) => x.butir === butir);
      return {
        butir,
        label: LABEL_BUTIR[butir],
        cara: "KONFIRMASI",
        terpenuhi: k !== undefined,
        keterangan: k === undefined ? "Belum dikonfirmasi Owner." : `Dikonfirmasi ${k.oleh.nama}.`,
      };
    }
    const [terpenuhi, keterangan] = nilai[butir];
    return {
      butir,
      label: LABEL_BUTIR[butir],
      cara: "OTOMATIS",
      terpenuhi,
      keterangan,
    };
  });
}

export function teksEstimasi(estimasi: Produk["estimasi"]): string {
  if (estimasi === null) return "Belum diatur";
  const satuan = estimasi.satuan === "HARI_KERJA" ? "hari kerja" : "minggu";
  const rentang =
    estimasi.min === estimasi.maks ? String(estimasi.min) : `${String(estimasi.min)}–${String(estimasi.maks)}`;
  return `${rentang} ${satuan}`;
}

function pastikanLengkap(produk: Produk, berlaku: UsulanHarga | null, awalan: string): void {
  const kurang = nilaiChecklist(produk, berlaku).filter((b) => !b.terpenuhi);
  if (kurang.length > 0) {
    tolak("PRODUK_BELUM_LENGKAP", `${awalan} Belum terpenuhi: ${kurang.map((b) => b.label).join("; ")}.`);
  }
}

export function ringkasProduk(produk: Produk, riwayat: readonly UsulanHarga[], tanggal: string): RingkasanProduk {
  const checklist = nilaiChecklist(produk, hargaBerlaku(riwayat, tanggal));
  return {
    produk,
    checklist: {
      terpenuhi: checklist.filter((b) => b.terpenuhi).length,
      total: checklist.length,
    },
    harga: keadaanHarga(riwayat, tanggal),
  };
}

export function detailProduk(produk: Produk, riwayat: readonly UsulanHarga[], tanggal: string): DetailProduk {
  const berlaku = hargaBerlaku(riwayat, tanggal);
  return {
    produk,
    checklist: nilaiChecklist(produk, berlaku),
    hargaBerlaku: berlaku,
    // Terbaru dulu; diajukan pada detik yang sama → nomor usulan lebih besar dulu.
    riwayatHarga: [...riwayat].sort((a, b) => b.diajukan.pada.localeCompare(a.diajukan.pada) || nomorUsulan(b) - nomorUsulan(a)),
  };
}

/**
 * Ubah data produk dan varian. Varian lama wajib dikirim lagi (tidak dihapus, MST-09); varian baru diberi id
 * berikutnya. Mengganti satuan membatalkan konfirmasi konversi karena konversi bergantung pada satuan.
 */
export function ubahProduk(
  produk: Produk,
  permintaan: PermintaanUbahProduk,
  riwayat: readonly UsulanHarga[],
  pelaku: PelakuMaster,
  waktu: string,
  tanggal: string,
): Produk {
  if (!bolehKelolaKatalog(pelaku.peran)) tolak("AKSES_DITOLAK", "Hanya Owner dan Manager yang boleh mengubah produk.");
  if (produk.status === "AKTIF" && pelaku.peran !== "OWNER") {
    tolak("AKSES_DITOLAK", "Produk aktif hanya boleh diubah Owner. Minta Owner menonaktifkan atau mengubahnya.");
  }

  const idLama = new Set(produk.varian.map((v) => v.id));
  const idDikirim = permintaan.varian.flatMap((v) => (v.id === null ? [] : [v.id]));
  if (new Set(idDikirim).size !== idDikirim.length) tolak("VALIDASI_GAGAL", "Ada varian yang dikirim dua kali.");
  for (const id of idDikirim) if (!idLama.has(id)) tolak("VALIDASI_GAGAL", `Varian ${id} tidak dikenal.`);
  for (const id of idLama) {
    if (!idDikirim.includes(id))
      tolak("VALIDASI_GAGAL", "Varian tidak bisa dihapus. Nonaktifkan varian yang tidak dipakai.");
  }
  const nama = permintaan.varian.map((v) => v.nama.toLocaleLowerCase("id"));
  if (new Set(nama).size !== nama.length) tolak("VALIDASI_GAGAL", "Nama varian tidak boleh sama.");

  let urut = Math.max(0, ...produk.varian.map((v) => Number(v.id.split("-V")[1])));
  const varian: Varian[] = permintaan.varian.map((v) => ({
    id: v.id ?? `${produk.kode}-V${String(++urut)}`,
    nama: v.nama,
    spesifikasi: v.spesifikasi,
    moq: v.moq,
    kelipatan: v.kelipatan,
    aktif: v.aktif,
  }));

  const satuanBerubah =
    permintaan.satuanJual !== produk.satuanJual ||
    permintaan.satuanProduksi !== produk.satuanProduksi ||
    permintaan.satuanPembelian !== produk.satuanPembelian;

  const baru: Produk = {
    ...produk,
    nama: permintaan.nama,
    kategori: permintaan.kategori,
    subkategori: permintaan.subkategori,
    satuanJual: permintaan.satuanJual,
    satuanProduksi: permintaan.satuanProduksi,
    satuanPembelian: permintaan.satuanPembelian,
    estimasi: permintaan.estimasi,
    bolehKasir: permintaan.bolehKasir,
    wajibCatatanKasir: permintaan.wajibCatatanKasir,
    perluDikerjakanKasir: permintaan.perluDikerjakanKasir,
    varian,
    konfirmasi: satuanBerubah ? produk.konfirmasi.filter((k) => k.butir !== "KONVERSI") : produk.konfirmasi,
    diubahPada: waktu,
  };
  if (baru.status === "AKTIF") {
    pastikanLengkap(
      baru,
      hargaBerlaku(riwayat, tanggal),
      "Produk aktif harus tetap lengkap; nonaktifkan dulu bila perlu.",
    );
  }
  return baru;
}

/** Owner menandai (atau mencabut tanda) butir checklist yang diperiksa tangan. */
export function konfirmasiButir(
  produk: Produk,
  permintaan: PermintaanKonfirmasi,
  pelaku: PelakuMaster,
  waktu: string,
): Produk {
  hanyaOwner(pelaku, "mengonfirmasi checklist aktivasi");
  const lain = produk.konfirmasi.filter((k) => k.butir !== permintaan.butir);
  if (!permintaan.terpenuhi && produk.status === "AKTIF") {
    tolak(
      "PRODUK_BELUM_LENGKAP",
      "Produk aktif harus tetap lengkap. Ubah status produk dulu sebelum mencabut konfirmasi.",
    );
  }
  const konfirmasi = permintaan.terpenuhi
    ? [
        ...lain,
        {
          butir: permintaan.butir,
          oleh: { id: pelaku.id, nama: pelaku.nama, peran: pelaku.peran },
          pada: waktu,
        },
      ]
    : lain;
  const urutan = BUTIR_KONFIRMASI as readonly string[];
  konfirmasi.sort((a, b) => urutan.indexOf(a.butir) - urutan.indexOf(b.butir));
  return { ...produk, konfirmasi, diubahPada: waktu };
}

const PERPINDAHAN: Record<StatusProduk, readonly StatusProduk[]> = {
  DRAF: ["PERLU_VERIFIKASI", "AKTIF"],
  PERLU_VERIFIKASI: ["DRAF", "AKTIF"],
  AKTIF: ["NONAKTIF", "PERLU_VERIFIKASI"],
  NONAKTIF: ["AKTIF", "PERLU_VERIFIKASI"],
};

export function statusTujuan(status: StatusProduk): readonly StatusProduk[] {
  return PERPINDAHAN[status];
}

/** Owner mengubah status; AKTIF hanya bila 13 butir checklist terpenuhi (MST-03). */
export function ubahStatus(
  produk: Produk,
  permintaan: PermintaanUbahStatus,
  riwayat: readonly UsulanHarga[],
  pelaku: PelakuMaster,
  waktu: string,
  tanggal: string,
): Produk {
  hanyaOwner(pelaku, "mengubah status produk");
  if (!PERPINDAHAN[produk.status].includes(permintaan.status)) {
    tolak(
      "VALIDASI_GAGAL",
      `Status ${LABEL_STATUS_PRODUK[produk.status]} tidak bisa diubah menjadi ${LABEL_STATUS_PRODUK[permintaan.status]}.`,
    );
  }
  if (permintaan.status === "AKTIF")
    pastikanLengkap(produk, hargaBerlaku(riwayat, tanggal), "Produk belum bisa diaktifkan.");
  return { ...produk, status: permintaan.status, diubahPada: waktu };
}

/**
 * Periksa rentang harga: semua varian aktif punya harga, rentang tiap varian bersambung tanpa celah atau tumpang
 * tindih, dimulai dari MOQ varian, dan hanya rentang terakhir yang boleh tanpa batas atas.
 */
export function periksaTingkat(produk: Produk, tingkat: readonly TingkatHarga[]): void {
  const aktif = new Map(varianAktif(produk).map((v) => [v.id, v]));
  for (const t of tingkat) {
    if (!aktif.has(t.idVarian)) tolak("VALIDASI_GAGAL", `Varian ${t.idVarian} tidak ada atau tidak aktif.`);
  }
  for (const v of aktif.values()) {
    const milik = tingkat.filter((t) => t.idVarian === v.id).sort((a, b) => a.jumlahMin - b.jumlahMin);
    if (milik.length === 0) tolak("VALIDASI_GAGAL", `Varian "${v.nama}" belum diberi harga.`);
    const awal = v.moq ?? 1;
    if (milik[0].jumlahMin !== awal) {
      tolak("VALIDASI_GAGAL", `Rentang pertama varian "${v.nama}" harus mulai dari ${String(awal)} (MOQ).`);
    }
    milik.forEach((t, i) => {
      const terakhir = i === milik.length - 1;
      if (t.jumlahMaks === null && !terakhir) {
        tolak("VALIDASI_GAGAL", `Hanya rentang terakhir varian "${v.nama}" yang boleh tanpa batas atas.`);
      }
      if (t.jumlahMaks !== null && t.jumlahMaks < t.jumlahMin) {
        tolak("VALIDASI_GAGAL", `Batas atas rentang varian "${v.nama}" lebih kecil dari batas bawahnya.`);
      }
      if (!terakhir && milik[i + 1].jumlahMin !== (t.jumlahMaks ?? 0) + 1) {
        tolak("VALIDASI_GAGAL", `Rentang varian "${v.nama}" harus bersambung tanpa celah atau tumpang tindih.`);
      }
    });
  }
}

/**
 * Catat usulan harga. Dari Manager: menunggu Owner. Dari Owner: langsung tercatat disetujui Owner, karena Owner
 * adalah pemberi persetujuan dan tidak boleh memutuskan permintaannya sendiri (APV-02; keputusan N30).
 */
export function ajukanHarga(
  produk: Produk,
  riwayat: readonly UsulanHarga[],
  permintaan: PermintaanUsulanHarga,
  pelaku: PelakuMaster,
  waktu: string,
  tanggal: string,
): UsulanHarga {
  if (!bolehKelolaKatalog(pelaku.peran)) tolak("AKSES_DITOLAK", "Hanya Owner dan Manager yang boleh mengajukan harga.");
  if (riwayat.some((u) => u.status === "MENUNGGU_PERSETUJUAN")) tolak("USULAN_HARGA_MASIH_MENUNGGU");
  if (permintaan.berlakuMulai < tanggal) tolak("VALIDASI_GAGAL", "Tanggal mulai berlaku tidak boleh sebelum hari ini.");
  periksaTingkat(produk, permintaan.tingkat);

  const oleh = { id: pelaku.id, nama: pelaku.nama, peran: pelaku.peran };
  const dariOwner = pelaku.peran === "OWNER";
  return {
    id: `HRG-${produk.kode}-${String(riwayat.length + 1)}`,
    kodeProduk: produk.kode,
    status: dariOwner ? "DISETUJUI" : "MENUNGGU_PERSETUJUAN",
    tingkat: permintaan.tingkat.map((t) => ({ ...t })),
    berlakuMulai: permintaan.berlakuMulai,
    alasan: permintaan.alasan,
    diajukan: { oleh, pada: waktu },
    keputusan: dariOwner ? { oleh, pada: waktu, catatan: "Diisi langsung oleh Owner." } : null,
  };
}

/**
 * Owner menyetujui atau menolak usulan harga dari orang lain. Saat disetujui, rentang diperiksa ulang terhadap
 * varian terkini, karena varian bisa berubah setelah usulan diajukan.
 */
export function putuskanHarga(
  produk: Produk,
  usulan: UsulanHarga,
  permintaan: PermintaanKeputusanHarga,
  pelaku: PelakuMaster,
  waktu: string,
): UsulanHarga {
  hanyaOwner(pelaku, "memutuskan usulan harga");
  if (usulan.diajukan.oleh.id === pelaku.id) tolak("TIDAK_BOLEH_MENYETUJUI_SENDIRI");
  if (usulan.status !== "MENUNGGU_PERSETUJUAN") tolak("PERSETUJUAN_SUDAH_DIPUTUSKAN");
  if (permintaan.keputusan === "SETUJUI") periksaTingkat(produk, usulan.tingkat);
  return {
    ...usulan,
    status: permintaan.keputusan === "SETUJUI" ? "DISETUJUI" : "DITOLAK",
    keputusan: {
      oleh: { id: pelaku.id, nama: pelaku.nama, peran: pelaku.peran },
      pada: waktu,
      catatan: permintaan.catatan,
    },
  };
}
