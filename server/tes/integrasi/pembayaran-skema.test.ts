import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan } from "../bantuan";
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-036: batasan basis data pembayaran, alokasi, dan dana belum teridentifikasi (migrasi 0033; BYR-04, BYR-06,
 * BYR-08; R16) sebagai pengaman terakhir. Aturan lengkap diperiksa server di `src/modul/keuangan/pembayaran`.
 * Angka uang di sini angka uji.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let admin = "";
let manager = "";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  for (const [peran, hp] of [["ADMIN", "081299981011"], ["MANAGER", "081299981012"]] as const) {
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
      VALUES (${`Uji ${peran} Pembayaran`}, ${hp}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id) SELECT ${rows[0].id}, id FROM peran WHERE kode = ${peran}`.execute(db);
    if (peran === "ADMIN") admin = rows[0].id;
    else manager = rows[0].id;
  }
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

async function galat(kerja: Promise<unknown>): Promise<string> {
  try {
    await kerja;
  } catch (e) {
    return (e as { constraint?: string; message: string }).constraint ?? (e as Error).message;
  }
  throw new Error("Perintah seharusnya ditolak basis data.");
}

interface PesananUji {
  pesananId: string;
  invoiceId: string;
  terminRp: number[];
}

/** Pesanan dari penawaran disetujui (2 x Rp100.000, termin 50/50) dengan invoice DP yang sudah terbit. */
async function pesananDenganInvoice(nomorInvoice: string): Promise<PesananUji> {
  const p = await buatPenawaranUji(db, admin, {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, { id: admin, peran: "ADMIN" }, p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji pembayaran",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  const { rows: termin } = await sql<{ id: string }>`
    SELECT id FROM termin_penawaran WHERE versi_penawaran_id = ${p.versiId} AND urutan = 1`.execute(db);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO invoice (jenis, penawaran_id, versi_penawaran_id, termin_penawaran_id, pelanggan_id, nama_pelanggan,
      termin_urutan, termin_nama, termin_persen_bp, nominal_rp, total_pekerjaan_rp, termin_sebelumnya_rp, dibuat_oleh)
    VALUES ('DP', ${p.penawaranId}, ${p.versiId}, ${termin[0].id}, ${p.pelangganId}, 'Pelanggan Uji', 1, 'DP', 5000,
      ${p.terminRp[0]}, ${p.totalRp}, 0, ${admin})
    RETURNING id`.execute(db);
  await sql`INSERT INTO item_invoice (invoice_id, urutan, deskripsi, nominal_rp, dibuat_oleh)
            VALUES (${rows[0].id}, 1, 'Termin 1 - DP', ${p.terminRp[0]}, ${admin})`.execute(db);
  await sql`UPDATE invoice SET status = 'TERBIT', nomor = ${nomorInvoice}, rekening_resmi = 'Rekening uji', terbit_pada = now()
            WHERE id = ${rows[0].id}`.execute(db);
  return { pesananId: pesanan.id, invoiceId: rows[0].id, terminRp: p.terminRp };
}

async function bayar(pesananId: string, nominalRp: number, ubah: { metode?: string; kode?: string | null; danaId?: string } = {}): Promise<string> {
  const metode = ubah.metode ?? "TRANSFER";
  const kode = ubah.kode === undefined ? metode : ubah.kode;
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pembayaran (pesanan_id, metode, nominal_rp, status, dicatat_oleh, dicatat_pada, tanggal_bayar,
      rekening_tujuan_kode, rekening_tujuan_label, dana_id)
    VALUES (${pesananId}, ${metode}, ${nominalRp}, 'MENUNGGU_VERIFIKASI', ${admin}, now(), CURRENT_DATE,
      ${kode}, ${kode === null ? null : "Rekening uji"}, ${ubah.danaId ?? null})
    RETURNING id`.execute(db);
  return rows[0].id;
}

const alokasikan = (pembayaranId: string, invoiceId: string, nominalRp: number) =>
  sql`INSERT INTO alokasi_pembayaran (pembayaran_id, invoice_id, nominal_rp, dibuat_oleh)
      VALUES (${pembayaranId}, ${invoiceId}, ${nominalRp}, ${admin})`.execute(db);

const tolak = (id: string) =>
  sql`UPDATE pembayaran SET status = 'DITOLAK', diverifikasi_oleh = ${manager}, diverifikasi_pada = now() WHERE id = ${id}`.execute(db);

async function dana(nominalRp: number, metode = "TRANSFER"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO dana_belum_teridentifikasi (metode, nominal_rp, tanggal_dana, rekening_tujuan_kode, rekening_tujuan_label, dicatat_oleh, dicatat_pada)
    VALUES (${metode}, ${nominalRp}, CURRENT_DATE, ${metode}, 'Rekening uji', ${admin}, now()) RETURNING id`.execute(db);
  return rows[0].id;
}

