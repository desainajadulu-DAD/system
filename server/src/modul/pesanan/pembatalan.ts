import { randomUUID } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { ribuan } from "@/komponen/format-rupiah";
import { labelStatus, type StatusPesanan } from "@/komponen/status-pesanan";
import {
  skemaPermintaanAjukanPembatalan,
  skemaPermintaanJalankanPembatalan,
  skemaResponsPembatalan,
  type Pembatalan,
  type ResponsPembatalan,
  type RingkasanPembatalan,
} from "@/kontrak/pembatalan-pesanan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { bacaDanaBersih } from "@/modul/keuangan/koreksi/refund";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { pastikanDisetujui } from "@/modul/persetujuan/periksa";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { bacaHak, danaPesanan, namaJalur, POLA_UUID, pesananTidakDitemukan, type PelakuPesanan } from "./baca";
import { alasanTidakBolehBatal, hitungRingkasanPembatalan, statusPembatalan, tentukanLangkah } from "./pembatalan-aturan";

/**
 * Pembatalan pesanan dengan persetujuan Owner (TASK-043a; F-038; PSN-07; U13; `docs/workflow-tim.md` 4.5; keputusan N65).
 *
 * 1. Admin atau Manager (hak kelola pesanan) mengajukan pembatalan beralasan beserta perkiraan biaya yang sudah keluar.
 *    Ringkasan pekerjaan dan dana disalin saat diajukan, lalu permintaan `PEMBATALAN_REFUND` masuk antrean Owner.
 * 2. Setelah Owner menyetujui, staf menjalankan pembatalan: semua pekerjaan aktif dan pesanan menjadi `DIBATALKAN`,
 *    riwayat status bertambah, dan jejak audit tercatat di transaksi yang sama.
 * 3. Owner yang membatalkan sendiri, atau pesanan yang penawarannya ditolak atau kedaluwarsa, langsung dijalankan.
 * DP tidak dikembalikan (keputusan G2): tidak ada refund otomatis. Kelebihan di atas DP diajukan lewat alur refund.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;

export interface OpsiPembatalan {
  sekarang?: Date;
  perangkat?: string | null;
}

interface KepalaPesanan {
  id: string;
  nomor: string;
  judul: string | null;
  status: StatusPesanan;
  versi: number;
  total_rp: string;
  dp_syarat_rp: string | null;
  pelanggan_id: string | null;
  nama_pelanggan: string | null;
  versi_penawaran_id: string | null;
}

interface BarisPekerjaan {
  id: string;
  jalur: "CETAK" | "PROYEK";
  status: StatusPesanan;
}

interface BarisPembatalan {
  id: string;
  dasar: Pembatalan["dasar"];
  persetujuan_id: string | null;
  alasan: string;
  biaya_keluar_rp: string | null;
  catatan_biaya: string | null;
  ringkasan: unknown;
  diajukan_oleh: string;
  diajukan_nama: string;
  diajukan_pada: Date;
  dijalankan_oleh: string | null;
  dijalankan_nama: string | null;
  dijalankan_pada: Date | null;
  apv_nomor: string | null;
  apv_status: "MENUNGGU" | "DISETUJUI" | "DITOLAK" | null;
  apv_alasan_tolak: string | null;
}

const rupiah = (nilai: number): string => `Rp ${ribuan(nilai)}`;

async function pastikanHakKelola(db: Db, peran: string): Promise<void> {
  if (!(await bacaHak(db, peran)).modulKelola.has("PSN")) {
    throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh membatalkan pesanan.");
  }
}

async function bacaKepala(db: Db, id: string, kunci: boolean): Promise<KepalaPesanan> {
  if (!POLA_UUID.test(id)) throw pesananTidakDitemukan();
  let q = db
    .selectFrom("pesanan")
    .select(["id", "nomor", "judul", "status", "versi", "total_rp", "dp_syarat_rp", "pelanggan_id", "nama_pelanggan", "versi_penawaran_id"])
    .where("id", "=", id)
    .where("sumber", "=", "PENAWARAN");
  if (kunci) q = q.forUpdate();
  const p = await q.executeTakeFirst();
  if (p === undefined || p.pelanggan_id === null) throw pesananTidakDitemukan();
  return { ...p, status: p.status as StatusPesanan };
}

async function bacaPekerjaan(db: Db, pesananId: string, kunci: boolean): Promise<BarisPekerjaan[]> {
  let q = db.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", pesananId).orderBy("jalur");
  if (kunci) q = q.forUpdate();
  return (await q.execute()).map((k) => ({ ...k, status: k.status as StatusPesanan }));
}

async function hitungRingkasan(db: Db, p: KepalaPesanan, pekerjaan: readonly BarisPekerjaan[]): Promise<RingkasanPembatalan> {
  const totalRp = Number(p.total_rp);
  const dpSyaratRp = Number(p.dp_syarat_rp ?? 0);
  const [bersih, dana] = await Promise.all([
    bacaDanaBersih(db, p.id),
    danaPesanan(db, p.id, totalRp, dpSyaratRp),
  ]);
  return hitungRingkasanPembatalan({
    pekerjaan,
    totalRp,
    dpSyaratRp,
    terverifikasiRp: Math.max(0, bersih.terverifikasiRp - bersih.direfundRp),
    menungguVerifikasiRp: dana.menungguVerifikasiRp,
  });
}

/** Penawaran pesanan ditolak pelanggan atau kedaluwarsa: pembatalan tidak butuh persetujuan Owner (PRD 5.2). */
async function penawaranBerakhir(db: Db, p: KepalaPesanan, sekarang: Date): Promise<boolean> {
  if (p.status !== "PENAWARAN_TERKIRIM" || p.versi_penawaran_id === null) return false;
  const v = await db
    .selectFrom("versi_penawaran")
    .select(["status", sql<string | null>`berlaku_sampai::text`.as("berlaku_sampai")])
    .where("id", "=", p.versi_penawaran_id)
    .executeTakeFirst();
  if (v === undefined) return false;
  const lewat = v.status === "TERKIRIM" && v.berlaku_sampai !== null && v.berlaku_sampai < tanggalWib(sekarang);
  return v.status === "DITOLAK" || v.status === "KEDALUWARSA" || lewat;
}

