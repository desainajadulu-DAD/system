import type {
  PenawaranToko,
  PermintaanKeputusanPenawaran,
  PesananToko,
  ProfilToko,
} from "@/kontrak/toko/kontrak";
import { GalatToko } from "./galat";
import { metodeTersedia } from "./keranjang";

/**
 * Aturan keputusan pelanggan atas penawaran staf (TASK-131; dipakai server di TASK-135).
 * Menyetujui membentuk pesanan `MENUNGGU_DP` dengan nominal DP yang ditulis staf di penawaran.
 * Produksi baru dimulai setelah DP terverifikasi staf, sama seperti pesanan lain.
 */

export type StatusPenawaran = PenawaranToko["status"];

export const LABEL_STATUS_PENAWARAN: Record<StatusPenawaran, string> = {
  MENUNGGU_PERSETUJUAN: "Menunggu Persetujuan Anda",
  DISETUJUI: "Disetujui",
  DITOLAK: "Ditolak",
  KEDALUWARSA: "Kedaluwarsa",
};

/** Penawaran menunggu yang lewat `berlakuSampai` dianggap kedaluwarsa walau belum diproses server. */
export function statusEfektifPenawaran(penawaran: PenawaranToko, sekarang: Date): StatusPenawaran {
  if (penawaran.status !== "MENUNGGU_PERSETUJUAN" || penawaran.berlakuSampai === null) return penawaran.status;
  return new Date(penawaran.berlakuSampai).getTime() < sekarang.getTime() ? "KEDALUWARSA" : penawaran.status;
}

export interface KonteksKeputusan {
  profil: ProfilToko;
  /** Nomor pesanan baru; hanya dipakai bila pelanggan menyetujui. */
  nomorPesanan: string;
  waktu: Date;
}

export interface HasilKeputusan {
  penawaran: PenawaranToko;
  pesanan: PesananToko | null;
}

function pesananDariPenawaran(
  penawaran: PenawaranToko,
  metode: NonNullable<PermintaanKeputusanPenawaran["metodeBayar"]>,
  konteks: KonteksKeputusan,
): PesananToko {
  const { profil, nomorPesanan, waktu } = konteks;
  const batas =
    profil.batasWaktuBayarJam === null
      ? null
      : new Date(waktu.getTime() + profil.batasWaktuBayarJam * 3_600_000).toISOString();
  return {
    nomor: nomorPesanan,
    demo: penawaran.demo,
    dibuatPada: waktu.toISOString(),
    status: "MENUNGGU_DP",
    pelanggan: penawaran.pelanggan,
    caraAmbil: penawaran.caraAmbil,
    baris: penawaran.baris.map((b) => ({
      kodeProduk: penawaran.kodeProduk ?? penawaran.nomor,
      nama: b.deskripsi,
      opsi: [],
      jumlah: b.jumlah,
      hargaSatuanRp: b.hargaSatuanRp,
      subtotalRp: b.subtotalRp,
      catatan: null,
    })),
    totalRp: penawaran.totalRp,
    tagihan: {
      aturan: penawaran.aturanBayar,
      nominalDimintaRp: penawaran.dpRp,
      terverifikasiRp: 0,
      sisaRp: penawaran.totalRp,
    },
    pembayaran: {
      metode,
      statusBayar: "MENUNGGU_PEMBAYARAN",
      alasanDitolak: null,
      buktiDiunggahPada: null,
      batasWaktuBayar: batas,
    },
    instruksi: metode === "TRANSFER" ? { metode, rekening: profil.transfer } : { metode, qris: profil.qris },
  };
}

export function putuskanPenawaran(
  penawaran: PenawaranToko,
  permintaan: PermintaanKeputusanPenawaran,
  konteks: KonteksKeputusan,
): HasilKeputusan {
  const status = statusEfektifPenawaran(penawaran, konteks.waktu);
  if (status === "DISETUJUI" || status === "DITOLAK") throw new GalatToko("PENAWARAN_SUDAH_DIPUTUSKAN");
  if (status === "KEDALUWARSA") throw new GalatToko("PENAWARAN_KEDALUWARSA");
  if (permintaan.versi !== penawaran.versi) throw new GalatToko("PENAWARAN_BERUBAH");

  const pada = konteks.waktu.toISOString();
  if (permintaan.keputusan === "TOLAK") {
    return {
      penawaran: {
        ...penawaran,
        status: "DITOLAK",
        keputusan: { jenis: "TOLAK", pada, alasan: permintaan.alasan, nomorPesanan: null },
      },
      pesanan: null,
    };
  }
  const metode = permintaan.metodeBayar;
  if (metode === null || !permintaan.setujuKetentuan) {
    throw new GalatToko("VALIDASI_GAGAL", "Pilih metode bayar dan setujui ketentuan penawaran.");
  }
  if (!metodeTersedia(konteks.profil).includes(metode)) {
    throw new GalatToko("CHECKOUT_TERTUTUP", "Metode bayar ini belum tersedia. Hubungi DAD lewat WhatsApp.");
  }
  return {
    penawaran: {
      ...penawaran,
      status: "DISETUJUI",
      keputusan: { jenis: "SETUJU", pada, alasan: permintaan.alasan, nomorPesanan: konteks.nomorPesanan },
    },
    pesanan: pesananDariPenawaran(penawaran, metode, konteks),
  };
}
