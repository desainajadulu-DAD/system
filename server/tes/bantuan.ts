import { sql, type Kysely, type Transaction } from "kysely";
import { buatDb } from "@/db/koneksi";
import { up as isiDataAwalAkses } from "@/db/migrasi/0005_data_awal_peran_hak_akses";
import { up as isiDataAwalPengaturan } from "@/db/migrasi/0010_data_awal_pengaturan";
import { up as isiDataAwalSatuan } from "@/db/migrasi/0012_data_awal_satuan";
import { up as isiHakKelolaKatalogManager } from "@/db/migrasi/0013_hak_kelola_katalog_manager";
import { up as isiDataAwalProduk } from "@/db/migrasi/0016_data_awal_produk";
import { isiDataAwalTemplatQc } from "@/db/migrasi/0042_qc";
import { isiPengaturanKanal } from "@/db/migrasi/0029_pengaturan_kanal";
import type { Basisdata } from "@/db/skema";

/** Nama basis data dari URL koneksi PostgreSQL. */
export function namaBasisData(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

/**
 * Pengaman: tes boleh mengosongkan dan memundurkan migrasi,
 * jadi hanya boleh berjalan di basis data yang namanya berakhiran `_tes`.
 */
export function pastikanBasisDataTes(url: string | undefined, namaVariabel: string): string {
  if (url === undefined || url === "") {
    throw new Error(`${namaVariabel} belum diisi. Salin server/.env.example menjadi server/.env.test.`);
  }
  const nama = namaBasisData(url);
  if (!nama.endsWith("_tes")) {
    throw new Error(
      `Tes ditolak: ${namaVariabel} menunjuk basis data "${nama}". Tes hanya boleh memakai basis data berakhiran "_tes".`,
    );
  }
  return url;
}

/** Koneksi role migrasi ke basis data tes. */
export function buatDbMigrasiTes(): Kysely<Basisdata> {
  return buatDb(pastikanBasisDataTes(process.env.MIGRASI_DATABASE_URL, "MIGRASI_DATABASE_URL"), 2);
}

/** Koneksi role aplikasi ke basis data tes. */
export function buatDbAplikasiTes(): Kysely<Basisdata> {
  return buatDb(pastikanBasisDataTes(process.env.DATABASE_URL, "DATABASE_URL"), 2);
}

/** Tabel antrean persetujuan (TASK-016) yang menolak TRUNCATE. */
const TABEL_PERSETUJUAN = ["kejadian", "langkah_persetujuan", "persetujuan"] as const;

/** Matikan atau nyalakan pemicu penolak TRUNCATE tabel persetujuan; hanya di transaksi pengosongan basis data tes. */
async function aturPemicuPersetujuan(trx: Transaction<Basisdata>, aksi: "DISABLE" | "ENABLE"): Promise<void> {
  for (const nama of TABEL_PERSETUJUAN) {
    await sql`ALTER TABLE ${sql.table(nama)} ${sql.raw(aksi)} TRIGGER ${sql.id(`${nama}_tolak_kosongkan`)}`.execute(trx);
  }
}

/**
 * Kosongkan antrean persetujuan, kejadian, dan penghitung nomor dokumen (TASK-016), agar setiap tes mulai dari
 * antrean kosong dan nomor `0001`. Hanya untuk basis data tes.
 */
export async function kosongkanDataPersetujuan(db: Kysely<Basisdata>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await aturPemicuPersetujuan(trx, "DISABLE");
    // Pesanan dari penawaran (TASK-034) merujuk penawaran, jadi ikut dikosongkan.
    await sql`TRUNCATE detail_mutasi, biaya_pesanan, catatan_pemasok, pesanan_pembelian, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, item_invoice, invoice, riwayat_status_pesanan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, pekerjaan, pesanan, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, kejadian, langkah_persetujuan, persetujuan, penghitung_dokumen`.execute(trx);
    await aturPemicuPersetujuan(trx, "ENABLE");
  });
}

/**
 * Kosongkan tabel akses (akun, peran, sesi) lalu isi lagi data awal peran dan hak akses.
 * Memakai role migrasi karena `TRUNCATE` bukan hak role aplikasi dan akun memang tidak bisa di-`DELETE`.
 */
