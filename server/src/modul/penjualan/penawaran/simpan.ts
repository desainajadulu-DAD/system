import type { Kysely, Transaction } from "kysely";
import type { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaPermintaanBuatPenawaran,
  skemaPermintaanTanpaIsi,
  skemaPermintaanUbahPenawaran,
} from "@/kontrak/penawaran/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { ambilNomorDokumen } from "@/modul/kasir/nomor-dokumen";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { pastikanDisetujui } from "@/modul/persetujuan/periksa";
import { periksaKatalog } from "@/modul/penjualan/inquiry";
import { buatTautanPenawaran, type TautanAktif } from "@/modul/tautan/kode";
import { sisipkanTautanBaru } from "@/modul/tautan/penawaran";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { alasanTidakBisaDikirim, bacaPenawaran, POLA_UUID, statusEfektif, tidakDitemukan, type Penawaran } from "./baca";
import { hitungPenawaran, type HasilHitung } from "./hitung";

/**
 * Penawaran berversi di server (TASK-031; F-031; PNW-01 sampai PNW-05), memenuhi kontrak `penawaran`.
 *
 * - Dibuat dari satu inquiry berstatus `INQUIRY` (lalu inquiry menjadi `DITAWARKAN`); boleh berisi item Jalur Cetak
 *   dan Jalur Proyek sekaligus (PNW-02). Produk katalog wajib aktif dan jalurnya sama (pemeriksaan inquiry).
 * - Diskon di atas `batas_persetujuan_owner` diajukan ke antrean persetujuan (TASK-016) dan menahan pengiriman
 *   (PNW-03). Selama permintaan diskon menunggu, nominal diskon tidak bisa diubah atau dihapus.
 * - Harga manual belum diajukan sebagai `PERUBAHAN_HARGA` karena harga katalog yang bisa dicocokkan belum ada
 *   (keputusan N47d, N49).
 * - Termin wajib total 100% (skema, server, dan pemicu basis data; PNW-05).
 * - Jatah revisi kosong diisi dari pengaturan revisi gratis (E4); ketentuan pembatalan kosong diisi aturan G2.
 * - Kirim mengunci versi (PNW-04) dan membuat kode tautan pelanggan; versi baru menyalin versi terakhir.
 */

export interface PelakuPenawaran {
  id: string;
  peran: string;
}

export interface OpsiPenawaran {
  sekarang?: Date;
  perangkat?: string | null;
}

type IsiPenawaran = z.infer<typeof skemaPermintaanBuatPenawaran>["isi"];

/** Keputusan Owner G2. */
export const KETENTUAN_PEMBATALAN_G2 = "DP tidak dikembalikan bila pesanan dibatalkan oleh pelanggan.";

/** Batas aman angka bulat JavaScript untuk uang (sekitar 9 kuadriliun rupiah). */
const BATAS_RUPIAH = Number.MAX_SAFE_INTEGER;

// ---------------------------------------------------------------------------------------------------------------
// Bantuan

function hitungAman(isi: IsiPenawaran): HasilHitung {
  const hasil = hitungPenawaran(isi);
  if (!Number.isSafeInteger(hasil.subtotalRp) || hasil.subtotalRp > BATAS_RUPIAH) {
    throw buatGalat("VALIDASI_GAGAL", "Nilai penawaran terlalu besar.");
  }
  if (isi.diskon !== null && hasil.diskonRp < 1) throw buatGalat("VALIDASI_GAGAL", "Diskon terlalu kecil; hapus diskonnya.");
  if (hasil.diskonRp >= hasil.subtotalRp && hasil.diskonRp > 0) {
    throw buatGalat("VALIDASI_GAGAL", "Diskon harus lebih kecil dari subtotal.");
  }
  return hasil;
}

/** Jatah revisi bawaan dari pengaturan per jalur (E4); untuk penawaran gabungan dipakai yang terkecil. */
async function jatahRevisiBawaan(trx: Transaction<Basisdata>, isi: IsiPenawaran, sekarang: Date): Promise<number | null> {
  const jalur = new Set(isi.baris.map((b) => b.jalur));
  const nilai: number[] = [];
  if (jalur.has("CETAK")) {
    const n = await ambilPengaturan(trx, "revisi_gratis_printshop", sekarang);
    if (n !== null) nilai.push(n);
  }
  if (jalur.has("PROYEK")) {
    const n = await ambilPengaturan(trx, "revisi_gratis_desain_3d", sekarang);
    if (n !== null) nilai.push(n);
  }
  return nilai.length === 0 ? null : Math.min(...nilai);
}

