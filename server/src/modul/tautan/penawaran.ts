import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPermintaanTautanBaru } from "@/kontrak/penawaran/kontrak";
import {
  skemaPermintaanKeputusanPelanggan,
  type PenawaranPelanggan,
  type StatusPenawaranPelanggan,
} from "@/kontrak/tautan-penawaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { catatKejadian } from "@/modul/kejadian/catat";
import { buatInvoiceDpOtomatis } from "@/modul/keuangan/invoice/simpan";
import { bacaPenawaran, POLA_UUID, tidakDitemukan, type Penawaran } from "@/modul/penjualan/penawaran/baca";
import { PembatasLaju } from "@/modul/status-pesanan/status-publik";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { buatTautanPenawaran, hashKode, kodeValid, type TautanAktif } from "./kode";

/**
 * Penawaran lewat tautan pelanggan (TASK-033; F-033; TTS-01, TTS-04, TTS-06; keputusan N51).
 *
 * - Kode salah, rusak, atau dicabut selalu `TIDAK_DITEMUKAN` dengan pesan yang sama, dan setiap kegagalan itu
 *   dihitung per alamat IP. Setelah batasnya, semua permintaan dari IP itu dijawab `TERLALU_BANYAK_PERMINTAAN`
 *   sampai jendela waktunya lewat, termasuk kode yang benar, agar kode tidak bisa ditebak beruntun.
 * - Pelanggan melihat versi terkirim terbaru. Keputusan menyebut nomor versi; bila ada versi lebih baru (termasuk
 *   draf yang sedang disusun staf) keputusan ditolak `PENAWARAN_BERUBAH`.
 * - Keputusan disimpan append-only bersama waktu, IP, dan perangkat, lalu status versi diubah di transaksi yang sama.
 */

type Db = Kysely<Basisdata>;
type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

/** Batas teknis percobaan kode salah per IP (TTS-06), sama dengan pelacakan status pesanan. */
const BATAS_GAGAL = 10;
const JENDELA_MS = 15 * 60_000;
const PESAN_TIDAK_DITEMUKAN = "Tautan penawaran tidak ditemukan atau sudah diganti. Minta tautan baru lewat WhatsApp DAD.";

function pembatasBawaan(): PembatasLaju {
  const wadah = globalThis as unknown as { "dad:pembatas-tautan-penawaran"?: PembatasLaju };
  wadah["dad:pembatas-tautan-penawaran"] ??= new PembatasLaju(BATAS_GAGAL, JENDELA_MS);
  return wadah["dad:pembatas-tautan-penawaran"];
}

export interface KlienPelanggan {
  /** Alamat IP dari proksi balik; teks pengganti bila tidak ada. */
  ip: string;
  perangkat: string | null;
  sekarang?: Date;
  /** Untuk tes; bawaannya satu pembatas per proses server. */
  pembatas?: PembatasLaju;
}

/** IP klien dari header proksi balik (Nginx menimpa `X-Forwarded-For`; `docs/operasional`). */
export function klienDariHeader(h: Headers): Pick<KlienPelanggan, "ip" | "perangkat"> {
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "tanpa-ip";
  return { ip: ip.slice(0, 64), perangkat: h.get("user-agent")?.trim().slice(0, 300) || null };
}

/** Cari penawaran dari kode; kegagalan dicatat ke pembatas laju. */
async function cariTautan(db: DbAtauTrx, kode: string, klien: KlienPelanggan) {
  const pembatas = klien.pembatas ?? pembatasBawaan();
  if (!pembatas.boleh(klien.ip)) throw buatGalat("TERLALU_BANYAK_PERMINTAAN");
  const t = kodeValid(kode)
    ? await db
        .selectFrom("tautan_pelanggan")
        .select(["id", "penawaran_id"])
        .where("kode_hash", "=", hashKode(kode))
        .where("jenis", "=", "PENAWARAN")
        .where("dicabut_pada", "is", null)
        .executeTakeFirst()
    : undefined;
  if (t === undefined || t.penawaran_id === null) {
    pembatas.catatGagal(klien.ip);
    throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  }
  return { tautanId: t.id, penawaranId: t.penawaran_id };
}

