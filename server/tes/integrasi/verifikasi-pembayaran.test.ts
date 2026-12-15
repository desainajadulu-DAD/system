import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getKuitansi } from "@/app/api/v1/pembayaran/[id]/kuitansi/pdf/route";
import { POST as postVerifikasi } from "@/app/api/v1/pembayaran/[id]/verifikasi/route";
import { POST as postCatat } from "@/app/api/v1/pesanan/[id]/pembayaran/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPembayaran, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatInvoice, terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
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
 * TASK-037: verifikasi pembayaran dua orang, kuitansi, dan perpindahan status pesanan (F-036; BYR-01, BYR-05; R07;
 * U05; KB-S, KB-D, KB-G; keputusan N61). Angka uang dan rekening di sini data uji, bukan data asli.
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
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000301", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 310;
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
  await sql`DELETE FROM penghitung_dokumen WHERE jenis = 'KWT'`.execute(dbMigrasi);
  const rekeningUji = { transfer: { bank: "Bank Uji", nomorRekening: "1234567890", atasNama: "Rekening Uji" }, qris: null, batasWaktuBayarJam: 24 };
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('PEMBAYARAN', ${JSON.stringify(rekeningUji)}::jsonb, ${id("OWNER")}, ${id("OWNER")})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji verifikasi pembayaran",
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
  invoiceId: string[];
}

/** Pesanan dari penawaran (2 x Rp100.000 = Rp200.000, termin 50/50) dengan kedua invoice terbit. */
async function pesananUji(): Promise<PesananUji> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji verifikasi",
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
  return { pesananId: pesanan.id, pelangganId: p.pelangganId, invoiceId };
}

async function catat(pesananId: string, nominalRp = 100_000, peran = "ADMIN"): Promise<DetailPembayaran> {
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
  const res = await postCatat(minta(peran, `/pesanan/${pesananId}/pembayaran`, "POST", isi), konteks(pesananId));
  return (await isiDari(res, skemaResponsPembayaran, 201)).pembayaran;
}

const isiSetuju = (versiData: number, ubah: Record<string, unknown> = {}) => ({
  kunciIdempotensi: randomUUID(),
  versiData,
  hasil: "TERVERIFIKASI",
  sumber: "MUTASI_REKENING",
  alasan: null,
  ...ubah,
});
const isiTolak = (versiData: number, alasan: string | null = "Dana tidak ada di mutasi rekening.") => ({
  kunciIdempotensi: randomUUID(),
  versiData,
  hasil: "DITOLAK",
  sumber: null,
  alasan,
});

const putuskan = (pembayaranId: string, isi: unknown, peran = "MANAGER") =>
  postVerifikasi(minta(peran, `/pembayaran/${pembayaranId}/verifikasi`, "POST", isi), konteks(pembayaranId));

async function setujui(b: DetailPembayaran, peran = "MANAGER"): Promise<DetailPembayaran> {
  return (await isiDari(await putuskan(b.id, isiSetuju(b.versiData), peran), skemaResponsPembayaran)).pembayaran;
}

const statusInvoice = async (invoiceId: string) =>
  (await db.selectFrom("invoice").select("status").where("id", "=", invoiceId).executeTakeFirstOrThrow()).status;
const statusPekerjaan = async (pesananId: string) =>
  (await db.selectFrom("pekerjaan").select("status").where("pesanan_id", "=", pesananId).execute()).map((p) => p.status);
const statusPesanan = async (pesananId: string) =>
  (await db.selectFrom("pesanan").select("status").where("id", "=", pesananId).executeTakeFirstOrThrow()).status;
const nomorKuitansi = async (pembayaranId: string) =>
  (await db.selectFrom("pembayaran").select("nomor_kuitansi").where("id", "=", pembayaranId).executeTakeFirstOrThrow()).nomor_kuitansi;

/** Pekerjaan lulus QC tapi belum lunas; pemicu mesin status dimatikan dalam satu transaksi untuk menyiapkan data uji. */
async function tungguPelunasan(pesananId: string): Promise<void> {
  await dbMigrasi.transaction().execute(async (trx) => {
    await sql`ALTER TABLE pekerjaan DISABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pesanan DISABLE TRIGGER USER`.execute(trx);
    await sql`UPDATE pekerjaan SET status = 'MENUNGGU_PELUNASAN' WHERE pesanan_id = ${pesananId}`.execute(trx);
    await sql`UPDATE pesanan SET status = 'MENUNGGU_PELUNASAN' WHERE id = ${pesananId}`.execute(trx);
    await sql`ALTER TABLE pekerjaan ENABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pesanan ENABLE TRIGGER USER`.execute(trx);
  });
}

