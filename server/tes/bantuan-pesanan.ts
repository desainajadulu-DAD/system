import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";

/**
 * Data uji pesanan dua jalur (TASK-034): pelanggan, inquiry, dan penawaran yang versinya sudah disetujui pelanggan,
 * ditulis langsung lewat SQL agar tes pesanan tidak bergantung pada alur penawaran.
 */

export interface BarisUji {
  jalur: "CETAK" | "PROYEK";
  deskripsi: string;
  jumlah: number;
  satuan: string;
  hargaSatuanRp: number;
  spesifikasi?: string | null;
  ukuran?: { lebarCm: number; tinggiCm: number } | null;
}

export interface PenawaranUji {
  baris: readonly BarisUji[];
  biayaRp?: number;
  diskonRp?: number;
  /** Persen termin dalam basis poin; termin pertama menjadi syarat DP. */
  terminBp?: readonly number[];
  status?: "TERKIRIM" | "DISETUJUI" | "DITOLAK";
  /** Jatah revisi gratis versi penawaran; kosong bila tidak diisi. */
  jatahRevisi?: number | null;
  /** Teks garansi versi penawaran (teks uji, bukan ketentuan DAD); kosong bila tidak diisi. */
  garansi?: string | null;
}

let urut = 0;

/** Buat penawaran berversi lengkap. Mengembalikan id penawaran dan versinya. */
export async function buatPenawaranUji(
  dbUtama: Kysely<Basisdata>,
  pembuatId: string,
  isi: PenawaranUji,
): Promise<{ penawaranId: string; versiId: string; totalRp: number; terminRp: number[]; pelangganId: string }> {
  // Pemeriksaan termin 100% berjalan di akhir transaksi, jadi semua baris ditulis dalam satu transaksi.
  return dbUtama.transaction().execute((db) => tulisPenawaranUji(db, pembuatId, isi));
}

