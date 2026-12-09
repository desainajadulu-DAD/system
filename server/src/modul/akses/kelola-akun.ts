import { sql, type Kysely } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import { skemaPermintaanAlasan, type DetailPengguna } from "@/kontrak/pengguna/kontrak";
import { buatGalat } from "@/umum/galat";
import { ambilDetailPengguna } from "./baca-pengguna";
import type { PencatatAudit } from "./jejak-sementara";

/**
 * Blokir akun dan cabut semua sesi dari jarak jauh (TASK-011 langkah 3; AKS-04).
 *
 * Hanya Owner yang boleh (keputusan N16). Endpoint-nya sudah dijaga `denganIzin(hakAkses("AKS", "KELOLA"))`
 * (TASK-013); pemeriksaan Owner di sini tetap dipertahankan sebagai lapis kedua bila layanan dipanggil
 * dari tempat lain, misalnya server action web.
 * Pencabutan sesi saat akun diblokir dilakukan trigger basis data di transaksi yang sama (migrasi 0004),
 * jadi tidak ada sela waktu di mana akun sudah diblokir tetapi sesinya masih berlaku.
 */

export interface Pelaku {
  id: string;
  peran: string;
}

export interface OpsiKelolaAkun {
  catatAudit: PencatatAudit;
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function wajibOwner(pelaku: Pelaku): void {
  if (pelaku.peran !== "OWNER") throw buatGalat("AKSES_DITOLAK");
}

async function detailWajibAda(db: Kysely<Basisdata>, id: string): Promise<{ pengguna: DetailPengguna }> {
  const pengguna = await ambilDetailPengguna(db, id);
  // Baru saja diubah di transaksi yang sudah selesai, jadi akunnya pasti ada.
  if (!pengguna) throw new Error(`Akun ${id} hilang setelah diubah.`);
  return { pengguna };
}

/** POST /api/v1/pengguna/{id}/blokir */
export async function blokirPengguna(
  db: Kysely<Basisdata>,
  pelaku: Pelaku,
  idTarget: string,
  permintaan: unknown,
  opsi: OpsiKelolaAkun,
): Promise<{ pengguna: DetailPengguna }> {
  wajibOwner(pelaku);
  const { alasan } = skemaPermintaanAlasan.parse(permintaan);
  if (idTarget === pelaku.id) throw buatGalat("TIDAK_BOLEH_AKUN_SENDIRI");
  if (!POLA_UUID.test(idTarget)) throw buatGalat("TIDAK_DITEMUKAN");

  await denganTransaksi(db, async (trx) => {
    const akun = await trx
      .selectFrom("pengguna")
      .select("status")
      .where("id", "=", idTarget)
      .forUpdate()
      .executeTakeFirst();
    if (!akun) throw buatGalat("TIDAK_DITEMUKAN");
    if (akun.status !== "AKTIF") throw buatGalat("STATUS_AKUN_TIDAK_SESUAI");

    await trx
      .updateTable("pengguna")
      .set({
        status: "DIBLOKIR",
        alasan_status: alasan,
        diubah_oleh: pelaku.id,
        diubah_pada: sql`now()`,
        versi: sql`versi + 1`,
      })
      .where("id", "=", idTarget)
      .execute();
  });

  opsi.catatAudit({ jenis: "AKUN_DIBLOKIR", penggunaId: idTarget, pelakuId: pelaku.id, rincian: { alasan } });
  return detailWajibAda(db, idTarget);
}

/** POST /api/v1/pengguna/{id}/cabut-sesi — keluarkan dari semua perangkat, akun tetap aktif. */
export async function cabutSemuaSesi(
  db: Kysely<Basisdata>,
  pelaku: Pelaku,
  idTarget: string,
  opsi: OpsiKelolaAkun,
): Promise<{ pengguna: DetailPengguna }> {
  wajibOwner(pelaku);
  if (!POLA_UUID.test(idTarget)) throw buatGalat("TIDAK_DITEMUKAN");

  const jumlah = await denganTransaksi(db, async (trx) => {
    const akun = await trx.selectFrom("pengguna").select("id").where("id", "=", idTarget).executeTakeFirst();
    if (!akun) throw buatGalat("TIDAK_DITEMUKAN");
    const hasil = await trx
      .updateTable("sesi")
      .set({
        diakhiri_pada: sql`now()`,
        cara_berakhir: "DICABUT",
        diubah_oleh: pelaku.id,
        diubah_pada: sql`now()`,
        versi: sql`versi + 1`,
      })
      .where("pengguna_id", "=", idTarget)
      .where("diakhiri_pada", "is", null)
      .executeTakeFirst();
    return Number(hasil.numUpdatedRows);
  });

  opsi.catatAudit({
    jenis: "SESI_DICABUT_SEMUA",
    penggunaId: idTarget,
    pelakuId: pelaku.id,
    rincian: { jumlahSesi: jumlah },
  });
  return detailWajibAda(db, idTarget);
}
