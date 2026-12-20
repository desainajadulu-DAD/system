import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { tanggalWib } from "@/umum/waktu";

/**
 * Penomoran dokumen berurutan (skill dad-postgres bagian 5; PRD R13; keputusan N38). Nomor diambil di dalam
 * transaksi yang sama dengan pembuatan dokumennya: bila transaksi batal, nomornya ikut batal sehingga tidak ada
 * nomor yang terlompat. Baris penghitung terkunci sampai transaksi selesai, jadi dua dokumen bersamaan tidak
 * pernah mendapat nomor yang sama. Tahun mengikuti tanggal WIB.
 *
 * Format: `KSR-2026-0001` (sesi kasir), `PSN-2026-00001` (pesanan), `APV-2026-0001` (permintaan persetujuan, TASK-016), `INQ-2026-0001` (inquiry, TASK-030), `PNW-2026-0001` (penawaran, TASK-031), `INV-2026-0001` (invoice, TASK-035; nomor diambil saat terbit). `KWT-2026-0001` (kuitansi, TASK-037), `NKR-2026-0001` (nota kredit, TASK-038), `PRB-2026-0001` (perubahan order, TASK-043b), `SPK-2026-0001` (surat perintah kerja, TASK-052).
 */
export type JenisDokumen = "KSR" | "PSN" | "APV" | "INQ" | "PNW" | "INV" | "KWT" | "NKR" | "PRB" | "SPK" | "PBL";

const PANJANG_NOMOR: Record<JenisDokumen, number> = { KSR: 4, PSN: 5, APV: 4, INQ: 4, PNW: 4, INV: 4, KWT: 4, NKR: 4, PRB: 4, SPK: 4, PBL: 4 };

export async function ambilNomorDokumen(trx: Transaction<Basisdata>, jenis: JenisDokumen, sekarang: Date): Promise<string> {
  const tahun = Number(tanggalWib(sekarang).slice(0, 4));
  await trx
    .insertInto("penghitung_dokumen")
    .values({ jenis, tahun })
    .onConflict((oc) => oc.columns(["jenis", "tahun"]).doNothing())
    .execute();
  const { nomor_terakhir } = await trx
    .updateTable("penghitung_dokumen")
    .set((eb) => ({ nomor_terakhir: eb("nomor_terakhir", "+", 1) }))
    .where("jenis", "=", jenis)
    .where("tahun", "=", tahun)
    .returning("nomor_terakhir")
    .executeTakeFirstOrThrow();
  return `${jenis}-${String(tahun)}-${String(nomor_terakhir).padStart(PANJANG_NOMOR[jenis], "0")}`;
}
