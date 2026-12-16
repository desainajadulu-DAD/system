import type { Kysely, Transaction } from "kysely";
import type { Basisdata, StatusQcDb } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPermintaanHasilQc, TIPE_FOTO_QC, type DetailQc } from "@/kontrak/qc/kontrak";
import type { StatusPesanan } from "@/komponen/status-pesanan";
import { catatAudit } from "@/modul/audit/layanan";
import { catatBerkas, hapusIsiYatim, tulisIsi, type BarisBerkas } from "@/modul/berkas/layanan";
import { deteksiTipe } from "@/modul/berkas/jenis";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatInvoicePelunasanOtomatis } from "@/modul/keuangan/invoice/simpan";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { bacaHak, danaPesanan, POLA_UUID, type PelakuPesanan } from "@/modul/pesanan/baca";
import { ATURAN_TINDAKAN } from "@/modul/pesanan/mesin-status";
import { pindahkanPekerjaan, type BarisPekerjaan } from "@/modul/pesanan/pindah-pekerjaan";
import { buatGalat, validasi } from "@/umum/galat";
import { ALASAN_HANYA_LIHAT } from "./aturan";
import { bacaBarisQc, detailQc, pastikanTerlihat, pilihanPenanggungJawab, statusQc } from "./baca";

/**
 * Tindakan pemeriksa QC (TASK-053; kontrak `qc`; QC-02 sampai QC-05; U12; keputusan N72).
 *
 * - Hak: `QC KELOLA` dan jalur terlihat peran. Manager hanya melihat.
 * - Foto bukti dikirim langsung per putaran; foto sama (hash sama) tidak berlipat dan tidak menaikkan `versiData`.
 * - Hasil `LULUS` memindahkan pekerjaan ke menunggu pelunasan atau siap diserahkan (sisa tagihan nol), dan
 *   menerbitkan invoice pelunasan otomatis bila seluruh pesanan menunggu pelunasan (QC-05).
 * - Hasil `PERBAIKAN` memindahkan pekerjaan ke perbaikan dengan alasan dan penanggung jawab; tindakan pesanan
 *   "Perbaikan selesai" mengembalikannya ke QC dengan putaran baru (U12).
 * - Hasil `TOLAK` mengajukan permintaan keputusan Manager (Owner bila Manager yang menolak, `QC_TOLAK`); pekerjaan
 *   tetap di QC sehingga barang tidak bisa diserahkan.
 */

type Db = Kysely<Basisdata>;
type Trx = Transaction<Basisdata>;
type Respons = { qc: DetailQc };

export interface OpsiQc {
  sekarang?: Date;
  perangkat?: string | null;
}

const EKSTENSI_FOTO: Record<(typeof TIPE_FOTO_QC)[number], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Kunci QC untuk diubah: terlihat, pelaku berhak kelola, menunggu pemeriksaan, pekerjaan masih di QC. */
async function kunciQc(trx: Trx, pelaku: PelakuPesanan, id: string, versiData: number | null) {
  const q = pastikanTerlihat(await bacaBarisQc(trx, id, true), pelaku.peran);
  if (!(await bacaHak(trx, pelaku.peran)).modulKelola.has("QC")) throw buatGalat("AKSES_DITOLAK", ALASAN_HANYA_LIHAT);
  if (statusQc(q) !== "MENUNGGU" || q.status_pekerjaan !== "QC") {
    throw buatGalat("TRANSISI_TIDAK_SAH", "QC ini tidak sedang menunggu pemeriksaan. Muat ulang halaman.");
  }
  if (versiData !== null && q.versi !== versiData) throw buatGalat("QC_SUDAH_DIUBAH");
  return q;
}

// ---------------------------------------------------------------------------------------------
// Foto bukti (QC-04)
// ---------------------------------------------------------------------------------------------

