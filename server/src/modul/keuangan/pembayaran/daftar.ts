import { sql, type Kysely } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaKueriDaftarPembayaran, skemaResponsDaftarPembayaran, type RingkasPembayaran } from "@/kontrak/pembayaran/kontrak";
import { buatGalat, validasi } from "@/umum/galat";
import { bacaBarisPembayaran, bacaHakBayar, jenisPerPembayaran, POLA_UUID, ringkas, type PelakuBayar, type PesananBayar } from "./baca";

/**
 * GET /api/v1/pembayaran: antrean verifikasi dan riwayat pembayaran (TASK-038 untuk KB-K layar TASK-041 dan TASK-042b;
 * kontrak `daftarPembayaran`; keputusan N57 dan N62).
 *
 * - Tanpa saringan status yang tampil `MENUNGGU_VERIFIKASI`; urut **terlama lebih dulu** agar tidak ada yang
 *   tertinggal. Kursor halaman berisi waktu catat dan id baris terakhir.
 * - Cari nomor pesanan atau nama pelanggan tanpa beda huruf besar dan kecil; tanda `%` dan `_` dicari apa adanya.
 * - Ringkasan jumlah dan total mencakup seluruh hasil saringan. Pembayaran yang dibalik sebelum diverifikasi (void
 *   kasir) tidak tampil, sama dengan rincian pembayaran.
 * - Hak BYR LIHAT; tombol verifikasi tiap baris dihitung dengan aturan yang sama dengan rincian (R07, BYR-05).
 */

const UKURAN_HALAMAN = 50;
const POLA_WAKTU_KURSOR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}$/;

interface Kursor {
  w: string;
  i: string;
}

function bacaKursor(teks: string | undefined): Kursor | null {
  if (teks === undefined) return null;
  try {
    const k = JSON.parse(Buffer.from(teks, "base64url").toString("utf8")) as Partial<Kursor>;
    if (typeof k.w === "string" && POLA_WAKTU_KURSOR.test(k.w) && typeof k.i === "string" && POLA_UUID.test(k.i)) return { w: k.w, i: k.i };
  } catch {
    // Kursor rusak ditolak di bawah.
  }
  throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak valid. Muat ulang daftar pembayaran.");
}

const tulisKursor = (k: Kursor): string => Buffer.from(JSON.stringify(k), "utf8").toString("base64url");
const polaMengandung = (kata: string): string => `%${kata.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function daftarPembayaran(
  db: Kysely<Basisdata>,
  pelaku: PelakuBayar,
  kueriMentah: unknown,
): Promise<{ pembayaran: RingkasPembayaran[]; kursorBerikutnya: string | null; ringkasan: { jumlah: number; totalRp: number } }> {
  const kueri = validasi(skemaKueriDaftarPembayaran, kueriMentah);
  const hak = await bacaHakBayar(db, pelaku.peran);
  if (!hak.lihat) throw buatGalat("AKSES_DITOLAK", "Peran Anda tidak boleh melihat pembayaran.");
  const kursor = bacaKursor(kueri.kursor);
  const syarat = sql`b.jenis = 'PEMBAYARAN' AND b.status = ${kueri.status ?? "MENUNGGU_VERIFIKASI"}
    AND (b.status = 'TERVERIFIKASI' OR NOT EXISTS (SELECT 1 FROM pembayaran r WHERE r.merujuk_id = b.id AND r.jenis = 'DIBALIK'))
    ${kueri.metode === undefined ? sql`` : sql`AND b.metode = ${kueri.metode}`}
    ${kueri.cari === undefined ? sql`` : sql`AND (p.nomor ILIKE ${polaMengandung(kueri.cari)} OR p.nama_pelanggan ILIKE ${polaMengandung(kueri.cari)})`}`;

  const [ringkasan, halaman] = await Promise.all([
    sql<{ jumlah: string; total_rp: string }>`
      SELECT count(*) AS jumlah, COALESCE(sum(b.nominal_rp), 0) AS total_rp
      FROM pembayaran b JOIN pesanan p ON p.id = b.pesanan_id WHERE ${syarat}`.execute(db),
    sql<{ id: string; pesanan_id: string; kursor_waktu: string }>`
      SELECT b.id, b.pesanan_id, to_char(b.dicatat_pada AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') AS kursor_waktu
      FROM pembayaran b JOIN pesanan p ON p.id = b.pesanan_id
      WHERE ${syarat}
        ${kursor === null ? sql`` : sql`AND (b.dicatat_pada, b.id) > (${kursor.w}::timestamp AT TIME ZONE 'UTC', ${kursor.i}::uuid)`}
      ORDER BY b.dicatat_pada, b.id
      LIMIT ${UKURAN_HALAMAN + 1}`.execute(db),
  ]);
  const baris = halaman.rows.slice(0, UKURAN_HALAMAN);
  const pesananIds = [...new Set(baris.map((b) => b.pesanan_id))];
  const [semua, pesanan] = await Promise.all([
    pesananIds.length === 0 ? Promise.resolve([]) : bacaBarisPembayaran(db, { pesananIds }),
    pesananIds.length === 0
      ? Promise.resolve([])
      : db
          .selectFrom("pesanan")
          .select(["id", "nomor", "judul", "status", "pelanggan_id", "nama_pelanggan", "total_rp", "dp_syarat_rp"])
          .where("id", "in", pesananIds)
          .execute(),
  ]);
  const petaPesanan = new Map<string, PesananBayar>(pesanan.map((p) => [p.id, p]));
  const petaJenis = new Map(
    [...petaPesanan.values()].map((p) => [
      p.id,
      jenisPerPembayaran(
        semua.filter((b) => b.pesanan_id === p.id),
        p,
      ),
    ]),
  );
  const pembayaran = baris.flatMap((h) => {
    const b = semua.find((x) => x.id === h.id);
    const p = petaPesanan.get(h.pesanan_id);
    if (b === undefined || p === undefined) return [];
    return [ringkas(b, p, petaJenis.get(p.id)?.get(b.id) ?? "TERMIN", pelaku, hak)];
  });
  const terakhir = baris.at(-1);
  const r = ringkasan.rows.at(0);
  return skemaResponsDaftarPembayaran.parse({
    pembayaran,
    kursorBerikutnya: halaman.rows.length > UKURAN_HALAMAN && terakhir !== undefined ? tulisKursor({ w: terakhir.kursor_waktu, i: terakhir.id }) : null,
    ringkasan: { jumlah: Number(r?.jumlah ?? 0), totalRp: Number(r?.total_rp ?? 0) },
  });
}
