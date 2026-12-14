import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";

/**
 * Kotak keluar kejadian untuk notifikasi internal (TASK-016; tabel migrasi 0026; disiapkan untuk NTF-04).
 *
 * Modul pemicu memanggil {@link catatKejadian} di transaksi tindakannya, sehingga kejadian hanya ada bila
 * tindakannya tersimpan. Pengiriman ke HP dan aplikasi dibuat di task notifikasi (NTF); sampai saat itu
 * kejadian menunggu di tabel `kejadian` dengan `diproses_pada` kosong.
 */

/** Kejadian di `docs/workflow-tim.md` bagian 7 yang sudah dipicu. Task berikutnya menambah jenisnya di sini. */
export type JenisKejadian =
  | "PERSETUJUAN_DIBUTUHKAN"
  | "SURVEI_DITUGASKAN"
  | "PENAWARAN_PERLU_TINDAK_LANJUT"
  | "PENAWARAN_DIPUTUSKAN_PELANGGAN";

export interface EntriKejadian {
  jenis: JenisKejadian;
  /** Peran penerima menurut workflow-tim bagian 7, misalnya Owner untuk "Persetujuan dibutuhkan". */
  peranTujuan: "OWNER" | "MANAGER" | "ADMIN" | "DESAINER" | "PERIKLANAN" | "KEPALA_PRODUKSI" | "PRODUKSI";
  jenisObjek: "persetujuan" | "inquiry" | "penawaran";
  objekId: string;
  /** Isi siap tampil untuk notifikasi. Tidak boleh berisi kata sandi, token, atau rahasia. */
  data: Record<string, unknown>;
  pelakuId: string | null;
  waktu?: Date;
}

export async function catatKejadian(trx: Transaction<Basisdata>, entri: EntriKejadian): Promise<{ id: string }> {
  if (!(trx as { isTransaction?: unknown }).isTransaction) {
    throw new Error("catatKejadian() wajib dipanggil di dalam transaksi tindakan pemicunya.");
  }
  return trx
    .insertInto("kejadian")
    .values({
      jenis: entri.jenis,
      peran_tujuan: entri.peranTujuan,
      jenis_objek: entri.jenisObjek,
      objek_id: entri.objekId,
      data: JSON.stringify(entri.data),
      pelaku_id: entri.pelakuId,
      dibuat_pada: entri.waktu,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
}
