import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import type { KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { pastikanPemeriksaanQc } from "@/modul/qc/terbit";
import { pastikanPekerjaanDesain } from "@/modul/desain/terbit";
import { pastikanSerahTerima } from "@/modul/serah-terima/terbit";
import { statusGabungan, type JalurPekerjaan } from "./mesin-status";

type Trx = Transaction<Basisdata>;

export interface BarisPekerjaan {
  id: string;
  jalur: JalurPekerjaan;
  status: string;
}

export interface PindahPekerjaan {
  pesanan: { id: string; status: string };
  /** Semua pekerjaan pesanan, sudah dikunci pemanggil. */
  semua: readonly BarisPekerjaan[];
  target: BarisPekerjaan;
  tujuan: StatusPesanan;
  kode: KodeTindakanPesanan;
  catatan: string | null;
  /** `null` bila dipicu pelanggan lewat tautan (keputusan desain, TASK-051). */
  pelakuId: string | null;
  sekarang: Date;
}

/**
 * Pindahkan satu pekerjaan ke status tujuan beserta riwayatnya, lalu hitung ulang status pesanan (PSN-03).
 * Dipakai tindakan pesanan dan SPK yang selesai (TASK-052). Mengembalikan status pesanan yang baru.
 */
export async function pindahkanPekerjaan(trx: Trx, m: PindahPekerjaan): Promise<StatusPesanan> {
  const { pesanan: p, target, tujuan, pelakuId, sekarang } = m;
  await trx
    .updateTable("pekerjaan")
    .set((eb) => ({ status: tujuan, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", target.id)
    .execute();
  await trx
    .insertInto("riwayat_status_pesanan")
    .values({ pesanan_id: p.id, pekerjaan_id: target.id, dari_status: target.status, ke_status: tujuan, tindakan: m.kode, catatan: m.catatan, oleh: pelakuId, pada: sekarang })
    .execute();
  if (tujuan === "PROSES_DESAIN" && pelakuId !== null) await pastikanPekerjaanDesain(trx, { pekerjaanId: target.id, pelakuId, sekarang });
  // Masuk QC dari produksi atau perbaikan: pemeriksaan QC dibuat atau putarannya naik (TASK-053, N72).
  if (tujuan === "QC" && pelakuId !== null) await pastikanPemeriksaanQc(trx, { pekerjaanId: target.id, pelakuId, sekarang });
  // Lulus QC: serah terima dibuat walau masih menunggu pelunasan; tombolnya terkunci sampai lunas (TASK-054, N74).
  if ((tujuan === "MENUNGGU_PELUNASAN" || tujuan === "SIAP_DISERAHKAN") && pelakuId !== null) {
    await pastikanSerahTerima(trx, { pekerjaanId: target.id, pelakuId, sekarang });
  }
  const statusBaru = statusGabungan(m.semua.map((k) => (k.id === target.id ? tujuan : (k.status as StatusPesanan))));
  await trx
    .updateTable("pesanan")
    .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where("id", "=", p.id)
    .execute();
  if (m.semua.length > 1 && statusBaru !== p.status) {
    await trx
      .insertInto("riwayat_status_pesanan")
      .values({ pesanan_id: p.id, dari_status: p.status, ke_status: statusBaru, tindakan: m.kode, oleh: pelakuId, pada: sekarang })
      .execute();
  }
  return statusBaru;
}