async function bacaTerakhir(db: Db, pesananId: string): Promise<BarisPembatalan | undefined> {
  const { rows } = await sql<BarisPembatalan>`
    SELECT b.id, b.dasar, b.persetujuan_id, b.alasan, b.biaya_keluar_rp, b.catatan_biaya, b.ringkasan,
      b.diajukan_oleh, ga.nama AS diajukan_nama, b.diajukan_pada,
      b.dijalankan_oleh, gj.nama AS dijalankan_nama, b.dijalankan_pada,
      a.nomor AS apv_nomor, a.status AS apv_status,
      (SELECT l.alasan FROM langkah_persetujuan l WHERE l.persetujuan_id = a.id AND l.status = 'TOLAK' ORDER BY l.urutan LIMIT 1) AS apv_alasan_tolak
    FROM pembatalan_pesanan b
    JOIN pengguna ga ON ga.id = b.diajukan_oleh
    LEFT JOIN pengguna gj ON gj.id = b.dijalankan_oleh
    LEFT JOIN persetujuan a ON a.id = b.persetujuan_id
    WHERE b.pesanan_id = ${pesananId}
    ORDER BY b.diajukan_pada DESC, b.id DESC
    LIMIT 1`.execute(db);
  return rows.at(0);
}

function petakanPembatalan(b: BarisPembatalan): Pembatalan {
  const status = statusPembatalan(b.dijalankan_pada !== null, b.apv_status);
  return {
    id: b.id,
    status,
    dasar: b.dasar,
    alasan: b.alasan,
    biayaKeluarRp: b.biaya_keluar_rp === null ? null : Number(b.biaya_keluar_rp),
    catatanBiaya: b.catatan_biaya,
    ringkasan: b.ringkasan as RingkasanPembatalan,
    persetujuan:
      b.persetujuan_id === null || b.apv_nomor === null || b.apv_status === null
        ? null
        : {
            id: b.persetujuan_id,
            nomor: b.apv_nomor,
            status: b.apv_status,
            alasanDitolak: b.apv_status === "DITOLAK" ? (b.apv_alasan_tolak ?? "Ditolak.") : null,
          },
    diajukan: { oleh: { id: b.diajukan_oleh, nama: b.diajukan_nama }, pada: waktuWib(b.diajukan_pada) },
    dijalankan:
      b.dijalankan_oleh === null || b.dijalankan_pada === null
        ? null
        : { oleh: { id: b.dijalankan_oleh, nama: b.dijalankan_nama ?? "Staf" }, pada: waktuWib(b.dijalankan_pada) },
  };
}

