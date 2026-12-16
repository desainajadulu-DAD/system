import type { Kysely, Transaction } from "kysely";
import type { Basisdata, JenisFotoSerahTerimaDb } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  caraUntukJalur,
  DAFTAR_JENIS_FOTO_SERAH_TERIMA,
  skemaPermintaanSerahkan,
  TIPE_FOTO_SERAH_TERIMA,
  type DetailSerahTerima,
} from "@/kontrak/serah-terima/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { catatBerkas, hapusIsiYatim, tulisIsi, type BarisBerkas } from "@/modul/berkas/layanan";
import { deteksiTipe } from "@/modul/berkas/jenis";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { bacaHak, POLA_UUID, type PelakuPesanan } from "@/modul/pesanan/baca";
import { buatGalat, validasi } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { ALASAN_BELUM_SIAP, ALASAN_HANYA_LIHAT_SERAH, ALASAN_TERKUNCI, STATUS_PEKERJAAN_SERAH, statusDariJumlah } from "./aturan";
import { bacaBarisSerahTerima, detailSerahTerima, itemSerahTerima, pastikanTerlihat, statusBayar, type BarisSerahTerima } from "./baca";

/**
 * Tindakan petugas serah terima (TASK-054; kontrak `serah-terima`; SRT-01 sampai SRT-05; U07; keputusan N66 dan N74).
 *
 * - Hak: `SRT KELOLA` dan jalur terlihat peran. Manager hanya melihat.
 * - Foto dikirim langsung; foto sama (hash sama) yang belum dipakai penyerahan tidak berlipat dan tidak menaikkan
 *   `versiData`. Foto sebelum dan sesudah hanya untuk Jalur Proyek.
 * - Penyerahan ditolak `SERAH_TERIMA_TERKUNCI` selama saldo pesanan belum nol (R08, U07); tempo belum ada (G5).
 *   Jumlah per item boleh sebagian sampai sisa (SRT-04); status menjadi `SELESAI` bila semua item habis.
 * - Tanda tangan pelanggan disimpan sebagai berkas PNG; instalasi mencatat salinan lokasi di `log_instalasi`; garansi
 *   mulai hari itu bila penawaran mencantumkan garansi (lamanya belum diatur, tidak dikarang).
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;
type Respons = { serahTerima: DetailSerahTerima };

export interface OpsiSerahTerima {
  sekarang?: Date;
  perangkat?: string | null;
}

const EKSTENSI_FOTO: Record<(typeof TIPE_FOTO_SERAH_TERIMA)[number], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Kunci serah terima untuk diubah: terlihat, pelaku berhak kelola, belum selesai, pekerjaan masih aktif. */
async function kunciSerahTerima(trx: Trx, pelaku: PelakuPesanan, id: string): Promise<BarisSerahTerima> {
  const st = pastikanTerlihat(await bacaBarisSerahTerima(trx, id, true), pelaku.peran);
  if (!(await bacaHak(trx, pelaku.peran)).modulKelola.has("SRT")) throw buatGalat("AKSES_DITOLAK", ALASAN_HANYA_LIHAT_SERAH);
  if (st.status === "SELESAI" || !(STATUS_PEKERJAAN_SERAH as readonly string[]).includes(st.status_pekerjaan)) {
    throw buatGalat("TRANSISI_TIDAK_SAH", "Serah terima ini sudah selesai atau pesanannya tidak aktif. Muat ulang halaman.");
  }
  return st;
}

// ---------------------------------------------------------------------------------------------
// Foto barang, sebelum, dan sesudah instalasi
// ---------------------------------------------------------------------------------------------

export function bacaJenisFoto(nilai: string | null): JenisFotoSerahTerimaDb {
  const jenis = (nilai ?? "").trim().toUpperCase();
  if (!(DAFTAR_JENIS_FOTO_SERAH_TERIMA as readonly string[]).includes(jenis)) {
    throw buatGalat("VALIDASI_GAGAL", "Jenis foto wajib diisi: BARANG, SEBELUM, atau SESUDAH.");
  }
  return jenis as JenisFotoSerahTerimaDb;
}

