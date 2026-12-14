import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { catatAudit } from "@/modul/audit/layanan";
import { catatKejadian } from "@/modul/kejadian/catat";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import { tanggalWib } from "@/umum/waktu";

/**
 * Pekerjaan terjadwal penawaran (TASK-031): menandai penawaran terkirim yang lewat masa berlaku menjadi
 * `KEDALUWARSA`, dan membuat pengingat tindak lanjut untuk Admin setelah `tindak_lanjut_penawaran` hari tanpa
 * jawaban (PNW-04). Penjadwal harian dipasang di TASK-082; sampai saat itu fungsi ini dipanggil dari tes.
 * Aman dijalankan berulang: penawaran yang sudah ditandai atau sudah diingatkan dilewati.
 */
export async function prosesPenawaranTerjadwal(
  db: Kysely<Basisdata>,
  sekarang: Date = new Date(),
): Promise<{ kedaluwarsa: number; diingatkan: number }> {
  const hariIni = tanggalWib(sekarang);
  return denganTransaksi(db, async (trx) => {
    const lewat = await trx
      .updateTable("versi_penawaran")
      .set((eb) => ({ status: "KEDALUWARSA", diubah_pada: sekarang, versi: eb("versi", "+", 1) }))
      .where("status", "=", "TERKIRIM")
      .where("berlaku_sampai", "<", sql<Date>`${hariIni}::date`)
      .returning(["id", "nomor_versi", "penawaran_id"])
      .execute();
    for (const v of lewat) {
      await catatAudit(trx, {
        pelakuId: null,
        tindakan: "PENAWARAN_KEDALUWARSA",
        jenisObjek: "PENAWARAN",
        objekId: v.id,
        dataSebelum: { status: "TERKIRIM" },
        dataSesudah: { status: "KEDALUWARSA", versi: v.nomor_versi },
        perangkat: null,
      });
    }

    const hari = await ambilPengaturan(trx, "tindak_lanjut_penawaran", sekarang);
    let diingatkan = 0;
    if (hari !== null) {
      const batas = new Date(sekarang.getTime() - hari * 24 * 60 * 60 * 1000);
      const perlu = await trx
        .selectFrom("versi_penawaran as v")
        .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
        .select(["v.id", "v.nomor_versi", "p.nomor"])
        .where("v.status", "=", "TERKIRIM")
        .where("v.diingatkan_pada", "is", null)
        .where("v.terkirim_pada", "<=", batas)
        .forUpdate("v")
        .skipLocked()
        .execute();
      for (const v of perlu) {
        await catatKejadian(trx, {
          jenis: "PENAWARAN_PERLU_TINDAK_LANJUT",
          peranTujuan: "ADMIN",
          jenisObjek: "penawaran",
          objekId: v.id,
          data: { nomor: v.nomor, versi: v.nomor_versi, pesan: `Tindak lanjuti penawaran ${v.nomor} versi ${String(v.nomor_versi)}.` },
          pelakuId: null,
          waktu: sekarang,
        });
        await trx.updateTable("versi_penawaran").set({ diingatkan_pada: sekarang }).where("id", "=", v.id).execute();
        diingatkan += 1;
      }
    }
    return { kedaluwarsa: lewat.length, diingatkan };
  });
}