describe("verifikasi dua orang (BYR-05, R07, U05)", () => {
  it("Manager memverifikasi transfer catatan Admin: invoice lunas, kuitansi terbit, audit tercatat, kunci sama hanya sekali", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    const penanda = await urutanAuditTerakhir(db);
    const isi = isiSetuju(b.versiData);
    const hasil = (await isiDari(await putuskan(b.id, isi), skemaResponsPembayaran)).pembayaran;
    expect(hasil).toMatchObject({ status: "TERVERIFIKASI", versiData: b.versiData + 1 });
    expect(hasil.verifikasi).toMatchObject({ oleh: { id: id("MANAGER") }, sumber: "MUTASI_REKENING", alasanTolak: null });
    expect(await statusInvoice(p.invoiceId[0])).toBe("LUNAS");
    expect(await statusInvoice(p.invoiceId[1])).toBe("TERBIT");
    expect(await nomorKuitansi(b.id)).toMatch(/^KWT-\d{4}-0001$/);

    const ulang = (await isiDari(await putuskan(b.id, isi), skemaResponsPembayaran)).pembayaran;
    expect(ulang.versiData).toBe(hasil.versiData);
    const audit = await bacaAuditSetelah(db, penanda);
    const verifikasi = audit.filter((a) => a.tindakan === "PEMBAYARAN_DIVERIFIKASI");
    expect(verifikasi).toHaveLength(1);
    expect(verifikasi[0]).toMatchObject({ pelakuId: id("MANAGER"), objekId: b.id, namaPerangkat: "Peramban Uji" });
    expect(JSON.stringify(verifikasi[0].dataSesudah)).toContain("KWT-");
  });

  it("pencatat tidak boleh memverifikasi pembayarannya sendiri, di server maupun di basis data", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId, 100_000, "MANAGER");
    const pesan = await galat(await putuskan(b.id, isiSetuju(b.versiData), "MANAGER"), 403, "PENCATAT_TIDAK_BOLEH_VERIFIKASI");
    expect(pesan.length).toBeGreaterThan(0);
    await expect(
      sql`UPDATE pembayaran SET status = 'TERVERIFIKASI', diverifikasi_oleh = dicatat_oleh, diverifikasi_pada = now() WHERE id = ${b.id}`.execute(db),
    ).rejects.toThrow(/pencatat_bukan_pemverifikasi/);
  });

  it("pembayaran catatan Manager hanya diputuskan Owner", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId, 100_000, "MANAGER");
    const hasil = await setujui(b, "OWNER");
    expect(hasil.verifikasi?.oleh.id).toBe(id("OWNER"));
  });

  it("Manager lain tidak boleh memutuskan pembayaran catatan Manager", async () => {
    const p = await pesananUji();
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES ('Uji Manager Dua', '081200000399', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${id("OWNER")}) RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${id("OWNER")} FROM peran WHERE kode = 'MANAGER'`.execute(db);
    token.set("MANAGER2", (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
    const b = await catat(p.pesananId, 100_000, "MANAGER2");
    await galat(await putuskan(b.id, isiSetuju(b.versiData), "MANAGER"), 403, "VERIFIKASI_PERLU_OWNER");
    expect((await setujui(b, "OWNER")).status).toBe("TERVERIFIKASI");
  });

  it("Admin dan Desainer ditolak; id tidak dikenal 404", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    await galat(await putuskan(b.id, isiSetuju(b.versiData), "ADMIN"), 403, "AKSES_DITOLAK");
    await galat(await putuskan(b.id, isiSetuju(b.versiData), "DESAINER"), 403, "AKSES_DITOLAK");
    const acak = randomUUID();
    await galat(await putuskan(acak, isiSetuju(1)), 404, "TIDAK_DITEMUKAN");
    await galat(await putuskan("bukan-uuid", isiSetuju(1)), 404, "TIDAK_DITEMUKAN");
  });

  it("versi lama dan pembayaran yang sudah diputuskan ditolak 409", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    await galat(await putuskan(b.id, isiSetuju(b.versiData + 1)), 409, "PEMBAYARAN_SUDAH_DIUBAH");
    await setujui(b);
    await galat(await putuskan(b.id, isiTolak(b.versiData + 1)), 409, "PEMBAYARAN_SUDAH_DIPUTUSKAN");
  });

  it("dua verifikasi bersamaan: hanya satu yang berhasil, kuitansi satu nomor", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    const hasil = await Promise.all([putuskan(b.id, isiSetuju(b.versiData)), putuskan(b.id, isiSetuju(b.versiData), "OWNER")]);
    expect(hasil.map((r) => r.status).sort()).toEqual([200, 409]);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM penghitung_dokumen WHERE jenis = 'KWT' AND nomor_terakhir = 1`.execute(db);
    expect(rows[0].n).toBe("1");
  });
});

