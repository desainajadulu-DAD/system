import { sql, type Kysely } from "kysely";
import type { Basisdata, JenisPengaturanDb } from "@/db/skema";
import {
  skemaPengaturan,
  skemaRiwayatPengaturan,
  type KunciPengaturan,
  type Pengaturan,
  type RiwayatPengaturan,
} from "@/kontrak/pengaturan/kontrak";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { nilaiDariDb, type NilaiPengaturan } from "./nilai";

export { JENIS_PER_KUNCI, type NilaiPengaturan } from "./nilai";

/**
 * Membaca pengaturan sistem (TASK-015; F-015; PGT-01, PGT-02, PGT-03, R18).
 *
 * Nilai yang berlaku pada waktu `pada` dihitung dari `riwayat_pengaturan`:
 * perubahan yang sudah dicatat sebelum `pada`, tanggal berlakunya tidak setelah tanggal `pada` (WIB), dan
 * belum dibatalkan jadwal lain; yang tanggal berlakunya paling akhir menang, lalu yang paling akhir dicatat.
 * Bila belum ada perubahan, dipakai nilai awal keputusan Owner bila tanggal berlakunya sudah tiba.
 * Karena itu transaksi lama yang membaca dengan waktu pembuatannya tetap mendapat nilai lama (PGT-02).
 */

/** Keadaan satu pengaturan pada suatu waktu, sebelum diubah ke bentuk kontrak. */
interface KeadaanPengaturan {
  id: string;
  kunci: string;
  jenis: JenisPengaturanDb;
  label: string;
  kelompok: string;
  keterangan: string;
  sumber: string;
  nilai: number | string | null;
  berlakuSejak: string | null;
  diubahOleh: { id: string; nama: string } | null;
  diubahPada: string | null;
  terjadwal: {
    id: string;
    nilai: number | string;
    berlakuMulai: string;
    diubahOleh: { id: string; nama: string };
    diubahPada: string;
  } | null;
}

interface BarisKeadaan {
  id: string;
  kunci: string;
  jenis: JenisPengaturanDb;
  label: string;
  kelompok: string;
  keterangan: string;
  sumber: string;
  awal_angka: string | null;
  awal_teks: string | null;
  awal_sejak: string | null;
  berlaku_angka: string | null;
  berlaku_teks: string | null;
  berlaku_mulai: string | null;
  berlaku_pada: Date | null;
  berlaku_oleh_id: string | null;
  berlaku_oleh_nama: string | null;
  jadwal_id: string | null;
  jadwal_angka: string | null;
  jadwal_teks: string | null;
  jadwal_mulai: string | null;
  jadwal_pada: Date | null;
  jadwal_oleh_id: string | null;
  jadwal_oleh_nama: string | null;
}

/**
 * Keadaan pengaturan pada waktu `pada`: nilai yang berlaku dan perubahan terjadwal yang belum berlaku.
 * `kunci` kosong berarti semua pengaturan, urut seperti tampilan.
 */
