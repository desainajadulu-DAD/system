import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getKuitansi } from "@/app/api/v1/pembayaran/[id]/kuitansi/pdf/route";
import { POST as postBalik } from "@/app/api/v1/pembayaran/[id]/pembalik/route";
import { POST as postVerifikasi } from "@/app/api/v1/pembayaran/[id]/verifikasi/route";
import { GET as getDaftar } from "@/app/api/v1/pembayaran/route";
import { GET as getKeuangan, POST as postCatat } from "@/app/api/v1/pesanan/[id]/pembayaran/route";
import { POST as postRefund } from "@/app/api/v1/pesanan/[id]/refund/route";
import { GET as getNotaKredit } from "@/app/api/v1/refund/[id]/nota-kredit/pdf/route";
import { GET as getRefund } from "@/app/api/v1/refund/[id]/route";
import { POST as postTransfer } from "@/app/api/v1/refund/[id]/transfer/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import {
  skemaResponsDaftarPembayaran,
  skemaResponsKeuanganPesanan,
  skemaResponsPembayaran,
  skemaResponsRefund,
  type DetailPembayaran,
  type DetailRefund,
} from "@/kontrak/pembayaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatInvoice, terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { tanggalWib } from "@/umum/waktu";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  kosongkanDataPersetujuan,
  kosongkanRiwayatPengaturan,
  urutanAuditTerakhir,
} from "../bantuan";
import { buatPenawaranUji, TABEL_PESANAN_UJI } from "../bantuan-pesanan";

/**
 * TASK-038: pembalik pembayaran, refund dua orang, nota kredit, dan daftar pembayaran (F-037; BYR-09, BYR-10; R02; U10;
 * KB-S, KB-D, KB-G; keputusan N62). Angka uang dan rekening di sini data uji, bukan data asli.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const token = new Map<string, string>();
const idAkun = new Map<string, string>();

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000401", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 410;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`081200000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await sql.raw(`TRUNCATE ${TABEL_PESANAN_UJI}, kunci_idempotensi, saldo_pelanggan`).execute(dbMigrasi);
  const rekeningUji = { transfer: { bank: "Bank Uji", nomorRekening: "1234567890", atasNama: "Rekening Uji" }, qris: null, batasWaktuBayarJam: 24 };
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('PEMBAYARAN', ${JSON.stringify(rekeningUji)}::jsonb, ${id("OWNER")}, ${id("OWNER")})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji koreksi pembayaran",
  });
});

afterAll(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";
const pelaku = (peran: string) => ({ id: id(peran), peran });

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json", "User-Agent": "Peramban Uji" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (x: string) => ({ params: Promise.resolve({ id: x }) });
const tanpaParam = { params: Promise.resolve({}) };

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

async function isiDari<T>(res: Response, skema: { parse: (x: unknown) => T }, status = 200): Promise<T> {
  if (res.status !== status) throw new Error(`${String(res.status)} ${await res.text()}`);
  return skema.parse(await res.json());
}

interface PesananUji {
  pesananId: string;
  pelangganId: string;
  nomor: string;
  invoiceId: string[];
}

/** Pesanan dari penawaran (2 x Rp100.000 = Rp200.000, termin 50/50) dengan kedua invoice terbit. */
async function pesananUji(judul = "Pesanan uji koreksi"): Promise<PesananUji> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul,
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  const invoiceId: string[] = [];
  for (const terminUrutan of [1, 2]) {
    const { invoice } = await buatInvoice(db, pelaku("OWNER"), p.penawaranId, { kunciIdempotensi: randomUUID(), terminUrutan, jatuhTempo: null, catatan: null });
    await terbitkanInvoice(db, pelaku("OWNER"), invoice.id, { kunciIdempotensi: randomUUID(), versiData: invoice.versiData });
    invoiceId.push(invoice.id);
  }
  return { pesananId: pesanan.id, pelangganId: p.pelangganId, nomor: pesanan.nomor, invoiceId };
}