export async function unggahFotoQc(db: Db, pelaku: PelakuPesanan, id: string, isi: Uint8Array, opsi: OpsiQc = {}): Promise<Respons> {
  const sekarang = opsi.sekarang ?? new Date();
  const tipe = deteksiTipe(isi);
  if (tipe === null || !(TIPE_FOTO_QC as readonly string[]).includes(tipe)) throw buatGalat("BERKAS_TIDAK_DIDUKUNG", "Foto bukti QC harus JPG, PNG, atau WEBP.");
  // Periksa dulu sebelum menulis ke disk agar QC yang tidak boleh diubah tidak meninggalkan berkas.
  await denganTransaksi(db, (trx) => kunciQc(trx, pelaku, id, null));
  const tertulis = await tulisIsi(isi, sekarang);
  try {
    const { hasil, pakaiIsi } = await denganTransaksi(db, async (trx): Promise<{ hasil: Respons; pakaiIsi: boolean }> => {
      const q = await kunciQc(trx, pelaku, id, null);
      const sama = await trx
        .selectFrom("foto_qc as f")
        .innerJoin("berkas as b", "b.id", "f.berkas_id")
        .select("f.id")
        .where("f.qc_id", "=", q.id)
        .where("f.putaran", "=", q.putaran)
        .where("b.hash_sha256", "=", tertulis.hash)
        .executeTakeFirst();
      if (sama !== undefined) return { hasil: await detailQc(trx, pelaku, q.id, sekarang), pakaiIsi: false };
      const b = await catatBerkas(
        trx,
        {
          jenis: "FOTO_QC",
          pesananId: q.pesanan_id,
          nama: `foto-qc-${q.nomor_spk}-putaran-${String(q.putaran)}.${EKSTENSI_FOTO[tipe as keyof typeof EKSTENSI_FOTO]}`,
          tipe,
          isi,
          sekarang,
          pengunggah: { stafId: pelaku.id },
        },
        tertulis,
      );
      const foto = await trx
        .insertInto("foto_qc")
        .values({ qc_id: q.id, berkas_id: b.id, putaran: q.putaran, oleh: pelaku.id, pada: sekarang })
        .returning("id")
        .executeTakeFirstOrThrow();
      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "QC_FOTO_DIUNGGAH",
        jenisObjek: "PEMERIKSAAN_QC",
        objekId: q.id,
        dataSesudah: { spk: q.nomor_spk, putaran: q.putaran, fotoId: foto.id, berkasId: b.id, ukuranByte: isi.byteLength },
        perangkat: opsi.perangkat ?? null,
      });
      return { hasil: await detailQc(trx, pelaku, q.id, sekarang), pakaiIsi: true };
    });
    if (!pakaiIsi) await hapusIsiYatim(tertulis.kunci);
    return hasil;
  } catch (e) {
    await hapusIsiYatim(tertulis.kunci);
    throw e;
  }
}

/** Isi foto QC untuk GET `/api/v1/qc/{id}/foto/{fotoId}`; cukup QC LIHAT dan jalur terlihat. */
export async function berkasFotoQc(db: Db, pelaku: PelakuPesanan, qcId: string, fotoId: string): Promise<BarisBerkas | undefined> {
  const q = pastikanTerlihat(await bacaBarisQc(db, qcId), pelaku.peran);
  if (!POLA_UUID.test(fotoId)) return undefined;
  return db
    .selectFrom("foto_qc as f")
    .innerJoin("berkas as b", "b.id", "f.berkas_id")
    .selectAll("b")
    .where("f.id", "=", fotoId)
    .where("f.qc_id", "=", q.id)
    .executeTakeFirst();
}

// ---------------------------------------------------------------------------------------------
// Hasil QC (QC-03)
// ---------------------------------------------------------------------------------------------

const LABEL_HASIL = { LULUS: "Lulus", PERBAIKAN: "Perlu perbaikan", TOLAK: "Ditolak" } as const;

