import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import {
  skemaPermintaanCariJejakAudit,
  type ResponsCariJejakAudit,
} from "@/kontrak/jejak-audit/kontrak";
import { waktuWib } from "@/umum/waktu";

/**
 * Pencarian jejak audit untuk Owner dan Manager (TASK-014; APV-05).
 * Hak akses diperiksa endpoint (`denganIzin`); fungsi ini hanya membaca dan tidak menulis apa pun.
 * Bentuk masukan dan keluaran mengikuti kontrak `server/src/kontrak/jejak-audit`.
 */

/** Zona tanggal bisnis DAD. Tanggal `dari`/`sampai` dibaca sebagai hari kalender WIB. */
const ZONA_WIB = "Asia/Jakarta";

/** POST /api/v1/jejak-audit/cari */
export async function cariJejakAudit(db: Kysely<Basisdata>, permintaan: unknown): Promise<ResponsCariJejakAudit> {
  const saringan = skemaPermintaanCariJejakAudit.parse(permintaan);

  let kueri = db
    .selectFrom("jejak_audit as j")
    .innerJoin("pengguna as p", "p.id", "j.pelaku_id")
    .select([
      "j.id",
      "j.urutan",
      "j.dibuat_pada",
      "j.tindakan",
      "j.pelaku_id",
      "p.nama as nama_pelaku",
      "j.jenis_objek",
      "j.objek_id",
      "j.data_sebelum",
      "j.data_sesudah",
      "j.alasan",
      "j.nama_perangkat",
    ]);

  if (saringan.pelakuId !== undefined) kueri = kueri.where("j.pelaku_id", "=", saringan.pelakuId);
  if (saringan.jenisObjek !== undefined) kueri = kueri.where("j.jenis_objek", "=", saringan.jenisObjek);
  if (saringan.objekId !== undefined) kueri = kueri.where("j.objek_id", "=", saringan.objekId);
  if (saringan.dari !== undefined) {
    // Mulai pukul 00.00 WIB tanggal `dari`.
    kueri = kueri.where("j.dibuat_pada", ">=", sql<Date>`${saringan.dari}::date::timestamp AT TIME ZONE ${ZONA_WIB}`);
  }
  if (saringan.sampai !== undefined) {
    // Sampai sebelum pukul 00.00 WIB hari berikutnya, jadi seluruh hari `sampai` ikut.
    kueri = kueri.where(
      "j.dibuat_pada",
      "<",
      sql<Date>`(${saringan.sampai}::date + 1)::timestamp AT TIME ZONE ${ZONA_WIB}`,
    );
  }
  if (saringan.sebelum) {
    // Halaman berikutnya: semua yang urutannya sesudah catatan kursor (terbaru dulu, seri dipecah `urutan`).
    kueri = kueri.where(
      sql<boolean>`(j.dibuat_pada, j.urutan) < (SELECT k.dibuat_pada, k.urutan FROM jejak_audit k WHERE k.urutan = ${saringan.sebelum})`,
    );
  }

  const baris = await kueri
    .orderBy("j.dibuat_pada", "desc")
    .orderBy("j.urutan", "desc")
    .limit(saringan.batas + 1)
    .execute();

  const halaman = baris.slice(0, saringan.batas);
  return {
    jejak: halaman.map((b) => ({
      id: b.id,
      waktu: waktuWib(b.dibuat_pada),
      tindakan: b.tindakan,
      pelaku: { id: b.pelaku_id, nama: b.nama_pelaku },
      objek: { jenis: b.jenis_objek, id: b.objek_id },
      dataSebelum: b.data_sebelum,
      dataSesudah: b.data_sesudah,
      alasan: b.alasan,
      namaPerangkat: b.nama_perangkat,
    })),
    berikutnya: baris.length > saringan.batas ? (halaman.at(-1)?.urutan ?? null) : null,
  };
}