export async function bacaKeadaanPengaturan(
  db: Kysely<Basisdata>,
  pada: Date,
  kunci?: string,
): Promise<KeadaanPengaturan[]> {
  const tanggal = tanggalWib(pada);
  // Perubahan yang sudah diketahui pada waktu `pada` dan belum dibatalkan jadwal lain sebelum waktu itu.
  const sahPada = (alias: string) => sql`
    ${sql.ref(`${alias}.pengaturan_id`)} = p.id
    AND ${sql.ref(`${alias}.dibuat_pada`)} <= ${pada}
    AND NOT EXISTS (
      SELECT 1 FROM riwayat_pengaturan b
      WHERE b.membatalkan_id = ${sql.ref(`${alias}.id`)} AND b.dibuat_pada <= ${pada}
    )`;

  const { rows } = await sql<BarisKeadaan>`
    SELECT
      p.id, p.kunci, p.jenis, p.label, p.kelompok, p.keterangan, p.sumber,
      p.nilai_awal_angka AS awal_angka, p.nilai_awal_teks AS awal_teks,
      to_char(p.berlaku_sejak, 'YYYY-MM-DD') AS awal_sejak,
      r.nilai_baru_angka AS berlaku_angka, r.nilai_baru_teks AS berlaku_teks,
      to_char(r.berlaku_mulai, 'YYYY-MM-DD') AS berlaku_mulai, r.dibuat_pada AS berlaku_pada,
      ur.id AS berlaku_oleh_id, ur.nama AS berlaku_oleh_nama,
      j.id AS jadwal_id, j.nilai_baru_angka AS jadwal_angka, j.nilai_baru_teks AS jadwal_teks,
      to_char(j.berlaku_mulai, 'YYYY-MM-DD') AS jadwal_mulai, j.dibuat_pada AS jadwal_pada,
      uj.id AS jadwal_oleh_id, uj.nama AS jadwal_oleh_nama
    FROM pengaturan p
    LEFT JOIN LATERAL (
      SELECT r.* FROM riwayat_pengaturan r
      WHERE ${sahPada("r")} AND r.berlaku_mulai <= ${tanggal}::date
      ORDER BY r.berlaku_mulai DESC, r.urutan DESC
      LIMIT 1
    ) r ON true
    LEFT JOIN pengguna ur ON ur.id = r.dibuat_oleh
    LEFT JOIN LATERAL (
      SELECT j.* FROM riwayat_pengaturan j
      WHERE ${sahPada("j")} AND j.berlaku_mulai > ${tanggal}::date
      ORDER BY j.urutan DESC
      LIMIT 1
    ) j ON true
    LEFT JOIN pengguna uj ON uj.id = j.dibuat_oleh
    WHERE ${kunci === undefined ? sql`true` : sql`p.kunci = ${kunci}`}
    ORDER BY p.urutan
  `.execute(db);

  return rows.map((b) => {
    const adaPerubahan = b.berlaku_mulai !== null;
    const awalBerlaku = b.awal_sejak !== null && b.awal_sejak <= tanggal;
    const jadwalNilai = nilaiDariDb(b.jadwal_angka, b.jadwal_teks);
    return {
      id: b.id,
      kunci: b.kunci,
      jenis: b.jenis,
      label: b.label,
      kelompok: b.kelompok,
      keterangan: b.keterangan,
      sumber: b.sumber,
      nilai: adaPerubahan
        ? nilaiDariDb(b.berlaku_angka, b.berlaku_teks)
        : awalBerlaku
          ? nilaiDariDb(b.awal_angka, b.awal_teks)
          : null,
      berlakuSejak: adaPerubahan ? b.berlaku_mulai : awalBerlaku ? b.awal_sejak : null,
      diubahOleh: adaPerubahan ? { id: b.berlaku_oleh_id ?? "", nama: b.berlaku_oleh_nama ?? "" } : null,
      diubahPada: adaPerubahan && b.berlaku_pada !== null ? waktuWib(b.berlaku_pada) : null,
      terjadwal:
        b.jadwal_id !== null && jadwalNilai !== null && b.jadwal_mulai !== null && b.jadwal_pada !== null
          ? {
              id: b.jadwal_id,
              nilai: jadwalNilai,
              berlakuMulai: b.jadwal_mulai,
              diubahOleh: { id: b.jadwal_oleh_id ?? "", nama: b.jadwal_oleh_nama ?? "" },
              diubahPada: waktuWib(b.jadwal_pada),
            }
          : null,
    };
  });
}

/** Ubah keadaan ke bentuk kontrak; divalidasi skema agar respons tidak pernah menyimpang dari kontrak. */
export function keKontrak(k: KeadaanPengaturan): Pengaturan {
  return skemaPengaturan.parse({
    kunci: k.kunci,
    label: k.label,
    kelompok: k.kelompok,
    keterangan: k.keterangan,
    jenis: k.jenis,
    nilai: k.nilai,
    sumber: k.sumber,
    berlakuSejak: k.berlakuSejak,
    diubahOleh: k.diubahOleh,
    diubahPada: k.diubahPada,
    terjadwal:
      k.terjadwal === null
        ? null
        : {
            nilai: k.terjadwal.nilai,
            berlakuMulai: k.terjadwal.berlakuMulai,
            diubahOleh: k.terjadwal.diubahOleh,
            diubahPada: k.terjadwal.diubahPada,
          },
  });
}

/** GET /api/v1/pengaturan: semua pengaturan dengan nilai yang berlaku pada `pada` (PGT-01). */
export async function daftarPengaturan(db: Kysely<Basisdata>, pada: Date): Promise<Pengaturan[]> {
  return (await bacaKeadaanPengaturan(db, pada)).map(keKontrak);
}