export async function simpanHasilQc(db: Db, pelaku: PelakuPesanan, id: string, isiMentah: unknown, opsi: OpsiQc = {}): Promise<Respons> {
  const isi = validasi(skemaPermintaanHasilQc, isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `hasilQc ${id}`, isi }, async () => {
      const q = await kunciQc(trx, pelaku, id, isi.versiData);

      // Satu baris untuk setiap butir checklist QC ini, tidak kurang dan tidak lebih.
      const butir = await trx.selectFrom("butir_qc").select(["id", "nama"]).where("qc_id", "=", q.id).execute();
      const idButir = new Set(butir.map((b) => b.id));
      if (isi.butir.length !== butir.length || !isi.butir.every((b) => idButir.has(b.butirId))) {
        throw buatGalat("VALIDASI_GAGAL", "Isi semua butir checklist QC ini. Muat ulang halaman bila checklist berbeda.");
      }
      if (q.foto_wajib) {
        const foto = await trx.selectFrom("foto_qc").select("id").where("qc_id", "=", q.id).where("putaran", "=", q.putaran).executeTakeFirst();
        if (foto === undefined) throw buatGalat("QC_FOTO_WAJIB");
      }
      let penanggungJawab: { id: string; nama: string } | null = null;
      if (isi.hasil === "PERBAIKAN") {
        penanggungJawab = (await pilihanPenanggungJawab(trx, q.jalur)).find((o) => o.id === isi.penanggungJawabId) ?? null;
        if (penanggungJawab === null) throw buatGalat("VALIDASI_GAGAL", "Pilih penanggung jawab perbaikan dari tim jalur ini.");
      }
      const tidakSesuai = isi.butir.filter((b) => !b.sesuai).map((b) => ({ butirId: b.butirId, catatan: b.catatan ?? "" }));

      let persetujuanId: string | null = null;
      if (isi.hasil === "TOLAK") {
        const pengajuan = await ajukanPersetujuan(
          trx,
          pelaku,
          {
            jenis: "QC_TOLAK",
            ringkasan: `QC ${q.nomor_spk} ditolak: ${isi.alasan ?? ""}`.slice(0, 200),
            nominalRp: null,
            rujukan: { jenis: "PEMERIKSAAN_QC", id: q.id, nomor: q.nomor_spk },
            rincian: [
              { label: "Pesanan", nilai: q.nomor_pesanan },
              { label: "Jalur", nilai: q.jalur === "CETAK" ? "Cetak" : "Proyek" },
              { label: "Putaran", nilai: String(q.putaran) },
              { label: "Alasan", nilai: isi.alasan ?? "-" },
              ...tidakSesuai.slice(0, 20).map((t) => ({ label: (butir.find((b) => b.id === t.butirId)?.nama ?? "Butir").slice(0, 100), nilai: t.catatan.slice(0, 500) })),
            ],
            lampiran: [],
          },
          { sekarang },
        );
        persetujuanId = pengajuan.perluPersetujuan ? pengajuan.id : null;
      }

      await trx
        .insertInto("hasil_qc")
        .values({
          qc_id: q.id,
          putaran: q.putaran,
          hasil: isi.hasil,
          alasan: isi.alasan,
          penanggung_jawab_id: penanggungJawab?.id ?? null,
          butir_tidak_sesuai: JSON.stringify(tidakSesuai),
          persetujuan_id: persetujuanId,
          oleh: pelaku.id,
          pada: sekarang,
        })
        .execute();
      const statusBaru: StatusQcDb = isi.hasil === "LULUS" ? "LULUS" : isi.hasil === "PERBAIKAN" ? "PERBAIKAN" : "MENUNGGU_KEPUTUSAN";
      await trx
        .updateTable("pemeriksaan_qc")
        .set({ status: statusBaru, pemeriksa_id: pelaku.id, diubah_pada: sekarang, diubah_oleh: pelaku.id, versi: q.versi + 1 })
        .where("id", "=", q.id)
        .execute();

      let statusPesanan: StatusPesanan | null = null;
      let invoice: { id: string; nomor: string | null } | null = null;
      if (isi.hasil !== "TOLAK") {
        const p = await trx.selectFrom("pesanan").select(["id", "status", "total_rp", "dp_syarat_rp"]).where("id", "=", q.pesanan_id).forUpdate().executeTakeFirstOrThrow();
        const semua = (await trx
          .selectFrom("pekerjaan")
          .select(["id", "jalur", "status"])
          .where("pesanan_id", "=", p.id)
          .orderBy("jalur")
          .forUpdate()
          .execute()) as BarisPekerjaan[];
        const target = semua.find((k) => k.id === q.pekerjaan_id);
        if (target?.status !== "QC") throw buatGalat("TRANSISI_TIDAK_SAH", "Pekerjaan ini sudah tidak di QC.");
        const kode = isi.hasil === "LULUS" ? "LULUS_QC" : "PERLU_PERBAIKAN";
        const dana = await danaPesanan(trx, p.id, Number(p.total_rp), Number(p.dp_syarat_rp ?? 0));
        const tujuan = ATURAN_TINDAKAN[kode].tujuan(dana);
        statusPesanan = await pindahkanPekerjaan(trx, {
          pesanan: p,
          semua,
          target,
          tujuan,
          kode,
          catatan: isi.hasil === "PERBAIKAN" ? isi.alasan : null,
          pelakuId: pelaku.id,
          sekarang,
        });
        if (statusPesanan === "MENUNGGU_PELUNASAN") invoice = await buatInvoicePelunasanOtomatis(trx, p.id, sekarang);
      }

      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: "QC_HASIL_DISIMPAN",
        jenisObjek: "PEMERIKSAAN_QC",
        objekId: q.id,
        dataSebelum: { status: "MENUNGGU", putaran: q.putaran },
        dataSesudah: {
          spk: q.nomor_spk,
          hasil: isi.hasil,
          label: LABEL_HASIL[isi.hasil],
          putaran: q.putaran,
          butirTidakSesuai: tidakSesuai.length,
          penanggungJawabId: penanggungJawab?.id ?? null,
          persetujuanId,
          statusPesanan,
          invoicePelunasanId: invoice?.id ?? null,
        },
        alasan: isi.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return detailQc(trx, pelaku, q.id, sekarang);
    }),
  );
}