describe("kolom pembayaran baru", () => {
  it("non-tunai di luar kasir wajib rekening resmi tujuan dan tanggal bayar", async () => {
    const p = await pesananDenganInvoice("INV-2026-0101");
    expect(await galat(bayar(p.pesananId, 50_000, { kode: null }))).toBe("pembayaran_non_kasir_lengkap");
    expect(
      await galat(sql`INSERT INTO pembayaran (pesanan_id, metode, nominal_rp, status, dicatat_oleh, dicatat_pada, rekening_tujuan_kode, rekening_tujuan_label)
                      VALUES (${p.pesananId}, 'QRIS', 1000, 'MENUNGGU_VERIFIKASI', ${admin}, now(), 'QRIS', 'QRIS uji')`.execute(db)),
    ).toBe("pembayaran_non_kasir_lengkap");
  });

  it("rekening tujuan harus sesuai metode", async () => {
    const p = await pesananDenganInvoice("INV-2026-0102");
    expect(await galat(bayar(p.pesananId, 50_000, { metode: "QRIS", kode: "TRANSFER" }))).toBe("pembayaran_rekening_lengkap");
  });

  it("salinan formulir ikut terkunci", async () => {
    const p = await pesananDenganInvoice("INV-2026-0103");
    const id = await bayar(p.pesananId, 50_000);
    expect(await galat(sql`UPDATE pembayaran SET catatan = 'diubah' WHERE id = ${id}`.execute(db))).toContain("tidak boleh diubah");
    expect(await galat(sql`UPDATE pembayaran SET rekening_tujuan_label = 'Lain' WHERE id = ${id}`.execute(db))).toContain("tidak boleh diubah");
  });
});

