import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";

/**
 * Buat pekerjaan desain saat pekerjaan pesanan masuk `PROSES_DESAIN` (TASK-051; keputusan N71), baik lewat tindakan
 * `MULAI_DESAIN` maupun otomatis saat DP terverifikasi (N61). Pekerjaan yang sudah punya pekerjaan desain dibiarkan,
 * sehingga revisi yang mengembalikan pekerjaan ke `PROSES_DESAIN` tidak membuat yang baru.
 * Berkas ini sengaja tidak mengimpor modul pesanan agar bisa dipanggil dari perpindahan status tanpa impor melingkar.
 */
export async function pastikanPekerjaanDesain(
  trx: Transaction<Basisdata>,
  m: { pekerjaanId: string; pelakuId: string; sekarang: Date },
): Promise<void> {
  const k = await trx
    .selectFrom("pekerjaan")
    .select(["pesanan_id", "jalur", "penanggung_jawab_id"])
    .where("id", "=", m.pekerjaanId)
    .executeTakeFirstOrThrow();
  // Desainer awal: penanggung jawab pekerjaan bila ada; selebihnya diambil desainer saat mengunggah draf pertama.
  await trx
    .insertInto("pekerjaan_desain")
    .values({
      pesanan_id: k.pesanan_id,
      pekerjaan_id: m.pekerjaanId,
      jalur: k.jalur,
      desainer_id: k.penanggung_jawab_id,
      dibuat_pada: m.sekarang,
      diubah_pada: m.sekarang,
      dibuat_oleh: m.pelakuId,
      diubah_oleh: m.pelakuId,
    })
    .onConflict((oc) => oc.column("pekerjaan_id").doNothing())
    .execute();
}