async function catat(pesananId: string, nominalRp = 100_000): Promise<DetailPembayaran> {
  const isi = {
    kunciIdempotensi: randomUUID(),
    metode: "TRANSFER",
    nominalRp,
    tanggalBayar: tanggalWib(new Date()),
    rekeningTujuanId: "TRANSFER",
    namaPengirim: null,
    catatan: null,
    jumlahBuktiDirencanakan: 1,
  };
  const res = await postCatat(minta("ADMIN", `/pesanan/${pesananId}/pembayaran`, "POST", isi), konteks(pesananId));
  return (await isiDari(res, skemaResponsPembayaran, 201)).pembayaran;
}

async function bayarTerverifikasi(pesananId: string, nominalRp = 100_000): Promise<DetailPembayaran> {
  const b = await catat(pesananId, nominalRp);
  const isi = { kunciIdempotensi: randomUUID(), versiData: b.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null };
  const res = await postVerifikasi(minta("MANAGER", `/pembayaran/${b.id}/verifikasi`, "POST", isi), konteks(b.id));
  return (await isiDari(res, skemaResponsPembayaran)).pembayaran;
}

const isiBalik = (versiData: number, alasan = "Salah catat: dana masuk ke pesanan lain.") => ({ kunciIdempotensi: randomUUID(), versiData, alasan });
const balik = (pembayaranId: string, isi: unknown, peran = "MANAGER") =>
  postBalik(minta(peran, `/pembayaran/${pembayaranId}/pembalik`, "POST", isi), konteks(pembayaranId));

const keuangan = async (pesananId: string) =>
  (await isiDari(await getKeuangan(minta("MANAGER", `/pesanan/${pesananId}/pembayaran`), konteks(pesananId)), skemaResponsKeuanganPesanan)).keuangan;
const statusInvoice = async (invoiceId: string) =>
  (await db.selectFrom("invoice").select("status").where("id", "=", invoiceId).executeTakeFirstOrThrow()).status;
const saldoPelanggan = async (pelangganId: string) =>
  Number((await db.selectFrom("saldo_pelanggan").select("saldo_rp").where("pelanggan_id", "=", pelangganId).executeTakeFirst())?.saldo_rp ?? 0);

const isiRefund = (nominalUsulanRp: number, alasan = "Pelanggan bayar lebih, minta dikembalikan.") => ({
  kunciIdempotensi: randomUUID(),
  nominalUsulanRp,
  alasan,
});
const ajukan = (pesananId: string, isi: unknown, peran = "ADMIN") =>
  postRefund(minta(peran, `/pesanan/${pesananId}/refund`, "POST", isi), konteks(pesananId));
async function ajukanBerhasil(pesananId: string, nominalRp: number, peran = "ADMIN"): Promise<DetailRefund> {
  return (await isiDari(await ajukan(pesananId, isiRefund(nominalRp), peran), skemaResponsRefund, 201)).refund;
}
const detailRefund = async (refundId: string) =>
  (await isiDari(await getRefund(minta("MANAGER", `/refund/${refundId}`), konteks(refundId)), skemaResponsRefund)).refund;
const isiTransfer = (versiData: number) => ({
  kunciIdempotensi: randomUUID(),
  versiData,
  tanggalTransfer: tanggalWib(new Date()),
  catatan: "Transfer ke rekening atas nama pelanggan.",
  jumlahBuktiDirencanakan: 1,
});
const transfer = (refundId: string, isi: unknown, peran = "MANAGER") =>
  postTransfer(minta(peran, `/refund/${refundId}/transfer`, "POST", isi), konteks(refundId));

/** Owner memutuskan permintaan refund (pengajuan Admin: langkah periksa Manager lalu Owner; Owner boleh keduanya). */
async function putuskanRefund(r: DetailRefund, keputusan: "SETUJU" | "TOLAK", alasan: string | null = null): Promise<void> {
  const hasil = await putuskanPersetujuan(db, pelaku("OWNER"), r.persetujuanId, { keputusan, alasan });
  if (keputusan === "SETUJU" && hasil.status !== "DISETUJUI") await putuskanPersetujuan(db, pelaku("OWNER"), r.persetujuanId, { keputusan, alasan });
}

