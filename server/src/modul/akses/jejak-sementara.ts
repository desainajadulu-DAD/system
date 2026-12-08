/**
 * Pencatat jejak audit sementara (TASK-011 langkah 2).
 *
 * Tabel jejak audit append-only baru dibuat di TASK-014. Sampai saat itu peristiwa keamanan akun
 * ditulis ke log server sebagai satu baris JSON, sehingga tetap bisa ditelusuri. TASK-014 mengganti
 * `catatAuditSementara` dengan penulisan ke tabel dalam transaksi yang sama; pemanggil tidak berubah
 * karena semuanya menerima `PencatatAudit`.
 */

export type JenisPeristiwaAudit =
  | "MASUK_BERHASIL"
  | "MASUK_GAGAL"
  | "AKUN_TERKUNCI"
  | "AKUN_DIBLOKIR"
  | "SESI_DICABUT_SEMUA"
  // Verifikasi dua langkah (TASK-012).
  | "DUA_LANGKAH_DIDAFTARKAN"
  | "DUA_LANGKAH_DIAKTIFKAN"
  | "DUA_LANGKAH_GAGAL"
  | "KODE_CADANGAN_DIPAKAI";

export interface PeristiwaAudit {
  jenis: JenisPeristiwaAudit;
  /** Akun yang terkena peristiwa. */
  penggunaId: string;
  /** Akun yang melakukan tindakan; sama dengan `penggunaId` untuk login. */
  pelakuId: string;
  /** Rincian tambahan. Tidak pernah berisi kata sandi atau token. */
  rincian?: Record<string, string | number | null>;
}

export type PencatatAudit = (peristiwa: PeristiwaAudit) => void;

export const catatAuditSementara: PencatatAudit = (peristiwa) => {
  // Satu baris JSON ke keluaran standar agar bisa disaring dari log server (`jejak-audit-sementara`).
  const baris = JSON.stringify({ log: "jejak-audit-sementara", waktu: new Date().toISOString(), ...peristiwa });
  process.stdout.write(`${baris}\n`);
};
