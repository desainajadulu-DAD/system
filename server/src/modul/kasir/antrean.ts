import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  AKSI_PER_TAHAP,
  nomorAmbilDari,
  skemaKueriAntrean,
  skemaPermintaanTahapAntrean,
  skemaPesananAntrean,
  type AksiAntrean,
  type PesananAntrean,
  type TahapAntrean,
} from "@/kontrak/kasir/kontrak";
import { punyaHak, type Peran } from "@/modul/akses/izin";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Antrean pesanan kasir (TASK-116; F-070; `docs/workflow-tim.md` 4.1; keputusan Owner N42, 14 Desember 2026),
 * memenuhi kontrak `kasir.antreanKasir` dan `kasir.ubahTahapAntreanKasir`.
 *
 * - Tahap antrean diturunkan dari status pesanan PRD 5.2, bukan kolom baru: `MENUNGGU_PELUNASAN` → menunggu verifikasi,
 *   `PRODUKSI` → antre (belum ada `dikerjakan_pada`) atau dikerjakan, `QC` → diperiksa, `PERBAIKAN`,
 *   `SIAP_DISERAHKAN` → siap diambil, `SELESAI` → diserahkan.
 * - Semua staf toko yang berhak membuka antrean boleh menandai tahap mana pun, termasuk orang yang sama mengerjakan
 *   dan memeriksa (N42b). Pemisahan tugas tetap berlaku untuk uang, bukan untuk tahap kerja.
 * - Pesanan QRIS atau transfer tidak punya aksi sebelum mutasinya terverifikasi (N39, N42c).
 * - Setiap perpindahan memakai penguncian optimis (`versi`) dan kunci idempotensi, tercatat di
 *   `riwayat_tahap_pesanan` (append-only) dan jejak audit.
 * - Hak membuka antrean diperiksa pemanggil (route `endpoint()`). Nomor WhatsApp pelanggan hanya untuk peran yang
 *   berhak melihat data pelanggan (PLG LIHAT).
 */

export interface PelakuAntrean {
  id: string;
  peran: string;
}

export interface OpsiAntrean {
  sekarang?: Date;
  perangkat?: string | null;
}

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

/**
 * Peran yang boleh membuka dan memajukan antrean (N42b: "semua staf toko"; Kepala Produksi ditambahkan Owner
 * 14 Desember 2026). Periklanan tidak mengurus pesanan, jadi tidak diberi akses (prinsip akses seminimal mungkin).
 */
export const PERAN_ANTREAN: readonly Peran[] = ["OWNER", "MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"];

/** Status pesanan kasir yang masih tampil di antrean (belum diserahkan dan tidak dibatalkan). */
export const STATUS_ANTREAN = ["MENUNGGU_PELUNASAN", "PRODUKSI", "QC", "PERBAIKAN", "SIAP_DISERAHKAN"] as const;

/** Urutan tampil: yang paling dekat ke pelanggan dulu. */
const URUTAN_TAHAP: readonly TahapAntrean[] = [
  "SIAP_DIAMBIL",
  "PERBAIKAN",
  "DIPERIKSA",
  "DIKERJAKAN",
  "ANTRE",
  "MENUNGGU_VERIFIKASI",
  "DISERAHKAN",
];

/** Status pesanan sesudah aksi. `MULAI` tetap `PRODUKSI` tetapi mengisi pengerja. */
export const STATUS_SESUDAH: Readonly<Record<AksiAntrean, string>> = {
  MULAI: "PRODUKSI",
  SELESAI_DIKERJAKAN: "QC",
  LULUS_PERIKSA: "SIAP_DISERAHKAN",
  PERLU_PERBAIKAN: "PERBAIKAN",
  SELESAI_DIPERBAIKI: "QC",
  SERAHKAN: "SELESAI",
};

/** Tahap antrean dari status pesanan; `null` bila status itu tidak termasuk antrean (misalnya dibatalkan). */
export function tahapDariStatus(status: string, sudahDikerjakan: boolean): TahapAntrean | null {
  switch (status) {
    case "MENUNGGU_PELUNASAN":
      return "MENUNGGU_VERIFIKASI";
    case "PRODUKSI":
      return sudahDikerjakan ? "DIKERJAKAN" : "ANTRE";
    case "QC":
      return "DIPERIKSA";
    case "PERBAIKAN":
      return "PERBAIKAN";
    case "SIAP_DISERAHKAN":
      return "SIAP_DIAMBIL";
    case "SELESAI":
      return "DISERAHKAN";
    default:
      return null;
  }
}

