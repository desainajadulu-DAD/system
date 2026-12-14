import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { Invoice } from "@/kontrak/invoice/kontrak";
import { ambilPengaturan } from "@/modul/pengaturan/baca";
import { buatGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Baca invoice (TASK-035; BYR-01, BYR-02). Bentuk respons mengikuti kontrak `invoice`; semua angka berasal dari salinan
 * yang disimpan saat invoice dibuat, bukan data penawaran hidup.
 */

type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

export const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const invoiceTidakDitemukan = (): Error => buatGalat("TIDAK_DITEMUKAN", "Invoice tidak ditemukan.");

/** Pesan siap tampil bila rekening resmi belum diisi Owner (BYR-03, G1). */
export const PESAN_REKENING_KOSONG = "Rekening resmi belum diatur di pengaturan. Owner perlu mengisinya sebelum invoice terbit.";

function kueriInvoice(db: DbAtauTrx) {
  return db
    .selectFrom("invoice as i")
    .innerJoin("penawaran as p", "p.id", "i.penawaran_id")
    .innerJoin("versi_penawaran as v", "v.id", "i.versi_penawaran_id")
    .leftJoin("pesanan as ps", "ps.penawaran_id", "i.penawaran_id")
    .leftJoin("pengguna as gt", "gt.id", "i.terbit_oleh")
    .leftJoin("pengguna as gv", "gv.id", "i.void_oleh")
    .leftJoin("persetujuan as a", "a.id", "i.void_persetujuan_id")
    .selectAll("i")
    .select(["p.nomor as penawaran_nomor", "v.nomor_versi", "ps.id as pesanan_id", "ps.nomor as pesanan_nomor"])
    .select(["gt.nama as terbit_nama", "gv.nama as void_nama", "a.nomor as apv_nomor", "a.status as apv_status"])
    .select(sql<string | null>`to_char(i.jatuh_tempo, 'YYYY-MM-DD')`.as("jatuh_tempo_teks"));
}

type BarisInvoice = Awaited<ReturnType<ReturnType<typeof kueriInvoice>["executeTakeFirstOrThrow"]>>;

const orang = (id: string | null, nama: string | null) => (id === null || nama === null ? null : { id, nama });
type StatusPersetujuan = "MENUNGGU" | "DISETUJUI" | "DITOLAK";
const STATUS_PERSETUJUAN: readonly string[] = ["MENUNGGU", "DISETUJUI", "DITOLAK"];
const statusPersetujuan = (s: string | null): StatusPersetujuan | null =>
  s !== null && STATUS_PERSETUJUAN.includes(s) ? (s as StatusPersetujuan) : null;

function susun(b: BarisInvoice, rincian: Invoice["rincian"], rekeningAda: boolean): Invoice {
  const sp = statusPersetujuan(b.apv_status);
  const persetujuan =
    b.void_persetujuan_id === null || b.apv_nomor === null || sp === null ? null : { id: b.void_persetujuan_id, nomor: b.apv_nomor, status: sp };
  const nominalRp = Number(b.nominal_rp);
  const totalPekerjaanRp = Number(b.total_pekerjaan_rp);
  const terminSebelumnyaRp = Number(b.termin_sebelumnya_rp);
  const alasanTidakBisaTerbit = b.status === "DRAF" && !rekeningAda ? PESAN_REKENING_KOSONG : null;
  const menungguVoid = persetujuan?.status === "MENUNGGU";
  return {
    id: b.id,
    nomor: b.nomor,
    jenis: b.jenis,
    status: b.status,
    penawaran: { id: b.penawaran_id, nomor: b.penawaran_nomor, versi: b.nomor_versi },
    pesanan: b.pesanan_id === null || b.pesanan_nomor === null ? null : { id: b.pesanan_id, nomor: b.pesanan_nomor },
    pelanggan: { nama: b.nama_pelanggan, whatsapp: b.whatsapp_pelanggan },
    termin: { urutan: b.termin_urutan, nama: b.termin_nama, persenBp: b.termin_persen_bp },
    rincian,
    nominalRp,
    ringkasan: { totalPekerjaanRp, terminSebelumnyaRp, sisaSetelahIniRp: totalPekerjaanRp - terminSebelumnyaRp - nominalRp },
    jatuhTempo: b.jatuh_tempo_teks,
    catatan: b.catatan,
    ketentuanPembatalan: b.ketentuan_pembatalan,
    rekeningResmi: b.rekening_resmi,
    terbit: b.terbit_pada === null ? null : { pada: waktuWib(b.terbit_pada), oleh: orang(b.terbit_oleh, b.terbit_nama) },
    void:
      b.void_alasan === null
        ? null
        : {
            alasan: b.void_alasan,
            pada: b.void_pada === null ? null : waktuWib(b.void_pada),
            oleh: orang(b.void_oleh, b.void_nama),
            dasar: b.void_dasar,
            persetujuan,
          },
    alasanTidakBisaTerbit,
    bolehTerbit: b.status === "DRAF" && alasanTidakBisaTerbit === null,
    bolehVoid: (b.status === "DRAF" || b.status === "TERBIT") && !menungguVoid,
    dibuatPada: waktuWib(b.dibuat_pada),
    diubahPada: waktuWib(b.diubah_pada),
    versiData: b.versi,
  };
}

async function susunSemua(db: DbAtauTrx, baris: readonly BarisInvoice[], sekarang: Date): Promise<Invoice[]> {
  if (baris.length === 0) return [];
  const [item, rekening] = await Promise.all([
    db
      .selectFrom("item_invoice")
      .select(["invoice_id", "urutan", "deskripsi", "nominal_rp"])
      .where("invoice_id", "in", baris.map((b) => b.id))
      .orderBy("urutan")
      .execute(),
    baris.some((b) => b.status === "DRAF") ? ambilPengaturan(db, "rekening_resmi", sekarang) : Promise.resolve(null),
  ]);
  return baris.map((b) =>
    susun(
      b,
      item.filter((i) => i.invoice_id === b.id).map((i) => ({ urutan: i.urutan, deskripsi: i.deskripsi, nominalRp: Number(i.nominal_rp) })),
      rekening !== null,
    ),
  );
}

/** GET /api/v1/invoice/{id}. */
export async function bacaInvoice(db: DbAtauTrx, id: string, sekarang = new Date()): Promise<{ invoice: Invoice }> {
  if (!POLA_UUID.test(id)) throw invoiceTidakDitemukan();
  const b = await kueriInvoice(db).where("i.id", "=", id).executeTakeFirst();
  if (b === undefined) throw invoiceTidakDitemukan();
  const [invoice] = await susunSemua(db, [b], sekarang);
  return { invoice };
}

/** GET /api/v1/penawaran/{id}/invoice: urut termin, lalu yang lebih baru di atas untuk termin yang sama. */
export async function daftarInvoicePenawaran(db: DbAtauTrx, penawaranId: string, sekarang = new Date()): Promise<{ invoice: Invoice[] }> {
  const tidakAda = buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");
  if (!POLA_UUID.test(penawaranId)) throw tidakAda;
  const ada = await db.selectFrom("penawaran").select("id").where("id", "=", penawaranId).executeTakeFirst();
  if (ada === undefined) throw tidakAda;
  const baris = await kueriInvoice(db)
    .where("i.penawaran_id", "=", penawaranId)
    .orderBy("i.termin_urutan")
    .orderBy("i.dibuat_pada", "desc")
    .execute();
  return { invoice: await susunSemua(db, baris, sekarang) };
}
