import type { Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { catatAudit } from "@/modul/audit/layanan";
import { SYARAT_ITEM_BERLAKU } from "@/modul/pesanan/baca";
import { acuanDariSpesifikasi, PERAN_PEMERIKSA } from "./aturan";

type Trx = Transaction<Basisdata>;

/**
 * Dipanggil di transaksi yang memindahkan pekerjaan ke `QC` (TASK-053, N72):
 * - pertama kali (produksi selesai): pemeriksaan QC dibuat dengan salinan butir templat dan acuannya (QC-01);
 * - kembali dari perbaikan: putaran naik dan status kembali `MENUNGGU` (U12).
 * Pekerjaan tanpa SPK (data lama) dilewati agar tidak ada QC tanpa salinan spesifikasi.
 */
export async function pastikanPemeriksaanQc(trx: Trx, m: { pekerjaanId: string; pelakuId: string; sekarang: Date }): Promise<void> {
  const ada = await trx
    .selectFrom("pemeriksaan_qc")
    .select(["id", "status", "putaran", "versi"])
    .where("pekerjaan_id", "=", m.pekerjaanId)
    .forUpdate()
    .executeTakeFirst();
  if (ada !== undefined) {
    if (ada.status !== "PERBAIKAN") return;
    await trx
      .updateTable("pemeriksaan_qc")
      .set({ status: "MENUNGGU", putaran: ada.putaran + 1, diubah_pada: m.sekarang, diubah_oleh: m.pelakuId, versi: ada.versi + 1 })
      .where("id", "=", ada.id)
      .execute();
    await catatAudit(trx, {
      pelakuId: m.pelakuId,
      tindakan: "QC_PUTARAN_BARU",
      jenisObjek: "PEMERIKSAAN_QC",
      objekId: ada.id,
      dataSebelum: { status: "PERBAIKAN", putaran: ada.putaran },
      dataSesudah: { status: "MENUNGGU", putaran: ada.putaran + 1 },
    });
    return;
  }

  const spk = await trx.selectFrom("spk").select(["id", "pesanan_id", "jalur", "spesifikasi"]).where("pekerjaan_id", "=", m.pekerjaanId).executeTakeFirst();
  if (spk === undefined) return;
  const jalur = spk.jalur;

  // Templat khusus produk bila ada untuk salah satu item berlaku pekerjaan ini; selain itu templat bawaan jalur.
  const item = await trx
    .selectFrom("item_pesanan as i")
    .select(["i.produk_id"])
    .where("i.pekerjaan_id", "=", m.pekerjaanId)
    .where(SYARAT_ITEM_BERLAKU)
    .execute();
  const produkId = item.map((i) => i.produk_id).filter((x): x is string => x !== null);
  const khusus =
    produkId.length === 0
      ? undefined
      : await trx
          .selectFrom("templat_qc")
          .select("id")
          .where("produk_id", "in", produkId)
          .where("aktif", "=", true)
          .orderBy("dibuat_pada")
          .executeTakeFirst();
  const templat =
    khusus ??
    (await trx.selectFrom("templat_qc").select("id").where("jalur", "=", jalur).where("produk_id", "is", null).where("aktif", "=", true).executeTakeFirstOrThrow());
  const butir = await trx.selectFrom("butir_templat_qc").select(["urutan", "kelompok", "nama", "acuan"]).where("templat_id", "=", templat.id).orderBy("urutan").execute();

  // Foto wajib untuk Jalur Proyek dan pesanan custom (QC-04): item tanpa produk katalog dianggap custom.
  const fotoWajib = jalur === "PROYEK" || item.length === 0 || item.some((i) => i.produk_id === null);

  const pemeriksa = await trx
    .selectFrom("pengguna as g")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "g.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select("g.id")
    .where("r.kode", "=", PERAN_PEMERIKSA[jalur])
    .where("g.status", "=", "AKTIF")
    .orderBy("g.dibuat_pada")
    .executeTakeFirst();

  const qc = await trx
    .insertInto("pemeriksaan_qc")
    .values({
      pesanan_id: spk.pesanan_id,
      pekerjaan_id: m.pekerjaanId,
      spk_id: spk.id,
      templat_id: templat.id,
      jalur,
      foto_wajib: fotoWajib,
      pemeriksa_id: pemeriksa?.id ?? m.pelakuId,
      dibuat_pada: m.sekarang,
      diubah_pada: m.sekarang,
      dibuat_oleh: m.pelakuId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const acuanSpk = acuanDariSpesifikasi(spk.spesifikasi);
  await trx
    .insertInto("butir_qc")
    .values(butir.map((b) => ({ qc_id: qc.id, urutan: b.urutan, kelompok: b.kelompok, nama: b.nama, acuan: b.acuan ?? acuanSpk })))
    .execute();
  await catatAudit(trx, {
    pelakuId: m.pelakuId,
    tindakan: "QC_DIBUAT",
    jenisObjek: "PEMERIKSAAN_QC",
    objekId: qc.id,
    dataSesudah: { spkId: spk.id, jalur, templatId: templat.id, jumlahButir: butir.length, fotoWajib },
  });
}
