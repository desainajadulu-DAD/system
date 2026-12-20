import { sql, type Kysely, type Transaction } from "kysely";
import { z } from "zod";
import type { Basisdata } from "@/db/skema";
import { buatGalat } from "@/umum/galat";
import { tanggalWib } from "@/umum/waktu";
import { catatAudit } from "@/modul/audit/layanan";
import { buatTautanWhatsApp } from "@/komponen/tautan-whatsapp";
import { labelStatus, type StatusPesanan } from "@/komponen/status-pesanan";
import { bacaAlur } from "./alur";

const catatan = z.string().trim().min(1).max(160);
export const rilis = z.strictObject({
  aksi: z.literal("RILIS"),
  isi: z.discriminatedUnion("jenis", [
    z.strictObject({
      jenis: z.literal("LOKASI"),
      kode: z.string().min(1),
      gudang: z.uuid(),
      rak: z.uuid(),
      awal: z.uuid().nullable(),
      catatan,
    }),
    z.strictObject({ jenis: z.literal("BEBAN"), tanggal: z.iso.date(), nominal: z.int().positive(), catatan }),
    z.strictObject({ jenis: z.literal("BALIK_BEBAN"), id: z.uuid(), catatan }),
  ]),
});
function tolak(pesan: string): never {
  throw buatGalat("VALIDASI_GAGAL", pesan);
}
const terakhir = sql`SELECT DISTINCT ON (bahan_id) * FROM lokasi_bahan ORDER BY bahan_id,dibuat_pada DESC`;
export async function jagaLokasi(trx: Transaction<Basisdata>, jenis: string, nama: string): Promise<void> {
  const r = (
    await sql<{
      id: string;
    }>`SELECT id FROM referensi_master WHERE jenis=${jenis} AND lower(nama)=lower(${nama}) AND induk='' FOR UPDATE`.execute(
      trx,
    )
  ).rows.at(0);
  if (
    r &&
    (await sql`SELECT 1 FROM (${terakhir}) l WHERE l.gudang_id=${r.id} OR l.rak_id=${r.id} LIMIT 1`.execute(trx)).rows
      .length
  )
    tolak("Pindahkan bahan sebelum menonaktifkan lokasi.");
}
export async function catatRilis(
  trx: Transaction<Basisdata>,
  d: z.infer<typeof rilis>["isi"],
  user: string,
): Promise<void> {
  let objek: string;
  if (d.jenis === "LOKASI") {
    const bahan = await trx
      .selectFrom("bahan")
      .select("id")
      .where("kode", "=", d.kode)
      .where("status", "=", "AKTIF")
      .forUpdate()
      .executeTakeFirst();
    if (!bahan) tolak("Pilih bahan aktif.");
    const lokasi = (
      await sql`SELECT id FROM referensi_master WHERE aktif AND jalur='BERSAMA' AND induk='' AND ((id=${d.gudang} AND jenis='GUDANG') OR (id=${d.rak} AND jenis='RAK')) FOR SHARE`.execute(
        trx,
      )
    ).rows;
    if (lokasi.length !== 2) tolak("Pilih gudang dan rak aktif.");
    const lama = (
      await sql<{
        id: string;
        gudang_id: string;
        rak_id: string;
      }>`SELECT id,gudang_id,rak_id FROM lokasi_bahan WHERE bahan_id=${bahan.id} ORDER BY dibuat_pada DESC LIMIT 1`.execute(
        trx,
      )
    ).rows.at(0);
    if ((lama?.id ?? null) !== d.awal) tolak("Lokasi telah berubah. Muat ulang dahulu.");
    if (lama?.gudang_id === d.gudang && lama.rak_id === d.rak) tolak("Bahan sudah berada di lokasi ini.");
    objek = bahan.id;
    await sql`INSERT INTO lokasi_bahan(bahan_id,gudang_id,rak_id,catatan,dibuat_oleh) VALUES(${objek},${d.gudang},${d.rak},${d.catatan},${user})`.execute(
      trx,
    );
  } else {
    if (d.jenis === "BEBAN" && d.tanggal > tanggalWib(new Date())) tolak("Beban belum terjadi.");
    let nominal: number, tanggal: string;
    if (d.jenis === "BALIK_BEBAN") {
      const b = (
        await sql<{
          nominal: string;
          tanggal: string;
        }>`SELECT nominal_rp nominal,tanggal::text FROM beban_operasional WHERE id=${d.id} AND nominal_rp>0 FOR UPDATE`.execute(
          trx,
        )
      ).rows.at(0);
      if (!b || (await sql`SELECT id FROM beban_operasional WHERE balik_id=${d.id}`.execute(trx)).rows.length)
        tolak("Beban tidak ditemukan atau sudah dibalik.");
      nominal = -Number(b.nominal);
      tanggal = b.tanggal;
    } else {
      nominal = d.nominal;
      tanggal = d.tanggal;
    }
    objek = (
      await sql<{
        id: string;
      }>`INSERT INTO beban_operasional(nominal_rp,tanggal,catatan,dibuat_oleh,balik_id) VALUES(${nominal},${tanggal},${d.catatan},${user},${d.jenis === "BALIK_BEBAN" ? d.id : null}) RETURNING id`.execute(
        trx,
      )
    ).rows[0].id;
  }
  await catatAudit(trx, {
    pelakuId: user,
    tindakan: "OPERASI_" + d.jenis,
    jenisObjek: d.jenis === "LOKASI" ? "BAHAN" : "BEBAN",
    objekId: objek,
    dataSesudah: d,
  });
}