/** Pesanan selesai atau dibatalkan; pemicu mesin status dimatikan dalam satu transaksi untuk menyiapkan data uji. */
async function aturStatusPesanan(pesananId: string, status: "SELESAI" | "DIBATALKAN"): Promise<void> {
  await dbMigrasi.transaction().execute(async (trx) => {
    await sql`ALTER TABLE pesanan DISABLE TRIGGER USER`.execute(trx);
    await sql`UPDATE pesanan SET status = ${status} WHERE id = ${pesananId}`.execute(trx);
    await sql`ALTER TABLE pesanan ENABLE TRIGGER USER`.execute(trx);
  });
}

describe("pembalik pembayaran (BYR-09, U10)", () => {
  it("Manager membalik DP terverifikasi: catatan asal tetap tampil, invoice kembali terbit, saldo benar, audit tercatat", async () => {
    const p = await pesananUji();
    const b = await bayarTerverifikasi(p.pesananId);
    expect(b.tindakan.map((t) => t.kode)).toEqual(["BALIK"]);
    expect(await statusInvoice(p.invoiceId[0])).toBe("LUNAS");
    const penanda = await urutanAuditTerakhir(db);
    const isi = isiBalik(b.versiData);
    const hasil = (await isiDari(await balik(b.id, isi), skemaResponsPembayaran)).pembayaran;
    expect(hasil).toMatchObject({ id: b.id, status: "TERVERIFIKASI", nominalRp: 100_000, versiData: b.versiData + 1, tindakan: [] });
    expect(hasil.pembalik).toMatchObject({ alasan: isi.alasan, oleh: { id: id("MANAGER") } });
    expect(await statusInvoice(p.invoiceId[0])).toBe("TERBIT");

    const k = await keuangan(p.pesananId);
    expect(k).toMatchObject({ terverifikasiRp: 0, sisaRp: 200_000, dpTerverifikasi: false });
    expect(k.pembayaran).toHaveLength(1);
    expect(k.pembayaran[0]).toMatchObject({ id: b.id, dibalik: true, status: "TERVERIFIKASI" });
    expect(await saldoPelanggan(p.pelangganId)).toBe(0);

    // Kunci idempotensi yang sama hanya membalik sekali.
    const ulang = (await isiDari(await balik(b.id, isi), skemaResponsPembayaran)).pembayaran;
    expect(ulang.versiData).toBe(hasil.versiData);
    expect(await db.selectFrom("pembayaran").select("id").where("merujuk_id", "=", b.id).execute()).toHaveLength(1);
    const audit = (await bacaAuditSetelah(db, penanda)).filter((a) => a.tindakan === "PEMBAYARAN_DIBALIK");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ pelakuId: id("MANAGER"), objekId: b.id, alasan: isi.alasan, namaPerangkat: "Peramban Uji" });

    const pdf = await getKuitansi(minta("ADMIN", `/pembayaran/${b.id}/kuitansi/pdf`), konteks(b.id));
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("Content-Type")).toBe("application/pdf");
  });

  it("menolak peran tanpa hak, pembayaran belum terverifikasi, yang sudah dibalik, versi lama, dan alasan terlalu pendek", async () => {
    const p = await pesananUji();
    const b = await bayarTerverifikasi(p.pesananId);
    await galat(await balik(b.id, isiBalik(b.versiData), "ADMIN"), 403, "AKSES_DITOLAK");
    await galat(await balik(b.id, isiBalik(b.versiData, "abc")), 400, "VALIDASI_GAGAL");
    await galat(await balik(b.id, isiBalik(b.versiData + 5)), 409, "PEMBAYARAN_SUDAH_DIUBAH");
    const menunggu = await catat(p.pesananId, 50_000);
    expect(await galat(await balik(menunggu.id, isiBalik(menunggu.versiData)), 409, "TRANSISI_TIDAK_SAH")).toContain("terverifikasi");
    const sesudah = (await isiDari(await balik(b.id, isiBalik(b.versiData), "OWNER"), skemaResponsPembayaran)).pembayaran;
    expect(await galat(await balik(b.id, isiBalik(sesudah.versiData)), 409, "TRANSISI_TIDAK_SAH")).toContain("sudah dibalik");
    await galat(await balik(randomUUID(), isiBalik(1)), 404, "TIDAK_DITEMUKAN");
  });

  it("R02: nilai pembayaran dan alasan pembalik tidak bisa diubah atau dihapus langsung di basis data", async () => {
    const p = await pesananUji();
    const b = await bayarTerverifikasi(p.pesananId);
    await isiDari(await balik(b.id, isiBalik(b.versiData)), skemaResponsPembayaran);
    const pembalik = await db.selectFrom("pembayaran").select("id").where("merujuk_id", "=", b.id).executeTakeFirstOrThrow();
    await expect(sql`UPDATE pembayaran SET nominal_rp = 1 WHERE id = ${b.id}`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE pembayaran SET alasan_pembalik = 'Alasan diganti diam-diam' WHERE id = ${pembalik.id}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM pembayaran WHERE id = ${pembalik.id}`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE pembayaran SET alasan_pembalik = 'Bukan baris pembalik' WHERE id = ${b.id}`.execute(dbMigrasi)).rejects.toThrow();
  });

  it("menolak pembalik yang membuat dana lebih kecil dari refund yang masih berjalan", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    const kedua = await bayarTerverifikasi(p.pesananId, 150_000);
    await aturStatusPesanan(p.pesananId, "DIBATALKAN");
    await ajukanBerhasil(p.pesananId, 200_000);
    expect(await galat(await balik(kedua.id, isiBalik(kedua.versiData)), 409, "TRANSISI_TIDAK_SAH")).toContain("refund");
  });
});