describe("alokasi pembayaran (R16)", () => {
  it("total alokasi satu pembayaran tidak melebihi nominalnya", async () => {
    const p = await pesananDenganInvoice("INV-2026-0111");
    const id = await bayar(p.pesananId, 60_000);
    await alokasikan(id, p.invoiceId, 60_000);
    const lain = await pesananDenganInvoice("INV-2026-0112");
    expect(await galat(alokasikan(id, lain.invoiceId, 1))).toContain("bukan milik");
    const id2 = await bayar(p.pesananId, 30_000);
    await alokasikan(id2, p.invoiceId, 30_000);
    expect(await galat(alokasikan(id2, lain.invoiceId, 1))).toContain("bukan milik");
  });

  it("menolak alokasi di atas nominal pembayaran", async () => {
    const p = await pesananDenganInvoice("INV-2026-0113");
    const id = await bayar(p.pesananId, 20_000);
    expect(await galat(alokasikan(id, p.invoiceId, 20_001))).toContain("melebihi nominal pembayaran");
  });

  it("menolak alokasi di atas nominal invoice; yang ditolak tidak dihitung", async () => {
    const p = await pesananDenganInvoice("INV-2026-0114");
    const a = await bayar(p.pesananId, p.terminRp[0]);
    await alokasikan(a, p.invoiceId, p.terminRp[0]);
    const b = await bayar(p.pesananId, 10_000);
    expect(await galat(alokasikan(b, p.invoiceId, 1))).toContain("melebihi nominal invoice");
    await tolak(a);
    await alokasikan(b, p.invoiceId, 10_000);
  });

  it("hanya ke invoice terbit dan dari pembayaran yang berlaku", async () => {
    const p = await pesananDenganInvoice("INV-2026-0115");
    const a = await bayar(p.pesananId, 10_000);
    await tolak(a);
    expect(await galat(alokasikan(a, p.invoiceId, 10_000))).toContain("berlaku");
    await sql`UPDATE invoice SET status = 'LUNAS' WHERE id = ${p.invoiceId}`.execute(db);
    const b = await bayar(p.pesananId, 10_000);
    expect(await galat(alokasikan(b, p.invoiceId, 10_000))).toContain("belum lunas");
  });

  it("tidak bisa diubah atau dihapus", async () => {
    const p = await pesananDenganInvoice("INV-2026-0116");
    const a = await bayar(p.pesananId, 10_000);
    await alokasikan(a, p.invoiceId, 10_000);
    expect(await galat(sql`UPDATE alokasi_pembayaran SET nominal_rp = 5000 WHERE pembayaran_id = ${a}`.execute(db))).toContain("tidak boleh");
    // Role aplikasi tidak punya hak hapus; pemicu tetap menolak untuk role migrasi.
    expect(await galat(sql`DELETE FROM alokasi_pembayaran WHERE pembayaran_id = ${a}`.execute(db))).toContain("permission denied");
    expect(await galat(sql`DELETE FROM alokasi_pembayaran WHERE pembayaran_id = ${a}`.execute(dbMigrasi))).toContain("tidak boleh");
  });
});

describe("dana belum teridentifikasi", () => {
  it("nilai terkunci dan tidak bisa dihapus", async () => {
    const d = await dana(100_000);
    expect(await galat(sql`UPDATE dana_belum_teridentifikasi SET nominal_rp = 1 WHERE id = ${d}`.execute(db))).toContain("tidak boleh diubah");
    expect(await galat(sql`DELETE FROM dana_belum_teridentifikasi WHERE id = ${d}`.execute(db))).toContain("permission denied");
    expect(await galat(sql`DELETE FROM dana_belum_teridentifikasi WHERE id = ${d}`.execute(dbMigrasi))).toContain("tidak boleh dihapus");
    await sql`UPDATE dana_belum_teridentifikasi SET versi = versi + 1, diubah_pada = now() WHERE id = ${d}`.execute(db);
  });

  it("rekening tujuan sesuai metode", async () => {
    expect(
      await galat(sql`INSERT INTO dana_belum_teridentifikasi (metode, nominal_rp, tanggal_dana, rekening_tujuan_kode, rekening_tujuan_label, dicatat_oleh, dicatat_pada)
                      VALUES ('QRIS', 1000, CURRENT_DATE, 'TRANSFER', 'X', ${admin}, now())`.execute(db)),
    ).toBe("dana_rekening_sesuai_metode");
  });

  it("pembayaran dari dana tidak melebihi nominal dana; yang ditolak mengembalikan sisa", async () => {
    const p = await pesananDenganInvoice("INV-2026-0121");
    const q = await pesananDenganInvoice("INV-2026-0122");
    const d = await dana(100_000);
    const a = await bayar(p.pesananId, 70_000, { danaId: d });
    await bayar(q.pesananId, 30_000, { danaId: d });
    expect(await galat(bayar(q.pesananId, 1, { danaId: d }))).toContain("melebihi nominal dana");
    await tolak(a);
    await bayar(q.pesananId, 70_000, { danaId: d });
  });

  it("metode pembayaran sama dengan metode dana", async () => {
    const p = await pesananDenganInvoice("INV-2026-0123");
    const d = await dana(100_000, "QRIS");
    expect(await galat(bayar(p.pesananId, 10_000, { danaId: d }))).toContain("Metode pembayaran harus sama");
  });
});
