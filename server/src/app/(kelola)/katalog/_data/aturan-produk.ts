import type { Produk, Varian } from "@/kontrak/katalog/kontrak";
import {
  BUTIR_CHECKLIST,
  type ItemChecklist,
  type KunciChecklist,
  type ProdukKelola,
} from "@/kontrak/master-produk/kontrak";
import type { PeranInternal } from "../../_umum/menu-peran";

/**
 * Aturan master produk tanpa basis data (TASK-023; MST-02, MST-03, MST-05, MST-09). Dipakai repositori contoh
 * sekarang dan menjadi patokan layanan server di TASK-020 dan TASK-021.
 */

/** Melihat katalog: sama dengan izin MST LIHAT di server (migrasi 0005, keputusan N33 dan N34). */
export const PERAN_LIHAT_KATALOG: ReadonlySet<PeranInternal> = new Set<PeranInternal>(["OWNER", "MANAGER", "ADMIN", "PERIKLANAN"]);

/** Mengubah produk, varian, checklist, dan status: hanya Owner (keputusan N18a, N34). */
export const PERAN_KELOLA_PRODUK: ReadonlySet<PeranInternal> = new Set<PeranInternal>(["OWNER"]);

/**
 * Mengajukan perubahan harga: Ayura (Admin) atau Ananda (Manager) mengusulkan, Surya (Owner) menyetujui
 * (`docs/workflow-tim.md` bagian 6). Owner sendiri langsung berlaku (N29e).
 */
export const PERAN_AJUKAN_HARGA: ReadonlySet<PeranInternal> = new Set<PeranInternal>(["OWNER", "MANAGER", "ADMIN"]);

/** Riwayat harga memuat siapa mengusulkan apa: untuk peran yang ikut alur harga saja (keputusan N34). */
export const PERAN_RIWAYAT_HARGA: ReadonlySet<PeranInternal> = PERAN_AJUKAN_HARGA;

type Harga = NonNullable<Varian["harga"]>;
type StatusProduk = Produk["status"];

export type KunciManual = Extract<(typeof BUTIR_CHECKLIST)[number], { sumber: "MANUAL" }>["kunci"];

export const KUNCI_MANUAL: readonly KunciManual[] = BUTIR_CHECKLIST.filter(
  (b): b is Extract<(typeof BUTIR_CHECKLIST)[number], { sumber: "MANUAL" }> => b.sumber === "MANUAL",
).map((b) => b.kunci);

export function adalahKunciManual(kunci: string): kunci is KunciManual {
  return (KUNCI_MANUAL as readonly string[]).includes(kunci);
}

export type CentangManual = Record<KunciManual, { terpenuhi: boolean; catatan: string | null }>;

/** Bagian produk yang dibaca checklist otomatis. */
export type DataChecklist = Pick<ProdukKelola, "satuanJual" | "satuanProduksi" | "estimasi"> & {
  varian: readonly (Pick<Varian, "nama" | "moq" | "harga"> & { menunggu: boolean })[];
};

function daftarNama(varian: readonly { nama: string }[]): string {
  return varian.map((v) => v.nama).join(", ");
}

/** Butir otomatis: `null` berarti terpenuhi; selain itu alasan belum terpenuhi. */
function periksaOtomatis(kunci: KunciChecklist, p: DataChecklist): string | null {
  switch (kunci) {
    case "KODE_UNIK":
    case "SATUAN_JUAL":
      // Dijamin saat menyimpan: kode ditolak bila sudah dipakai, satuan jual wajib diisi.
      return null;
    case "SATUAN_PRODUKSI":
      return p.satuanProduksi === null ? "Satuan produksi belum diisi di data produk." : null;
    case "MOQ_KELIPATAN": {
      const tanpaMoq = p.varian.filter((v) => v.moq === null);
      return tanpaMoq.length > 0 ? `MOQ belum ditetapkan untuk varian ${daftarNama(tanpaMoq)}.` : null;
    }
    case "HARGA": {
      const tanpaHarga = p.varian.filter((v) => v.harga === null);
      if (tanpaHarga.length > 0) return `Belum ada harga resmi untuk varian ${daftarNama(tanpaHarga)}.`;
      const menunggu = p.varian.filter((v) => v.menunggu);
      return menunggu.length > 0 ? `Harga varian ${daftarNama(menunggu)} masih menunggu persetujuan.` : null;
    }
    case "ESTIMASI":
      return p.estimasi === null ? "Estimasi pengerjaan belum diisi di data produk." : null;
    default:
      return null;
  }
}

