import { sql, type Kysely } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import { skemaPermintaanKeputusan, type PermintaanPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { punyaHakAkses } from "@/modul/akses/izin";
import { catatAudit } from "@/modul/audit/catat";
import { buatGalat } from "@/umum/galat";
import { bolehMemutuskan } from "./aturan";
import { bacaPermintaan, idPersetujuanSah } from "./baca";

/**
 * Memutuskan langkah yang sedang menunggu (TASK-016; POST /api/v1/persetujuan/{id}/keputusan; APV-02, R09, N17).
 *
 * Urutan pemeriksaan sama dengan repositori contoh TASK-018: isi permintaan, permintaan ada dan terlihat, peran
 * boleh memutuskan (APV SETUJUI), status masih `MENUNGGU`, pelaku bukan pemohon, lalu peran cocok dengan langkah
 * aktif (Owner boleh langkah mana pun, N17). Menolak di langkah mana pun mengakhiri permintaan; langkah sesudahnya
 * menjadi `DILEWATI`. Langkah terakhir yang disetujui membuat permintaan `DISETUJUI`.
 * Baris permintaan dikunci (`FOR UPDATE`) sehingga dua keputusan bersamaan berjalan bergantian, dan keputusan
 * dicatat di jejak audit di transaksi yang sama (R10).
 */

export interface PelakuKeputusan {
  id: string;
  peran: string;
  namaPerangkat?: string | null;
}

export interface OpsiKeputusan {
  /** Waktu keputusan; bisa diganti di tes. */
  sekarang?: Date;
}

const NAMA_PERAN_PENYETUJU = { MANAGER: "Manager", OWNER: "Owner" } as const;

export async function putuskanPersetujuan(
  db: Kysely<Basisdata>,
  pelaku: PelakuKeputusan,
  id: string,
  isi: unknown,
  opsi: OpsiKeputusan = {},
): Promise<PermintaanPersetujuan> {
  const cek = skemaPermintaanKeputusan.safeParse(isi);
  if (!cek.success) {
    const soalAlasan = cek.error.issues.some((i) => i.path[0] === "alasan");
    throw buatGalat(
      "VALIDASI_GAGAL",
      soalAlasan ? "Alasan wajib diisi saat menolak, paling banyak 500 huruf." : "Pilih keputusan SETUJU atau TOLAK.",
    );
  }
  const { keputusan, alasan } = cek.data;
  const tidakDitemukan = () => buatGalat("TIDAK_DITEMUKAN", "Permintaan persetujuan tidak ditemukan.");
  if (!idPersetujuanSah(id)) throw tidakDitemukan();
  const sekarang = opsi.sekarang ?? new Date();

  return denganTransaksi(db, async (trx) => {
    const p = await trx
      .selectFrom("persetujuan")
      .select(["id", "nomor", "status", "pemohon_id"])
      .where("id", "=", id)
      .forUpdate()
      .executeTakeFirst();
    const bolehSetujui = await punyaHakAkses(trx, pelaku.peran, "APV", "SETUJUI");
    // Permintaan orang lain bagi peran yang hanya melihat miliknya diperlakukan seolah tidak ada.
    if (p === undefined || (!bolehSetujui && p.pemohon_id !== pelaku.id)) throw tidakDitemukan();
    if (!bolehSetujui) throw buatGalat("AKSES_DITOLAK");
    if (p.status !== "MENUNGGU") {
      const kata = p.status === "DISETUJUI" ? "disetujui" : "ditolak";
      throw buatGalat("PERSETUJUAN_SUDAH_DIPUTUSKAN", `Permintaan ${p.nomor} sudah ${kata} sebelumnya.`);
    }
    if (p.pemohon_id === pelaku.id) throw buatGalat("TIDAK_BOLEH_MENYETUJUI_SENDIRI");

    const langkah = await trx
      .selectFrom("langkah_persetujuan")
      .select(["id", "urutan", "peran_penyetuju", "status"])
      .where("persetujuan_id", "=", id)
      .orderBy("urutan")
      .execute();
    const aktif = langkah.find((l) => l.status === "MENUNGGU");
    if (aktif === undefined) {
      throw buatGalat("PERSETUJUAN_SUDAH_DIPUTUSKAN", `Permintaan ${p.nomor} sudah diputuskan sebelumnya.`);
    }
    if (!bolehMemutuskan(pelaku.peran, { peranPenyetuju: aktif.peran_penyetuju })) {
      throw buatGalat("AKSES_DITOLAK", `Langkah ini menunggu keputusan ${NAMA_PERAN_PENYETUJU[aktif.peran_penyetuju]}.`);
    }

    const { nama } = await trx.selectFrom("pengguna").select("nama").where("id", "=", pelaku.id).executeTakeFirstOrThrow();
    const ubahan = { diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: sql<number>`versi + 1` };
    await trx
      .updateTable("langkah_persetujuan")
      .set({ ...ubahan, status: keputusan, diputuskan_oleh: pelaku.id, diputuskan_nama: nama, diputuskan_pada: sekarang, alasan })
      .where("id", "=", aktif.id)
      .execute();

    const tolak = keputusan === "TOLAK";
    if (tolak) {
      await trx
        .updateTable("langkah_persetujuan")
        .set({ ...ubahan, status: "DILEWATI" })
        .where("persetujuan_id", "=", id)
        .where("urutan", ">", aktif.urutan)
        .where("status", "=", "MENUNGGU")
        .execute();
    }
    const terakhir = aktif.urutan === langkah[langkah.length - 1].urutan;
    const statusBaru = tolak ? "DITOLAK" : terakhir ? "DISETUJUI" : "MENUNGGU";
    await trx
      .updateTable("persetujuan")
      .set({ ...ubahan, status: statusBaru, diputuskan_pada: statusBaru === "MENUNGGU" ? null : sekarang })
      .where("id", "=", id)
      .execute();

    await catatAudit(trx, {
      tindakan: "PERSETUJUAN_DIPUTUSKAN",
      pelakuId: pelaku.id,
      jenisObjek: "persetujuan",
      objekId: id,
      dataSebelum: { nomor: p.nomor, status: p.status, urutan: aktif.urutan, statusLangkah: aktif.status },
      dataSesudah: { nomor: p.nomor, urutan: aktif.urutan, keputusan, status: statusBaru },
      alasan,
      namaPerangkat: pelaku.namaPerangkat ?? null,
    });

    const sesudah = await bacaPermintaan(trx, id);
    if (sesudah === undefined) throw tidakDitemukan();
    return sesudah;
  });
}