interface VersiRingkas {
  id: string;
  nomor_versi: number;
  status: Basisdata["versi_penawaran"]["status"]["__select__"];
  terkirim_pada: Date | null;
}

async function bacaVersi(db: DbAtauTrx, penawaranId: string, kunci: boolean) {
  let q = db
    .selectFrom("versi_penawaran")
    .select(["id", "nomor_versi", "status", "terkirim_pada"])
    .where("penawaran_id", "=", penawaranId)
    .orderBy("nomor_versi", "desc");
  if (kunci) q = q.forUpdate();
  const semua: VersiRingkas[] = await q.execute();
  const terbaru = semua.find((v) => v.status !== "DRAF");
  if (terbaru === undefined) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  const berlaku = await versiBerlakuPesanan(db, penawaranId, terbaru.id);
  const terkirim = berlaku === null ? terbaru : (semua.find((v) => v.id === berlaku) ?? terbaru);
  return { terkirim, adaLebihBaru: semua[0].nomor_versi > terkirim.nomor_versi, punyaPesanan: berlaku !== null };
}

/**
 * Penawaran yang sudah menjadi pesanan (TASK-043b): pelanggan melihat revisi permintaan perubahan yang masih terbuka,
 * atau versi yang dipakai pesanan. Revisi dari permintaan yang sudah dibatalkan tidak tampil dan tidak bisa diputuskan.
 * Mengembalikan id versi yang ditampilkan, atau `null` bila penawaran belum menjadi pesanan.
 */
async function versiBerlakuPesanan(db: DbAtauTrx, penawaranId: string, terbaruId: string): Promise<string | null> {
  const p = await db.selectFrom("pesanan").select(["id", "versi_penawaran_id"]).where("penawaran_id", "=", penawaranId).executeTakeFirst();
  if (p === undefined || p.versi_penawaran_id === null) return null;
  const revisi = await db
    .selectFrom("perubahan_order")
    .select("id")
    .where("pesanan_id", "=", p.id)
    .where("versi_revisi_id", "=", terbaruId)
    .where("diterapkan_pada", "is", null)
    .where("dibatalkan_pada", "is", null)
    .executeTakeFirst();
  return revisi === undefined ? p.versi_penawaran_id : terbaruId;
}

function statusPelanggan(v: VersiRingkas, adaLebihBaru: boolean, statusStaf: Penawaran["status"]): StatusPenawaranPelanggan {
  if (v.status === "DISETUJUI") return "DISETUJUI";
  if (v.status === "DITOLAK") return "DITOLAK";
  if (adaLebihBaru) return "SEDANG_DIPERBARUI";
  if (statusStaf === "KEDALUWARSA") return "KEDALUWARSA";
  return "MENUNGGU_KEPUTUSAN";
}

async function susun(db: DbAtauTrx, v: VersiRingkas, adaLebihBaru: boolean, sekarang: Date) {
  const [{ penawaran: p }, keputusan] = await Promise.all([
    bacaPenawaran(db, v.id, sekarang),
    db
      .selectFrom("keputusan_penawaran")
      .select(["keputusan", "alasan", "dibuat_pada"])
      .where("versi_penawaran_id", "=", v.id)
      .executeTakeFirst(),
  ]);
  if (p.berlakuSampai === null || v.terkirim_pada === null) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  const status = statusPelanggan(v, adaLebihBaru, p.status);
  const hasil: PenawaranPelanggan = {
    nomor: p.nomor,
    versi: p.versi,
    status,
    pelanggan: { nama: p.pelanggan.nama, namaUsaha: p.pelanggan.namaUsaha },
    dikirimPada: waktuWib(v.terkirim_pada),
    berlakuSampai: p.berlakuSampai,
    baris: p.baris.map((b) => ({
      deskripsi: b.deskripsi,
      spesifikasi: b.spesifikasi,
      ukuran: b.ukuran,
      jumlah: b.jumlah,
      satuan: b.satuan,
      hargaSatuanRp: b.hargaSatuanRp,
      subtotalRp: b.subtotalRp,
    })),
    biayaTambahan: p.biayaTambahan,
    subtotalRp: p.subtotalRp,
    diskon: p.diskon === null ? null : { nilaiBp: p.diskon.nilaiBp, nominalRp: p.diskon.nominalRp },
    totalRp: p.totalRp,
    termin: p.termin.map((t) => ({ urutan: t.urutan, nama: t.nama, persenBp: t.persenBp, nominalRp: t.nominalRp, syarat: t.syarat })),
    ketentuan: p.ketentuan,
    catatan: p.catatan,
    keputusan:
      keputusan === undefined || (status !== "DISETUJUI" && status !== "DITOLAK")
        ? null
        : { jenis: keputusan.keputusan, pada: waktuWib(keputusan.dibuat_pada), alasan: keputusan.alasan },
    bolehDiputuskan: status === "MENUNGGU_KEPUTUSAN",
  };
  return { penawaran: hasil, versiId: v.id, staf: p };
}

