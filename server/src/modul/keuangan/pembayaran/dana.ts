import { sql, type Kysely, type Transaction } from "kysely";
import type { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { teksRupiah } from "@/komponen/format-rupiah";
import {
  BATAS_DAFTAR_DANA,
  memakaiDana,
  skemaDana,
  skemaKueriDaftarDana,
  skemaPermintaanCatatDana,
  skemaPermintaanCocokkanDana,
  skemaResponsDaftarDana,
  type Dana,
} from "@/kontrak/dana-belum-teridentifikasi/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { bacaHakBayar, POLA_UUID, type HakBayar, type PelakuBayar } from "./baca";
import { pastikanRekeningTujuan, periksaTanggalLampau, tulisPembayaran, type OpsiPembayaran } from "./catat";
import { bacaRekeningTujuan, PESAN_REKENING_BELUM_DIATUR } from "./rekening";

/**
 * Dana belum teridentifikasi (TASK-036; BYR-08; kasus 6 dan 7 `docs/alur-pembayaran.md`; R16; keputusan N59).
 *
 * - Uang masuk tanpa keterangan dicatat di sini, bukan sebagai pembayaran: tidak ada pembayaran tanpa pesanan.
 * - Cocokkan: satu dana dibagi ke satu atau beberapa pesanan; setiap bagian menjadi pembayaran `MENUNGGU_VERIFIKASI`
 *   yang membawa salinan rekening dan tanggal dana. Total tidak boleh melebihi sisa dana (R16): server memeriksanya
 *   dengan baris dana dikunci, dan pemicu `jaga_pembayaran_dana` memeriksa ulang.
 * - Pembayaran yang ditolak atau dibalik mengembalikan nominalnya ke sisa dana.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;
type DbAtauTrx = Db | Trx;

const danaTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Dana tidak ditemukan.");
const HARI_MS = 86_400_000;

interface BarisDana {
  id: string;
  versi: number;
  metode: "TRANSFER" | "QRIS";
  nominal_rp: string;
  tanggal_dana: string;
  rekening_tujuan_kode: string;
  rekening_tujuan_label: string;
  nama_pengirim: string | null;
  catatan: string | null;
  dicatat_oleh: string;
  pencatat_nama: string;
  dicatat_pada: Date;
}

interface BarisPembayaranDana {
  dana_id: string;
  id: string;
  pesanan_id: string;
  pesanan_nomor: string;
  nominal_rp: string;
  status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "DITOLAK";
  dibalik: boolean;
  dicatat_oleh: string;
  pencatat_nama: string;
  dicatat_pada: Date;
}

async function bacaBarisDana(db: DbAtauTrx, id: readonly string[] | null): Promise<BarisDana[]> {
  const { rows } = await sql<BarisDana>`
    SELECT d.id, d.versi, d.metode, d.nominal_rp, to_char(d.tanggal_dana, 'YYYY-MM-DD') AS tanggal_dana, d.rekening_tujuan_kode,
      d.rekening_tujuan_label, d.nama_pengirim, d.catatan, d.dicatat_oleh, g.nama AS pencatat_nama, d.dicatat_pada
    FROM dana_belum_teridentifikasi d JOIN pengguna g ON g.id = d.dicatat_oleh
    ${id === null ? sql`` : sql`WHERE d.id = ANY(${[...id]}::uuid[])`}
    ORDER BY d.tanggal_dana, d.dicatat_pada, d.id`.execute(db);
  return rows;
}

async function bacaPembayaranDana(db: DbAtauTrx, danaId: readonly string[]): Promise<BarisPembayaranDana[]> {
  if (danaId.length === 0) return [];
  const { rows } = await sql<BarisPembayaranDana>`
    SELECT b.dana_id, b.id, b.pesanan_id, p.nomor AS pesanan_nomor, b.nominal_rp, b.status,
      EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK') AS dibalik,
      b.dicatat_oleh, g.nama AS pencatat_nama, b.dicatat_pada
    FROM pembayaran b JOIN pesanan p ON p.id = b.pesanan_id JOIN pengguna g ON g.id = b.dicatat_oleh
    WHERE b.dana_id = ANY(${[...danaId]}::uuid[])
    ORDER BY b.dicatat_pada, b.id`.execute(db);
  return rows;
}

function susunDana(d: BarisDana, bayar: readonly BarisPembayaranDana[], hak: HakBayar, sekarang: Date): Dana {
  const pembayaran = bayar
    .filter((b) => b.dana_id === d.id)
    .map((b) => ({
      id: b.id,
      pesanan: { id: b.pesanan_id, nomor: b.pesanan_nomor },
      nominalRp: Number(b.nominal_rp),
      status: b.status,
      dibalik: b.dibalik,
      dicatatOleh: { id: b.dicatat_oleh, nama: b.pencatat_nama },
      dicatatPada: waktuWib(b.dicatat_pada),
    }));
  const nominalRp = Number(d.nominal_rp);
  const dicocokkanRp = pembayaran.filter(memakaiDana).reduce((t, p) => t + p.nominalRp, 0);
  const sisaRp = nominalRp - dicocokkanRp;
  const alasan = !hak.kelola ? "Peran Anda tidak boleh mencocokkan dana." : sisaRp <= 0 ? "Seluruh dana sudah dicocokkan." : null;
  const umurHari = Math.max(0, Math.round((Date.parse(tanggalWib(sekarang)) - Date.parse(d.tanggal_dana)) / HARI_MS));
  return skemaDana.parse({
    id: d.id,
    versiData: d.versi,
    metode: d.metode,
    nominalRp,
    tanggalDana: d.tanggal_dana,
    rekeningTujuan: {
      id: d.rekening_tujuan_kode,
      label: d.rekening_tujuan_label,
    },
    namaPengirim: d.nama_pengirim,
    catatan: d.catatan,
    status: dicocokkanRp === 0 ? "BELUM_DICOCOKKAN" : sisaRp === 0 ? "DICOCOKKAN" : "SEBAGIAN_DICOCOKKAN",
    dicocokkanRp,
    sisaRp,
    umurHari,
    pembayaran,
    dicatatOleh: { id: d.dicatat_oleh, nama: d.pencatat_nama },
    dicatatPada: waktuWib(d.dicatat_pada),
    bolehCocokkan: alasan === null,
    alasanTidakBolehCocokkan: alasan,
  });
}

/** GET /api/v1/dana-belum-teridentifikasi/{id}. */
export async function bacaDana(db: DbAtauTrx, pelaku: PelakuBayar, id: string, sekarang = new Date()): Promise<{ dana: Dana }> {
  if (!POLA_UUID.test(id)) throw danaTidakDitemukan();
  const d = (await bacaBarisDana(db, [id])).at(0);
  if (d === undefined) throw danaTidakDitemukan();
  const [bayar, hak] = await Promise.all([bacaPembayaranDana(db, [id]), bacaHakBayar(db, pelaku.peran)]);
  return { dana: susunDana(d, bayar, hak, sekarang) };
}

/** GET /api/v1/dana-belum-teridentifikasi. Tanpa saringan: yang belum atau sebagian dicocokkan, terlama dulu. */
export async function daftarDana(
  db: Db,
  pelaku: PelakuBayar,
  kueriMentah: unknown,
  sekarang = new Date(),
): Promise<z.infer<typeof skemaResponsDaftarDana>> {
  const kueri = validasi(skemaKueriDaftarDana, kueriMentah);
  const saringan = kueri.status ?? "TERBUKA";
  const [semua, hak, rekening] = await Promise.all([bacaBarisDana(db, null), bacaHakBayar(db, pelaku.peran), bacaRekeningTujuan(db)]);
  const bayar = await bacaPembayaranDana(
    db,
    semua.map((d) => d.id),
  );
  const dana = semua
    .map((d) => susunDana(d, bayar, hak, sekarang))
    .filter((d) => saringan === "SEMUA" || (saringan === "DICOCOKKAN") === (d.status === "DICOCOKKAN"));
  const alasanCatat = !hak.kelola
    ? "Peran Anda tidak boleh mencatat dana masuk."
    : rekening.length === 0
      ? PESAN_REKENING_BELUM_DIATUR
      : null;
  return skemaResponsDaftarDana.parse({
    dana: dana.slice(0, BATAS_DAFTAR_DANA),
    ringkasan: {
      jumlah: dana.length,
      totalSisaRp: dana.reduce((t, d) => t + d.sisaRp, 0),
    },
    bolehCatat: alasanCatat === null,
    alasanTidakBolehCatat: alasanCatat,
    rekeningTujuan: rekening,
  });
}

/** POST /api/v1/dana-belum-teridentifikasi. */
export async function catatDana(db: Db, pelaku: PelakuBayar, isiMentah: unknown, opsi: OpsiPembayaran = {}): Promise<{ dana: Dana }> {
  const isi = validasi(skemaPermintaanCatatDana, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  periksaTanggalLampau(isi.tanggalDana, sekarang, "Tanggal dana");
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      {
        kunci: isi.kunciIdempotensi,
        penggunaId: pelaku.id,
        endpoint: "catatDanaBelumTeridentifikasi",
        isi,
      },
      async () => {
        const rekening = await pastikanRekeningTujuan(trx, isi.metode, isi.rekeningTujuanId);
        const { id } = await trx
          .insertInto("dana_belum_teridentifikasi")
          .values({
            metode: isi.metode,
            nominal_rp: isi.nominalRp,
            tanggal_dana: isi.tanggalDana,
            rekening_tujuan_kode: rekening.kode,
            rekening_tujuan_label: rekening.label,
            nama_pengirim: isi.namaPengirim,
            catatan: isi.catatan,
            dicatat_oleh: pelaku.id,
            dicatat_pada: sekarang,
            dibuat_pada: sekarang,
            diubah_pada: sekarang,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "DANA_BELUM_TERIDENTIFIKASI_DICATAT",
          jenisObjek: "DANA_BELUM_TERIDENTIFIKASI",
          objekId: id,
          dataSebelum: null,
          dataSesudah: {
            metode: isi.metode,
            nominalRp: isi.nominalRp,
            tanggalDana: isi.tanggalDana,
            rekeningTujuan: rekening.label,
          },
          perangkat: opsi.perangkat ?? null,
        });
        return bacaDana(trx, pelaku, id, sekarang);
      },
    ),
  );
}