async function susunRespons(db: Db, pelaku: PelakuPesanan, id: string, sekarang: Date): Promise<ResponsPembatalan> {
  const p = await bacaKepala(db, id, false);
  const pekerjaan = await bacaPekerjaan(db, p.id, false);
  const ringkasan = await hitungRingkasan(db, p, pekerjaan);
  const baris = await bacaTerakhir(db, p.id);
  const terakhir = baris === undefined ? null : petakanPembatalan(baris);
  const alasan = alasanTidakBolehBatal(p.status, pekerjaan, ringkasan.menungguVerifikasiRp);
  const { langkah, alasanTidakBoleh } = tentukanLangkah(p.status, terakhir?.status ?? null, alasan);
  const butuhPersetujuan = pelaku.peran !== "OWNER" && !(await penawaranBerakhir(db, p, sekarang));
  return skemaResponsPembatalan.parse({
    demo: false,
    pesanan: {
      id: p.id,
      nomor: p.nomor,
      judul: p.judul ?? p.nomor,
      status: p.status,
      versiData: p.versi,
      pelanggan: { id: p.pelanggan_id, nama: p.nama_pelanggan ?? "Pelanggan" },
    },
    ringkasan,
    butuhPersetujuan,
    langkah,
    alasanTidakBoleh,
    terakhir,
  });
}

/** GET /api/v1/pesanan/{id}/pembatalan */
export async function bacaPratinjauPembatalan(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  opsi: OpsiPembatalan = {},
): Promise<ResponsPembatalan> {
  await pastikanHakKelola(db, pelaku.peran);
  return susunRespons(db, pelaku, id, opsi.sekarang ?? new Date());
}