export async function unggahFotoSerahTerima(
  db: Db,
  pelaku: PelakuPesanan,
  id: string,
  jenis: JenisFotoSerahTerimaDb,
  isi: Uint8Array,
  opsi: OpsiSerahTerima = {},
): Promise<Respons> {
  const sekarang = opsi.sekarang ?? new Date();
  const tipe = deteksiTipe(isi);
  if (tipe === null || !(TIPE_FOTO_SERAH_TERIMA as readonly string[]).includes(tipe)) {
    throw buatGalat("BERKAS_TIDAK_DIDUKUNG", "Foto serah terima harus JPG, PNG, atau WEBP.");
  }
  const periksa = async (trx: Trx): Promise<BarisSerahTerima> => {
    const st = await kunciSerahTerima(trx, pelaku, id);
    if (jenis !== "BARANG" && st.jalur !== "PROYEK") throw buatGalat("VALIDASI_GAGAL", "Foto sebelum dan sesudah hanya untuk instalasi Jalur Proyek.");
    return st;
  };
  // Periksa dulu sebelum menulis ke disk agar serah terima yang tidak boleh diubah tidak meninggalkan berkas.
  await denganTransaksi(db, periksa);
  const tertulis = await tulisIsi(isi, sekarang);
  try {
    const { hasil, pakaiIsi } = await denganTransaksi(db, async (trx): Promise<{ hasil: Respons; pakaiIsi: boolean }> => {
      const st = await periksa(trx);
      const sama = await trx
        .selectFrom("foto_serah_terima as f")
        .innerJoin("berkas as b", "b.id", "f.berkas_id")
        .select("f.id")
        .where("f.serah_terima_id", "=", st.id)
        .where("f.jenis", "=", jenis)
        .where("f.penyerahan_id", "is", null)
        .where("b.hash_sha256", "=", tertulis.hash)
        .executeTakeFirst();
      if (sama !== undefined) return { hasil: await detailSerahTerima(trx, pelaku, st.id), pakaiIsi: false };
      const b = await catatBerkas(
        trx,
        {
          jenis: "FOTO_SERAH_TERIMA",
          pesananId: st.pesanan_id,
          nama: `foto-serah-terima-${st.nomor_pesanan}-${jenis.toLowerCase()}.${EKSTENSI_FOTO[tipe as keyof typeof EKSTENSI_FOTO]}`,
          tipe,
          isi,
          sekarang,
          pengunggah: { stafId: pelaku.id },
        },
        tertulis,
      );
      const foto = await trx
        .insertInto("foto_serah_terima")
        .values({ serah_terima_id: st.id, berkas_id: b.id, jenis, oleh: pelaku.id, pada: sekarang })
        .returning("id")
        .executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "SERAH_TERIMA_FOTO_DIUNGGAH",
        jenisObjek: "SERAH_TERIMA",
        objekId: st.id,
        dataSesudah: { pesanan: st.nomor_pesanan, jenis, fotoId: foto.id, berkasId: b.id, ukuranByte: isi.byteLength },
        perangkat: opsi.perangkat ?? null,
      });
      return { hasil: await detailSerahTerima(trx, pelaku, st.id), pakaiIsi: true };
    });
    if (!pakaiIsi) await hapusIsiYatim(tertulis.kunci);
    return hasil;
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
}

/** Isi foto untuk GET `/api/v1/serah-terima/{id}/foto/{fotoId}`; cukup SRT LIHAT dan jalur terlihat. */
export async function berkasFotoSerahTerima(db: Db, pelaku: PelakuPesanan, id: string, fotoId: string): Promise<BarisBerkas | undefined> {
  const st = pastikanTerlihat(await bacaBarisSerahTerima(db, id), pelaku.peran);
  if (!POLA_UUID.test(fotoId)) return undefined;
  return db
    .selectFrom("foto_serah_terima as f")
    .innerJoin("berkas as b", "b.id", "f.berkas_id")
    .selectAll("b")
    .where("f.id", "=", fotoId)
    .where("f.serah_terima_id", "=", st.id)
    .executeTakeFirst();
}

/** Gambar tanda tangan untuk GET `/api/v1/serah-terima/{id}/tanda-tangan/{penyerahanId}`; hanya staf berhak. */
export async function berkasTandaTangan(db: Db, pelaku: PelakuPesanan, id: string, penyerahanId: string): Promise<BarisBerkas | undefined> {
  const st = pastikanTerlihat(await bacaBarisSerahTerima(db, id), pelaku.peran);
  if (!POLA_UUID.test(penyerahanId)) return undefined;
  return db
    .selectFrom("penyerahan as y")
    .innerJoin("berkas as b", "b.id", "y.tanda_tangan_berkas_id")
    .selectAll("b")
    .where("y.id", "=", penyerahanId)
    .where("y.serah_terima_id", "=", st.id)
    .executeTakeFirst();
}

