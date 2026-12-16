import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { putuskanDesainPelanggan } from "@/modul/desain/pelanggan";
import { buatTautanDesainStaf, buatVersiDesain, siapCetakDesain, tindakanDesain, unggahBerkasDesain } from "@/modul/desain/simpan";
import type { PelakuPesanan } from "@/modul/pesanan/baca";
import { PembatasLaju } from "@/modul/status-pesanan/status-publik";

/**
 * Bantuan tes: menjalankan alur desain (TASK-051, N71) sampai final untuk setiap pekerjaan desain pesanan, agar tes
 * pesanan bisa masuk produksi. Draf dikirim dari modul desain dan diputuskan pelanggan lewat tautan desain.
 */

let siap = false;
const pembatas = new PembatasLaju(1_000, 60_000);
let urut = 0;

function png(): Uint8Array {
  urut += 1;
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, urut % 256, Math.floor(urut / 256) % 256, 0xd, 0xa, 1, 2, 3, 4]);
}

export interface OpsiSetujuiDesain {
  /** Catatan revisi pelanggan untuk draf pertama; tanpa ini draf pertama langsung disetujui. */
  revisiDulu?: string;
}

/** Selesaikan semua pekerjaan desain pesanan yang belum final: kirim draf, keputusan pelanggan, cek siap cetak. */
export async function setujuiDesainUji(db: Kysely<Basisdata>, pesananId: string, desainer: PelakuPesanan, opsi: OpsiSetujuiDesain = {}): Promise<void> {
  if (!siap) {
    aturPenyimpananBerkas(new PenyimpananDiskLokal(mkdtempSync(join(tmpdir(), "dad-desain-bantuan-"))));
    siap = true;
  }
  const daftar = await db.selectFrom("pekerjaan_desain").select(["id", "jalur"]).where("pesanan_id", "=", pesananId).where("status", "!=", "FINAL").execute();
  const klien = { ip: "10.9.9.9", perangkat: "HP Pelanggan Uji", pembatas };
  for (const { id, jalur } of daftar) {
    const tautan = { kode: "" };
    const kirim = async (versiData: number): Promise<{ versi: number; versiData: number }> => {
      let d = (await buatVersiDesain(db, desainer, id, { kunciIdempotensi: randomUUID(), versiData, catatan: null, jumlahBerkasDirencanakan: 1 })).desain;
      d = (await unggahBerkasDesain(db, desainer, id, String(d.versiTerakhir), { nama: `draf-${String(d.versiTerakhir)}.png`, isi: png() })).desain;
      d = (await tindakanDesain(db, desainer, id, { kunciIdempotensi: randomUUID(), versiData: d.versiData, kode: "KIRIM_KE_PELANGGAN" })).desain;
      if (tautan.kode === "") tautan.kode = (await buatTautanDesainStaf(db, desainer, id)).tautanDesain?.url?.slice(-22) ?? "";
      return { versi: d.versiTerakhir, versiData: d.versiData };
    };
    const awal = await db.selectFrom("pekerjaan_desain").select("versi").where("id", "=", id).executeTakeFirstOrThrow();
    let v = await kirim(awal.versi);
    if (opsi.revisiDulu !== undefined) {
      await putuskanDesainPelanggan(db, tautan.kode, { desainId: id, versi: v.versi, keputusan: "REVISI", catatan: opsi.revisiDulu }, klien);
      const sekarang = await db.selectFrom("pekerjaan_desain").select("versi").where("id", "=", id).executeTakeFirstOrThrow();
      const d = (await tindakanDesain(db, desainer, id, { kunciIdempotensi: randomUUID(), versiData: sekarang.versi, kode: "MULAI_REVISI" })).desain;
      v = await kirim(d.versiData);
    }
    await putuskanDesainPelanggan(db, tautan.kode, { desainId: id, versi: v.versi, keputusan: "SETUJU", catatan: null }, klien);
    if (jalur === "CETAK") {
      const sekarang = await db.selectFrom("pekerjaan_desain").select("versi").where("id", "=", id).executeTakeFirstOrThrow();
      await siapCetakDesain(db, desainer, id, {
        kunciIdempotensi: randomUUID(),
        versiData: sekarang.versi,
        butirDicentang: ["UKURAN", "RESOLUSI", "MODE_WARNA", "BATAS_POTONG"],
      });
    }
  }
}