/** Memindahkan semua pekerjaan aktif dan pesanan ke `DIBATALKAN` lalu menandai pengajuan sudah dijalankan. */
async function jalankanDalam(
  trx: Trx,
  pelaku: PelakuPesanan,
  p: KepalaPesanan,
  pekerjaan: readonly BarisPekerjaan[],
  b: { id: string; dasar: Pembatalan["dasar"]; alasan: string; nomorPersetujuan: string | null },
  opsi: { sekarang: Date; perangkat: string | null },
): Promise<void> {
  const { sekarang } = opsi;
  const aktif = pekerjaan.filter((k) => k.status !== "DIBATALKAN");
  for (const k of aktif) {
    await trx
      .updateTable("pekerjaan")
      .set((eb) => ({ status: "DIBATALKAN", diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
      .where("id", "=", k.id)
      .execute();
    await trx
      .insertInto("riwayat_status_pesanan")
      .values({
        pesanan_id: p.id,
        pekerjaan_id: k.id,
        dari_status: k.status,
        ke_status: "DIBATALKAN",
        tindakan: "AJUKAN_PEMBATALAN",
        catatan: b.alasan,
        oleh: pelaku.id,
        pada: sekarang,
      })
      .execute();
  }
  await trx
    .updateTable("pesanan")
    .set((eb) => ({ status: "DIBATALKAN", diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
    .where("id", "=", p.id)
    .execute();
  if (pekerjaan.length > 1) {
    await trx
      .insertInto("riwayat_status_pesanan")
      .values({ pesanan_id: p.id, dari_status: p.status, ke_status: "DIBATALKAN", tindakan: "AJUKAN_PEMBATALAN", catatan: b.alasan, oleh: pelaku.id, pada: sekarang })
      .execute();
  }
  await trx
    .updateTable("pembatalan_pesanan")
    .set((eb) => ({ dijalankan_oleh: pelaku.id, dijalankan_pada: sekarang, diubah_pada: sekarang, versi: eb("versi", "+", 1) }))
    .where("id", "=", b.id)
    .execute();
  await catatAudit(trx, {
    pelakuId: pelaku.id,
    tindakan: "PESANAN_DIBATALKAN",
    jenisObjek: "PESANAN",
    objekId: p.id,
    dataSebelum: { nomor: p.nomor, status: p.status, pekerjaan: aktif.map((k) => ({ jalur: namaJalur(k.jalur), status: k.status })) },
    dataSesudah: { status: "DIBATALKAN", pembatalanId: b.id, dasar: b.dasar, persetujuan: b.nomorPersetujuan },
    alasan: b.alasan,
    perangkat: opsi.perangkat,
  });
}

function rincianPersetujuan(p: KepalaPesanan, r: RingkasanPembatalan, isi: { alasan: string; biayaKeluarRp: number | null; catatanBiaya: string | null }) {
  const rincian = [
    { label: "Pesanan", nilai: `${p.nomor} · ${p.judul ?? "Tanpa judul"}` },
    { label: "Pelanggan", nilai: p.nama_pelanggan ?? "Pelanggan" },
    { label: "Alasan", nilai: isi.alasan },
    { label: "Pekerjaan", nilai: r.pekerjaan.map((k) => `${namaJalur(k.jalur)}: ${labelStatus(k.status)}`).join(", ") },
    { label: "Dana terverifikasi", nilai: rupiah(r.terverifikasiRp) },
    { label: "DP tidak dikembalikan", nilai: rupiah(r.dpTidakDikembalikanRp) },
    { label: "Kelebihan di atas DP", nilai: rupiah(r.kelebihanDpRp) },
    { label: "Biaya yang sudah keluar", nilai: isi.biayaKeluarRp === null ? "Belum diisi" : rupiah(isi.biayaKeluarRp) },
  ];
  if (isi.catatanBiaya !== null) rincian.push({ label: "Catatan biaya", nilai: isi.catatanBiaya });
  return rincian;
}

/** POST /api/v1/pesanan/{id}/pembatalan */
export async function ajukanPembatalan(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembatalan = {},
): Promise<ResponsPembatalan> {
  const isi = validasi(skemaPermintaanAjukanPembatalan, isiMentah);
  const catatanBiaya = isi.catatanBiaya === null || isi.catatanBiaya === "" ? null : isi.catatanBiaya;
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ajukanPembatalan ${id}`, isi }, async () => {
      await pastikanHakKelola(trx, pelaku.peran);
      const p = await bacaKepala(trx, id, true);
      if (p.versi !== isi.versiData) throw buatGalat("PESANAN_SUDAH_DIUBAH");
      const pekerjaan = await bacaPekerjaan(trx, p.id, true);
      if (p.status === "DIBATALKAN") throw buatGalat("TRANSISI_TIDAK_SAH", "Pesanan ini sudah dibatalkan.");
      const lama = await bacaTerakhir(trx, p.id);
      const statusLama = lama === undefined ? null : statusPembatalan(lama.dijalankan_pada !== null, lama.apv_status);
      if (lama !== undefined && statusLama === "MENUNGGU_PERSETUJUAN") {
        throw buatGalat("PERSETUJUAN_SUDAH_DIAJUKAN", `Pembatalan ${String(lama.apv_nomor)} masih menunggu keputusan Owner.`);
      }
      if (statusLama === "DISETUJUI") throw buatGalat("TRANSISI_TIDAK_SAH", "Pembatalan sudah disetujui Owner. Jalankan pembatalannya.");
      const ringkasan = await hitungRingkasan(trx, p, pekerjaan);
      const alasan = alasanTidakBolehBatal(p.status, pekerjaan, ringkasan.menungguVerifikasiRp);
      if (alasan !== null) throw buatGalat("TRANSISI_TIDAK_SAH", alasan);

      const dasar = pelaku.peran === "OWNER" ? "OWNER" : (await penawaranBerakhir(trx, p, sekarang)) ? "PENAWARAN_BERAKHIR" : "PERSETUJUAN";
      const pembatalanId = randomUUID();
      let nomorPersetujuan: string | null = null;
      let persetujuanId: string | null = null;
      if (dasar === "PERSETUJUAN") {
        const pengajuan = await ajukanPersetujuan(
          trx,
          { id: pelaku.id, peran: pelaku.peran },
          {
            jenis: "PEMBATALAN_REFUND",
            ringkasan: `Pembatalan pesanan ${p.nomor}`,
            nominalRp: ringkasan.terverifikasiRp,
            rujukan: { jenis: "PEMBATALAN", id: pembatalanId, nomor: p.nomor },
            rincian: rincianPersetujuan(p, ringkasan, { alasan: isi.alasan, biayaKeluarRp: isi.biayaKeluarRp, catatanBiaya }),
            lampiran: [],
          },
          { sekarang },
        );
        if (!pengajuan.perluPersetujuan) throw new Error("Pengajuan pembatalan wajib masuk antrean persetujuan.");
        nomorPersetujuan = pengajuan.nomor;
        persetujuanId = pengajuan.id;
      }
      await trx
        .insertInto("pembatalan_pesanan")
        .values({
          id: pembatalanId,
          pesanan_id: p.id,
          dasar,
          persetujuan_id: persetujuanId,
          alasan: isi.alasan,
          biaya_keluar_rp: isi.biayaKeluarRp,
          catatan_biaya: catatanBiaya,
          ringkasan: JSON.stringify(ringkasan),
          diajukan_oleh: pelaku.id,
          diajukan_pada: sekarang,
          dibuat_pada: sekarang,
          diubah_pada: sekarang,
        })
        .execute();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PEMBATALAN_DIAJUKAN",
        jenisObjek: "PESANAN",
        objekId: p.id,
        dataSebelum: { nomor: p.nomor, status: p.status },
        dataSesudah: { pembatalanId, dasar, persetujuan: nomorPersetujuan, biayaKeluarRp: isi.biayaKeluarRp, ringkasan },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      if (dasar !== "PERSETUJUAN") {
        await jalankanDalam(trx, pelaku, p, pekerjaan, { id: pembatalanId, dasar, alasan: isi.alasan, nomorPersetujuan: null }, {
          sekarang,
          perangkat: opsi.perangkat ?? null,
        });
      }
      return susunRespons(trx, pelaku, p.id, sekarang);
    }),
  );
}

/** POST /api/v1/pesanan/{id}/pembatalan/jalankan */
export async function jalankanPembatalan(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPembatalan = {},
): Promise<ResponsPembatalan> {
  const isi = validasi(skemaPermintaanJalankanPembatalan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `jalankanPembatalan ${id}`, isi }, async () => {
      await pastikanHakKelola(trx, pelaku.peran);
      const p = await bacaKepala(trx, id, true);
      if (p.versi !== isi.versiData) throw buatGalat("PESANAN_SUDAH_DIUBAH");
      const pekerjaan = await bacaPekerjaan(trx, p.id, true);
      if (p.status === "DIBATALKAN") throw buatGalat("TRANSISI_TIDAK_SAH", "Pesanan ini sudah dibatalkan.");
      const b = await bacaTerakhir(trx, p.id);
      if (b === undefined || b.persetujuan_id === null || b.apv_status === "DITOLAK") {
        throw buatGalat("PERSETUJUAN_BELUM_DISETUJUI", "Belum ada pembatalan yang disetujui Owner untuk pesanan ini. Ajukan pembatalan dulu.");
      }
      await pastikanDisetujui(trx, b.persetujuan_id, { jenis: "PEMBATALAN_REFUND", rujukan: { jenis: "PEMBATALAN", id: b.id } });
      const ringkasan = await hitungRingkasan(trx, p, pekerjaan);
      const alasan = alasanTidakBolehBatal(p.status, pekerjaan, ringkasan.menungguVerifikasiRp);
      if (alasan !== null) throw buatGalat("TRANSISI_TIDAK_SAH", alasan);
      await jalankanDalam(trx, pelaku, p, pekerjaan, { id: b.id, dasar: b.dasar, alasan: b.alasan, nomorPersetujuan: b.apv_nomor }, {
        sekarang,
        perangkat: opsi.perangkat ?? null,
      });
      return susunRespons(trx, pelaku, p.id, sekarang);
    }),
  );
}