/** GET /api/v1/tautan/{kode}/penawaran dan halaman `/p/{kode}`. */
export async function bacaPenawaranPelanggan(
  db: Db,
  kode: string,
  klien: KlienPelanggan,
): Promise<{ penawaran: PenawaranPelanggan; versiId: string; staf: Penawaran }> {
  const sekarang = klien.sekarang ?? new Date();
  const { penawaranId } = await cariTautan(db, kode, klien);
  const { terkirim, adaLebihBaru } = await bacaVersi(db, penawaranId, false);
  return susun(db, terkirim, adaLebihBaru, sekarang);
}

/** POST /api/v1/tautan/{kode}/penawaran/keputusan. */
export async function putuskanPenawaranPelanggan(
  db: Db,
  kode: string,
  isiMentah: unknown,
  klien: KlienPelanggan,
): Promise<{ penawaran: PenawaranPelanggan }> {
  const sekarang = klien.sekarang ?? new Date();
  const permintaan = validasi(skemaPermintaanKeputusanPelanggan, isiMentah);
  return denganTransaksi(db, async (trx) => {
    const { tautanId, penawaranId } = await cariTautan(trx, kode, klien);
    const { terkirim: v, adaLebihBaru, punyaPesanan } = await bacaVersi(trx, penawaranId, true);
    if (adaLebihBaru || permintaan.versi !== v.nomor_versi) throw buatGalat("PENAWARAN_BERUBAH");
    if (v.status === "DISETUJUI" || v.status === "DITOLAK") throw buatGalat("PENAWARAN_SUDAH_DIPUTUSKAN");
    const berlaku = await trx
      .selectFrom("versi_penawaran")
      .select(sql<string>`to_char(berlaku_sampai, 'YYYY-MM-DD')`.as("tanggal"))
      .where("id", "=", v.id)
      .executeTakeFirstOrThrow();
    if (v.status !== "TERKIRIM" || berlaku.tanggal < tanggalWib(sekarang)) throw buatGalat("PENAWARAN_KEDALUWARSA");

    await trx
      .insertInto("keputusan_penawaran")
      .values({
        versi_penawaran_id: v.id,
        tautan_id: tautanId,
        keputusan: permintaan.keputusan,
        alasan: permintaan.alasan,
        alamat_ip: klien.ip,
        perangkat: klien.perangkat,
        dibuat_pada: sekarang,
      })
      .execute();
    const statusBaru = permintaan.keputusan === "SETUJU" ? "DISETUJUI" : "DITOLAK";
    await trx
      .updateTable("versi_penawaran")
      .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: null, versi: eb("versi", "+", 1) }))
      .where("id", "=", v.id)
      .execute();
    // TASK-035: invoice DP dari termin pertama, langsung terbit bila rekening resmi sudah diatur (BYR-01, BYR-03).
    // Revisi perubahan order (TASK-043b): invoice selisih dibuat saat perubahan diterapkan, bukan saat pelanggan setuju.
    const invoiceDp = permintaan.keputusan === "SETUJU" && !punyaPesanan ? await buatInvoiceDpOtomatis(trx, penawaranId, sekarang) : null;
    const hasil = await susun(trx, { ...v, status: statusBaru }, false, sekarang);
    const ringkas = {
      nomor: hasil.penawaran.nomor,
      versi: v.nomor_versi,
      keputusan: permintaan.keputusan,
      alasan: permintaan.alasan,
      pelanggan: hasil.penawaran.pelanggan.namaUsaha ?? hasil.penawaran.pelanggan.nama,
      totalRp: hasil.penawaran.totalRp,
      invoiceDp: invoiceDp === null ? null : (invoiceDp.nomor ?? "draf, rekening resmi belum diatur"),
    };
    await catatAudit(trx, {
      pelakuId: null,
      tindakan: permintaan.keputusan === "SETUJU" ? "PENAWARAN_DISETUJUI_PELANGGAN" : "PENAWARAN_DITOLAK_PELANGGAN",
      jenisObjek: "PENAWARAN",
      objekId: v.id,
      dataSebelum: { status: "TERKIRIM" },
      dataSesudah: { ...ringkas, alamatIp: klien.ip },
      alasan: permintaan.alasan,
      perangkat: klien.perangkat,
    });
    await catatKejadian(trx, {
      jenis: "PENAWARAN_DIPUTUSKAN_PELANGGAN",
      peranTujuan: "ADMIN",
      jenisObjek: "penawaran",
      objekId: v.id,
      data: ringkas,
      pelakuId: null,
      waktu: sekarang,
    });
    return { penawaran: hasil.penawaran };
  });
}