/** POST /api/v1/dana-belum-teridentifikasi/{id}/cocokkan. */
export async function cocokkanDana(
  db: Db,
  pelaku: PelakuBayar,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembayaran = {},
): Promise<{ dana: Dana }> {
  const isi = validasi(skemaPermintaanCocokkanDana, isiMentah);
  if (!POLA_UUID.test(id)) throw danaTidakDitemukan();
  for (const a of isi.alokasi) if (!POLA_UUID.test(a.pesananId)) throw buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      {
        kunci: isi.kunciIdempotensi,
        penggunaId: pelaku.id,
        endpoint: `cocokkanDana ${id}`,
        isi,
      },
      async () => {
        // Kunci dana dulu: pencocokan bersamaan atas dana yang sama berjalan bergiliran.
        const { rows } = await sql<{
          versi: number;
        }>`SELECT versi FROM dana_belum_teridentifikasi WHERE id = ${id} FOR UPDATE`.execute(trx);
        const kunci = rows.at(0);
        if (kunci === undefined) throw danaTidakDitemukan();
        if (kunci.versi !== isi.versiData) throw buatGalat("DANA_SUDAH_DIUBAH");
        const { dana: sebelum } = await bacaDana(trx, pelaku, id, sekarang);
        const totalRp = isi.alokasi.reduce((t, a) => t + a.nominalRp, 0);
        if (totalRp > sebelum.sisaRp) {
          throw buatGalat(
            "ALOKASI_MELEBIHI_DANA",
            `Total pencocokan ${teksRupiah(totalRp)} melebihi sisa dana ${teksRupiah(sebelum.sisaRp)}. Kurangi nominal salah satu pesanan.`,
          );
        }
        const d = (await bacaBarisDana(trx, [id])).at(0);
        if (d === undefined) throw danaTidakDitemukan();
        // Urutan pesanan tetap agar dua pencocokan berbeda yang menyentuh pesanan sama tidak saling mengunci.
        const urut = [...isi.alokasi].sort((a, b) => a.pesananId.localeCompare(b.pesananId));
        const dibuat: string[] = [];
        for (const a of urut) {
          dibuat.push(
            await tulisPembayaran(
              trx,
              pelaku.id,
              {
                pesananId: a.pesananId,
                metode: d.metode,
                nominalRp: a.nominalRp,
                tanggalBayar: d.tanggal_dana,
                rekening: { kode: d.metode, label: d.rekening_tujuan_label },
                namaPengirim: d.nama_pengirim,
                catatan: null,
                jumlahBuktiDirencanakan: 0,
                danaId: id,
              },
              { sekarang, perangkat: opsi.perangkat ?? null },
            ),
          );
        }
        await trx
          .updateTable("dana_belum_teridentifikasi")
          .set({ versi: kunci.versi + 1, diubah_pada: sekarang })
          .where("id", "=", id)
          .execute();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "DANA_BELUM_TERIDENTIFIKASI_DICOCOKKAN",
          jenisObjek: "DANA_BELUM_TERIDENTIFIKASI",
          objekId: id,
          dataSebelum: { sisaRp: sebelum.sisaRp },
          dataSesudah: {
            sisaRp: sebelum.sisaRp - totalRp,
            pembayaran: dibuat,
            alokasi: urut,
          },
          perangkat: opsi.perangkat ?? null,
        });
        return bacaDana(trx, pelaku, id, sekarang);
      },
    ),
  );
}
