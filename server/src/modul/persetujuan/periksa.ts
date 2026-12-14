import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { JenisPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { buatGalat } from "@/umum/galat";
import { idPersetujuanSah } from "./baca";

/**
 * Gerbang untuk modul pemanggil (TASK-016 langkah 3; APV-01, U08).
 *
 * Sebelum melanjutkan tindakan yang butuh persetujuan (misalnya mengirim penawaran berdiskon, PNW-03), pemanggil
 * memanggil {@link pastikanDisetujui} dengan id permintaan dari `ajukanPersetujuan`. Tindakan hanya lanjut bila
 * permintaan `DISETUJUI` **dan** memang untuk jenis kegiatan serta objek yang sama, agar persetujuan untuk satu
 * penawaran tidak bisa dipakai untuk penawaran lain.
 */

export interface HarapanPersetujuan {
  jenis: JenisPersetujuan;
  /** Objek yang akan dilanjutkan; `null` bila permintaannya memang tanpa rujukan objek. */
  rujukan: { jenis: string; id: string } | null;
}

export async function pastikanDisetujui(db: Kysely<Basisdata>, id: string, harapan: HarapanPersetujuan): Promise<void> {
  const p = idPersetujuanSah(id)
    ? await db
        .selectFrom("persetujuan")
        .select(["nomor", "jenis", "status", "rujukan_jenis", "rujukan_id"])
        .where("id", "=", id)
        .executeTakeFirst()
    : undefined;
  const cocok =
    p !== undefined &&
    p.jenis === harapan.jenis &&
    p.rujukan_jenis === (harapan.rujukan?.jenis ?? null) &&
    p.rujukan_id === (harapan.rujukan?.id ?? null);
  if (!cocok) {
    throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI", "Belum ada persetujuan untuk tindakan pada data ini. Ajukan persetujuan dulu.");
  }
  if (p.status === "MENUNGGU") {
    throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI", `Permintaan ${p.nomor} masih menunggu persetujuan.`);
  }
  if (p.status === "DITOLAK") {
    throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI", `Permintaan ${p.nomor} ditolak, jadi tindakan ini tidak bisa dilanjutkan.`);
  }
}