describe("tolak dan validasi", () => {
  it("tolak wajib beralasan; alasan tersimpan dan invoice kembali terbuka", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    await galat(await putuskan(b.id, isiTolak(b.versiData, null)), 400, "VALIDASI_GAGAL");
    await galat(await putuskan(b.id, isiTolak(b.versiData, "abc")), 400, "VALIDASI_GAGAL");
    const hasil = (await isiDari(await putuskan(b.id, isiTolak(b.versiData)), skemaResponsPembayaran)).pembayaran;
    expect(hasil.status).toBe("DITOLAK");
    expect(hasil.verifikasi).toMatchObject({ sumber: null, alasanTolak: "Dana tidak ada di mutasi rekening." });
    expect(await statusInvoice(p.invoiceId[0])).toBe("TERBIT");
    expect(await nomorKuitansi(b.id)).toBeNull();
    expect(await statusPekerjaan(p.pesananId)).toEqual(["MENUNGGU_DP"]);
  });

  it("sumber tutup kasir dan tunai tidak diverifikasi di sini", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    const pesan = await galat(await putuskan(b.id, isiSetuju(b.versiData, { sumber: "TUTUP_KASIR" })), 400, "VALIDASI_GAGAL");
    expect(pesan).toContain("tutup kasir");
    await galat(await putuskan(b.id, isiSetuju(b.versiData, { sumber: null })), 400, "VALIDASI_GAGAL");
  });

  it("alasan dan sumber terkunci di basis data setelah diputuskan", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    await setujui(b);
    await expect(sql`UPDATE pembayaran SET sumber_verifikasi = 'TUTUP_KASIR' WHERE id = ${b.id}`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE pembayaran SET nomor_kuitansi = 'KWT-2026-9999' WHERE id = ${b.id}`.execute(db)).rejects.toThrow();
  });
});

describe("perpindahan status pesanan (KB-S, KB-D)", () => {
  it("DP penuh terverifikasi memindahkan pekerjaan ke PROSES_DESAIN; DP kurang tetap menunggu", async () => {
    const p = await pesananUji();
    const sebagian = await catat(p.pesananId, 60_000);
    await setujui(sebagian);
    expect(await statusPekerjaan(p.pesananId)).toEqual(["MENUNGGU_DP"]);
    expect(await statusInvoice(p.invoiceId[0])).toBe("SEBAGIAN_DIBAYAR");
    const sisa = await catat(p.pesananId, 40_000);
    await setujui(sisa);
    expect(await statusPekerjaan(p.pesananId)).toEqual(["PROSES_DESAIN"]);
    expect(await statusPesanan(p.pesananId)).toBe("PROSES_DESAIN");
    const { rows } = await sql<{ tindakan: string; ke_status: string }>`
      SELECT tindakan, ke_status FROM riwayat_status_pesanan WHERE pesanan_id = ${p.pesananId} ORDER BY pada DESC LIMIT 1`.execute(db);
    expect(rows[0]).toEqual({ tindakan: "DP_TERVERIFIKASI", ke_status: "PROSES_DESAIN" });
    expect([await nomorKuitansi(sebagian.id), await nomorKuitansi(sisa.id)]).toEqual([
      expect.stringMatching(/-0001$/) as string,
      expect.stringMatching(/-0002$/) as string,
    ]);
  });

  it("pelunasan terverifikasi memindahkan pekerjaan ke SIAP_DISERAHKAN", async () => {
    const p = await pesananUji();
    await setujui(await catat(p.pesananId));
    await tungguPelunasan(p.pesananId);
    const lunas = await catat(p.pesananId);
    expect(await statusPekerjaan(p.pesananId)).toEqual(["MENUNGGU_PELUNASAN"]);
    await setujui(lunas);
    expect(await statusPekerjaan(p.pesananId)).toEqual(["SIAP_DISERAHKAN"]);
    expect(await statusPesanan(p.pesananId)).toBe("SIAP_DISERAHKAN");
    expect(await statusInvoice(p.invoiceId[1])).toBe("LUNAS");
  });
});

describe("kuitansi PDF (BYR-01)", () => {
  it("terbit untuk pembayaran terverifikasi; belum terverifikasi 404; Desainer ditolak", async () => {
    const p = await pesananUji();
    const b = await catat(p.pesananId);
    await galat(await getKuitansi(minta("ADMIN", `/pembayaran/${b.id}/kuitansi/pdf`), konteks(b.id)), 404, "TIDAK_DITEMUKAN");
    await setujui(b);
    const res = await getKuitansi(minta("ADMIN", `/pembayaran/${b.id}/kuitansi/pdf`), konteks(b.id));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    const nomor = (await nomorKuitansi(b.id)) ?? "";
    expect(res.headers.get("Content-Disposition")).toContain(`Kuitansi-${nomor}.pdf`);
    expect(new TextDecoder().decode((await res.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
    await galat(await getKuitansi(minta("DESAINER", `/pembayaran/${b.id}/kuitansi/pdf`), konteks(b.id)), 403, "AKSES_DITOLAK");
    await galat(await getKuitansi(minta("ADMIN", "/pembayaran/bukan-uuid/kuitansi/pdf"), konteks("bukan-uuid")), 404, "TIDAK_DITEMUKAN");
  });
});