async function pastikanItemInquiry(trx: Transaction<Basisdata>, inquiryId: string, isi: IsiPenawaran): Promise<void> {
  const id = [...new Set(isi.baris.flatMap((b) => (b.itemInquiryId === null ? [] : [b.itemInquiryId])))];
  if (id.length === 0) return;
  if (id.some((x) => !POLA_UUID.test(x))) throw buatGalat("VALIDASI_GAGAL", "Item inquiry tidak dikenal.");
  const ada = await trx.selectFrom("item_inquiry").select("id").where("inquiry_id", "=", inquiryId).where("id", "in", id).execute();
  if (ada.length !== id.length) throw buatGalat("VALIDASI_GAGAL", "Item inquiry tidak dikenal atau bukan milik inquiry ini.");
}

interface Kepala {
  id: string;
  nomor: string;
}

interface DiskonLama {
  persetujuanId: string | null;
  diskonRp: number | null;
}

/**
 * Permintaan persetujuan diskon untuk versi yang disimpan. Nominal diskon yang sama memakai keputusan lama;
 * diskon baru atau berubah diajukan ulang. Permintaan yang masih menunggu menahan perubahan diskon.
 */
async function persetujuanDiskon(
  trx: Transaction<Basisdata>,
  pelaku: PelakuPenawaran,
  kepala: Kepala,
  diskon: { rp: number; alasan: string; subtotalRp: number } | null,
  lama: DiskonLama,
  sekarang: Date,
): Promise<string | null> {
  if (lama.persetujuanId !== null && lama.diskonRp !== (diskon?.rp ?? null)) {
    const p = await trx.selectFrom("persetujuan").select(["nomor", "status"]).where("id", "=", lama.persetujuanId).executeTakeFirstOrThrow();
    if (p.status === "MENUNGGU") {
      throw buatGalat("VALIDASI_GAGAL", `Diskon sedang menunggu persetujuan ${p.nomor}. Ubah diskon setelah diputuskan.`);
    }
  }
  if (diskon === null) return null;
  if (lama.diskonRp === diskon.rp) return lama.persetujuanId;
  const hasil = await ajukanPersetujuan(
    trx,
    { id: pelaku.id, peran: pelaku.peran },
    {
      jenis: "DISKON",
      ringkasan: `Diskon penawaran ${kepala.nomor}`,
      nominalRp: diskon.rp,
      rujukan: { jenis: "PENAWARAN", id: kepala.id, nomor: kepala.nomor },
      rincian: [
        { label: "Subtotal", nilai: `Rp${diskon.subtotalRp.toLocaleString("id-ID")}` },
        { label: "Diskon", nilai: `Rp${diskon.rp.toLocaleString("id-ID")}` },
        { label: "Alasan", nilai: diskon.alasan },
      ],
      lampiran: [],
    },
    { sekarang },
  );
  return hasil.perluPersetujuan ? hasil.id : null;
}

