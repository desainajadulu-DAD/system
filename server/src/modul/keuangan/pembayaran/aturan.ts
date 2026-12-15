/**
 * Aturan murni uang pembayaran (TASK-036; BYR-06, BYR-07, BYR-11; R16). Semua nilai bilangan bulat rupiah.
 * Tidak menyentuh basis data sehingga mudah diuji; dipakai layanan catat, alokasi, dan baca.
 */

export interface SisaBayar {
  id: string;
  /** Nominal pembayaran yang belum dialokasikan. */
  sisaRp: number;
}

export interface SisaInvoice {
  id: string;
  /** Nominal invoice yang belum ditutup alokasi pembayaran yang berlaku. */
  sisaRp: number;
}

export interface RencanaAlokasi {
  pembayaranId: string;
  invoiceId: string;
  nominalRp: number;
}

/**
 * Bagi pembayaran ke invoice terbuka: pembayaran terlama dulu, invoice termin terkecil dulu. Total alokasi satu
 * pembayaran tidak pernah melebihi sisanya (R16) dan satu invoice tidak pernah melebihi sisanya. Yang tidak
 * tertampung tetap belum dialokasikan dan menjadi kelebihan bila pesanan sudah tertagih penuh (BYR-07).
 */
export function rencanakanAlokasi(bayar: readonly SisaBayar[], invoice: readonly SisaInvoice[]): RencanaAlokasi[] {
  const sisaInvoice = invoice.map((i) => ({ ...i }));
  const hasil: RencanaAlokasi[] = [];
  for (const b of bayar) {
    let sisa = b.sisaRp;
    for (const inv of sisaInvoice) {
      if (sisa <= 0) break;
      const ambil = Math.min(sisa, inv.sisaRp);
      if (ambil <= 0) continue;
      hasil.push({ pembayaranId: b.id, invoiceId: inv.id, nominalRp: ambil });
      sisa -= ambil;
      inv.sisaRp -= ambil;
    }
  }
  return hasil;
}

export interface BarisDana {
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
  nominalRp: number;
  /** Sudah dibalik; nominalnya tidak lagi dihitung. */
  dibalik: boolean;
}

export interface SaldoPesanan {
  totalRp: number;
  terverifikasiRp: number;
  menungguVerifikasiRp: number;
  direfundRp: number;
  sisaRp: number;
  kelebihanRp: number;
  dpSyaratRp: number;
  dpTerverifikasi: boolean;
}

/**
 * Saldo pesanan (BYR-11): total tagihan dikurangi dana bersih (pembayaran terverifikasi yang belum dibalik dikurangi
 * refund yang sudah ditransfer). Dana bersih di atas total adalah kelebihan bayar (kasus 4 dan 5). Pembayaran yang
 * masih menunggu verifikasi tidak mengurangi sisa; bukti unggahan tidak pernah melunasi.
 */
export function hitungSaldoPesanan(totalRp: number, dpSyaratRp: number, bayar: readonly BarisDana[], direfundRp = 0): SaldoPesanan {
  const berlaku = bayar.filter((b) => !b.dibalik);
  const jumlah = (status: BarisDana["status"]) => berlaku.filter((b) => b.status === status).reduce((t, b) => t + b.nominalRp, 0);
  const terverifikasiRp = jumlah("TERVERIFIKASI");
  const bersih = terverifikasiRp - direfundRp;
  return {
    totalRp,
    terverifikasiRp,
    menungguVerifikasiRp: jumlah("MENUNGGU_VERIFIKASI"),
    direfundRp,
    sisaRp: Math.max(0, totalRp - bersih),
    kelebihanRp: Math.max(0, bersih - totalRp),
    dpSyaratRp,
    dpTerverifikasi: bersih >= dpSyaratRp,
  };
}

/** Status bayar invoice terbit menurut dana terverifikasi yang dialokasikan kepadanya (kasus 3). */
export function statusBayarInvoice(nominalRp: number, terverifikasiRp: number): "TERBIT" | "SEBAGIAN_DIBAYAR" | "LUNAS" {
  if (terverifikasiRp >= nominalRp) return "LUNAS";
  return terverifikasiRp > 0 ? "SEBAGIAN_DIBAYAR" : "TERBIT";
}