/**
 * Status pesanan kasir setelah mutasi QRIS atau transfernya terverifikasi (dipanggil TASK-037): yang perlu dikerjakan
 * baru masuk antre, sisanya langsung siap diambil.
 */
export function statusSetelahMutasiTerverifikasi(perluDikerjakan: boolean): string {
  return perluDikerjakan ? "PRODUKSI" : "SIAP_DISERAHKAN";
}

/** Teks cari untuk `ILIKE`: tanda `%`, `_`, dan `\` dicari apa adanya. */
function polaMengandung(kata: string): string {
  return `%${kata.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

interface BarisPesanan {
  id: string;
  nomor: string;
  versi: number;
  status: string;
  perlu_dikerjakan: boolean;
  dikerjakan_pada: Date | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  whatsapp_pelanggan: string | null;
  dibuat_pada: Date;
  metode: string;
}

function kueriPesanan(db: Db) {
  return db
    .selectFrom("pesanan as p")
    .innerJoin("pembayaran as b", (j) => j.onRef("b.pesanan_id", "=", "p.id").on("b.jenis", "=", "PEMBAYARAN"))
    .select([
      "p.id",
      "p.nomor",
      "p.versi",
      "p.status",
      "p.perlu_dikerjakan",
      "p.dikerjakan_pada",
      "p.pelanggan_id",
      "p.nama_pelanggan",
      "p.whatsapp_pelanggan",
      "p.dibuat_pada",
      "b.metode",
    ])
    .where("p.sumber", "=", "KASIR");
}

/** Melengkapi baris pesanan dengan item dan riwayat, lalu membentuknya sesuai kontrak. */
async function rakit(db: Db, daftar: BarisPesanan[], bolehLihatWhatsApp: boolean): Promise<PesananAntrean[]> {
  if (daftar.length === 0) return [];
  const id = daftar.map((p) => p.id);
  const item = await db
    .selectFrom("item_pesanan")
    .select(["pesanan_id", "nama_produk", "nama_varian", "jumlah", "satuan", "catatan"])
    .where("pesanan_id", "in", id)
    .orderBy("pesanan_id")
    .orderBy("urutan")
    .execute();
  const riwayat = await db
    .selectFrom("riwayat_tahap_pesanan as r")
    .innerJoin("pengguna as u", "u.id", "r.oleh")
    .select(["r.pesanan_id", "r.aksi", "r.alasan", "r.oleh", "r.pada", "u.nama"])
    .where("r.pesanan_id", "in", id)
    .orderBy("r.pada")
    .orderBy("r.id")
    .execute();

  return daftar.flatMap((p) => {
    const tahap = tahapDariStatus(p.status, p.dikerjakan_pada !== null);
    if (tahap === null) return [];
    const milik = riwayat.filter((r) => r.pesanan_id === p.id);
    const perbaikanTerakhir = milik.filter((r) => r.aksi === "PERLU_PERBAIKAN").at(-1);
    return [
      skemaPesananAntrean.parse({
        id: p.id,
        nomor: p.nomor,
        nomorAmbil: nomorAmbilDari(p.nomor),
        versi: p.versi,
        tahap,
        perluDikerjakan: p.perlu_dikerjakan,
        metode: p.metode,
        pelanggan:
          p.pelanggan_id === null || p.nama_pelanggan === null
            ? null
            : { nama: p.nama_pelanggan, whatsapp: bolehLihatWhatsApp ? p.whatsapp_pelanggan : null },
        dibuatPada: waktuWib(p.dibuat_pada),
        baris: item
          .filter((i) => i.pesanan_id === p.id)
          .map((i) => ({ nama: i.nama_produk, varian: i.nama_varian, jumlah: i.jumlah, satuan: i.satuan, catatan: i.catatan })),
        alasanPerbaikan: tahap === "PERBAIKAN" ? (perbaikanTerakhir?.alasan ?? null) : null,
        riwayat: milik.map((r) => ({ aksi: r.aksi, oleh: { id: r.oleh, nama: r.nama }, pada: waktuWib(r.pada), alasan: r.alasan })),
        aksi: AKSI_PER_TAHAP[tahap],
      }),
    ];
  });
}

function urutkan(daftar: PesananAntrean[]): PesananAntrean[] {
  return [...daftar].sort(
    (a, b) => URUTAN_TAHAP.indexOf(a.tahap) - URUTAN_TAHAP.indexOf(b.tahap) ||
      a.dibuatPada.localeCompare(b.dibuatPada) ||
      // Waktu dibuat beresolusi detik; nomor pesanan berurutan memecah seri.
      a.nomor.localeCompare(b.nomor),
  );
}

/**
 * GET /api/v1/kasir/antrean. `cari` angka saja: nomor ambil persis; selain itu nomor pesanan atau nama pelanggan
 * mengandung kata itu.
 */
export async function daftarAntrean(
  db: Kysely<Basisdata>,
  pelaku: PelakuAntrean,
  kueriMentah: unknown,
): Promise<{ pesanan: PesananAntrean[] }> {
  const kueri = validasi(skemaKueriAntrean, kueriMentah);
  let q = kueriPesanan(db).where("p.status", "in", STATUS_ANTREAN);
  if (kueri.cari !== undefined) {
    const kata = kueri.cari;
    if (/^\d{1,9}$/.test(kata)) {
      // Angka saja = nomor ambil persis (bagian angka nomor pesanan tanpa nol di depan). Pencocokan "mengandung"
      // tidak dipakai di sini karena angka tahun di nomor pesanan akan membuat semua pesanan ikut cocok.
      q = q.where(sql<string>`ltrim(split_part(p.nomor, '-', 3), '0')`, "=", kata.replace(/^0+/, ""));
    } else {
      const pola = polaMengandung(kata);
      q = q.where((eb) => eb.or([eb("p.nomor", "ilike", pola), eb("p.nama_pelanggan", "ilike", pola)]));
    }
  }
  const baris = await q.execute();
  const bolehLihatWhatsApp = await punyaHak(db, pelaku.peran, "PLG", "LIHAT");
  return { pesanan: urutkan(await rakit(db, baris, bolehLihatWhatsApp)) };
}

/** POST /api/v1/kasir/antrean/{nomor}/tahap. */
export async function ubahTahapAntrean(
  db: Kysely<Basisdata>,
  pelaku: PelakuAntrean,
  nomor: string,
  isiMentah: unknown,
  opsi: OpsiAntrean = {},
): Promise<{ pesanan: PesananAntrean }> {
  const isi = validasi(skemaPermintaanTahapAntrean, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const tidakAda = () => buatGalat("TIDAK_DITEMUKAN", `Pesanan ${nomor} tidak ada di antrean kasir.`);
  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ubahTahapAntrean ${nomor}`, isi }, async () => {
      const p = await trx
        .selectFrom("pesanan")
        .select(["id", "versi", "status", "dikerjakan_pada"])
        .where("nomor", "=", nomor)
        .where("sumber", "=", "KASIR")
        .forUpdate()
        .executeTakeFirst();
      if (p === undefined) throw tidakAda();
      const tahap = tahapDariStatus(p.status, p.dikerjakan_pada !== null);
      if (tahap === null) throw tidakAda();
      if (p.versi !== isi.versi) throw buatGalat("PESANAN_SUDAH_BERUBAH");
      if (!AKSI_PER_TAHAP[tahap].includes(isi.aksi)) {
        throw buatGalat(
          "VALIDASI_GAGAL",
          tahap === "MENUNGGU_VERIFIKASI"
            ? "Pembayaran QRIS atau transfer belum terverifikasi. Pesanan belum boleh dikerjakan atau diserahkan."
            : "Tahap ini tidak bisa dipilih untuk pesanan tersebut. Muat ulang antrean.",
        );
      }

      const ke = STATUS_SESUDAH[isi.aksi];
      await trx
        .updateTable("pesanan")
        .set((eb) => ({
          status: ke,
          ...(isi.aksi === "MULAI" ? { dikerjakan_oleh: pelaku.id, dikerjakan_pada: sekarang } : {}),
          diubah_pada: sekarang,
          diubah_oleh: pelaku.id,
          versi: eb("versi", "+", 1),
        }))
        .where("id", "=", p.id)
        .execute();
      await trx
        .insertInto("riwayat_tahap_pesanan")
        .values({ pesanan_id: p.id, aksi: isi.aksi, dari_status: p.status, ke_status: ke, alasan: isi.alasan, oleh: pelaku.id, pada: sekarang })
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: isi.aksi === "SERAHKAN" ? "PESANAN_DISERAHKAN" : "TAHAP_PESANAN_DIUBAH",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSebelum: { status: p.status, versi: p.versi },
        dataSesudah: { status: ke, aksi: isi.aksi },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return { id: p.id };
    }),
  );

  const baris = await kueriPesanan(db).where("p.id", "=", id).execute();
  const pesanan = (await rakit(db, baris, await punyaHak(db, pelaku.peran, "PLG", "LIHAT"))).at(0);
  if (pesanan === undefined) throw tidakAda();
  return { pesanan };
}