const tanggalSql = sql`AT TIME ZONE 'Asia/Jakarta'`;
type Arus = { tanggal: string; jenis: string; nomor: string; nilai: number };
export function pesanStatus(nomor: string, status: StatusPesanan): string {
  const isi =
    status === "SIAP_DISERAHKAN"
      ? "sudah siap diserahkan. Silakan konfirmasi waktu dan cara serah terima."
      : status === "SELESAI"
        ? "telah selesai. Terima kasih sudah mempercayakan pesanan Anda kepada kami."
        : status === "MENUNGGU_PELUNASAN"
          ? "menunggu pelunasan atau verifikasi pembayaran. Jika sudah membayar, mohon abaikan pengingat ini."
          : status === "QC"
            ? "sedang kami periksa kualitasnya."
            : status === "PROSES_DESAIN"
              ? "sedang dalam proses desain."
              : "sedang dalam antrean atau proses produksi.";
  return "Halo, ini tim Desain Aja Dulu. Pesanan " + nomor + " " + isi;
}
async function muat(db: Kysely<Basisdata>, alur?: Awaited<ReturnType<typeof bacaAlur>>) {
  const { stok, laba } = alur ?? (await bacaAlur(db, true));
  const referensi = (
    await sql<{
      id: string;
      nama: string;
      jenis: string;
    }>`SELECT id,nama,jenis FROM referensi_master WHERE jenis IN ('GUDANG','RAK') AND aktif AND jalur='BERSAMA' AND induk='' ORDER BY nama`.execute(
      db,
    )
  ).rows;
  const riwayat = (
    await sql<{
      id: string;
      nama: string;
      kode: string;
      gudang: string;
      rak: string;
      catatan: string;
      pada: string;
    }>`SELECT l.id,b.kode,b.nama,g.nama gudang,r.nama rak,l.catatan,to_char(l.dibuat_pada ${tanggalSql},'YYYY-MM-DD HH24:MI') pada FROM lokasi_bahan l JOIN bahan b ON b.id=l.bahan_id JOIN referensi_master g ON g.id=l.gudang_id JOIN referensi_master r ON r.id=l.rak_id ORDER BY l.dibuat_pada DESC`.execute(
      db,
    )
  ).rows;
  const bahan = stok.map((b) => ({ ...b, lokasi: riwayat.find((x) => x.kode === b.kode) }));
  const biaya = (
    await sql<{
      id: string;
      tanggal: string;
      catatan: string;
      nominal: number;
      dibalik: boolean;
    }>`SELECT b.id,b.tanggal::text,b.catatan,b.nominal_rp::float8 nominal,EXISTS(SELECT FROM beban_operasional r WHERE r.balik_id=b.id) dibalik FROM beban_operasional b ORDER BY b.dibuat_pada DESC`.execute(
      db,
    )
  ).rows;
  const arus = (
    await sql<Arus>`SELECT (coalesce(b.diverifikasi_pada,b.dicatat_pada) ${tanggalSql})::date::text tanggal,'Pembayaran' jenis,p.nomor,b.nominal_rp::float8 nilai
 FROM pembayaran b JOIN pesanan p ON b.pesanan_id=p.id WHERE b.jenis='PEMBAYARAN' AND b.status='TERVERIFIKASI'
 UNION ALL SELECT (r.dicatat_pada ${tanggalSql})::date::text,'Pembalik',p.nomor,-r.nominal_rp::float8 FROM pembayaran r JOIN pembayaran b ON r.merujuk_id=b.id JOIN pesanan p ON p.id=b.pesanan_id WHERE r.jenis='DIBALIK' AND b.status='TERVERIFIKASI'
 UNION ALL SELECT (r.ditransfer_pada ${tanggalSql})::date::text,'Refund',p.nomor,-r.nominal_usulan_rp::float8 FROM refund r JOIN pesanan p ON p.id=r.pesanan_id WHERE r.ditransfer_pada IS NOT NULL
 UNION ALL SELECT (c.dibuat_pada ${tanggalSql})::date::text,'Pemasok',p.nomor,-c.nominal_rp::float8 FROM catatan_pemasok c JOIN pesanan_pembelian p ON p.id=c.po_id WHERE c.nominal_rp IS NOT NULL
 UNION ALL SELECT tanggal::text,'Beban',catatan,-nominal_rp::float8 FROM beban_operasional ORDER BY tanggal DESC`.execute(
      db,
    )
  ).rows;
  // Serah terima lengkap dapat mendahului penutupan administratif pesanan.
  const tuntas = sql`SELECT j.pesanan_id,max(y.pada) pada FROM pekerjaan j
   LEFT JOIN serah_terima st ON st.pekerjaan_id=j.id
   LEFT JOIN penyerahan y ON y.serah_terima_id=st.id
   GROUP BY j.pesanan_id HAVING bool_and(st.status IS NOT DISTINCT FROM 'SELESAI')`;
  const selesai = (
    await sql<{
      id: string;
      tanggal: string;
    }>`SELECT p.id,(coalesce(t.pada,(SELECT max(pada) FROM riwayat_status_pesanan WHERE pesanan_id=p.id AND ke_status='SELESAI' AND pekerjaan_id IS NULL),(SELECT max(pada) FROM riwayat_tahap_pesanan WHERE pesanan_id=p.id AND ke_status='SELESAI'),p.dibuat_pada) ${tanggalSql})::date::text tanggal FROM pesanan p LEFT JOIN (${tuntas}) t ON t.pesanan_id=p.id WHERE p.status='SELESAI' OR (p.status='SIAP_DISERAHKAN' AND t.pada IS NOT NULL)`.execute(
      db,
    )
  ).rows;
  const perId = new Map(laba.map((x) => [x.id, x]));
  const hasil = selesai.map((x) => {
    const l = perId.get(x.id);
    return {
      ...x,
      nomor: l?.nomor ?? "",
      bersih: l?.bersih ?? 0,
      hpp: !l || l.tenaga === null || l.lain === null ? null : l.bahan + l.tenaga + l.lain,
    };
  });
  const antrean = (
    await sql<{
      nomor: string;
      status: StatusPesanan;
      wa: string | null;
    }>`SELECT p.nomor,CASE WHEN p.status='SIAP_DISERAHKAN' AND t.pada IS NOT NULL THEN 'SELESAI' ELSE p.status END status,coalesce(p.whatsapp_pelanggan,c.whatsapp) wa FROM pesanan p LEFT JOIN (${tuntas}) t ON t.pesanan_id=p.id LEFT JOIN pelanggan c ON c.id=p.pelanggan_id WHERE c.dianonimkan_pada IS NULL AND p.status IN ('PROSES_DESAIN','PRODUKSI','QC','MENUNGGU_PELUNASAN','SIAP_DISERAHKAN','SELESAI') ORDER BY p.diubah_pada DESC`.execute(
      db,
    )
  ).rows;
  const pesan = antrean.flatMap((x) => {
    const isi = pesanStatus(x.nomor, x.status);
    const url = buatTautanWhatsApp(x.wa ?? "", isi);
    return url ? [{ nomor: x.nomor, status: labelStatus(x.status), isi, url }] : [];
  });
  return { bahan, referensi, riwayat, biaya, arus, hasil, pesan, hari: tanggalWib(new Date()) };
}
export type DataRilis = Awaited<ReturnType<typeof muat>>;
export function bacaRilis(db: Kysely<Basisdata>, alur?: Awaited<ReturnType<typeof bacaAlur>>): Promise<DataRilis> {
  return muat(db, alur);
}