describe("refund dua orang dan nota kredit (BYR-10)", () => {
  it("Admin mengajukan, Owner menyetujui, Manager mencatat transfer: nota kredit terbit, dana bersih dan saldo benar", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    await bayarTerverifikasi(p.pesananId, 150_000);
    expect(await saldoPelanggan(p.pelangganId)).toBe(50_000);
    const awal = await keuangan(p.pesananId);
    expect(awal).toMatchObject({ kelebihanRp: 50_000, bolehAjukanRefund: true, batasRefundRp: 250_000 });

    const penanda = await urutanAuditTerakhir(db);
    const r = await ajukanBerhasil(p.pesananId, 50_000);
    expect(r.refund).toMatchObject({ status: "MENUNGGU_PERSETUJUAN", nominalUsulanRp: 50_000, nominalDisetujuiRp: null });
    expect(r.tindakan).toEqual([]);
    const persetujuan = await db.selectFrom("persetujuan").select(["jenis", "rujukan_jenis", "rujukan_id", "status"]).where("id", "=", r.persetujuanId).executeTakeFirstOrThrow();
    expect(persetujuan).toMatchObject({ jenis: "PEMBATALAN_REFUND", rujukan_jenis: "REFUND", rujukan_id: r.refund.id, status: "MENUNGGU" });
    expect((await keuangan(p.pesananId)).batasRefundRp).toBe(200_000);

    await galat(await transfer(r.refund.id, isiTransfer(r.versiData)), 409, "REFUND_BELUM_DISETUJUI");
    await putuskanRefund(r, "SETUJU");
    const disetujui = await detailRefund(r.refund.id);
    expect(disetujui.refund).toMatchObject({ status: "DISETUJUI", nominalDisetujuiRp: 50_000 });
    expect(disetujui.tindakan.map((t) => t.kode)).toEqual(["CATAT_TRANSFER"]);
    await galat(await transfer(r.refund.id, isiTransfer(disetujui.versiData), "ADMIN"), 403, "AKSES_DITOLAK");
    await galat(await transfer(r.refund.id, isiTransfer(disetujui.versiData + 3)), 409, "PEMBAYARAN_SUDAH_DIUBAH");

    const selesai = (await isiDari(await transfer(r.refund.id, isiTransfer(disetujui.versiData)), skemaResponsRefund)).refund;
    expect(selesai.refund.status).toBe("DITRANSFER");
    expect(selesai.transfer).not.toBeNull();
    expect(selesai.tindakan).toEqual([]);
    const baris = await db.selectFrom("refund").select(["nomor_nota_kredit", "invoice_rujukan_id"]).where("id", "=", r.refund.id).executeTakeFirstOrThrow();
    expect(baris.nomor_nota_kredit).toMatch(/^NKR-\d{4}-0001$/);
    expect(baris.invoice_rujukan_id).toBe(p.invoiceId[1]);

    const akhir = await keuangan(p.pesananId);
    expect(akhir).toMatchObject({ terverifikasiRp: 250_000, direfundRp: 50_000, kelebihanRp: 0, sisaRp: 0 });
    expect(akhir.refund).toHaveLength(1);
    expect(await saldoPelanggan(p.pelangganId)).toBe(0);
    await galat(await transfer(r.refund.id, isiTransfer(selesai.versiData)), 409, "PEMBAYARAN_SUDAH_DIUBAH");

    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.filter((a) => a.tindakan === "REFUND_DIAJUKAN")).toHaveLength(1);
    const ditransfer = audit.filter((a) => a.tindakan === "REFUND_DITRANSFER");
    expect(ditransfer).toHaveLength(1);
    expect(ditransfer[0]).toMatchObject({ pelakuId: id("MANAGER"), objekId: r.refund.id });

    const pdf = await getNotaKredit(minta("ADMIN", `/refund/${r.refund.id}/nota-kredit/pdf`), konteks(r.refund.id));
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdf.headers.get("Content-Disposition")).toContain("Nota-Kredit-NKR-");
  });

  it("Owner tidak mengajukan refund sendiri; pesanan berjalan hanya kelebihan bayar; refund tanpa dana ditolak", async () => {
    const p = await pesananUji();
    await galat(await ajukan(p.pesananId, isiRefund(10_000)), 409, "REFUND_MELEBIHI_DANA");
    await bayarTerverifikasi(p.pesananId, 100_000);
    expect(await galat(await ajukan(p.pesananId, isiRefund(10_000)), 409, "REFUND_MELEBIHI_DANA")).toBeTruthy();
    expect((await keuangan(p.pesananId)).bolehAjukanRefund).toBe(false);
    await bayarTerverifikasi(p.pesananId, 130_000);
    expect(await galat(await ajukan(p.pesananId, isiRefund(30_001)), 409, "REFUND_MELEBIHI_DANA")).toContain("30.000");
    expect(await galat(await ajukan(p.pesananId, isiRefund(30_000), "OWNER"), 403, "AKSES_DITOLAK")).toContain("Owner");
    await galat(await ajukan(p.pesananId, isiRefund(30_000), "DESAINER"), 403, "AKSES_DITOLAK");
    await galat(await ajukan(p.pesananId, isiRefund(30_000, "abc")), 400, "VALIDASI_GAGAL");
    await galat(await ajukan(randomUUID(), isiRefund(30_000)), 404, "TIDAK_DITEMUKAN");
    const r = await ajukanBerhasil(p.pesananId, 30_000, "MANAGER");
    expect(r.refund.status).toBe("MENUNGGU_PERSETUJUAN");
    // Satu permintaan per refund; dana yang sudah diajukan tidak bisa diajukan lagi.
    await galat(await ajukan(p.pesananId, isiRefund(1)), 409, "REFUND_MELEBIHI_DANA");
  });

  it("pesanan dibatalkan: seluruh dana bersih bisa diajukan; Owner menolak dengan alasan dan transfer tetap ditolak", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    await aturStatusPesanan(p.pesananId, "DIBATALKAN");
    expect((await keuangan(p.pesananId)).bolehAjukanRefund).toBe(true);
    await galat(await ajukan(p.pesananId, isiRefund(100_001)), 409, "REFUND_MELEBIHI_DANA");
    const r = await ajukanBerhasil(p.pesananId, 100_000);
    await putuskanRefund(r, "TOLAK", "DP tidak dikembalikan sesuai syarat pembatalan.");
    const ditolak = await detailRefund(r.refund.id);
    expect(ditolak.refund.status).toBe("DITOLAK");
    expect(ditolak.alasanDitolak).toBe("DP tidak dikembalikan sesuai syarat pembatalan.");
    await galat(await transfer(r.refund.id, isiTransfer(ditolak.versiData)), 409, "REFUND_BELUM_DISETUJUI");
    await galat(await getNotaKredit(minta("ADMIN", `/refund/${r.refund.id}/nota-kredit/pdf`), konteks(r.refund.id)), 404, "TIDAK_DITEMUKAN");
    // Refund yang ditolak tidak lagi mengikat dana.
    expect((await keuangan(p.pesananId)).batasRefundRp).toBe(100_000);
    await galat(await getRefund(minta("MANAGER", `/refund/${randomUUID()}`), konteks(randomUUID())), 404, "TIDAK_DITEMUKAN");
  });

  it("pemicu basis data menolak hapus, ubah pengajuan, dan transfer sebelum disetujui", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    await aturStatusPesanan(p.pesananId, "SELESAI");
    const r = await ajukanBerhasil(p.pesananId, 40_000);
    await expect(sql`UPDATE refund SET nominal_usulan_rp = 1 WHERE id = ${r.refund.id}`.execute(db)).rejects.toThrow();
    await expect(
      sql`UPDATE refund SET ditransfer_oleh = ${id("MANAGER")}, ditransfer_pada = now(), tanggal_transfer = CURRENT_DATE,
            jumlah_bukti_direncanakan = 1, nomor_nota_kredit = 'NKR-2026-9999' WHERE id = ${r.refund.id}`.execute(db),
    ).rejects.toThrow();
    await expect(sql`DELETE FROM refund WHERE id = ${r.refund.id}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM refund WHERE id = ${r.refund.id}`.execute(dbMigrasi)).rejects.toThrow();
  });
});

