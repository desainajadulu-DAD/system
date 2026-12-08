import type { IsolationLevel, Kysely, Transaction } from "kysely";

export interface OpsiTransaksi {
  /** Tingkat isolasi; bawaan PostgreSQL adalah `read committed`. */
  isolasi?: IsolationLevel;
}

/**
 * Jalankan `kerja` di dalam satu transaksi.
 * Bila `kerja` selesai, semua perubahan disimpan; bila melempar galat, semuanya dibatalkan
 * dan galat diteruskan ke pemanggil (tidak ditelan).
 * Jejak audit dan penomoran dokumen wajib dicatat lewat `trx` yang sama.
 */
export async function denganTransaksi<DB, Hasil>(
  db: Kysely<DB>,
  kerja: (trx: Transaction<DB>) => Promise<Hasil>,
  opsi: OpsiTransaksi = {},
): Promise<Hasil> {
  const pembangun = db.transaction();
  const transaksi = opsi.isolasi === undefined ? pembangun : pembangun.setIsolationLevel(opsi.isolasi);
  return transaksi.execute(kerja);
}
