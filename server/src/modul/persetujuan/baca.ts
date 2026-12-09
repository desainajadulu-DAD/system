import type { Kysely, Selectable } from "kysely";
import type { Basisdata, TabelLangkahPersetujuan, TabelPersetujuan } from "@/db/skema";
import { skemaPermintaanPersetujuan, type PermintaanPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { punyaHakAkses } from "@/modul/akses/izin";
import { buatGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Membaca antrean persetujuan (TASK-016; GET /api/v1/persetujuan dan /api/v1/persetujuan/{id}; N16).
 *
 * Peran yang memegang APV SETUJUI (Owner dan Manager, matriks N18) melihat semua permintaan. Peran yang hanya
 * memegang APV LIHAT (Admin) melihat permintaan yang ia ajukan sendiri; permintaan orang lain diperlakukan seolah
 * tidak ada agar keberadaannya tidak bocor. Hak membuka endpoint diperiksa `denganIzin` sebelum fungsi ini.
 */

export interface PelakuPersetujuan {
  id: string;
  peran: string;
}

type BarisPersetujuan = Selectable<TabelPersetujuan>;
type BarisLangkah = Selectable<TabelLangkahPersetujuan>;

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id yang bukan UUID tidak mungkin ada; dijawab `TIDAK_DITEMUKAN`, bukan galat basis data. */
export function idPersetujuanSah(id: string): boolean {
  return POLA_UUID.test(id);
}

/** Bentuk kontrak satu permintaan; diperiksa skema kontrak agar server tidak pernah mengirim data yang melanggar. */
export function keKontrak(p: BarisPersetujuan, langkah: readonly BarisLangkah[]): PermintaanPersetujuan {
  return skemaPermintaanPersetujuan.parse({
    id: p.id,
    nomor: p.nomor,
    jenis: p.jenis,
    ringkasan: p.ringkasan,
    nominalRp: p.nominal_rp === null ? null : Number(p.nominal_rp),
    rujukan: p.rujukan_jenis === null || p.rujukan_nomor === null ? null : { jenis: p.rujukan_jenis, nomor: p.rujukan_nomor },
    pemohon: { id: p.pemohon_id, nama: p.pemohon_nama, peran: p.pemohon_peran },
    diajukan: waktuWib(p.dibuat_pada),
    status: p.status,
    langkah: [...langkah]
      .sort((a, b) => a.urutan - b.urutan)
      .map((l) => ({
        urutan: l.urutan,
        peranPenyetuju: l.peran_penyetuju,
        tindakan: l.tindakan,
        status: l.status,
        oleh: l.diputuskan_oleh === null || l.diputuskan_nama === null ? null : { id: l.diputuskan_oleh, nama: l.diputuskan_nama },
        waktu: l.diputuskan_pada === null ? null : waktuWib(l.diputuskan_pada),
        alasan: l.alasan,
      })),
    rincian: p.rincian,
    lampiran: p.lampiran,
  });
}

/** Langkah beberapa permintaan sekaligus, dikelompokkan per id permintaan. */
async function langkahUntuk(db: Kysely<Basisdata>, ids: readonly string[]): Promise<Map<string, BarisLangkah[]>> {
  const peta = new Map<string, BarisLangkah[]>(ids.map((id) => [id, []]));
  if (ids.length === 0) return peta;
  const baris = await db
    .selectFrom("langkah_persetujuan")
    .selectAll()
    .where("persetujuan_id", "in", ids)
    .orderBy("persetujuan_id")
    .orderBy("urutan")
    .execute();
  for (const l of baris) peta.get(l.persetujuan_id)?.push(l);
  return peta;
}

/** Satu permintaan tanpa memeriksa siapa yang membaca; `undefined` bila tidak ada. Dipakai modul ini sendiri. */
export async function bacaPermintaan(db: Kysely<Basisdata>, id: string): Promise<PermintaanPersetujuan | undefined> {
  if (!idPersetujuanSah(id)) return undefined;
  const p = await db.selectFrom("persetujuan").selectAll().where("id", "=", id).executeTakeFirst();
  if (p === undefined) return undefined;
  return keKontrak(p, (await langkahUntuk(db, [p.id])).get(p.id) ?? []);
}

/** Apakah pelaku melihat semua permintaan (APV SETUJUI) atau hanya miliknya sendiri. */
async function lihatSemua(db: Kysely<Basisdata>, pelaku: PelakuPersetujuan): Promise<boolean> {
  return punyaHakAkses(db, pelaku.peran, "APV", "SETUJUI");
}

/** Antrean untuk pelaku, terbaru di atas. */
export async function daftarPersetujuan(db: Kysely<Basisdata>, pelaku: PelakuPersetujuan): Promise<PermintaanPersetujuan[]> {
  let kueri = db.selectFrom("persetujuan").selectAll().orderBy("dibuat_pada", "desc").orderBy("nomor", "desc");
  if (!(await lihatSemua(db, pelaku))) kueri = kueri.where("pemohon_id", "=", pelaku.id);
  const baris = await kueri.execute();
  const langkah = await langkahUntuk(
    db,
    baris.map((p) => p.id),
  );
  return baris.map((p) => keKontrak(p, langkah.get(p.id) ?? []));
}

/** Rincian satu permintaan untuk pelaku; `TIDAK_DITEMUKAN` bila tidak ada atau bukan haknya. */
export async function detailPersetujuan(
  db: Kysely<Basisdata>,
  pelaku: PelakuPersetujuan,
  id: string,
): Promise<PermintaanPersetujuan> {
  const p = await bacaPermintaan(db, id);
  if (p === undefined || (p.pemohon.id !== pelaku.id && !(await lihatSemua(db, pelaku)))) {
    throw buatGalat("TIDAK_DITEMUKAN", "Permintaan persetujuan tidak ditemukan.");
  }
  return p;
}