describe("daftar pembayaran (GET /api/v1/pembayaran)", () => {
  const daftar = (peran: string, kueri = "") => getDaftar(minta(peran, `/pembayaran${kueri}`), tanpaParam);

  it("bawaan menunggu verifikasi terlama dulu; saringan status, metode, cari; ringkasan seluruh hasil", async () => {
    const a = await pesananUji("Pesanan Andalas");
    const b = await pesananUji("Pesanan Batara");
    const pertama = await catat(a.pesananId, 60_000);
    const kedua = await catat(b.pesananId, 40_000);
    const sah = await bayarTerverifikasi(b.pesananId, 25_000);

    const bawaan = await isiDari(await daftar("ADMIN"), skemaResponsDaftarPembayaran);
    expect(bawaan.pembayaran.map((x) => x.id)).toEqual([pertama.id, kedua.id]);
    expect(bawaan).toMatchObject({ kursorBerikutnya: null, ringkasan: { jumlah: 2, totalRp: 100_000 } });
    expect(bawaan.pembayaran[0].pesanan.nomor).toBe(a.nomor);

    const terverifikasi = await isiDari(await daftar("MANAGER", "?status=TERVERIFIKASI"), skemaResponsDaftarPembayaran);
    expect(terverifikasi.pembayaran.map((x) => x.id)).toEqual([sah.id]);
    const cari = await isiDari(await daftar("MANAGER", `?cari=${encodeURIComponent(b.nomor.toLowerCase())}`), skemaResponsDaftarPembayaran);
    expect(cari.pembayaran.map((x) => x.id)).toEqual([kedua.id]);
    const qris = await isiDari(await daftar("MANAGER", "?metode=QRIS"), skemaResponsDaftarPembayaran);
    expect(qris.ringkasan).toEqual({ jumlah: 0, totalRp: 0 });
    const persen = await isiDari(await daftar("MANAGER", "?cari=%25"), skemaResponsDaftarPembayaran);
    expect(persen.pembayaran).toEqual([]);

    await galat(await daftar("MANAGER", "?kursor=rusak"), 400, "VALIDASI_GAGAL");
    await galat(await daftar("MANAGER", "?status=LUNAS"), 400, "VALIDASI_GAGAL");
  });

  it("halaman berikutnya memakai kursor tanpa baris ganda atau terlewat", async () => {
    const p = await pesananUji();
    const dicatat: string[] = [];
    for (let i = 0; i < 52; i += 1) dicatat.push((await catat(p.pesananId, 1_000)).id);
    const satu = await isiDari(await daftar("MANAGER"), skemaResponsDaftarPembayaran);
    expect(satu.pembayaran).toHaveLength(50);
    expect(satu.ringkasan).toEqual({ jumlah: 52, totalRp: 52_000 });
    expect(satu.kursorBerikutnya).not.toBeNull();
    const dua = await isiDari(await daftar("MANAGER", `?kursor=${satu.kursorBerikutnya ?? ""}`), skemaResponsDaftarPembayaran);
    expect(dua.kursorBerikutnya).toBeNull();
    expect([...satu.pembayaran, ...dua.pembayaran].map((x) => x.id)).toEqual(dicatat);
  });
});
