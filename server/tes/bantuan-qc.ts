import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import type { PelakuPesanan } from "@/modul/pesanan/baca";
import { detailQc } from "@/modul/qc/baca";
import { simpanHasilQc, unggahFotoQc } from "@/modul/qc/simpan";

/**
 * Bantuan tes: menyimpan hasil QC lewat modul QC (TASK-053, N72), pengganti tombol pesanan LULUS_QC dan
 * PERLU_PERBAIKAN yang kini ditahan. Foto bukti diunggah dulu bila wajib.
 */

let siap = false;
let urut = 0;

/** PNG kecil yang unik per panggilan, agar tidak dianggap foto ganda. */
export function fotoUji(): Uint8Array {
  urut += 1;
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, urut % 256, Math.floor(urut / 256) % 256, 0xd, 0xa, 9, 8, 7, 6]);
}

export function siapkanPenyimpananQcUji(): void {
  if (siap) return;
  aturPenyimpananBerkas(new PenyimpananDiskLokal(mkdtempSync(join(tmpdir(), "dad-qc-bantuan-"))));
  siap = true;
}

export interface OpsiQcUji {
  /** Batasi ke satu pekerjaan (pesanan gabungan). */
  pekerjaanId?: string;
  /** Wajib untuk PERBAIKAN. */
  alasan?: string;
}

/** Simpan hasil QC untuk setiap pemeriksaan pesanan yang sedang MENUNGGU. Mengembalikan id pemeriksaan yang diputuskan. */
export async function putuskanQcUji(
  db: Kysely<Basisdata>,
  pesananId: string,
  pemeriksa: PelakuPesanan,
  hasil: "LULUS" | "PERBAIKAN",
  opsi: OpsiQcUji = {},
): Promise<string[]> {
  siapkanPenyimpananQcUji();
  let kueri = db.selectFrom("pemeriksaan_qc").select("id").where("pesanan_id", "=", pesananId).where("status", "=", "MENUNGGU");
  if (opsi.pekerjaanId !== undefined) kueri = kueri.where("pekerjaan_id", "=", opsi.pekerjaanId);
  const daftar = await kueri.orderBy("dibuat_pada").execute();
  if (daftar.length === 0) throw new Error("Tidak ada pemeriksaan QC yang menunggu untuk pesanan uji.");
  for (const { id } of daftar) {
    let { qc } = await detailQc(db, pemeriksa, id);
    if (qc.fotoWajib && !qc.foto.some((f) => f.putaran === qc.putaran)) {
      await unggahFotoQc(db, pemeriksa, id, fotoUji());
      qc = (await detailQc(db, pemeriksa, id)).qc;
    }
    const perbaikan = hasil === "PERBAIKAN";
    await simpanHasilQc(db, pemeriksa, id, {
      kunciIdempotensi: randomUUID(),
      versiData: qc.versiData,
      butir: qc.butir.map((b, i) => ({ butirId: b.id, sesuai: !(perbaikan && i === 0), catatan: perbaikan && i === 0 ? (opsi.alasan ?? "Perlu diperbaiki") : null })),
      hasil,
      alasan: perbaikan ? (opsi.alasan ?? "Perlu diperbaiki") : null,
      penanggungJawabId: perbaikan ? (qc.pilihanPenanggungJawab[0]?.id ?? null) : null,
    });
  }
  return daftar.map((d) => d.id);
}
