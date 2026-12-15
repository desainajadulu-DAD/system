import { sql, type Kysely, type RawBuilder, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { ribuan } from "@/komponen/format-rupiah";
import { labelStatus, type StatusPesanan } from "@/komponen/status-pesanan";
import {
  BATAS_HASIL_CARI_PELUNASAN,
  skemaKueriCariPelunasan,
  skemaPermintaanBayarPelunasan,
  type HasilBayarPelunasan,
  type PesananPelunasan,
  type TagihanPelunasan,
} from "@/kontrak/kasir-pelunasan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { alokasikanPesanan } from "@/modul/keuangan/pembayaran/alokasi";
import { statusGabungan } from "@/modul/pesanan/mesin-status";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { kunciSesi } from "./kasir";

/**
 * Pelunasan pesanan proyek di kasir (TASK-118; F-070, F-036; `docs/alur-pembayaran.md` bagian 5 dan 6; keputusan
 * N39 dan N60), memenuhi kontrak `kasir-pelunasan`.
 *
 * - Hanya pesanan dari penawaran (`sumber = 'PENAWARAN'`); pesanan kasir sudah dibayar saat transaksinya dibuat.
 * - Pembayaran dicatat di sesi kasir milik pelaku yang masih dibuka, berstatus `MENUNGGU_VERIFIKASI`, lalu
 *   dialokasikan ke invoice terbuka (R16). Tunai ikut uang laci dan terverifikasi saat tutup kasir diverifikasi orang
 *   lain; QRIS dan transfer menunggu verifikasi mutasi (TASK-037).
 * - Tunai yang diterima kasir dihitung sudah diterima untuk serah terima (N39): bila tunai melunasi tagihan, pekerjaan
 *   yang `MENUNGGU_PELUNASAN` pindah ke `SIAP_DISERAHKAN` di transaksi yang sama. QRIS dan transfer tidak memindahkan
 *   status sampai mutasinya terverifikasi.
 * - Kelebihan bayar hanya untuk pelanggan terdaftar; menjadi saldo pelanggan setelah terverifikasi (kasus 4).
 * - Urutan kunci: sesi kasir, pesanan, pembayaran, invoice (sama dengan alokasi TASK-036).
 * - Hak (KSR KELOLA) diperiksa pemanggil; kepemilikan sesi diperiksa di sini.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface PelakuPelunasan {
  id: string;
}

export interface OpsiPelunasan {
  sekarang?: Date;
  perangkat?: string | null;
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATAS_RIWAYAT_BAYAR = 20;
const STATUS_TIDAK_DICARI = ["DIBATALKAN", "SELESAI"];
const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;
const angka = (nilai: string | number | null): number => Number(nilai ?? 0);

const tidakDitemukan = () => buatGalat("TIDAK_DITEMUKAN", "Pesanan proyek tidak ditemukan.");

/** Pembayaran yang dihitung: bukan pembalik, tidak ditolak, dan belum dibalik. */
const SYARAT_BAYAR_BERLAKU = sql`b.jenis = 'PEMBAYARAN' AND b.status <> 'DITOLAK'
  AND NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK')`;

interface BarisPesanan {
  id: string;
  nomor: string;
  status: StatusPesanan;
  total_rp: string;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  penawaran_id: string | null;
  terverifikasi_rp: string;
  menunggu_rp: string;
  tunai_menunggu_rp: string;
}

function kueriPesanan(syarat: RawBuilder<unknown>, batas: number) {
  return sql<BarisPesanan>`
    SELECT p.id, p.nomor, p.status, p.total_rp, p.pelanggan_id, p.nama_pelanggan, p.penawaran_id,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.status = 'TERVERIFIKASI'), 0) AS terverifikasi_rp,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.status = 'MENUNGGU_VERIFIKASI'), 0) AS menunggu_rp,
      COALESCE(sum(b.nominal_rp) FILTER (WHERE b.status = 'MENUNGGU_VERIFIKASI' AND b.metode = 'TUNAI'), 0) AS tunai_menunggu_rp
    FROM pesanan p
    LEFT JOIN pembayaran b ON b.pesanan_id = p.id AND ${SYARAT_BAYAR_BERLAKU}
    WHERE p.sumber = 'PENAWARAN' AND ${syarat}
    GROUP BY p.id
    ORDER BY p.dibuat_pada DESC, p.nomor DESC
    LIMIT ${batas}`;
}

/** Angka ringkasan satu pesanan (kontrak `skemaRingkasanPelunasan`) dan sisa untuk serah terima. */
function hitungRingkasan(p: BarisPesanan) {
  const totalRp = angka(p.total_rp);
  const terverifikasiRp = angka(p.terverifikasi_rp);
  const menungguRp = angka(p.menunggu_rp);
  const tunaiMenungguRp = angka(p.tunai_menunggu_rp);
  return {
    totalRp,
    terverifikasiRp,
    menungguRp,
    sisaRp: Math.max(0, totalRp - terverifikasiRp - menungguRp),
    kelebihanRp: Math.max(0, terverifikasiRp + menungguRp - totalRp),
    /** Tunai di tangan kasir dihitung diterima (N39); QRIS dan transfer belum. */
    sisaSerahRp: Math.max(0, totalRp - terverifikasiRp - tunaiMenungguRp),
    nonTunaiMenungguRp: menungguRp - tunaiMenungguRp,
  };
}

function ringkasPesanan(p: BarisPesanan): PesananPelunasan {
  const r = hitungRingkasan(p);
  return { id: p.id, nomor: p.nomor, pelanggan: p.nama_pelanggan, status: p.status, totalRp: r.totalRp, sisaRp: r.sisaRp };
}

/** Pola ILIKE dengan karakter khusus diloloskan agar ketikan kasir dibaca apa adanya. */
function polaCari(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** GET /api/v1/kasir/pelunasan?q= */
export async function cariPelunasan(db: Db, kueriMentah: unknown): Promise<{ pesanan: PesananPelunasan[] }> {
  const { q } = validasi(skemaKueriCariPelunasan, kueriMentah);
  const pola = polaCari(q);
  const { rows } = await kueriPesanan(
    sql`p.status NOT IN (${sql.join(STATUS_TIDAK_DICARI)}) AND (p.nomor ILIKE ${pola} OR p.nama_pelanggan ILIKE ${pola})`,
    BATAS_HASIL_CARI_PELUNASAN,
  ).execute(db);
  return { pesanan: rows.map(ringkasPesanan) };
}

async function bacaBarisPesanan(db: Db, pesananId: string): Promise<BarisPesanan> {
  if (!POLA_UUID.test(pesananId)) throw tidakDitemukan();
  const { rows } = await kueriPesanan(sql`p.id = ${pesananId}`, 1).execute(db);
  const p = rows.at(0);
  if (p === undefined) throw tidakDitemukan();
  return p;
}

async function bacaInvoiceTerbuka(db: Db, penawaranId: string | null): Promise<TagihanPelunasan["invoice"]> {
  if (penawaranId === null) return [];
  const { rows } = await sql<{
    id: string;
    nomor: string | null;
    jenis: "DP" | "TERMIN" | "PELUNASAN";
    termin_urutan: number;
    nominal_rp: string;
    terbayar_rp: string;
  }>`
    SELECT i.id, i.nomor, i.jenis, i.termin_urutan, i.nominal_rp, COALESCE((
      SELECT sum(a.nominal_rp) FROM alokasi_pembayaran a JOIN pembayaran b ON b.id = a.pembayaran_id
      WHERE a.invoice_id = i.id AND ${SYARAT_BAYAR_BERLAKU}
    ), 0) AS terbayar_rp
    FROM invoice i
    WHERE i.penawaran_id = ${penawaranId} AND i.status IN ('TERBIT', 'SEBAGIAN_DIBAYAR')
    ORDER BY i.termin_urutan, i.id`.execute(db);
  return rows
    .map((i) => {
      const nominalRp = angka(i.nominal_rp);
      const terbayarRp = Math.min(nominalRp, angka(i.terbayar_rp));
      return {
        id: i.id,
        nomor: i.nomor ?? "Invoice tanpa nomor",
        jenis: i.jenis,
        urutan: i.termin_urutan,
        nominalRp,
        terbayarRp,
        sisaRp: nominalRp - terbayarRp,
      };
    })
    .filter((i) => i.sisaRp > 0);
}

async function bacaRiwayatBayar(db: Db, pesananId: string): Promise<TagihanPelunasan["pembayaran"]> {
  const { rows } = await sql<{
    id: string;
    metode: "TUNAI" | "QRIS" | "TRANSFER";
    nominal_rp: string;
    status: "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI";
    sesi_kasir_id: string | null;
    dicatat_pada: Date;
  }>`
    SELECT b.id, b.metode, b.nominal_rp, b.status, b.sesi_kasir_id, b.dicatat_pada
    FROM pembayaran b
    WHERE b.pesanan_id = ${pesananId} AND ${SYARAT_BAYAR_BERLAKU}
    ORDER BY b.dicatat_pada DESC, b.id DESC
    LIMIT ${BATAS_RIWAYAT_BAYAR}`.execute(db);
  return rows.map((b) => ({
    id: b.id,
    metode: b.metode,
    nominalRp: angka(b.nominal_rp),
    status: b.status,
    diKasir: b.sesi_kasir_id !== null,
    dicatatPada: waktuWib(b.dicatat_pada),
  }));
}

function alasanTidakBolehBayar(p: BarisPesanan, r: ReturnType<typeof hitungRingkasan>, invoice: TagihanPelunasan["invoice"]): string | null {
  if (p.status === "DIBATALKAN") return `Pesanan ${p.nomor} sudah dibatalkan, jadi tidak bisa menerima pembayaran.`;
  if (r.sisaRp === 0) {
    return r.terverifikasiRp >= r.totalRp ? "Tagihan pesanan ini sudah lunas." : "Semua sisa tagihan sudah tercatat dan menunggu verifikasi.";
  }
  if (invoice.length === 0) return "Belum ada invoice terbit yang belum dibayar. Minta Admin menerbitkan invoice dulu.";
  return null;
}

function alasanSerahTerima(p: BarisPesanan, r: ReturnType<typeof hitungRingkasan>): string {
  if (r.sisaRp > 0) return `Serah terima terkunci sampai tagihan lunas. Sisa ${rupiah(r.sisaRp)}.`;
  if (r.sisaSerahRp > 0) return `Menunggu verifikasi mutasi QRIS atau transfer ${rupiah(r.nonTunaiMenungguRp)}.`;
  if (p.status !== "SIAP_DISERAHKAN") return `Pesanan belum siap diserahkan (status ${labelStatus(p.status)}).`;
  // Serah terima dan instalasi dicatat modulnya sendiri (TASK-054); sampai ada, tombol tetap terkunci.
  return "Pencatatan serah terima belum tersedia di aplikasi.";
}

async function rakitTagihan(db: Db, p: BarisPesanan): Promise<TagihanPelunasan> {
  const r = hitungRingkasan(p);
  const invoice = await bacaInvoiceTerbuka(db, p.penawaran_id);
  const alasanBayar = alasanTidakBolehBayar(p, r, invoice);
  return {
    pesanan: ringkasPesanan(p),
    invoice,
    ringkasan: { totalRp: r.totalRp, terverifikasiRp: r.terverifikasiRp, menungguRp: r.menungguRp, sisaRp: r.sisaRp, kelebihanRp: r.kelebihanRp },
    pembayaran: await bacaRiwayatBayar(db, p.id),
    bolehKelebihan: p.pelanggan_id !== null,
    bolehBayar: alasanBayar === null,
    alasanTidakBolehBayar: alasanBayar,
    serahTerima: { boleh: false, alasan: alasanSerahTerima(p, r) },
  };
}

/** GET /api/v1/kasir/pelunasan/{id} */
export async function bacaTagihanPelunasan(db: Db, pesananId: string): Promise<{ tagihan: TagihanPelunasan }> {
  return { tagihan: await rakitTagihan(db, await bacaBarisPesanan(db, pesananId)) };
}

/**
 * Pindahkan pekerjaan `MENUNGGU_PELUNASAN` ke `SIAP_DISERAHKAN` setelah tunai di kasir melunasi tagihan (N39, N60).
 * Mengembalikan status pesanan sesudahnya.
 */
async function siapkanSerahTerima(trx: Trx, p: { id: string; status: StatusPesanan }, pelakuId: string, sekarang: Date): Promise<StatusPesanan> {
  const semua = await trx.selectFrom("pekerjaan").select(["id", "status"]).where("pesanan_id", "=", p.id).orderBy("jalur").forUpdate().execute();
  const dipindah = semua.filter((k) => k.status === "MENUNGGU_PELUNASAN");
  if (dipindah.length === 0) return p.status;
  await trx
    .updateTable("pekerjaan")
    .set((eb) => ({ status: "SIAP_DISERAHKAN", diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
    .where(
      "id",
      "in",
      dipindah.map((k) => k.id),
    )
    .execute();
  await trx
    .insertInto("riwayat_status_pesanan")
    .values(
      dipindah.map((k) => ({
        pesanan_id: p.id,
        pekerjaan_id: k.id,
        dari_status: "MENUNGGU_PELUNASAN",
        ke_status: "SIAP_DISERAHKAN",
        tindakan: "LUNAS_DI_KASIR",
        oleh: pelakuId,
        pada: sekarang,
      })),
    )
    .execute();
  const statusBaru = statusGabungan(semua.map((k) => (k.status === "MENUNGGU_PELUNASAN" ? "SIAP_DISERAHKAN" : (k.status as StatusPesanan))));
  if (statusBaru !== p.status) {
    await trx
      .updateTable("pesanan")
      .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: pelakuId, versi: eb("versi", "+", 1) }))
      .where("id", "=", p.id)
      .execute();
    if (semua.length > 1) {
      await trx
        .insertInto("riwayat_status_pesanan")
        .values({ pesanan_id: p.id, dari_status: p.status, ke_status: statusBaru, tindakan: "LUNAS_DI_KASIR", oleh: pelakuId, pada: sekarang })
        .execute();
    }
  }
  return statusBaru;
}

/** POST /api/v1/kasir/pelunasan/{id}/bayar */
export async function bayarPelunasan(
  db: Kysely<Basisdata>,
  pelaku: PelakuPelunasan,
  pesananId: string,
  isiMentah: unknown,
  opsi: OpsiPelunasan = {},
): Promise<{ tagihan: TagihanPelunasan; pembayaran: HasilBayarPelunasan }> {
  const isi = validasi(skemaPermintaanBayarPelunasan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `bayarPelunasan ${pesananId}`, isi }, async () => {
      const sesi = await kunciSesi(trx, isi.sesiId);
      if (sesi === null) throw buatGalat("KASIR_BELUM_DIBUKA");
      if (sesi.kasir_id !== pelaku.id) throw buatGalat("AKSES_DITOLAK", "Sesi kasir ini dibuka orang lain. Buka kasir dengan akun Anda sendiri.");
      if (sesi.status !== "DIBUKA") throw buatGalat("SESI_KASIR_SUDAH_DITUTUP");
      if (!POLA_UUID.test(pesananId)) throw tidakDitemukan();

      const terkunci = await trx.selectFrom("pesanan").select("id").where("id", "=", pesananId).where("sumber", "=", "PENAWARAN").forUpdate().executeTakeFirst();
      if (terkunci === undefined) throw tidakDitemukan();
      const p = await bacaBarisPesanan(trx, pesananId);
      const r = hitungRingkasan(p);
      const alasan = alasanTidakBolehBayar(p, r, await bacaInvoiceTerbuka(trx, p.penawaran_id));
      if (alasan !== null) throw buatGalat("PESANAN_TIDAK_MENERIMA_PEMBAYARAN", alasan);
      const kelebihanRp = Math.max(0, isi.nominalRp - r.sisaRp);
      if (kelebihanRp > 0 && p.pelanggan_id === null) {
        throw buatGalat(
          "VALIDASI_GAGAL",
          `Nominal melebihi sisa tagihan ${rupiah(r.sisaRp)}. Kelebihan bayar hanya bisa dicatat untuk pelanggan terdaftar.`,
        );
      }

      const kembalianRp = isi.diterimaRp === null ? null : isi.diterimaRp - isi.nominalRp;
      const { id } = await trx
        .insertInto("pembayaran")
        .values({
          pesanan_id: p.id,
          sesi_kasir_id: sesi.id,
          metode: isi.metode,
          nominal_rp: isi.nominalRp,
          diterima_rp: isi.diterimaRp,
          kembalian_rp: kembalianRp,
          status: "MENUNGGU_VERIFIKASI",
          dicatat_oleh: pelaku.id,
          dicatat_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
          tanggal_bayar: tanggalWib(sekarang),
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      const jumlahAlokasi = await alokasikanPesanan(trx, p.id, pelaku.id, sekarang);
      const lunasTunai = isi.metode === "TUNAI" && r.sisaSerahRp - isi.nominalRp <= 0;
      const statusPesanan = lunasTunai ? await siapkanSerahTerima(trx, p, pelaku.id, sekarang) : p.status;
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PEMBAYARAN_KASIR_PESANAN",
        jenisObjek: "PEMBAYARAN",
        objekId: id,
        dataSebelum: { status: p.status, sisaRp: r.sisaRp },
        dataSesudah: {
          pesanan: p.nomor,
          sesiId: sesi.id,
          metode: isi.metode,
          nominalRp: isi.nominalRp,
          diterimaRp: isi.diterimaRp,
          kembalianRp,
          kelebihanRp,
          jumlahAlokasi,
          status: statusPesanan,
        },
        perangkat: opsi.perangkat ?? null,
      });
      return {
        tagihan: await rakitTagihan(trx, await bacaBarisPesanan(trx, p.id)),
        pembayaran: {
          id,
          metode: isi.metode,
          nominalRp: isi.nominalRp,
          diterimaRp: isi.diterimaRp,
          kembalianRp,
          status: "MENUNGGU_VERIFIKASI",
          kelebihanRp,
        },
      };
    }),
  );
}