async function satuKeadaan(db: Kysely<Basisdata>, kunci: string, pada: Date): Promise<KeadaanPengaturan> {
  const keadaan = (await bacaKeadaanPengaturan(db, pada, kunci)).at(0);
  if (keadaan === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pengaturan tidak dikenal.");
  return keadaan;
}

/**
 * Nilai pengaturan yang berlaku pada waktu transaksi `pada` (PGT-02); `null` bila belum diisi Owner.
 * Transaksi lama memanggilnya dengan waktu pembuatannya, sehingga perubahan sesudahnya tidak berpengaruh.
 */
export async function ambilPengaturan<K extends KunciPengaturan>(
  db: Kysely<Basisdata>,
  kunci: K,
  pada: Date,
): Promise<NilaiPengaturan<K> | null> {
  const keadaan = await satuKeadaan(db, kunci, pada);
  return keadaan.nilai as NilaiPengaturan<K> | null;
}

/**
 * Seperti {@link ambilPengaturan}, tetapi menolak `PENGATURAN_KOSONG` bila belum diisi Owner, dengan pesan yang
 * menyebut nama pengaturannya (PGT-03). Dipakai fitur yang tidak boleh berjalan tanpa pengaturan itu.
 */
export async function wajibPengaturan<K extends KunciPengaturan>(
  db: Kysely<Basisdata>,
  kunci: K,
  pada: Date,
): Promise<NilaiPengaturan<K>> {
  const keadaan = await satuKeadaan(db, kunci, pada);
  if (keadaan.nilai === null) {
    throw buatGalat(
      "PENGATURAN_KOSONG",
      `Pengaturan "${keadaan.label}" belum diisi Owner. Isi dulu di menu Pengaturan.`,
    );
  }
  return keadaan.nilai as NilaiPengaturan<K>;
}

/** Pengaturan yang belum diisi Owner pada waktu `pada`, untuk peringatan di ringkasan Owner (PGT-03). */
export async function daftarPengaturanKosong(
  db: Kysely<Basisdata>,
  pada: Date,
): Promise<{ kunci: KunciPengaturan; label: string }[]> {
  return (await daftarPengaturan(db, pada)).filter((p) => p.nilai === null).map((p) => ({ kunci: p.kunci, label: p.label }));
}

interface BarisRiwayat {
  id: string;
  kunci: string;
  label: string;
  jenis: JenisPengaturanDb;
  lama_angka: string | null;
  lama_teks: string | null;
  baru_angka: string | null;
  baru_teks: string | null;
  pengubah_id: string;
  pengubah_nama: string;
  waktu: Date;
  berlaku_mulai: string;
  alasan: string;
}

/** GET /api/v1/pengaturan/riwayat: semua perubahan, terbaru di atas (PGT-02). */
export async function riwayatPengaturan(db: Kysely<Basisdata>): Promise<RiwayatPengaturan[]> {
  const { rows } = await sql<BarisRiwayat>`
    SELECT r.id, p.kunci, p.label, r.jenis,
      r.nilai_lama_angka AS lama_angka, r.nilai_lama_teks AS lama_teks,
      r.nilai_baru_angka AS baru_angka, r.nilai_baru_teks AS baru_teks,
      u.id AS pengubah_id, u.nama AS pengubah_nama, r.dibuat_pada AS waktu,
      to_char(r.berlaku_mulai, 'YYYY-MM-DD') AS berlaku_mulai, r.alasan
    FROM riwayat_pengaturan r
    JOIN pengaturan p ON p.id = r.pengaturan_id
    JOIN pengguna u ON u.id = r.dibuat_oleh
    ORDER BY r.urutan DESC
  `.execute(db);

  return rows.map((b) =>
    skemaRiwayatPengaturan.parse({
      id: b.id,
      kunci: b.kunci,
      label: b.label,
      jenis: b.jenis,
      nilaiLama: nilaiDariDb(b.lama_angka, b.lama_teks),
      nilaiBaru: nilaiDariDb(b.baru_angka, b.baru_teks),
      pengubah: { id: b.pengubah_id, nama: b.pengubah_nama },
      waktu: waktuWib(b.waktu),
      berlakuMulai: b.berlaku_mulai,
      alasan: b.alasan,
    }),
  );
}
