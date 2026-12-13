import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaUsulanHarga, type UsulanHarga } from "@/kontrak/master/kontrak";
import { waktuWib } from "@/umum/waktu";

type Koneksi = Kysely<Basisdata> | Transaction<Basisdata>;

/**
 * Baca riwayat usulan harga (TASK-021; MST-05) dalam bentuk kontrak, dikelompokkan per id produk.
 * Tidak ada usulan yang dihapus, jadi riwayat ini juga sumber harga yang berlaku (lihat `hargaBerlaku`).
 */
export async function bacaRiwayatHarga(
  db: Koneksi,
  saring: { produkId?: readonly string[]; status?: "MENUNGGU_PERSETUJUAN" } = {},
): Promise<Map<string, UsulanHarga[]>> {
  let kueri = db
    .selectFrom("daftar_harga as h")
    .innerJoin("produk as p", "p.id", "h.produk_id")
    .innerJoin("pengguna as ua", "ua.id", "h.diajukan_oleh")
    .innerJoin("peran_pengguna as ppa", "ppa.pengguna_id", "ua.id")
    .innerJoin("peran as ra", "ra.id", "ppa.peran_id")
    .leftJoin("pengguna as uk", "uk.id", "h.diputuskan_oleh")
    .leftJoin("peran_pengguna as ppk", "ppk.pengguna_id", "uk.id")
    .leftJoin("peran as rk", "rk.id", "ppk.peran_id")
    .select([
      "h.id",
      "h.kode",
      "h.produk_id",
      "p.kode as kode_produk",
      "h.status",
      sql<string>`to_char(h.berlaku_mulai, 'YYYY-MM-DD')`.as("berlaku_mulai"),
      "h.alasan",
      "h.diajukan_pada",
      "h.diputuskan_pada",
      "h.catatan_keputusan",
      "ua.id as pengaju_id",
      "ua.nama as pengaju_nama",
      "ra.kode as pengaju_peran",
      "uk.id as pemutus_id",
      "uk.nama as pemutus_nama",
      "rk.kode as pemutus_peran",
    ])
    .orderBy("h.produk_id")
    .orderBy("h.nomor");
  if (saring.produkId !== undefined) {
    if (saring.produkId.length === 0) return new Map();
    kueri = kueri.where("h.produk_id", "in", saring.produkId);
  }
  if (saring.status !== undefined) kueri = kueri.where("h.status", "=", saring.status);
  const usulan = await kueri.execute();
  if (usulan.length === 0) return new Map();

  const item = await db
    .selectFrom("item_daftar_harga as i")
    .innerJoin("varian_produk as v", "v.id", "i.varian_produk_id")
    .select(["i.daftar_harga_id", "v.kode as id_varian", "v.urutan", "i.jumlah_min", "i.jumlah_maks", "i.harga_rp"])
    .where(
      "i.daftar_harga_id",
      "in",
      usulan.map((u) => u.id),
    )
    .orderBy("v.urutan")
    .orderBy("i.jumlah_min")
    .execute();

  const hasil = new Map<string, UsulanHarga[]>();
  for (const u of usulan) {
    const daftar = hasil.get(u.produk_id) ?? [];
    daftar.push(
      skemaUsulanHarga.parse({
        id: u.kode,
        kodeProduk: u.kode_produk,
        status: u.status,
        tingkat: item
          .filter((i) => i.daftar_harga_id === u.id)
          .map((i) => ({
            idVarian: i.id_varian,
            jumlahMin: i.jumlah_min,
            jumlahMaks: i.jumlah_maks,
            hargaRp: Number(i.harga_rp),
          })),
        berlakuMulai: u.berlaku_mulai,
        alasan: u.alasan,
        diajukan: {
          oleh: { id: u.pengaju_id, nama: u.pengaju_nama, peran: u.pengaju_peran },
          pada: waktuWib(u.diajukan_pada),
        },
        keputusan:
          u.diputuskan_pada === null || u.pemutus_id === null
            ? null
            : {
                oleh: { id: u.pemutus_id, nama: u.pemutus_nama, peran: u.pemutus_peran },
                pada: waktuWib(u.diputuskan_pada),
                catatan: u.catatan_keputusan,
              },
      }),
    );
    hasil.set(u.produk_id, daftar);
  }
  return hasil;
}
