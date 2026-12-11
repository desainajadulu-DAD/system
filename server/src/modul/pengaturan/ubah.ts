import type { Kysely } from "kysely";
import type { ZodError } from "zod";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  nilaiSesuaiJenis,
  skemaPermintaanUbahPengaturan,
  type Pengaturan,
  type PermintaanUbahPengaturan,
} from "@/kontrak/pengaturan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { buatGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { bacaKeadaanPengaturan, keKontrak } from "./baca";
import { nilaiKeDb, pesanNilaiSalah } from "./nilai";

/**
 * Mengubah pengaturan sistem (TASK-015; PUT /api/v1/pengaturan/{kunci}; PGT-01, PGT-02, R10).
 *
 * Setiap perubahan menjadi satu baris baru `riwayat_pengaturan` (tidak pernah mengubah baris lama) dan satu
 * catatan `jejak_audit`, di transaksi yang sama. Aturan:
 * - Tanggal berlaku hari ini (WIB) langsung berlaku; tanggal mendatang menjadi jadwal; tanggal lampau ditolak
 *   karena akan mengubah nilai transaksi yang sudah terjadi (PGT-02).
 * - Jadwal baru menggantikan jadwal yang belum berlaku (baris baru menunjuk jadwal lama lewat `membatalkan_id`).
 *   Perubahan yang langsung berlaku tidak menghapus jadwal.
 * - Hak akses (PGT KELOLA, hanya Owner, N16) diperiksa pembungkus `denganIzin` sebelum fungsi ini dipanggil.
 */

export interface OpsiUbahPengaturan {
  /** Waktu server saat perubahan dicatat; bisa diganti di tes. */
  sekarang?: Date;
}

const PESAN_TANGGAL_LAMPAU = "Tanggal berlaku tidak boleh sebelum hari ini.";

/** Ubah galat validasi isi permintaan menjadi pesan berbahasa Indonesia yang menyebut nama pengaturannya. */
function pesanIsiSalah(galat: ZodError, label: string, jenis: Pengaturan["jenis"]): string {
  const pesan = new Set<string>();
  for (const isu of galat.issues) {
    const bidang = isu.path[0];
    if (bidang === "nilai") pesan.add(pesanNilaiSalah(label, jenis));
    else if (bidang === "berlakuMulai") pesan.add("Tanggal berlaku wajib diisi dengan format TTTT-BB-HH.");
    else if (bidang === "alasan") pesan.add(isu.code === "too_big" ? "Alasan paling banyak 500 huruf." : "Alasan wajib diisi.");
    else pesan.add("Data yang dikirim tidak valid. Isi hanya nilai, tanggal berlaku, dan alasan.");
  }
  return [...pesan].join(" ");
}

/** Ubah satu pengaturan; mengembalikan pengaturan dalam bentuk kontrak sesudah perubahan. */
export async function ubahPengaturan(
  db: Kysely<Basisdata>,
  pelaku: { id: string },
  kunci: string,
  isi: unknown,
  opsi: OpsiUbahPengaturan = {},
): Promise<Pengaturan> {
  const sekarang = opsi.sekarang ?? new Date();
  const hariIni = tanggalWib(sekarang);

  return denganTransaksi(db, async (trx) => {
    // Kunci baris pengaturan agar dua perubahan bersamaan pada kunci yang sama berjalan bergantian.
    const pengaturan = await trx
      .selectFrom("pengaturan")
      .select(["id", "jenis", "label"])
      .where("kunci", "=", kunci)
      .forUpdate()
      .executeTakeFirst();
    if (pengaturan === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pengaturan tidak dikenal.");

    const hasil = skemaPermintaanUbahPengaturan.safeParse(isi);
    if (!hasil.success) {
      throw buatGalat("VALIDASI_GAGAL", pesanIsiSalah(hasil.error, pengaturan.label, pengaturan.jenis));
    }
    const data: PermintaanUbahPengaturan = hasil.data;
    if (!nilaiSesuaiJenis(pengaturan.jenis, data.nilai)) {
      throw buatGalat("VALIDASI_GAGAL", pesanNilaiSalah(pengaturan.label, pengaturan.jenis));
    }
    if (data.berlakuMulai < hariIni) throw buatGalat("VALIDASI_GAGAL", PESAN_TANGGAL_LAMPAU);

    const [sebelum] = await bacaKeadaanPengaturan(trx, sekarang, kunci);
    const jadwalDigantikan = data.berlakuMulai > hariIni ? (sebelum.terjadwal?.id ?? null) : null;
    const lama = nilaiKeDb(pengaturan.jenis, sebelum.nilai);
    const baru = nilaiKeDb(pengaturan.jenis, data.nilai);

    await trx
      .insertInto("riwayat_pengaturan")
      .values({
        pengaturan_id: pengaturan.id,
        jenis: pengaturan.jenis,
        nilai_lama_angka: lama.angka,
        nilai_lama_teks: lama.teks,
        nilai_baru_angka: baru.angka,
        nilai_baru_teks: baru.teks,
        berlaku_mulai: data.berlakuMulai,
        alasan: data.alasan,
        membatalkan_id: jadwalDigantikan,
        dibuat_oleh: pelaku.id,
        dibuat_pada: sekarang,
      })
      .execute();

    await catatAudit(trx, {
      tindakan: "PENGATURAN_DIUBAH",
      pelakuId: pelaku.id,
      jenisObjek: "PENGATURAN",
      objekId: pengaturan.id,
      dataSebelum: {
        kunci,
        nilai: sebelum.nilai,
        terjadwal:
          sebelum.terjadwal === null
            ? null
            : { nilai: sebelum.terjadwal.nilai, berlakuMulai: sebelum.terjadwal.berlakuMulai },
      },
      dataSesudah: { kunci, nilai: data.nilai, berlakuMulai: data.berlakuMulai },
      alasan: data.alasan,
    });

    const [sesudah] = await bacaKeadaanPengaturan(trx, sekarang, kunci);
    return keKontrak(sesudah);
  });
}