/** Susun 13 butir checklist aktivasi dalam urutan `02-master-satuan.md` bagian 9. */
export function susunChecklist(p: DataChecklist, manual: CentangManual): ItemChecklist[] {
  return BUTIR_CHECKLIST.map((b): ItemChecklist => {
    if (b.sumber === "MANUAL") {
      const m = manual[b.kunci];
      return { kunci: b.kunci, label: b.label, sumber: b.sumber, terpenuhi: m.terpenuhi, catatan: m.catatan };
    }
    const alasan = periksaOtomatis(b.kunci, p);
    return { kunci: b.kunci, label: b.label, sumber: b.sumber, terpenuhi: alasan === null, catatan: alasan };
  });
}

export function checklistLengkap(checklist: readonly ItemChecklist[]): boolean {
  return checklist.every((c) => c.terpenuhi);
}

/**
 * Perpindahan status yang sah (MST-02, MST-03). Produk baru selalu `DRAF`; aktif hanya lewat
 * `PERLU_VERIFIKASI`, atau dari `NONAKTIF` bila diaktifkan lagi. Mengaktifkan wajib checklist lengkap.
 */
const TRANSISI: Record<StatusProduk, readonly StatusProduk[]> = {
  DRAF: ["PERLU_VERIFIKASI"],
  PERLU_VERIFIKASI: ["DRAF", "AKTIF"],
  AKTIF: ["NONAKTIF"],
  NONAKTIF: ["AKTIF"],
};

export function bolehPindahStatus(dari: StatusProduk, ke: StatusProduk): boolean {
  return TRANSISI[dari].includes(ke);
}

/** Status tujuan yang bisa dipilih dari status sekarang, untuk tombol di layar. */
export function statusBerikutnya(dari: StatusProduk): readonly StatusProduk[] {
  return TRANSISI[dari];
}

/**
 * Pemeriksaan daftar harga di luar skema kontrak, agar setiap jumlah pesanan yang sah punya harga di kalkulator:
 * rentang pertama mulai paling lambat dari MOQ varian (dari 1 bila MOQ belum ditetapkan), rentang bersambung
 * tanpa celah, dan rentang terakhir tanpa batas atas. Rentang pertama boleh mulai di bawah MOQ agar MOQ dan harga
 * bisa diubah bergantian tanpa saling mengunci. `null` berarti sah.
 */
export function periksaRentangHarga(harga: Harga, moq: number | null): string | null {
  const [pertama] = harga.tingkat;
  if (moq === null && pertama.jumlahMin !== 1) {
    return "Rentang pertama harus mulai dari 1 karena MOQ varian belum ditetapkan.";
  }
  if (moq !== null && pertama.jumlahMin > moq) {
    return `Rentang pertama harus mulai dari MOQ varian (${String(moq)}) atau lebih kecil.`;
  }
  for (let i = 1; i < harga.tingkat.length; i += 1) {
    const sebelum = harga.tingkat[i - 1].jumlahMaks;
    if (sebelum !== null && harga.tingkat[i].jumlahMin !== sebelum + 1) {
      return `Rentang ke-${String(i + 1)} harus mulai dari ${String(sebelum + 1)} agar tidak ada jumlah tanpa harga.`;
    }
  }
  if (harga.tingkat[harga.tingkat.length - 1].jumlahMaks !== null) {
    return "Rentang terakhir harus tanpa batas atas agar jumlah besar tetap punya harga.";
  }
  return null;
}

export function hargaSama(a: Harga | null, b: Harga | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
