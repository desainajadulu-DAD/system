import type { Transaction } from "kysely";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import type { Basisdata } from "@/db/skema";
import { pastikanPekerjaanDesain } from "@/modul/desain/terbit";
import { statusGabungan } from "./mesin-status";

/**
 * Perpindahan status pekerjaan yang dipicu uang, bukan tombol staf (TASK-037, TASK-118; keputusan N60 dan N61):
 * DP terverifikasi, tunai pelunasan di kasir, dan pelunasan terverifikasi. Setiap perpindahan dicatat di
 * `riwayat_status_pesanan` dengan [tindakan] dan status pesanan disamakan dengan pekerjaan yang paling belum maju.
 * Pasangan asal-tujuan tetap dijaga pemicu transisi `jaga_pekerjaan` (PRD 5.2).
 *
 * Pemanggil sudah mengunci baris pesanan. Mengembalikan status pesanan sesudahnya.
 */
export async function pindahkanPekerjaanOtomatis(
  trx: Transaction<Basisdata>,
  pesanan: { id: string; status: StatusPesanan },
  perpindahan: ReadonlyMap<StatusPesanan, StatusPesanan>,
  tindakan: string,
  pelakuId: string,
  sekarang: Date,
): Promise<StatusPesanan> {
  const semua = await trx.selectFrom("pekerjaan").select(["id", "status"]).where("pesanan_id", "=", pesanan.id).orderBy("jalur").forUpdate().execute();
  const dipindah = semua.flatMap((k) => {
    const ke = perpindahan.get(k.status as StatusPesanan);
    return ke === undefined ? [] : [{ id: k.id, dari: k.status as StatusPesanan, ke }];
  });
  if (dipindah.length === 0) return pesanan.status;
  for (const k of dipindah) {
    await trx
      .updateTable("pekerjaan")
      .set((eb) => ({ status: k.ke, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
      .where("id", "=", k.id)
      .execute();
    if (k.ke === "PROSES_DESAIN") await pastikanPekerjaanDesain(trx, { pekerjaanId: k.id, pelakuId, sekarang });
  }
  await trx
    .insertInto("riwayat_status_pesanan")
    .values(dipindah.map((k) => ({ pesanan_id: pesanan.id, pekerjaan_id: k.id, dari_status: k.dari, ke_status: k.ke, tindakan, oleh: pelakuId, pada: sekarang })))
    .execute();
  const ke = new Map(dipindah.map((k) => [k.id, k.ke]));
  const statusBaru = statusGabungan(semua.map((k) => ke.get(k.id) ?? (k.status as StatusPesanan)));
  if (statusBaru !== pesanan.status) {
    await trx
      .updateTable("pesanan")
      .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
      .where("id", "=", pesanan.id)
      .execute();
    // Pesanan satu jalur: riwayat pekerjaannya sudah menjelaskan perubahan status pesanan.
    if (semua.length > 1) {
      await trx
        .insertInto("riwayat_status_pesanan")
        .values({ pesanan_id: pesanan.id, dari_status: pesanan.status, ke_status: statusBaru, tindakan, oleh: pelakuId, pada: sekarang })
        .execute();
    }
  }
  return statusBaru;
}
