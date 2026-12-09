import { sql, type Kysely, type Transaction } from "kysely";
import { buatDb } from "@/db/koneksi";
import { up as isiDataAwalAkses } from "@/db/migrasi/0005_data_awal_peran_hak_akses";
import { up as isiDataAwalPengaturan } from "@/db/migrasi/0010_data_awal_pengaturan";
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

/** Tabel append-only yang punya pemicu `<tabel>_tolak_kosongkan` dan ikut dikosongkan bersama data akses. */
const TABEL_TOLAK_KOSONGKAN_AKSES = ["jejak_audit", "riwayat_pengaturan"] as const;
/** Tabel antrean persetujuan (TASK-016) yang menolak TRUNCATE. */
const TABEL_TOLAK_KOSONGKAN_PERSETUJUAN = ["kejadian", "langkah_persetujuan", "persetujuan", "penghitung_dokumen"] as const;

/** Matikan atau nyalakan pemicu penolak TRUNCATE; hanya dipanggil di dalam transaksi pengosongan basis data tes. */
async function aturPemicuKosongkan(trx: Transaction<Basisdata>, aksi: "DISABLE" | "ENABLE", tabel: readonly string[]): Promise<void> {
  for (const nama of tabel) {
    await sql`ALTER TABLE ${sql.table(nama)} ${sql.raw(aksi)} TRIGGER ${sql.id(`${nama}_tolak_kosongkan`)}`.execute(trx);
  }
}

/**
 * Kosongkan tabel akses (akun, peran, sesi) lalu isi lagi data awal peran dan hak akses.
 * Memakai role migrasi karena `TRUNCATE` bukan hak role aplikasi dan akun memang tidak bisa di-`DELETE`.
 */
export async function kosongkanDataAkses(db: Kysely<Basisdata>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    // `jejak_audit` menolak TRUNCATE (APV-04). Hanya di basis data tes, pemicunya dimatikan sebentar di dalam
    // transaksi ini agar akun uji bisa dikosongkan; bila ada galat, ALTER ikut dibatalkan.
    // `riwayat_pengaturan` juga append-only dan merujuk akun, jadi ikut dikosongkan dengan cara yang sama;
    // `pengaturan` ikut karena kolom `dibuat_oleh`/`diubah_oleh` merujuk `pengguna`, lalu data awalnya diisi lagi.
    // Antrean persetujuan dan kejadian (TASK-016) juga merujuk akun dan menolak TRUNCATE, jadi ikut dengan cara sama.
    await aturPemicuKosongkan(trx, "DISABLE", [...TABEL_TOLAK_KOSONGKAN_AKSES, ...TABEL_TOLAK_KOSONGKAN_PERSETUJUAN]);
    await sql`TRUNCATE kejadian, langkah_persetujuan, persetujuan, penghitung_dokumen, jejak_audit, riwayat_pengaturan, pengaturan, kode_cadangan_dua_langkah, dua_langkah_pengguna, tantangan_dua_langkah, sesi, perangkat, peran_pengguna, hak_akses, peran, pengguna`.execute(trx);
    await aturPemicuKosongkan(trx, "ENABLE", [...TABEL_TOLAK_KOSONGKAN_AKSES, ...TABEL_TOLAK_KOSONGKAN_PERSETUJUAN]);
  });
  await isiDataAwalAkses(db as unknown as Kysely<unknown>);
  await isiDataAwalPengaturan(db as unknown as Kysely<unknown>);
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

/**
 * Kosongkan antrean persetujuan, kejadian, dan penghitung nomor dokumen (TASK-016), agar setiap tes mulai dari
 * antrean kosong dan nomor `0001`. Hanya untuk basis data tes: pemicu penolak `TRUNCATE` dimatikan sebentar.
 */
export async function kosongkanDataPersetujuan(db: Kysely<Basisdata>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await aturPemicuKosongkan(trx, "DISABLE", TABEL_TOLAK_KOSONGKAN_PERSETUJUAN);
    await sql`TRUNCATE kejadian, langkah_persetujuan, persetujuan, penghitung_dokumen`.execute(trx);
    await aturPemicuKosongkan(trx, "ENABLE", TABEL_TOLAK_KOSONGKAN_PERSETUJUAN);
  });
}

/** Satu baris `jejak_audit` dalam bentuk yang mudah dibandingkan di tes. */
export interface CatatanAuditUji {
  tindakan: string;
  pelakuId: string;
  jenisObjek: string;
  objekId: string;
  dataSebelum: unknown;
  dataSesudah: unknown;
  alasan: string | null;
  namaPerangkat: string | null;
}

/** Nomor urut catatan audit terakhir; tes memakainya sebagai penanda karena catatan audit tidak bisa dihapus. */
export async function urutanAuditTerakhir(db: Kysely<Basisdata>): Promise<string> {
  const { rows } = await sql<{ urutan: string }>`SELECT coalesce(max(urutan), 0)::text AS urutan FROM jejak_audit`.execute(db);
  return rows[0].urutan;
}

/** Catatan audit yang ditulis setelah penanda `setelahUrutan`, urut sesuai waktu ditulis. */
export async function bacaAuditSetelah(db: Kysely<Basisdata>, setelahUrutan: string): Promise<CatatanAuditUji[]> {
  const baris = await db
    .selectFrom("jejak_audit")
    .selectAll()
    .where("urutan", ">", setelahUrutan)
    .orderBy("urutan")
    .execute();
  return baris.map((b) => ({
    tindakan: b.tindakan,
    pelakuId: b.pelaku_id,
    jenisObjek: b.jenis_objek,
    objekId: b.objek_id,
    dataSebelum: b.data_sebelum,
    dataSesudah: b.data_sesudah,
    alasan: b.alasan,
    namaPerangkat: b.nama_perangkat,
  }));
}
