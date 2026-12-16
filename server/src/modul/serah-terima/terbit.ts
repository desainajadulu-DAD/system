import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { catatAudit } from "@/modul/audit/layanan";
import { PERAN_PENANGGUNG_JAWAB_SERAH } from "./aturan";

type Trx = Transaction<Basisdata>;

/**
 * Dipanggil di transaksi yang memindahkan pekerjaan keluar dari QC dengan hasil lulus (TASK-054, N74): serah terima
 * dibuat sekali per pekerjaan, baik saat masih menunggu pelunasan maupun langsung siap diserahkan. Pekerjaan tanpa SPK
 * (data lama) dilewati agar serah terima selalu punya salinan lokasi dan tenggat.
 */
export async function pastikanSerahTerima(trx: Trx, m: { pekerjaanId: string; pelakuId: string; sekarang: Date }): Promise<void> {
  const ada = await trx.selectFrom("serah_terima").select("id").where("pekerjaan_id", "=", m.pekerjaanId).executeTakeFirst();
  if (ada !== undefined) return;
  const spk = await trx.selectFrom("spk").select(["id", "pesanan_id", "jalur"]).where("pekerjaan_id", "=", m.pekerjaanId).executeTakeFirst();
  if (spk === undefined) return;
  const pj = await trx
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select("g.id")
    .where("r.kode", "=", PERAN_PENANGGUNG_JAWAB_SERAH[spk.jalur])
    .where("g.status", "=", "AKTIF")
    .orderBy("g.dibuat_pada")
    .executeTakeFirst();
  const st = await trx
    .insertInto("serah_terima")
    .values({
      pesanan_id: spk.pesanan_id,
      pekerjaan_id: m.pekerjaanId,
      spk_id: spk.id,
      jalur: spk.jalur,
      penanggung_jawab_id: pj?.id ?? m.pelakuId,
      dibuat_pada: m.sekarang,
      diubah_pada: m.sekarang,
      dibuat_oleh: m.pelakuId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  await catatAudit(trx, {
    pelakuId: m.pelakuId,
    tindakan: "SERAH_TERIMA_DIBUAT",
    jenisObjek: "SERAH_TERIMA",
    objekId: st.id,
    dataSesudah: { spkId: spk.id, jalur: spk.jalur, penanggungJawabId: pj?.id ?? m.pelakuId },
  });
}