/** Tulis isi versi (baris, biaya, termin) dan kolom isi di baris versinya. Anak lama dihapus dulu. */
async function tulisIsi(
  trx: Transaction<Basisdata>,
  versiId: string,
  isi: IsiPenawaran,
  hitung: HasilHitung,
  varian: Map<string, string>,
  pelakuId: string,
  sekarang: Date,
): Promise<void> {
  await trx.deleteFrom("item_penawaran").where("versi_penawaran_id", "=", versiId).execute();
  await trx.deleteFrom("biaya_penawaran").where("versi_penawaran_id", "=", versiId).execute();
  await trx.deleteFrom("termin_penawaran").where("versi_penawaran_id", "=", versiId).execute();
  await trx
    .insertInto("item_penawaran")
    .values(
      isi.baris.map((b, i) => ({
        versi_penawaran_id: versiId,
        urutan: i + 1,
        item_inquiry_id: b.itemInquiryId,
        jalur: b.jalur,
        varian_produk_id: b.idVarian === null ? null : (varian.get(b.idVarian) ?? null),
        kode_produk: b.kodeProduk,
        kode_varian: b.idVarian,
        deskripsi: b.deskripsi,
        spesifikasi: b.spesifikasi,
        lebar_cm: b.ukuran?.lebarCm ?? null,
        tinggi_cm: b.ukuran?.tinggiCm ?? null,
        jumlah: b.jumlah,
        satuan: b.satuan,
        harga_satuan_rp: b.hargaSatuanRp,
        subtotal_rp: b.hargaSatuanRp * b.jumlah,
        sumber_harga: b.sumberHarga,
        dibuat_pada: sekarang,
        dibuat_oleh: pelakuId,
      })),
    )
    .execute();
  if (isi.biayaTambahan.length > 0) {
    await trx
      .insertInto("biaya_penawaran")
      .values(
        isi.biayaTambahan.map((b, i) => ({
          versi_penawaran_id: versiId,
          urutan: i + 1,
          deskripsi: b.deskripsi,
          nominal_rp: b.nominalRp,
          dibuat_pada: sekarang,
          dibuat_oleh: pelakuId,
        })),
      )
      .execute();
  }
  await trx
    .insertInto("termin_penawaran")
    .values(
      isi.termin.map((t, i) => ({
        versi_penawaran_id: versiId,
        urutan: i + 1,
        nama: t.nama,
        persen_bp: t.persenBp,
        nominal_rp: hitung.terminRp[i] ?? 0,
        syarat: t.syarat,
        wajib_foto_bukti: t.wajibFotoBukti,
        dibuat_pada: sekarang,
        dibuat_oleh: pelakuId,
      })),
    )
    .execute();
}

async function kolomIsi(trx: Transaction<Basisdata>, isi: IsiPenawaran, hitung: HasilHitung, sekarang: Date) {
  return {
    subtotal_rp: hitung.subtotalRp,
    diskon_jenis: isi.diskon?.jenis ?? null,
    diskon_bp: isi.diskon?.nilaiBp ?? null,
    diskon_rp: isi.diskon === null ? null : hitung.diskonRp,
    diskon_alasan: isi.diskon?.alasan ?? null,
    total_rp: hitung.totalRp,
    berlaku_sampai: isi.berlakuSampai,
    estimasi_pengerjaan: isi.ketentuan.estimasiPengerjaan,
    jatah_revisi: isi.ketentuan.jatahRevisi ?? (await jatahRevisiBawaan(trx, isi, sekarang)),
    pengecualian: isi.ketentuan.pengecualian,
    garansi: isi.ketentuan.garansi,
    ketentuan_pembatalan: isi.ketentuan.ketentuanPembatalan ?? KETENTUAN_PEMBATALAN_G2,
    catatan: isi.catatan,
  };
}

function ringkasAudit(nomor: string, nomorVersi: number, hitung: HasilHitung, isi: IsiPenawaran) {
  return {
    nomor,
    versi: nomorVersi,
    subtotalRp: hitung.subtotalRp,
    diskonRp: hitung.diskonRp,
    totalRp: hitung.totalRp,
    baris: isi.baris.map((b) => ({ jalur: b.jalur, kodeProduk: b.kodeProduk, jumlah: b.jumlah, hargaSatuanRp: b.hargaSatuanRp })),
    terminBp: isi.termin.map((t) => t.persenBp),
    berlakuSampai: isi.berlakuSampai,
  };
}

/**
 * Penawaran yang sudah menjadi pesanan hanya berubah lewat permintaan perubahan order (TASK-043b, N66): versi baru
 * dibuat dari halaman pesanan, dan draf hanya boleh dikirim bila menjadi revisi permintaan yang masih terbuka.
 */
