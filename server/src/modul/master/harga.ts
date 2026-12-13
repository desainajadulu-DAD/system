import type { Kysely } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  skemaPermintaanKeputusanHarga,
  skemaPermintaanUsulanHarga,
  type PelakuMaster,
  type UsulanHarga,
} from "@/kontrak/master/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { denganIdempotensi } from "@/modul/idempotensi/layanan";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { ajukanHarga, putuskanHarga } from "./katalog";
import { bacaProduk, jalankanAturan, riwayatHargaProduk, type OpsiMaster } from "./produk";

/**
 * Layanan daftar harga (TASK-021; F-019; MST-05; keputusan N30).
 * Aturan murni `ajukanHarga` dan `putuskanHarga` (sama dengan layar TASK-023) dijalankan di dalam transaksi
 * dengan baris produk terkunci, lalu hasilnya disimpan sebagai baris baru; harga lama tidak pernah diubah.
 */

const POLA_KODE_USULAN = /^HRG-([PW]\d{2})-(\d+)$/;

/** POST /api/v1/master/produk/{kode}/harga: Owner dan Manager. Dari Owner langsung disetujui (N30 butir d). */
export function ajukanHargaProduk(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kode: string,
  isiMentah: unknown,
  opsi: OpsiMaster = {},
): Promise<UsulanHarga> {
  const isi = skemaPermintaanUsulanHarga.parse(isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const waktu = waktuWib(sekarang);
  const tanggal = tanggalWib(sekarang);

  return denganTransaksi(db, (trx) =>
    denganIdempotensi(trx, { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `ajukanHargaProduk ${kode}`, isi }, async () => {
      const baris = (await bacaProduk(trx, kode, true)).at(0);
      if (baris === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Produk tidak ditemukan.");
      const riwayat = await riwayatHargaProduk(trx, baris.id);
      const usulan = jalankanAturan(() => ajukanHarga(baris.produk, riwayat, isi, pelaku, waktu, tanggal));

      const nomor = Number(POLA_KODE_USULAN.exec(usulan.id)?.[2]);
      const langsung = usulan.status === "DISETUJUI";
      const { id } = await trx
        .insertInto("daftar_harga")
        .values({
          kode: usulan.id,
          produk_id: baris.id,
          nomor,
          status: usulan.status,
          berlaku_mulai: usulan.berlakuMulai,
          alasan: usulan.alasan,
          diajukan_oleh: pelaku.id,
          diajukan_pada: sekarang,
          langsung_owner: langsung,
          diputuskan_oleh: langsung ? pelaku.id : null,
          diputuskan_pada: langsung ? sekarang : null,
          catatan_keputusan: usulan.keputusan?.catatan ?? null,
          dibuat_oleh: pelaku.id,
          diubah_oleh: pelaku.id,
        })
        .returning("id")
        .executeTakeFirstOrThrow();

      const varian = await trx.selectFrom("varian_produk").select(["id", "kode"]).where("produk_id", "=", baris.id).execute();
      const idVarian = new Map(varian.map((v) => [v.kode, v.id]));
      await trx
        .insertInto("item_daftar_harga")
        .values(
          usulan.tingkat.map((t) => ({
            daftar_harga_id: id,
            varian_produk_id: idVarian.get(t.idVarian) ?? "",
            jumlah_min: t.jumlahMin,
            jumlah_maks: t.jumlahMaks,
            harga_rp: t.hargaRp,
            dibuat_oleh: pelaku.id,
          })),
        )
        .execute();

      await catatAudit(trx, {
        pelakuId: pelaku.id,
        tindakan: langsung ? "HARGA_DITETAPKAN_OWNER" : "HARGA_DIAJUKAN",
        jenisObjek: "DAFTAR_HARGA",
        objekId: id,
        dataSesudah: usulan,
        alasan: usulan.alasan,
        perangkat: opsi.perangkat ?? null,
      });
      return usulan;
    }),
  );
}

/** POST /api/v1/master/harga/{id}/keputusan: hanya Owner, bukan pengaju usulan (APV-02). */
export function putuskanHargaProduk(
  db: Kysely<Basisdata>,
  pelaku: PelakuMaster,
  kodeUsulan: string,
  isiMentah: unknown,
  opsi: OpsiMaster = {},
): Promise<UsulanHarga> {
  const isi = skemaPermintaanKeputusanHarga.parse(isiMentah);
  const sekarang = opsi.sekarang ?? new Date();
  const waktu = waktuWib(sekarang);
  const kodeProduk = POLA_KODE_USULAN.exec(kodeUsulan)?.[1];
  if (kodeProduk === undefined) return Promise.reject(buatGalat("TIDAK_DITEMUKAN", "Usulan harga tidak ditemukan."));

  return denganTransaksi(db, (trx) =>
    denganIdempotensi(
      trx,
      { kunci: isi.kunciIdempotensi, penggunaId: pelaku.id, endpoint: `putuskanHargaProduk ${kodeUsulan}`, isi },
      async () => {
        // Kunci produk dulu (urutan kunci sama dengan pengajuan), karena rentang diperiksa ulang terhadap varian terkini.
        const baris = (await bacaProduk(trx, kodeProduk, true)).at(0);
        const usulanDb =
          baris === undefined
            ? undefined
            : await trx
                .selectFrom("daftar_harga")
                .select(["id"])
                .where("kode", "=", kodeUsulan)
                .forUpdate()
                .executeTakeFirst();
        if (baris === undefined || usulanDb === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Usulan harga tidak ditemukan.");
        const usulan = (await riwayatHargaProduk(trx, baris.id)).find((u) => u.id === kodeUsulan);
        if (usulan === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Usulan harga tidak ditemukan.");

        const hasil = jalankanAturan(() => putuskanHarga(baris.produk, usulan, isi, pelaku, waktu));
        await trx
          .updateTable("daftar_harga")
          .set((eb) => ({
            status: hasil.status,
            diputuskan_oleh: pelaku.id,
            diputuskan_pada: sekarang,
            catatan_keputusan: hasil.keputusan?.catatan ?? null,
            versi: eb("versi", "+", 1),
            diubah_pada: sekarang,
            diubah_oleh: pelaku.id,
          }))
          .where("id", "=", usulanDb.id)
          .executeTakeFirstOrThrow();

        await catatAudit(trx, {
          pelakuId: pelaku.id,
          tindakan: hasil.status === "DISETUJUI" ? "HARGA_DISETUJUI" : "HARGA_DITOLAK",
          jenisObjek: "DAFTAR_HARGA",
          objekId: usulanDb.id,
          dataSebelum: { status: usulan.status },
          dataSesudah: { status: hasil.status, kodeProduk, catatan: hasil.keputusan?.catatan ?? null },
          alasan: hasil.keputusan?.catatan ?? null,
          perangkat: opsi.perangkat ?? null,
        });
        return hasil;
      },
    ),
  );
}
