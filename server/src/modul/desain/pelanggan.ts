import type { Kysely, Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { skemaPermintaanKeputusanDesain, type DesainPelanggan, type TautanDesainPelanggan } from "@/kontrak/desain-pelanggan/kontrak";
import { catatAudit } from "@/modul/audit/layanan";
import { buatUrlUnduh } from "@/modul/berkas/tanda";
import { POLA_UUID } from "@/modul/pesanan/baca";
import { PembatasLaju } from "@/modul/status-pesanan/status-publik";
import { hashKode, kodeValid } from "@/modul/tautan/kode";
import type { KlienPelanggan } from "@/modul/tautan/penawaran";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { hitungRevisi } from "./aturan";
import { bacaBerkasVersi } from "./baca";
import { pindahPekerjaanDesain } from "./simpan";

/**
 * Draf desain untuk pelanggan lewat tautan desain (TASK-051; kontrak `desain-pelanggan`; DSN-02 sampai DSN-04; N71).
 *
 * - Kode salah atau dicabut selalu `TIDAK_DITEMUKAN` dan dihitung per IP, seperti tautan penawaran dan unggah.
 * - Keputusan menyebut versi yang dilihat; versi lain atau yang sudah diputuskan ditolak `DESAIN_BERUBAH`.
 * - Setuju: Jalur Cetak menunggu cek siap cetak, Jalur Proyek langsung final. Minta revisi: pekerjaan pesanan kembali
 *   ke `PROSES_DESAIN` dengan catatan pelanggan. Keputusan menyimpan versi, waktu, IP, dan perangkat (DSN-04).
 */

type Db = Kysely<Basisdata>;
type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

const BATAS_GAGAL = 10;
const JENDELA_MS = 15 * 60_000;
const PESAN_TIDAK_DITEMUKAN = "Tautan desain tidak ditemukan atau sudah diganti. Minta tautan baru lewat WhatsApp DAD.";

function pembatasBawaan(): PembatasLaju {
  const wadah = globalThis as unknown as { "dad:pembatas-tautan-desain"?: PembatasLaju };
  wadah["dad:pembatas-tautan-desain"] ??= new PembatasLaju(BATAS_GAGAL, JENDELA_MS);
  return wadah["dad:pembatas-tautan-desain"];
}

async function cariTautan(db: DbAtauTrx, kode: string, klien: KlienPelanggan): Promise<{ tautanId: string; pesananId: string }> {
  const pembatas = klien.pembatas ?? pembatasBawaan();
  if (!pembatas.boleh(klien.ip)) throw buatGalat("TERLALU_BANYAK_PERMINTAAN");
  const t = kodeValid(kode)
    ? await db
        .selectFrom("tautan_pelanggan")
        .select(["id", "pesanan_id"])
        .where("kode_hash", "=", hashKode(kode))
        .where("jenis", "=", "DESAIN")
        .where("dicabut_pada", "is", null)
        .executeTakeFirst()
    : undefined;
  if (t === undefined || t.pesanan_id === null) {
    pembatas.catatGagal(klien.ip);
    throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  }
  return { tautanId: t.id, pesananId: t.pesanan_id };
}

type StatusPelanggan = DesainPelanggan["status"];

async function susun(db: DbAtauTrx, pesananId: string, sekarang: Date): Promise<TautanDesainPelanggan> {
  const p = await db
    .selectFrom("pesanan as p")
    .leftJoin("versi_penawaran as vp", "vp.id", "p.versi_penawaran_id")
    .select(["p.nomor", "p.judul", "p.nama_pelanggan", "vp.jatah_revisi"])
    .where("p.id", "=", pesananId)
    .executeTakeFirst();
  if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  const desain = await db
    .selectFrom("pekerjaan_desain as d")
    .innerJoin("pekerjaan as k", "k.id", "d.pekerjaan_id")
    .select(["d.id", "d.jalur", "d.status", "k.status as status_pekerjaan"])
    .where("d.pesanan_id", "=", pesananId)
    .where("k.status", "<>", "DIBATALKAN")
    .orderBy("d.jalur")
    .execute();
  const versi = desain.length === 0
    ? []
    : await db
        .selectFrom("versi_desain as v")
        .leftJoin("keputusan_desain as kd", "kd.versi_id", "v.id")
        .select(["v.id", "v.desain_id", "v.nomor", "v.status", "v.catatan_desainer", "v.dikirim_pada", "kd.keputusan", "kd.catatan", "kd.pada"])
        .where(
          "v.desain_id",
          "in",
          desain.map((d) => d.id),
        )
        .orderBy("v.nomor", "desc")
        .execute();
  const terkirim = versi.filter((v) => v.status !== "DRAF");
  const berkas = await bacaBerkasVersi(
    db,
    terkirim.map((v) => v.id),
  );
  return {
    pesanan: { nomor: p.nomor, judul: p.judul },
    namaPelanggan: p.nama_pelanggan,
    desain: desain.map((d) => {
      const milik = versi.filter((v) => v.desain_id === d.id);
      const kirim = terkirim.find((v) => v.desain_id === d.id);
      const revisi = hitungRevisi(
        milik.map((v) => v.status),
        p.jatah_revisi,
        d.status,
      );
      // Desain final tampil sebagai disetujui; pelanggan tidak perlu tahu cek siap cetak internal.
      const status: StatusPelanggan = d.status === "FINAL" ? "DISETUJUI" : d.status;
      return {
        id: d.id,
        jalur: d.jalur,
        status,
        versi:
          kirim === undefined || kirim.dikirim_pada === null
            ? null
            : {
                nomor: kirim.nomor,
                catatanDesainer: kirim.catatan_desainer,
                dikirimPada: waktuWib(kirim.dikirim_pada),
                berkas: (berkas.get(kirim.id) ?? []).map((b) => ({
                  nama: b.nama_asli,
                  tipe: b.tipe as "image/jpeg" | "image/png" | "image/webp" | "application/pdf",
                  ukuranByte: Number(b.ukuran_byte),
                  url: buatUrlUnduh(b.id, sekarang),
                })),
              },
        revisi: { dipakai: revisi.dipakai, jatah: revisi.jatah, sisa: revisi.jatah === null ? null : Math.max(0, revisi.jatah - revisi.dipakai) },
        menungguBiayaTambahan: revisi.menungguBiayaTambahan,
        bolehPutuskan: d.status === "MENUNGGU_PERSETUJUAN" && kirim?.status === "MENUNGGU_PERSETUJUAN" && d.status_pekerjaan === "MENUNGGU_PERSETUJUAN_DESAIN",
        riwayat: milik.flatMap((v) =>
          v.keputusan === null || v.pada === null ? [] : [{ versi: v.nomor, keputusan: v.keputusan, catatan: v.catatan, pada: waktuWib(v.pada) }],
        ),
      };
    }),
  };
}

/** GET /api/v1/tautan/{kode}/desain. */
export async function lihatDesainPelanggan(db: Db, kode: string, klien: KlienPelanggan): Promise<{ tautanDesain: TautanDesainPelanggan }> {
  const { pesananId } = await cariTautan(db, kode, klien);
  return { tautanDesain: await susun(db, pesananId, klien.sekarang ?? new Date()) };
}

/** POST /api/v1/tautan/{kode}/desain/keputusan. */
export async function putuskanDesainPelanggan(
  db: Db,
  kode: string,
  isiMentah: unknown,
  klien: KlienPelanggan,
): Promise<{ tautanDesain: TautanDesainPelanggan }> {
  const sekarang = klien.sekarang ?? new Date();
  const { tautanId, pesananId } = await cariTautan(db, kode, klien);
  const isi = validasi(skemaPermintaanKeputusanDesain, isiMentah);
  const catatan = isi.catatan === null || isi.catatan === "" ? null : isi.catatan;
  return denganTransaksi(db, async (trx) => {
    const d = POLA_UUID.test(isi.desainId)
      ? await trx
          .selectFrom("pekerjaan_desain as d")
          .innerJoin("pekerjaan as k", "k.id", "d.pekerjaan_id")
          .innerJoin("pesanan as p", "p.id", "d.pesanan_id")
          .select(["d.id", "d.pesanan_id", "d.pekerjaan_id", "d.jalur", "d.status", "k.status as status_pekerjaan", "p.nomor"])
          .where("d.id", "=", isi.desainId)
          .where("d.pesanan_id", "=", pesananId)
          .forUpdate("d")
          .executeTakeFirst()
      : undefined;
    if (d === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Desain tidak ditemukan di pesanan ini.");
    const v = await trx
      .selectFrom("versi_desain")
      .select(["id", "nomor", "status"])
      .where("desain_id", "=", d.id)
      .orderBy("nomor", "desc")
      .forUpdate()
      .executeTakeFirst();
    if (
      d.status !== "MENUNGGU_PERSETUJUAN" ||
      d.status_pekerjaan !== "MENUNGGU_PERSETUJUAN_DESAIN" ||
      v?.status !== "MENUNGGU_PERSETUJUAN" ||
      v.nomor !== isi.versi
    ) {
      throw buatGalat("DESAIN_BERUBAH");
    }
    await trx
      .insertInto("keputusan_desain")
      .values({ versi_id: v.id, keputusan: isi.keputusan, catatan, tautan_id: tautanId, alamat_ip: klien.ip, perangkat: klien.perangkat, pada: sekarang })
      .execute();
    const setuju = isi.keputusan === "SETUJU";
    await trx
      .updateTable("versi_desain")
      .set({ status: setuju ? "DISETUJUI" : "REVISI_DIMINTA", diputuskan_pada: sekarang })
      .where("id", "=", v.id)
      .execute();
    const statusBaru = setuju ? (d.jalur === "CETAK" ? "DISETUJUI" : "FINAL") : "REVISI_DIMINTA";
    await trx
      .updateTable("pekerjaan_desain")
      .set((eb) => ({ status: statusBaru, diubah_pada: sekarang, diubah_oleh: null, versi: eb("versi", "+", 1) }))
      .where("id", "=", d.id)
      .execute();
    if (!setuju) await pindahPekerjaanDesain(trx, d, "PROSES_DESAIN", "MINTA_REVISI_DESAIN", catatan, null, sekarang);
    await catatAudit(trx, {
      pelakuId: null,
      tindakan: setuju ? "DESAIN_DISETUJUI_PELANGGAN" : "DESAIN_REVISI_DIMINTA_PELANGGAN",
      jenisObjek: "PEKERJAAN_DESAIN",
      objekId: d.id,
      dataSebelum: { status: d.status },
      dataSesudah: { pesanan: d.nomor, jalur: d.jalur, versi: v.nomor, status: statusBaru, tautanId, alamatIp: klien.ip },
      alasan: catatan,
      perangkat: klien.perangkat,
    });
    return { tautanDesain: await susun(trx, pesananId, sekarang) };
  });
}