/** Tanpa kunci server, tautan baru hanya bisa ditunjukkan di respons yang membuatnya (N51). */
export function sisipkanTautanBaru(hasil: { penawaran: Penawaran }, baru: TautanAktif | null): { penawaran: Penawaran } {
  if (hasil.penawaran.tautan === null && baru !== null && baru.url !== null && hasil.penawaran.status !== "DRAF") {
    hasil.penawaran.tautan = { url: baru.url, dibuatPada: waktuWib(baru.dibuatPada) };
  }
  return hasil;
}

/** POST /api/v1/penawaran/{id}/tautan-baru: cabut tautan aktif lalu buat yang baru. Owner dan Admin (PNW KELOLA). */
export async function tautanBaruPenawaran(
  db: Db,
  pelaku: { id: string },
  id: string,
  isiMentah: unknown,
  opsi: { sekarang?: Date; perangkat?: string | null } = {},
): Promise<{ penawaran: Penawaran }> {
  const permintaan = validasi(skemaPermintaanTautanBaru, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  if (!POLA_UUID.test(id)) throw tidakDitemukan();
  let baru: TautanAktif | null = null;
  await denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      { kunci: permintaan.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `tautanBaruPenawaran ${id}`, isi: permintaan },
      async () => {
        const v = await trx
          .selectFrom("versi_penawaran as v")
          .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
          .select(["v.penawaran_id", "v.status", "p.nomor"])
          .where("v.id", "=", id)
          .forUpdate("p")
          .executeTakeFirst();
        if (v === undefined) throw tidakDitemukan();
        if (v.status === "DRAF") throw buatGalat("VALIDASI_GAGAL", "Kirim penawaran dulu sebelum membuat tautan pelanggan.");
        const lama = await trx
          .updateTable("tautan_pelanggan")
          .set((eb) => ({
            dicabut_pada: sekarang,
            dicabut_oleh: pelaku.id,
            alasan_cabut: permintaan.alasan,
            diubah_pada: sekarang,
            diubah_oleh: pelaku.id,
            versi: eb("versi", "+", 1),
          }))
          .where("penawaran_id", "=", v.penawaran_id)
          .where("dicabut_pada", "is", null)
          .returning("id")
          .executeTakeFirst();
        baru = await buatTautanPenawaran(trx, v.penawaran_id, pelaku.id, sekarang);
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "TAUTAN_PENAWARAN_DIBUAT_ULANG",
          jenisObjek: "PENAWARAN",
          objekId: id,
          dataSebelum: { tautanId: lama?.id ?? null },
          dataSesudah: { nomor: v.nomor, tautanId: baru.id },
          alasan: permintaan.alasan,
          perangkat: opsi.perangkat ?? null,
        });
        // Respons idempotensi hanya menyimpan id, tidak pernah kode tautannya.
        return { tautanId: baru.id };
      },
    ),
  );
  return sisipkanTautanBaru(await bacaPenawaran(db, id, sekarang), baru);
}