async function pastikanRevisiLewatPerubahan(trx: Transaction<Basisdata>, penawaranId: string, versiDikirim: string | null): Promise<void> {
  const pesanan = await trx.selectFrom("pesanan").select(["id", "nomor"]).where("penawaran_id", "=", penawaranId).executeTakeFirst();
  if (pesanan === undefined) return;
  if (versiDikirim !== null) {
    const terbuka = await trx
      .selectFrom("perubahan_order")
      .select("id")
      .where("pesanan_id", "=", pesanan.id)
      .where("versi_revisi_id", "=", versiDikirim)
      .where("diterapkan_pada", "is", null)
      .where("dibatalkan_pada", "is", null)
      .executeTakeFirst();
    if (terbuka !== undefined) return;
  }
  throw buatGalat(
    "VALIDASI_GAGAL",
    `Penawaran ini sudah menjadi pesanan ${pesanan.nomor}. Ubah lewat permintaan perubahan order di halaman pesanan.`,
  );
}

/** Kunci versi beserta kepalanya. */
async function kunciVersi(trx: Transaction<Basisdata>, id: string) {
  if (!POLA_UUID.test(id)) throw tidakDitemukan();
  const v = await trx
    .selectFrom("versi_penawaran as v")
    .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
    .select(["v.id", "v.penawaran_id", "v.nomor_versi", "v.status", "v.versi", "v.diskon_rp", "v.persetujuan_diskon_id", "p.nomor", "p.inquiry_id"])
    .where("v.id", "=", id)
    .forUpdate("v")
    .executeTakeFirst();
  if (v === undefined) throw tidakDitemukan();
  return v;
}

// ---------------------------------------------------------------------------------------------------------------
// Tindakan

