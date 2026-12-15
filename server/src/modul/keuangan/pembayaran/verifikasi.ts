import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import { skemaPermintaanVerifikasi, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { statusSetelahMutasiTerverifikasi } from "@/modul/kasir/antrean";
import { pindahkanPekerjaanOtomatis } from "@/modul/pesanan/pindah-otomatis";
import { buatGalat, validasi } from "@/umum/galat";
import { alokasikanPesanan, samakanSesudahVerifikasi } from "./alokasi";
import { bacaDetailPembayaran, bacaHakBayar, pembayaranTidakDitemukan, PESAN_TUNAI_LEWAT_TUTUP_KASIR, POLA_UUID, type PelakuBayar } from "./baca";
import type { OpsiPembayaran } from "./catat";

/**
 * Verifikasi pembayaran dua orang (TASK-037; F-036; BYR-05; R07; U05; keputusan N61).
 *
 * - Hanya peran ber-hak `BYR SETUJUI` (Owner, Manager). Pencatat tidak boleh memutuskan pembayarannya sendiri
 *   (juga dijaga `pencatat_bukan_pemverifikasi`); pembayaran yang dicatat Manager hanya diputuskan Owner.
 * - QRIS dan transfer dicocokkan dengan **mutasi rekening**; tunai diverifikasi bersama tutup kasir, bukan di sini.
 *   Tolak wajib beralasan. Keputusan tidak bisa diubah; koreksi lewat pembalik (TASK-038).
 * - Penguncian optimis lewat `versiData` dan kunci idempotensi. Urutan kunci baris: pesanan, pembayaran, invoice.
 * - Sesudah terverifikasi: status invoice, kuitansi, dan saldo pelanggan disamakan; pekerjaan `MENUNGGU_DP` masuk
 *   `PROSES_DESAIN` bila DP terverifikasi mencapai syarat (DP kurang tetap menunggu; loloskan dengan persetujuan Owner
 *   di TASK-043); pekerjaan `MENUNGGU_PELUNASAN` menjadi `SIAP_DISERAHKAN` bila tagihan tertutup (tunai kasir yang
 *   menunggu tutup kasir ikut dihitung, N60). Pesanan kasir QRIS atau transfer pindah ke antre atau siap diambil (N42).
 * - Sesudah ditolak: sisa pembayaran lain dialokasikan ulang ke invoice yang terbuka lagi.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface BarisKunci {
  id: string;
  pesanan_id: string;
  jenis: "PEMBAYARAN" | "DIBALIK";
  metode: "TUNAI" | "QRIS" | "TRANSFER";
  nominal_rp: string;
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
  dicatat_oleh: string;
  pencatat_peran: string | null;
  versi: number;
  dibalik: boolean;
}

export interface PesananKunci {
  id: string;
  sumber: string;
  status: StatusPesanan;
  total_rp: string;
  dp_syarat_rp: string | null;
  perlu_dikerjakan: boolean;
}

export async function kunciPembayaran(trx: Trx, id: string): Promise<{ b: BarisKunci; p: PesananKunci }> {
  // Baca tanpa kunci untuk tahu pesanannya, lalu kunci pesanan dulu baru pembayarannya (urutan N59).
  const awal = await trx.selectFrom("pembayaran").select("pesanan_id").where("id", "=", id).executeTakeFirst();
  if (awal === undefined) throw pembayaranTidakDitemukan();
  const { rows: pesanan } = await sql<PesananKunci>`
    SELECT id, sumber, status, total_rp, dp_syarat_rp, perlu_dikerjakan FROM pesanan WHERE id = ${awal.pesanan_id} FOR UPDATE`.execute(trx);
  const { rows: bayar } = await sql<BarisKunci>`
    SELECT b.id, b.pesanan_id, b.jenis, b.metode, b.nominal_rp, b.status, b.dicatat_oleh, b.versi,
      (SELECT r.kode FROM peran_pengguna pp JOIN peran r ON r.id = pp.peran_id WHERE pp.pengguna_id = b.dicatat_oleh LIMIT 1) AS pencatat_peran,
      EXISTS (SELECT 1 FROM pembayaran k WHERE k.merujuk_id = b.id AND k.jenis = 'DIBALIK') AS dibalik
    FROM pembayaran b WHERE b.id = ${id} FOR UPDATE OF b`.execute(trx);
  const b = bayar.at(0);
  const p = pesanan.at(0);
  if (b === undefined || p === undefined || b.jenis !== "PEMBAYARAN") throw pembayaranTidakDitemukan();
  // Pembayaran kasir yang di-void sebelum diverifikasi tidak pernah diakui dan tidak tampil (sama dengan baca.ts).
  if (b.dibalik && b.status !== "TERVERIFIKASI") throw pembayaranTidakDitemukan();
  return { b, p };
}

function periksaBolehPutuskan(b: BarisKunci, pelaku: PelakuBayar, versiData: number): void {
  if (b.status !== "MENUNGGU_VERIFIKASI") throw buatGalat("PEMBAYARAN_SUDAH_DIPUTUSKAN");
  if (b.versi !== versiData) throw buatGalat("PEMBAYARAN_SUDAH_DIUBAH");
  if (b.dicatat_oleh === pelaku.id) throw buatGalat("PENCATAT_TIDAK_BOLEH_VERIFIKASI");
  if (b.pencatat_peran === "MANAGER" && pelaku.peran !== "OWNER") throw buatGalat("VERIFIKASI_PERLU_OWNER");
  if (b.metode === "TUNAI") throw buatGalat("VALIDASI_GAGAL", PESAN_TUNAI_LEWAT_TUTUP_KASIR);
}

/** Dana pesanan yang berlaku: terverifikasi, dan tunai kasir yang menunggu tutup kasir (dihitung diterima, N60). */
async function bacaDanaPesanan(trx: Trx, pesananId: string): Promise<{ terverifikasiRp: number; tunaiMenungguRp: number }> {
  const { rows } = await sql<{ terverifikasi_rp: string; tunai_menunggu_rp: string }>`
    SELECT
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.status = 'TERVERIFIKASI'), 0) AS terverifikasi_rp,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.status = 'MENUNGGU_VERIFIKASI' AND b.metode = 'TUNAI' AND b.sesi_kasir_id IS NOT NULL), 0)
        AS tunai_menunggu_rp
    FROM pembayaran b
    WHERE b.pesanan_id = ${pesananId} AND b.jenis = 'PEMBAYARAN'
      AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')`.execute(trx);
  return { terverifikasiRp: Number(rows[0]?.terverifikasi_rp ?? 0), tunaiMenungguRp: Number(rows[0]?.tunai_menunggu_rp ?? 0) };
}

/** Majukan pesanan yang menunggu uang setelah pembayarannya terverifikasi. Mengembalikan status sesudahnya. */
async function majukanPesanan(trx: Trx, p: PesananKunci, pelakuId: string, sekarang: Date): Promise<StatusPesanan> {
  const dana = await bacaDanaPesanan(trx, p.id);
  const totalRp = Number(p.total_rp);
  if (p.sumber === "KASIR") {
    if (p.status !== "MENUNGGU_PELUNASAN" || dana.terverifikasiRp < totalRp) return p.status;
    const ke = statusSetelahMutasiTerverifikasi(p.perlu_dikerjakan) as StatusPesanan;
    await trx
      .updateTable("pesanan")
      .set((eb) => ({ status: ke, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
      .where("id", "=", p.id)
      .execute();
    // Riwayat tahap antrean hanya untuk aksi staf produksi; perpindahan ini tercatat di audit verifikasi (N61).
    return ke;
  }
  if (p.sumber !== "PENAWARAN") return p.status;
  let status = p.status;
  if (p.dp_syarat_rp !== null && dana.terverifikasiRp >= Number(p.dp_syarat_rp)) {
    status = await pindahkanPekerjaanOtomatis(trx, { id: p.id, status }, new Map([["MENUNGGU_DP", "PROSES_DESAIN"]]), "DP_TERVERIFIKASI", pelakuId, sekarang);
  }
  if (dana.terverifikasiRp + dana.tunaiMenungguRp >= totalRp) {
    status = await pindahkanPekerjaanOtomatis(
      trx,
      { id: p.id, status },
      new Map([["MENUNGGU_PELUNASAN", "SIAP_DISERAHKAN"]]),
      "PELUNASAN_TERVERIFIKASI",
      pelakuId,
      sekarang,
    );
  }
  return status;
}

/** POST /api/v1/pembayaran/{id}/verifikasi: verifikasi dari mutasi rekening atau tolak beralasan. */
export async function verifikasiPembayaran(
  db: Db,
  pelaku: PelakuBayar,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ pembayaran: DetailPembayaran }> {
  const isi = validasi(skemaPermintaanVerifikasi, isiMentah);
  if (!POLA_UUID.test(id)) throw pembayaranTidakDitemukan();
  if (isi.sumber === "TUTUP_KASIR") throw buatGalat("VALIDASI_GAGAL", PESAN_TUNAI_LEWAT_TUTUP_KASIR);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `verifikasiPembayaran ${id}`, isi }, async () => {
      const hak = await bacaHakBayar(trx, pelaku.peran);
      if (!hak.setujui) throw buatGalat("AKSES_DITOLAK", "Verifikasi pembayaran hanya untuk Owner atau Manager.");
      const { b, p } = await kunciPembayaran(trx, id);
      periksaBolehPutuskan(b, pelaku, isi.versiData);
      const terverifikasi = isi.hasil === "TERVERIFIKASI";
      await trx
        .updateTable("pembayaran")
        .set((eb) => ({
          status: isi.hasil,
          diverifikasi_oleh: pelaku.id,
          diverifikasi_pada: sekarang,
          sumber_verifikasi: terverifikasi ? isi.sumber : null,
          alasan_tolak: terverifikasi ? null : isi.alasan,
          diubah_pada: sekarang,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", b.id)
        .execute();
      let statusPesanan = p.status;
      if (terverifikasi) {
        await samakanSesudahVerifikasi(trx, [b.id], pelaku.id, sekarang);
        statusPesanan = await majukanPesanan(trx, p, pelaku.id, sekarang);
      } else {
        await alokasikanPesanan(trx, p.id, pelaku.id, sekarang);
      }
      const kuitansi = await trx.selectFrom("pembayaran").select("nomor_kuitansi").where("id", "=", b.id).executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: terverifikasi ? "PEMBAYARAN_DIVERIFIKASI" : "PEMBAYARAN_DITOLAK",
        jenisObjek: "PEMBAYARAN",
        objekId: b.id,
        dataSebelum: { status: b.status, versi: b.versi, statusPesanan: p.status },
        dataSesudah: { status: isi.hasil, sumber: isi.sumber, nomorKuitansi: kuitansi.nomor_kuitansi, statusPesanan },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return bacaDetailPembayaran(trx, pelaku, b.id);
    }),
  );
}