export async function kosongkanDataAkses(db: Kysely<Basisdata>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    // `riwayat_pengaturan` dan daftar harga append-only dan menolak TRUNCATE. Hanya di basis data tes, pemicunya dimatikan sebentar
    // di dalam transaksi ini; `pengaturan`, master satuan, dan produk ikut dikosongkan karena merujuk akun, lalu data awalnya diisi lagi.
    await sql`ALTER TABLE riwayat_pengaturan DISABLE TRIGGER riwayat_pengaturan_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE daftar_harga DISABLE TRIGGER daftar_harga_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE item_daftar_harga DISABLE TRIGGER item_daftar_harga_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE riwayat_pengaturan_toko DISABLE TRIGGER riwayat_pengaturan_toko_tolak_kosongkan`.execute(trx);
    // Antrean persetujuan dan kejadian (TASK-016) juga merujuk akun dan menolak TRUNCATE.
    await aturPemicuPersetujuan(trx, "DISABLE");
    await sql`TRUNCATE garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, butir_templat_qc, templat_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, detail_mutasi, catatan_pemasok, pesanan_pembelian, biaya_pesanan, lokasi_bahan, beban_operasional, opname_bahan, mutasi_bahan, tarif_segmen, versi_bom, referensi_master, item_invoice, invoice, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry, kejadian, langkah_persetujuan, persetujuan, pengajuan_void_kasir, riwayat_tahap_pesanan, riwayat_status_pesanan, pilihan_opsi_produk_toko, opsi_produk_toko, foto_produk_toko, produk_toko, riwayat_pengaturan_toko, pengaturan_toko, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen, saldo_pelanggan, izin_pelanggan, alamat_pelanggan, pelanggan, jejak_audit, riwayat_pengaturan, pengaturan, kunci_idempotensi, item_daftar_harga, daftar_harga, konfirmasi_produk, konversi_satuan, varian_produk, produk, bahan, satuan, kode_cadangan, dua_langkah, tantangan_dua_langkah, penguncian_masuk, sesi, perangkat, peran_pengguna, hak_akses, peran, pengguna`.execute(trx);
    await sql`ALTER TABLE riwayat_pengaturan ENABLE TRIGGER riwayat_pengaturan_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE daftar_harga ENABLE TRIGGER daftar_harga_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE item_daftar_harga ENABLE TRIGGER item_daftar_harga_tolak_kosongkan`.execute(trx);
    await sql`ALTER TABLE riwayat_pengaturan_toko ENABLE TRIGGER riwayat_pengaturan_toko_tolak_kosongkan`.execute(trx);
    await aturPemicuPersetujuan(trx, "ENABLE");
  });
  await isiDataAwalAkses(db as unknown as Kysely<unknown>);
  await isiDataAwalPengaturan(db as unknown as Kysely<unknown>);
  await isiDataAwalSatuan(db as unknown as Kysely<unknown>);
  await isiHakKelolaKatalogManager(db as unknown as Kysely<unknown>);
  await isiDataAwalProduk(db as unknown as Kysely<unknown>);
  await isiDataAwalTemplatQc(db as unknown as Kysely<unknown>);
  await isiPengaturanKanal(db as unknown as Kysely<unknown>);
}

/**
 * Kosongkan riwayat pengaturan saja (data awal `pengaturan` tetap), agar setiap tes pengaturan mulai dari
 * nilai keputusan Owner. Hanya untuk basis data tes: pemicu penolak `TRUNCATE` dimatikan sebentar di transaksi ini.
 */
export async function kosongkanRiwayatPengaturan(db: Kysely<Basisdata>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`ALTER TABLE riwayat_pengaturan DISABLE TRIGGER riwayat_pengaturan_tolak_kosongkan`.execute(trx);
    await sql`TRUNCATE riwayat_pengaturan`.execute(trx);
    await sql`ALTER TABLE riwayat_pengaturan ENABLE TRIGGER riwayat_pengaturan_tolak_kosongkan`.execute(trx);
  });
}

/** Satu catatan jejak audit dalam bentuk yang mudah dibandingkan di tes. */
export interface CatatanAuditUji {
  tindakan: string;
  pelakuId: string | null;
  jenisObjek: string;
  objekId: string | null;
  dataSebelum: Record<string, unknown> | null;
  dataSesudah: Record<string, unknown> | null;
  alasan: string | null;
  namaPerangkat: string | null;
}

/** Penanda posisi jejak audit (jumlah baris saat ini); catatan audit tidak bisa dihapus, jadi jumlahnya hanya bertambah. */
export async function urutanAuditTerakhir(db: Kysely<Basisdata>): Promise<number> {
  const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM jejak_audit`.execute(db);
  return rows[0].n;
}

/** Catatan audit yang ditulis setelah penanda, urut sesuai waktu ditulis. */
export async function bacaAuditSetelah(db: Kysely<Basisdata>, penanda: number): Promise<CatatanAuditUji[]> {
  const baris = await db.selectFrom("jejak_audit").selectAll().orderBy("dibuat_pada").orderBy("id").offset(penanda).limit(1000).execute();
  return baris.map((b) => ({
    tindakan: b.tindakan,
    pelakuId: b.pelaku_id,
    jenisObjek: b.jenis_objek,
    objekId: b.objek_id,
    dataSebelum: b.data_sebelum,
    dataSesudah: b.data_sesudah,
    alasan: b.alasan,
    namaPerangkat: b.perangkat,
  }));
}