/** POST /api/v1/penawaran: susun penawaran versi 1 dari inquiry. */
export async function buatPenawaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuPenawaran,
  isiMentah: unknown,
  opsi: OpsiPenawaran = {},
): Promise<{ penawaran: Penawaran }> {
  const permintaan = validasi(skemaPermintaanBuatPenawaran, isiMentah);
  const { isi } = permintaan;
  const sekarang = opsi.sekarang ?? new Date();
  const { id } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      { kunci: permintaan.kunciIdempotensi, penggunaId: pelaku.id, endpoint: "buatPenawaran", isi: permintaan },
      async () => {
        if (!POLA_UUID.test(permintaan.inquiryId)) throw buatGalat("TIDAK_DITEMUKAN", "Inquiry tidak ditemukan.");
        const inquiry = await trx
          .selectFrom("inquiry as i")
          .innerJoin("pelanggan as g", "g.id", "i.pelanggan_id")
          .select(["i.id", "i.status", "i.pelanggan_id", "g.dianonimkan_pada"])
          .where("i.id", "=", permintaan.inquiryId)
          .forUpdate("i")
          .executeTakeFirst();
        if (inquiry === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Inquiry tidak ditemukan.");
        if (inquiry.status !== "INQUIRY") throw buatGalat("VALIDASI_GAGAL", "Inquiry ini sudah ditawarkan atau dibatalkan.");
        if (inquiry.dianonimkan_pada !== null) throw buatGalat("VALIDASI_GAGAL", "Data pelanggan inquiry ini sudah dihapus.");
        await pastikanItemInquiry(trx, inquiry.id, isi);
        const varian = await periksaKatalog(trx, isi.baris);
        const hitung = hitungAman(isi);

        const nomor = await ambilNomorDokumen(trx, "PNW", sekarang);
        const kepala = await trx
          .insertInto("penawaran")
          .values({
            nomor,
            inquiry_id: inquiry.id,
            pelanggan_id: inquiry.pelanggan_id,
            dibuat_pada: sekarang,
            diubah_pada: sekarang,
            dibuat_oleh: pelaku.id,
            diubah_oleh: pelaku.id,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        const persetujuanId = await persetujuanDiskon(
          trx,
          pelaku,
          { id: kepala.id, nomor },
          isi.diskon === null ? null : { rp: hitung.diskonRp, alasan: isi.diskon.alasan, subtotalRp: hitung.subtotalRp },
          { persetujuanId: null, diskonRp: null },
          sekarang,
        );
        const versi = await trx
          .insertInto("versi_penawaran")
          .values({
            penawaran_id: kepala.id,
            nomor_versi: 1,
            ...(await kolomIsi(trx, isi, hitung, sekarang)),
            persetujuan_diskon_id: persetujuanId,
            dibuat_pada: sekarang,
            diubah_pada: sekarang,
            dibuat_oleh: pelaku.id,
            diubah_oleh: pelaku.id,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await tulisIsi(trx, versi.id, isi, hitung, varian, pelaku.id, sekarang);
        await trx
          .updateTable("inquiry")
          .set((eb) => ({ status: "DITAWARKAN", diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: eb("versi", "+", 1) }))
          .where("id", "=", inquiry.id)
          .execute();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "PENAWARAN_DIBUAT",
          jenisObjek: "PENAWARAN",
          objekId: versi.id,
          dataSesudah: { inquiryId: inquiry.id, ...ringkasAudit(nomor, 1, hitung, isi) },
          perangkat: opsi.perangkat ?? null,
        });
        return { id: versi.id };
      },
    ),
  );
  return bacaPenawaran(db, id, sekarang);
}

/** PUT /api/v1/penawaran/{id}: simpan ulang versi yang masih draf. */
export async function ubahPenawaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuPenawaran,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPenawaran = {},
): Promise<{ penawaran: Penawaran }> {
  const permintaan = validasi(skemaPermintaanUbahPenawaran, isiMentah);
  const { isi } = permintaan;
  const sekarang = opsi.sekarang ?? new Date();
  await denganTransaksi(db, async (trx) => {
    const v = await kunciVersi(trx, id);
    if (v.status !== "DRAF") throw buatGalat("PENAWARAN_TERKUNCI");
    if (v.versi !== permintaan.versiData) throw buatGalat("PENAWARAN_SUDAH_DIUBAH");
    const { penawaran: sebelum } = await bacaPenawaran(trx, id, sekarang);
    await pastikanItemInquiry(trx, v.inquiry_id, isi);
    const varian = await periksaKatalog(trx, isi.baris);
    const hitung = hitungAman(isi);
    const persetujuanId = await persetujuanDiskon(
      trx,
      pelaku,
      { id: v.penawaran_id, nomor: v.nomor },
      isi.diskon === null ? null : { rp: hitung.diskonRp, alasan: isi.diskon.alasan, subtotalRp: hitung.subtotalRp },
      { persetujuanId: v.persetujuan_diskon_id, diskonRp: v.diskon_rp === null ? null : Number(v.diskon_rp) },
      sekarang,
    );
    await trx
      .updateTable("versi_penawaran")
      .set((eb) => ({
        persetujuan_diskon_id: persetujuanId,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .set(await kolomIsi(trx, isi, hitung, sekarang))
      .where("id", "=", id)
      .execute();
    await tulisIsi(trx, id, isi, hitung, varian, pelaku.id, sekarang);
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "PENAWARAN_DIUBAH",
      jenisObjek: "PENAWARAN",
      objekId: id,
      dataSebelum: { nomor: sebelum.nomor, versi: sebelum.versi, subtotalRp: sebelum.subtotalRp, diskonRp: sebelum.diskon?.nominalRp ?? 0, totalRp: sebelum.totalRp },
      dataSesudah: ringkasAudit(v.nomor, v.nomor_versi, hitung, isi),
      perangkat: opsi.perangkat ?? null,
    });
  });
  return bacaPenawaran(db, id, sekarang);
}

/** POST /api/v1/penawaran/{id}/kirim: kunci versi dan buat kode tautan pelanggan. Kirim ulang mengembalikan yang sama. */
export async function kirimPenawaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuPenawaran,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPenawaran = {},
): Promise<{ penawaran: Penawaran }> {
  validasi(skemaPermintaanTanpaIsi, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  let tautanBaru: TautanAktif | null = null;
  await denganTransaksi(db, async (trx) => {
    const v = await kunciVersi(trx, id);
    if (v.status === "TERKIRIM") return;
    await pastikanRevisiLewatPerubahan(trx, v.penawaran_id, id);
    const { penawaran } = await bacaPenawaran(trx, id, sekarang);
    const alasan = alasanTidakBisaDikirim(penawaran.status, penawaran.persetujuan, penawaran.berlakuSampai, tanggalWib(sekarang));
    if (v.persetujuan_diskon_id !== null) {
      await pastikanDisetujui(trx, v.persetujuan_diskon_id, { jenis: "DISKON", rujukan: { jenis: "PENAWARAN", id: v.penawaran_id } });
    }
    if (alasan !== null) throw buatGalat("VALIDASI_GAGAL", alasan);
    await trx
      .updateTable("versi_penawaran")
      .set((eb) => ({
        status: "TERKIRIM",
        terkirim_pada: sekarang,
        terkirim_oleh: pelaku.id,
        diubah_pada: sekarang,
        diubah_oleh: pelaku.id,
        versi: eb("versi", "+", 1),
      }))
      .where("id", "=", id)
      .execute();
    // Satu tautan per penawaran: versi baru memakai tautan yang sama (pelanggan selalu melihat versi terkirim terbaru).
    const ada = await trx
      .selectFrom("tautan_pelanggan")
      .select("id")
      .where("penawaran_id", "=", v.penawaran_id)
      .where("dicabut_pada", "is", null)
      .executeTakeFirst();
    if (ada === undefined) tautanBaru = await buatTautanPenawaran(trx, v.penawaran_id, pelaku.id, sekarang);
    await catatAudit(trx, {
      pelakuId: pelaku.id,
      tindakan: "PENAWARAN_DIKIRIM",
      jenisObjek: "PENAWARAN",
      objekId: id,
      dataSesudah: { nomor: v.nomor, versi: v.nomor_versi, totalRp: penawaran.totalRp, berlakuSampai: penawaran.berlakuSampai },
      perangkat: opsi.perangkat ?? null,
    });
  });
  return sisipkanTautanBaru(await bacaPenawaran(db, id, sekarang), tautanBaru);
}

/**
 * Salin isi versi `asalId` (kolom isi, baris, biaya, termin) ke versi DRAF: baris baru bernomor `nomorVersi`, atau
 * draf yang sudah ada (`drafId`, dipakai perubahan order agar draf yatim dari permintaan yang dibatalkan terpakai lagi).
 * Diskon dan persetujuan diskonnya ikut tersalin selama nominalnya sama.
 */
export async function salinIsiVersi(
  trx: Transaction<Basisdata>,
  asalId: string,
  tujuan: { penawaranId: string; nomorVersi: number } | { drafId: string },
  pelakuId: string,
  sekarang: Date,
): Promise<string> {
  const { penawaran: asal } = await bacaPenawaran(trx, asalId, sekarang);
  const kolom = await trx.selectFrom("versi_penawaran").selectAll().where("id", "=", asalId).executeTakeFirstOrThrow();
  const isiKolom = {
    subtotal_rp: Number(kolom.subtotal_rp),
    diskon_jenis: kolom.diskon_jenis,
    diskon_bp: kolom.diskon_bp,
    diskon_rp: kolom.diskon_rp === null ? null : Number(kolom.diskon_rp),
    diskon_alasan: kolom.diskon_alasan,
    total_rp: Number(kolom.total_rp),
    berlaku_sampai: asal.berlakuSampai,
    estimasi_pengerjaan: kolom.estimasi_pengerjaan,
    jatah_revisi: kolom.jatah_revisi,
    pengecualian: kolom.pengecualian,
    garansi: kolom.garansi,
    ketentuan_pembatalan: kolom.ketentuan_pembatalan,
    catatan: kolom.catatan,
    // Persetujuan diskon berlaku untuk penawaran ini selama nominalnya sama (rujukan ke kepala penawaran).
    persetujuan_diskon_id: kolom.persetujuan_diskon_id,
    diubah_pada: sekarang,
    diubah_oleh: pelakuId,
  };
  let tujuanId: string;
  if ("drafId" in tujuan) {
    await trx
      .updateTable("versi_penawaran")
      .set((eb) => ({ ...isiKolom, versi: eb("versi", "+", 1) }))
      .where("id", "=", tujuan.drafId)
      .where("status", "=", "DRAF")
      .executeTakeFirstOrThrow();
    tujuanId = tujuan.drafId;
  } else {
    ({ id: tujuanId } = await trx
      .insertInto("versi_penawaran")
      .values({ ...isiKolom, penawaran_id: tujuan.penawaranId, nomor_versi: tujuan.nomorVersi, dibuat_pada: sekarang, dibuat_oleh: pelakuId })
      .returning("id")
      .executeTakeFirstOrThrow());
  }
  const isi: IsiPenawaran = {
    baris: asal.baris.map((b) => ({
      itemInquiryId: b.itemInquiryId,
      jalur: b.jalur,
      kodeProduk: b.kodeProduk,
      idVarian: b.idVarian,
      deskripsi: b.deskripsi,
      spesifikasi: b.spesifikasi,
      ukuran: b.ukuran,
      jumlah: b.jumlah,
      satuan: b.satuan,
      hargaSatuanRp: b.hargaSatuanRp,
      sumberHarga: b.sumberHarga,
    })),
    biayaTambahan: asal.biayaTambahan,
    diskon: null,
    termin: asal.termin.map((t) => ({ nama: t.nama, persenBp: t.persenBp, syarat: t.syarat, wajibFotoBukti: t.wajibFotoBukti })),
    berlakuSampai: asal.berlakuSampai,
    ketentuan: asal.ketentuan,
    catatan: asal.catatan,
  };
  const varian = new Map(
    (
      await trx.selectFrom("item_penawaran").select(["kode_varian", "varian_produk_id"]).where("versi_penawaran_id", "=", asalId).execute()
    ).flatMap((b) => (b.kode_varian === null || b.varian_produk_id === null ? [] : [[b.kode_varian, b.varian_produk_id] as const])),
  );
  const hitung: HasilHitung = {
    subtotalRp: asal.subtotalRp,
    diskonRp: asal.diskon?.nominalRp ?? 0,
    totalRp: asal.totalRp,
    terminRp: asal.termin.map((t) => t.nominalRp),
  };
  await tulisIsi(trx, tujuanId, isi, hitung, varian, pelakuId, sekarang);
  return tujuanId;
}

/** POST /api/v1/penawaran/{id}/versi-baru: salin versi terakhir yang sudah terkirim menjadi versi DRAF berikutnya. */
export async function versiBaruPenawaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuPenawaran,
  id: string,
  isiMentah: unknown,
  opsi: OpsiPenawaran = {},
): Promise<{ penawaran: Penawaran }> {
  const permintaan = validasi(skemaPermintaanTanpaIsi, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const { baruId } = await denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: permintaan.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `versiBaruPenawaran ${id}`, isi: permintaan }, async () => {
      const v = await kunciVersi(trx, id);
      const terakhir = await trx
        .selectFrom("versi_penawaran")
        .select(["id", "nomor_versi", "status"])
        .where("penawaran_id", "=", v.penawaran_id)
        .orderBy("nomor_versi", "desc")
        .forUpdate()
        .executeTakeFirstOrThrow();
      if (terakhir.id !== v.id) throw buatGalat("VALIDASI_GAGAL", `Buat versi baru dari versi terakhir (versi ${String(terakhir.nomor_versi)}).`);
      if (v.status === "DRAF") throw buatGalat("VALIDASI_GAGAL", "Versi ini masih draf; ubah langsung tanpa versi baru.");
      if (v.status === "DISETUJUI") throw buatGalat("VALIDASI_GAGAL", "Penawaran yang sudah disetujui pelanggan tidak bisa dibuat versi baru.");
      await pastikanRevisiLewatPerubahan(trx, v.penawaran_id, null);

      const { penawaran: asal } = await bacaPenawaran(trx, id, sekarang);
      const baru = { id: await salinIsiVersi(trx, id, { penawaranId: v.penawaran_id, nomorVersi: v.nomor_versi + 1 }, pelaku.id, sekarang) };
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "PENAWARAN_VERSI_BARU",
        jenisObjek: "PENAWARAN",
        objekId: baru.id,
        dataSebelum: { versiId: id, versi: v.nomor_versi, status: statusEfektif(v.status, asal.persetujuan, asal.berlakuSampai, tanggalWib(sekarang)) },
        dataSesudah: { nomor: v.nomor, versi: v.nomor_versi + 1 },
        perangkat: opsi.perangkat ?? null,
      });
      return { baruId: baru.id };
    }),
  );
  return bacaPenawaran(db, baruId, sekarang);
}
