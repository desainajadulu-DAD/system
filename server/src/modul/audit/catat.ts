import type { Transaction } from "kysely";
import type { Basisdata, DataAuditDb } from "@/db/skema";

/**
 * Pencatat jejak audit (TASK-014; F-014; APV-03, R10; skill dad-postgres bagian 9).
 *
 * Satu-satunya cara menulis ke `jejak_audit`. Wajib dipanggil dengan `trx` milik tindakan yang dicatat,
 * sehingga bila tindakan gagal catatan audit ikut batal, dan bila audit gagal ditulis tindakannya ikut batal.
 * Tipe `Transaction` menolak `db` biasa saat kompilasi; pemeriksaan waktu jalan menjaga pemanggil yang
 * memaksa tipe.
 */

/** Tindakan yang dicatat. Task berikutnya menambah tindakannya di sini (basis data hanya memeriksa format). */
export type TindakanAudit =
  // Akun dan sesi (TASK-011).
  | "MASUK_BERHASIL"
  | "MASUK_GAGAL"
  | "AKUN_TERKUNCI"
  | "AKUN_DIBLOKIR"
  | "SESI_DICABUT_SEMUA"
  // Verifikasi dua langkah (TASK-012).
  | "DUA_LANGKAH_DIDAFTARKAN"
  | "DUA_LANGKAH_DIAKTIFKAN"
  | "DUA_LANGKAH_GAGAL"
  | "KODE_CADANGAN_DIPAKAI"
  // Pengaturan sistem (TASK-015).
  | "PENGATURAN_DIUBAH"
  // Antrean persetujuan (TASK-016).
  | "PERSETUJUAN_DIAJUKAN"
  | "PERSETUJUAN_DIPUTUSKAN";

/** Jenis objek yang terkena tindakan, sama dengan nama tabelnya. */
export type JenisObjekAudit = "pengguna" | "pengaturan" | "persetujuan";

export interface EntriAudit {
  tindakan: TindakanAudit;
  /** Akun yang melakukan tindakan; untuk login sama dengan akun yang masuk. */
  pelakuId: string;
  jenisObjek: JenisObjekAudit;
  objekId: string;
  /** Keadaan penting sebelum tindakan. Tidak boleh berisi kata sandi, token, PIN, atau rahasia. */
  dataSebelum?: DataAuditDb | null;
  /** Keadaan penting sesudah tindakan. Tidak boleh berisi kata sandi, token, PIN, atau rahasia. */
  dataSesudah?: DataAuditDb | null;
  /** Alasan yang diisi pelaku; sudah dipangkas, 1–500 huruf. */
  alasan?: string | null;
  /** Salinan nama perangkat saat tindakan; sudah dipangkas, 1–100 huruf. */
  namaPerangkat?: string | null;
}

/** Kata pada nama kunci data yang menandakan nilai rahasia (kata sandi, token, PIN, rahasia TOTP). */
const KATA_RAHASIA = new Set(["sandi", "password", "token", "pin", "rahasia", "secret"]);

/** Pecah `kataSandi`, `kata_sandi`, atau `token-sesi` menjadi kata-kata huruf kecil. */
function kataDalamKunci(kunci: string): string[] {
  return kunci
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Jalur kunci pertama yang tampak rahasia, atau `null` bila aman. Diperiksa sampai ke objek dan larik di dalamnya. */
function cariKunciRahasia(nilai: unknown, jalur: string): string | null {
  if (Array.isArray(nilai)) {
    for (const [i, isi] of nilai.entries()) {
      const temu = cariKunciRahasia(isi, `${jalur}[${String(i)}]`);
      if (temu) return temu;
    }
    return null;
  }
  if (typeof nilai !== "object" || nilai === null) return null;
  for (const [kunci, isi] of Object.entries(nilai)) {
    const jalurKunci = `${jalur}.${kunci}`;
    if (kataDalamKunci(kunci).some((kata) => KATA_RAHASIA.has(kata))) return jalurKunci;
    const temu = cariKunciRahasia(isi, jalurKunci);
    if (temu) return temu;
  }
  return null;
}

function keJson(data: DataAuditDb | null | undefined, nama: string): string | null {
  if (data === undefined || data === null) return null;
  const rahasia = cariKunciRahasia(data, nama);
  if (rahasia) {
    throw new Error(`Jejak audit tidak boleh menyimpan kata sandi, token, PIN, atau rahasia (${rahasia}).`);
  }
  return JSON.stringify(data);
}

/** Tulis satu catatan audit di transaksi tindakan. Galat basis data diteruskan agar tindakannya ikut batal. */
export async function catatAudit(trx: Transaction<Basisdata>, entri: EntriAudit): Promise<{ id: string }> {
  if (!(trx as { isTransaction?: unknown }).isTransaction) {
    throw new Error("catatAudit() wajib dipanggil di dalam transaksi tindakan (R10).");
  }
  return trx
    .insertInto("jejak_audit")
    .values({
      pelaku_id: entri.pelakuId,
      tindakan: entri.tindakan,
      jenis_objek: entri.jenisObjek,
      objek_id: entri.objekId,
      data_sebelum: keJson(entri.dataSebelum, "dataSebelum"),
      data_sesudah: keJson(entri.dataSesudah, "dataSesudah"),
      alasan: entri.alasan ?? null,
      nama_perangkat: entri.namaPerangkat ?? null,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
}