// ---------------------------------------------------------------------------------------------
// Serahkan (SRT-01 sampai SRT-04)
// ---------------------------------------------------------------------------------------------

const LABEL_CARA = { AMBIL_DI_TOKO: "Ambil di toko", EKSPEDISI: "Ekspedisi", INSTALASI: "Instalasi" } as const;

export async function serahkan(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiSerahTerima = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanSerahkan, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const png = Buffer.from(isi.tandaTanganPng, "base64");
  if (deteksiTipe(png) !== "image/png") throw buatGalat("VALIDASI_GAGAL", "Tanda tangan harus gambar PNG. Ulangi tanda tangan pelanggan.");
  // Isi tanda tangan ditulis dulu di luar transaksi; dihapus lagi bila tidak dipakai (gagal atau ulangan idempoten).
  const tertulis = await tulisIsi(png, sekarang);
  // Penanda di objek agar tetap terbaca benar setelah diubah di dalam fungsi transaksi.
  const isiDipakai = { nilai: false };
  try {
    const hasil = await denganTransaksi(db, (trx) =>
      denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `serahkan ${id}`, isi }, async () => {
        const st = await kunciSerahTerima(trx, pelaku, id);
        if (st.versi !== isi.versiData) throw buatGalat("SERAH_TERIMA_SUDAH_DIUBAH");
        await trx.selectFrom("pesanan").select("id").where("id", "=", st.pesanan_id).forUpdate().executeTakeFirstOrThrow();
        const bayar = await statusBayar(trx, st);
        if (!bayar.lunas && !bayar.tempoDisetujui) throw buatGalat("SERAH_TERIMA_TERKUNCI", ALASAN_TERKUNCI);
        if (st.status_pekerjaan !== "SIAP_DISERAHKAN") throw buatGalat("TRANSISI_TIDAK_SAH", ALASAN_BELUM_SIAP);
        if (!caraUntukJalur(st.jalur).includes(isi.cara)) throw buatGalat("VALIDASI_GAGAL", "Instalasi hanya untuk Jalur Proyek.");

        // Jumlah per item: hanya item pekerjaan ini, 1 sampai sisa yang belum diserahkan (SRT-04).
        const item = await itemSerahTerima(trx, st);
        for (const j of isi.jumlah) {
          const i = item.find((x) => x.id === j.itemId);
          if (i === undefined) throw buatGalat("VALIDASI_GAGAL", "Item tidak termasuk serah terima ini. Muat ulang halaman.");
          const sisa = i.jumlahPesanan - i.jumlahDiserahkan;
          if (j.jumlah > sisa) throw buatGalat("VALIDASI_GAGAL", `Jumlah ${i.nama} melebihi sisa yang belum diserahkan (${String(sisa)} ${i.satuan}).`);
        }

        // Foto: milik serah terima ini, belum dipakai penyerahan lain; sebelum/sesudah hanya untuk instalasi.
        const fotoId = [...new Set(isi.fotoId)];
        const foto =
          fotoId.length === 0
            ? []
            : await trx
                .selectFrom("foto_serah_terima")
                .select(["id", "jenis", "penyerahan_id"])
                .where("serah_terima_id", "=", st.id)
                .where("id", "in", fotoId.filter((f) => POLA_UUID.test(f)))
                .forUpdate()
                .execute();
        if (foto.length !== fotoId.length || foto.some((f) => f.penyerahan_id !== null)) {
          throw buatGalat("VALIDASI_GAGAL", "Ada foto yang tidak dikenal atau sudah dipakai penyerahan lain. Muat ulang halaman.");
        }
        if (isi.cara !== "INSTALASI" && foto.some((f) => f.jenis !== "BARANG")) {
          throw buatGalat("VALIDASI_GAGAL", "Foto sebelum dan sesudah hanya untuk instalasi.");
        }
        const jumlahSesudah = foto.filter((f) => f.jenis === "SESUDAH").length;
        if (isi.cara === "INSTALASI" && jumlahSesudah === 0) throw buatGalat("VALIDASI_GAGAL", "Instalasi wajib disertai foto sesudah.");

        const ttd = await catatBerkas(
          trx,
          { jenis: "TANDA_TANGAN", pesananId: st.pesanan_id, nama: `tanda-tangan-${st.nomor_pesanan}.png`, tipe: "image/png", isi: png, sekarang, pengunggah: { stafId: pelaku.id } },
          tertulis,
        );
        isiDipakai.nilai = true;
        const y = await trx
          .insertInto("penyerahan")
          .values({
            serah_terima_id: st.id,
            cara: isi.cara,
            nomor_resi: isi.nomorResi,
            kurir: isi.cara === "EKSPEDISI" ? isi.kurir : null,
            kondisi: isi.kondisi,
            catatan_kondisi: isi.catatanKondisi,
            nama_penerima: isi.namaPenerima,
            tanda_tangan_berkas_id: ttd.id,
            oleh: pelaku.id,
            pada: sekarang,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await trx
          .insertInto("item_serah_terima")
          .values(isi.jumlah.map((j) => ({ penyerahan_id: y.id, item_pesanan_id: j.itemId, jumlah: j.jumlah })))
          .execute();
        if (foto.length > 0) {
          await trx
            .updateTable("foto_serah_terima")
            .set({ penyerahan_id: y.id })
            .where("id", "in", foto.map((f) => f.id))
            .execute();
        }
        if (isi.cara === "INSTALASI") {
          await trx
            .insertInto("log_instalasi")
            .values({
              penyerahan_id: y.id,
              alamat: st.lokasi?.alamat ?? null,
              lintang: st.lokasi?.lintang ?? null,
              bujur: st.lokasi?.bujur ?? null,
              jadwal: st.jadwal_instalasi,
              jumlah_foto_sebelum: foto.filter((f) => f.jenis === "SEBELUM").length,
              jumlah_foto_sesudah: jumlahSesudah,
              oleh: pelaku.id,
              pada: sekarang,
            })
            .execute();
        }
        // Garansi mulai hari serah terima bila penawaran mencantumkannya (N66 i); lamanya belum diatur (N74).
        const pw = await trx
          .selectFrom("pesanan as p")
          .innerJoin("versi_penawaran as v", "v.id", "p.versi_penawaran_id")
          .select("v.garansi")
          .where("p.id", "=", st.pesanan_id)
          .executeTakeFirst();
        const ketentuan = pw?.garansi ?? null;
        const garansiMulai = ketentuan === null ? null : tanggalWib(sekarang);
        if (ketentuan !== null && garansiMulai !== null) {
          await trx.insertInto("garansi").values({ pesanan_id: st.pesanan_id, penyerahan_id: y.id, ketentuan, mulai: garansiMulai, dibuat_pada: sekarang }).execute();
        }

        const sesudah = item.map((i) => ({ ...i, jumlahDiserahkan: i.jumlahDiserahkan + (isi.jumlah.find((j) => j.itemId === i.id)?.jumlah ?? 0) }));
        const statusBaru = statusDariJumlah(sesudah);
        await trx
          .updateTable("serah_terima")
          .set({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: st.versi + 1 })
          .where("id", "=", st.id)
          .execute();
        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: "SERAH_TERIMA_DICATAT",
          jenisObjek: "SERAH_TERIMA",
          objekId: st.id,
          dataSebelum: { status: st.status },
          dataSesudah: {
            pesanan: st.nomor_pesanan,
            penyerahanId: y.id,
            cara: isi.cara,
            label: LABEL_CARA[isi.cara],
            nomorResi: isi.nomorResi,
            jumlah: isi.jumlah,
            kondisi: isi.kondisi,
            namaPenerima: isi.namaPenerima,
            fotoId: foto.map((f) => f.id),
            tandaTanganBerkasId: ttd.id,
            garansiMulai,
            status: statusBaru,
          },
          alasan: isi.catatanKondisi,
          perangkat: opsi.perangkat ?? null,
        });
        return detailSerahTerima(trx, pelaku, st.id);
      }),
    );
    // Ulangan idempoten memakai respons tersimpan, jadi isi yang baru ditulis tidak terpakai.
    if (!isiDipakai.nilai) await hapusIsiYatim(tertulis.kunci);
    return hasil;
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
}