async function tulisPenawaranUji(
  db: Kysely<Basisdata>,
  pembuatId: string,
  isi: PenawaranUji,
): Promise<{ penawaranId: string; versiId: string; totalRp: number; terminRp: number[]; pelangganId: string }> {
  urut += 1;
  const n = String(urut).padStart(4, "0");
  const { rows: pl } = await sql<{ id: string }>`
    INSERT INTO pelanggan (nama, whatsapp, jenis, sumber, dibuat_oleh)
    VALUES (${`Pelanggan Uji ${n}`}, ${`6281299${n}000`}, 'UMKM', 'WA', ${pembuatId}) RETURNING id`.execute(db);
  const pelangganId = pl[0].id;
  const jalurCetak = isi.baris.some((b) => b.jalur === "CETAK");
  const jalurProyek = isi.baris.some((b) => b.jalur === "PROYEK");
  const { rows: inq } = await sql<{ id: string }>`
    INSERT INTO inquiry (nomor, pelanggan_id, kanal, jalur_cetak, jalur_proyek, kebutuhan, status, dibuat_oleh)
    VALUES (${`INQ-2026-${n}`}, ${pelangganId}, 'WA', ${jalurCetak}, ${jalurProyek}, 'Kebutuhan uji pesanan dua jalur', 'DITAWARKAN', ${pembuatId})
    RETURNING id`.execute(db);
  const { rows: pnw } = await sql<{ id: string }>`
    INSERT INTO penawaran (nomor, inquiry_id, pelanggan_id, dibuat_oleh)
    VALUES (${`PNW-2026-${n}`}, ${inq[0].id}, ${pelangganId}, ${pembuatId}) RETURNING id`.execute(db);
  const penawaranId = pnw[0].id;

  const barisRp = isi.baris.reduce((t, b) => t + b.hargaSatuanRp * b.jumlah, 0);
  const biayaRp = isi.biayaRp ?? 0;
  const diskonRp = isi.diskonRp ?? 0;
  const subtotalRp = barisRp + biayaRp;
  const totalRp = subtotalRp - diskonRp;
  const diskon = diskonRp > 0 ? { jenis: "NOMINAL", rp: diskonRp, alasan: "Diskon uji" } : { jenis: null, rp: null, alasan: null };
  const { rows: vr } = await sql<{ id: string }>`
    INSERT INTO versi_penawaran (penawaran_id, nomor_versi, subtotal_rp, diskon_jenis, diskon_rp, diskon_alasan, total_rp, berlaku_sampai, jatah_revisi, garansi, dibuat_oleh)
    VALUES (${penawaranId}, 1, ${subtotalRp}, ${diskon.jenis}, ${diskon.rp}, ${diskon.alasan}, ${totalRp}, '2099-12-31', ${isi.jatahRevisi ?? null}, ${isi.garansi ?? null}, ${pembuatId})
    RETURNING id`.execute(db);
  const versiId = vr[0].id;
  let urutan = 0;
  for (const b of isi.baris) {
    urutan += 1;
    await sql`
      INSERT INTO item_penawaran (versi_penawaran_id, urutan, jalur, deskripsi, spesifikasi, lebar_cm, tinggi_cm, jumlah, satuan,
        harga_satuan_rp, subtotal_rp, sumber_harga, dibuat_oleh)
      VALUES (${versiId}, ${urutan}, ${b.jalur}, ${b.deskripsi}, ${b.spesifikasi ?? null}, ${b.ukuran?.lebarCm ?? null},
        ${b.ukuran?.tinggiCm ?? null}, ${b.jumlah}, ${b.satuan}, ${b.hargaSatuanRp}, ${b.hargaSatuanRp * b.jumlah}, 'MANUAL', ${pembuatId})`.execute(db);
  }
  if (biayaRp > 0) {
    await sql`INSERT INTO biaya_penawaran (versi_penawaran_id, urutan, deskripsi, nominal_rp, dibuat_oleh)
              VALUES (${versiId}, 1, 'Ongkos pasang uji', ${biayaRp}, ${pembuatId})`.execute(db);
  }
  const terminBp = isi.terminBp ?? [5000, 5000];
  const terminRp = terminBp.slice(0, -1).map((bp) => Math.floor((totalRp * bp) / 10_000));
  terminRp.push(totalRp - terminRp.reduce((a, b) => a + b, 0));
  for (const [i, bp] of terminBp.entries()) {
    await sql`INSERT INTO termin_penawaran (versi_penawaran_id, urutan, nama, persen_bp, nominal_rp, wajib_foto_bukti, dibuat_oleh)
              VALUES (${versiId}, ${i + 1}, ${i === 0 ? "DP" : `Termin ${String(i + 1)}`}, ${bp}, ${terminRp[i]}, false, ${pembuatId})`.execute(db);
  }
  await sql`UPDATE versi_penawaran SET status = 'TERKIRIM', terkirim_pada = now(), terkirim_oleh = ${pembuatId} WHERE id = ${versiId}`.execute(db);
  const status = isi.status ?? "DISETUJUI";
  if (status !== "TERKIRIM") await sql`UPDATE versi_penawaran SET status = ${status} WHERE id = ${versiId}`.execute(db);
  return { penawaranId, versiId, totalRp, terminRp, pelangganId };
}

/**
 * Catat pembayaran transfer langsung ke tabel, tanpa layanan dan tanpa alokasi invoice, untuk menyiapkan keadaan uji.
 * Status `TERVERIFIKASI` memakai pemverifikasi berbeda dari pencatat. Layanan catat ada di `modul/keuangan/pembayaran`.
 */
export async function catatPembayaranUji(
  db: Kysely<Basisdata>,
  pesananId: string,
  nominalRp: number,
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK",
  pencatatId: string,
  pemverifikasiId: string,
): Promise<string> {
  const diputuskan = status !== "MENUNGGU_VERIFIKASI";
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pembayaran (pesanan_id, metode, nominal_rp, status, dicatat_oleh, dicatat_pada, diverifikasi_oleh, diverifikasi_pada,
      tanggal_bayar, rekening_tujuan_kode, rekening_tujuan_label)
    VALUES (${pesananId}, 'TRANSFER', ${nominalRp}, ${status}, ${pencatatId}, now(),
      ${diputuskan ? pemverifikasiId : null}, ${diputuskan ? sql`now()` : null}, CURRENT_DATE, 'TRANSFER', 'Rekening uji')
    RETURNING id`.execute(db);
  return rows[0].id;
}

/** Tabel pesanan dua jalur untuk dikosongkan di tes (pemicu append-only tidak menolak TRUNCATE). */
export const TABEL_PESANAN_UJI =
  "detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, riwayat_status_pesanan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, pekerjaan, pesanan";
