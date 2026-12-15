import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postCocokkan } from "@/app/api/v1/dana-belum-teridentifikasi/[id]/cocokkan/route";
import { GET as getDana } from "@/app/api/v1/dana-belum-teridentifikasi/[id]/route";
import { GET as getDaftarDana, POST as postDana } from "@/app/api/v1/dana-belum-teridentifikasi/route";
import { GET as getPembayaran } from "@/app/api/v1/pembayaran/[id]/route";
import { GET as getKeuangan, POST as postCatat } from "@/app/api/v1/pesanan/[id]/pembayaran/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsDaftarDana, skemaResponsDana, type Dana } from "@/kontrak/dana-belum-teridentifikasi/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsKeuanganPesanan, skemaResponsPembayaran, type DetailPembayaran, type KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { perbaruiSaldoPelanggan, perbaruiStatusInvoice } from "@/modul/keuangan/pembayaran/alokasi";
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
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-036: pencatatan pembayaran, alokasi ke invoice, dan dana belum teridentifikasi lewat API (F-036; BYR-04,
 * BYR-06, BYR-07, BYR-08, BYR-11; R16; keputusan N59). Kriteria: kunci idempotensi sama hanya tercatat sekali; alokasi
 * melebihi nominal ditolak; kasus 3–7 `docs/alur-pembayaran.md`. Verifikasi (TASK-037) disimulasikan dengan SQL oleh
 * orang lain dari pencatat. Angka uang dan rekening di sini angka dan data uji, bukan data asli.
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
const PENGATURAN_PEMBAYARAN = {
  transfer: { bank: "Bank Uji", nomorRekening: "1234567890", atasNama: "Rekening Uji" },
  qris: { namaMerchant: "Merchant Uji", nmid: "ID0000UJI", gambarUrl: "/uji/qris.png" },
  batasWaktuBayarJam: 24,
};

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000101", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 110;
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
  await sql`TRUNCATE kunci_idempotensi, saldo_pelanggan`.execute(dbMigrasi);
  await aturRekeningToko();
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji pembayaran",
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

async function aturRekeningToko(nilai: object = PENGATURAN_PEMBAYARAN): Promise<void> {
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('PEMBAYARAN', ${JSON.stringify(nilai)}::jsonb, ${id("OWNER")}, ${id("OWNER")})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
}

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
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
  penawaranId: string;
  pelangganId: string;
  totalRp: number;
  terminRp: number[];
}

/** Pesanan dari penawaran disetujui (2 x Rp100.000 = Rp200.000, termin 50/50). Tanpa invoice. */
async function pesananUji(): Promise<PesananUji> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji pembayaran",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  return { pesananId: pesanan.id, penawaranId: p.penawaranId, pelangganId: p.pelangganId, totalRp: p.totalRp, terminRp: p.terminRp };
}

async function terbitkanTermin(penawaranId: string, terminUrutan: number): Promise<string> {
  const { invoice } = await buatInvoice(db, pelaku("OWNER"), penawaranId, { kunciIdempotensi: randomUUID(), terminUrutan, jatuhTempo: null, catatan: null });
  await terbitkanInvoice(db, pelaku("OWNER"), invoice.id, { kunciIdempotensi: randomUUID(), versiData: invoice.versiData });
  return invoice.id;
}

const isiCatat = (ubah: Record<string, unknown> = {}) => ({
  kunciIdempotensi: randomUUID(),
  metode: "TRANSFER",
  nominalRp: 100_000,
  tanggalBayar: tanggalWib(new Date()),
  rekeningTujuanId: "TRANSFER",
  namaPengirim: null,
  catatan: null,
  jumlahBuktiDirencanakan: 1,
  ...ubah,
});

async function catat(pesananId: string, ubah: Record<string, unknown> = {}, peran = "ADMIN"): Promise<DetailPembayaran> {
  const res = await postCatat(minta(peran, `/pesanan/${pesananId}/pembayaran`, "POST", isiCatat(ubah)), konteks(pesananId));
  return (await isiDari(res, skemaResponsPembayaran, 201)).pembayaran;
}

async function keuangan(pesananId: string, peran = "ADMIN"): Promise<KeuanganPesanan> {
  return (await isiDari(await getKeuangan(minta(peran, `/pesanan/${pesananId}/pembayaran`), konteks(pesananId)), skemaResponsKeuanganPesanan)).keuangan;
}

/** Simulasi verifikasi TASK-037 oleh Manager, lalu samakan status invoice dan saldo pelanggan di transaksi yang sama. */
async function verifikasi(pembayaranId: string, pelangganId: string): Promise<void> {
  await denganTransaksi(db, async (trx) => {
    await sql`UPDATE pembayaran SET status = 'TERVERIFIKASI', diverifikasi_oleh = ${id("MANAGER")}, diverifikasi_pada = now(), versi = versi + 1
              WHERE id = ${pembayaranId}`.execute(trx);
    const { rows } = await sql<{ invoice_id: string }>`SELECT invoice_id FROM alokasi_pembayaran WHERE pembayaran_id = ${pembayaranId}`.execute(trx);
    await perbaruiStatusInvoice(
      trx,
      rows.map((r) => r.invoice_id),
      id("MANAGER"),
      new Date(),
    );
    await perbaruiSaldoPelanggan(trx, pelangganId, new Date());
  });
}

async function alokasi(pembayaranId: string): Promise<{ invoice_id: string; nominal_rp: string }[]> {
  const { rows } = await sql<{ invoice_id: string; nominal_rp: string }>`
    SELECT invoice_id, nominal_rp FROM alokasi_pembayaran WHERE pembayaran_id = ${pembayaranId} ORDER BY dibuat_pada, id`.execute(db);
  return rows;
}

const statusInvoice = async (invoiceId: string) =>
  (await db.selectFrom("invoice").select("status").where("id", "=", invoiceId).executeTakeFirstOrThrow()).status;

describe("catat pembayaran (BYR-04)", () => {
  it("transfer tercatat menunggu verifikasi, dialokasikan ke invoice DP, dan masuk jejak audit", async () => {
    const p = await pesananUji();
    const inv = await terbitkanTermin(p.penawaranId, 1);
    const penanda = await urutanAuditTerakhir(dbMigrasi);
    const b = await catat(p.pesananId, { nominalRp: p.terminRp[0], namaPengirim: "Pengirim Uji" });
    expect(b).toMatchObject({
      status: "MENUNGGU_VERIFIKASI",
      jenis: "DP",
      metode: "TRANSFER",
      nominalRp: p.terminRp[0],
      rekeningTujuan: { id: "TRANSFER", label: "Bank Uji ••••7890 a.n. Rekening Uji" },
      namaPengirim: "Pengirim Uji",
      verifikasi: null,
      demo: false,
    });
    expect(await alokasi(b.id)).toEqual([{ invoice_id: inv, nominal_rp: String(p.terminRp[0]) }]);
    // Bukti dan catatan tidak pernah melunasi: invoice tetap terbit sampai diverifikasi.
    expect(await statusInvoice(inv)).toBe("TERBIT");
    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    expect(audit.map((a) => a.tindakan)).toContain("PEMBAYARAN_DICATAT");
  });

  it("kunci idempotensi yang sama hanya mencatat sekali", async () => {
    const p = await pesananUji();
    const isi = isiCatat();
    const kirim = () => postCatat(minta("ADMIN", `/pesanan/${p.pesananId}/pembayaran`, "POST", isi), konteks(p.pesananId));
    const pertama = (await isiDari(await kirim(), skemaResponsPembayaran, 201)).pembayaran;
    const kedua = (await isiDari(await kirim(), skemaResponsPembayaran, 201)).pembayaran;
    expect(kedua.id).toBe(pertama.id);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran WHERE pesanan_id = ${p.pesananId}`.execute(db);
    expect(Number(rows[0].n)).toBe(1);
  });

  it("tunai, metode tanpa rekening resmi, dan rekening yang tidak cocok ditolak", async () => {
    const p = await pesananUji();
    const url = `/pesanan/${p.pesananId}/pembayaran`;
    const kirim = (ubah: Record<string, unknown>) => postCatat(minta("ADMIN", url, "POST", isiCatat(ubah)), konteks(p.pesananId));
    expect(await galat(await kirim({ metode: "TUNAI", rekeningTujuanId: null }), 409, "METODE_TIDAK_TERSEDIA")).toContain("kasir");
    expect(await galat(await kirim({ metode: "QRIS", rekeningTujuanId: "TRANSFER" }), 400, "VALIDASI_GAGAL")).toContain("tidak cocok");
    await aturRekeningToko({ ...PENGATURAN_PEMBAYARAN, qris: null });
    expect(await galat(await kirim({ metode: "QRIS", rekeningTujuanId: "QRIS" }), 409, "METODE_TIDAK_TERSEDIA")).toContain("QRIS resmi");
    const k = await keuangan(p.pesananId);
    expect(k.metode.map((m) => [m.kode, m.tersedia])).toEqual([
      ["TRANSFER", true],
      ["QRIS", false],
      ["TUNAI", false],
    ]);
  });

  it("tanggal bayar di masa depan dan pesanan yang tidak ada ditolak", async () => {
    const p = await pesananUji();
    const besok = tanggalWib(new Date(Date.now() + 2 * 86_400_000));
    await galat(await postCatat(minta("ADMIN", `/pesanan/${p.pesananId}/pembayaran`, "POST", isiCatat({ tanggalBayar: besok })), konteks(p.pesananId)), 400, "VALIDASI_GAGAL");
    const lain = randomUUID();
    await galat(await postCatat(minta("ADMIN", `/pesanan/${lain}/pembayaran`, "POST", isiCatat()), konteks(lain)), 404, "TIDAK_DITEMUKAN");
  });

  it("desainer tidak boleh melihat atau mencatat pembayaran", async () => {
    const p = await pesananUji();
    await galat(await getKeuangan(minta("DESAINER", `/pesanan/${p.pesananId}/pembayaran`), konteks(p.pesananId)), 403, "AKSES_DITOLAK");
    await galat(await postCatat(minta("DESAINER", `/pesanan/${p.pesananId}/pembayaran`, "POST", isiCatat()), konteks(p.pesananId)), 403, "AKSES_DITOLAK");
  });

  it("pencatat tidak boleh memverifikasi; yang dicatat Manager hanya diverifikasi Owner (BYR-05)", async () => {
    const p = await pesananUji();
    const olehAdmin = await catat(p.pesananId);
    const lihat = async (peran: string, x: string) =>
      (await isiDari(await getPembayaran(minta(peran, `/pembayaran/${x}`), konteks(x)), skemaResponsPembayaran)).pembayaran;
    expect((await lihat("ADMIN", olehAdmin.id)).tindakan.map((t) => t.boleh)).toEqual([false, false]);
    expect((await lihat("MANAGER", olehAdmin.id)).tindakan.map((t) => t.boleh)).toEqual([true, true]);
    const olehManager = await catat(p.pesananId, {}, "MANAGER");
    const sendiri = (await lihat("MANAGER", olehManager.id)).tindakan[0];
    expect(sendiri.boleh).toBe(false);
    expect(sendiri.alasanTidakBoleh).toContain("Anda yang mencatat");
    expect((await lihat("OWNER", olehManager.id)).tindakan[0].boleh).toBe(true);
  });
});

describe("kasus khusus alur pembayaran", () => {
  it("kasus 3: bayar kurang membuat invoice sebagian dibayar dan sisa tetap ditagih", async () => {
    const p = await pesananUji();
    const inv = await terbitkanTermin(p.penawaranId, 1);
    const b = await catat(p.pesananId, { nominalRp: 40_000 });
    await verifikasi(b.id, p.pelangganId);
    expect(await statusInvoice(inv)).toBe("SEBAGIAN_DIBAYAR");
    expect(await keuangan(p.pesananId)).toMatchObject({ terverifikasiRp: 40_000, sisaRp: p.totalRp - 40_000, dpTerverifikasi: false, kelebihanRp: 0 });
    const b2 = await catat(p.pesananId, { nominalRp: p.terminRp[0] - 40_000 });
    await verifikasi(b2.id, p.pelangganId);
    expect(await statusInvoice(inv)).toBe("LUNAS");
    expect((await keuangan(p.pesananId)).dpTerverifikasi).toBe(true);
  });

  it("kasus 4 dan 5: bayar dua kali dan bayar lebih menjadi kelebihan dan saldo pelanggan", async () => {
    const p = await pesananUji();
    const dp = await terbitkanTermin(p.penawaranId, 1);
    const pertama = await catat(p.pesananId, { nominalRp: p.terminRp[0] });
    const kedua = await catat(p.pesananId, { nominalRp: p.terminRp[0] });
    // Invoice DP sudah tertutup pembayaran pertama: pembayaran kedua belum punya invoice.
    expect(await alokasi(kedua.id)).toEqual([]);
    const pelunasan = await terbitkanTermin(p.penawaranId, 2);
    // Invoice pelunasan yang baru terbit langsung ditutup pembayaran yang belum tertampung.
    expect(await alokasi(kedua.id)).toEqual([{ invoice_id: pelunasan, nominal_rp: String(p.terminRp[1]) }]);
    const lebih = await catat(p.pesananId, { nominalRp: 25_000 });
    expect(await alokasi(lebih.id)).toEqual([]);
    for (const b of [pertama, kedua, lebih]) await verifikasi(b.id, p.pelangganId);
    expect([await statusInvoice(dp), await statusInvoice(pelunasan)]).toEqual(["LUNAS", "LUNAS"]);
    expect(await keuangan(p.pesananId)).toMatchObject({ sisaRp: 0, kelebihanRp: 25_000 });
    const saldo = await db.selectFrom("saldo_pelanggan").select("saldo_rp").where("pelanggan_id", "=", p.pelangganId).executeTakeFirstOrThrow();
    expect(Number(saldo.saldo_rp)).toBe(25_000);
  });
});

describe("dana belum teridentifikasi (kasus 6 dan 7, R16)", () => {
  const isiDana = (ubah: Record<string, unknown> = {}) => ({
    kunciIdempotensi: randomUUID(),
    metode: "TRANSFER",
    nominalRp: 150_000,
    tanggalDana: tanggalWib(new Date()),
    rekeningTujuanId: "TRANSFER",
    namaPengirim: "Pengirim Tanpa Berita",
    catatan: null,
    ...ubah,
  });
  const catatDana = async (ubah: Record<string, unknown> = {}): Promise<Dana> =>
    (await isiDari(await postDana(minta("ADMIN", "/dana-belum-teridentifikasi", "POST", isiDana(ubah))), skemaResponsDana, 201)).dana;
  const cocokkan = (danaId: string, isi: unknown, peran = "ADMIN") =>
    postCocokkan(minta(peran, `/dana-belum-teridentifikasi/${danaId}/cocokkan`, "POST", isi), konteks(danaId));
  const daftar = async (status = "") =>
    (await isiDari(await getDaftarDana(minta("ADMIN", `/dana-belum-teridentifikasi${status === "" ? "" : `?status=${status}`}`)), skemaResponsDaftarDana)).dana;

  it("kasus 7: transfer tanpa keterangan dicatat sebagai dana, bukan pembayaran", async () => {
    const d = await catatDana();
    expect(d).toMatchObject({ status: "BELUM_DICOCOKKAN", sisaRp: 150_000, pembayaran: [], bolehCocokkan: true, umurHari: 0 });
    expect((await daftar()).map((x) => x.id)).toContain(d.id);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran WHERE dana_id = ${d.id}`.execute(db);
    expect(Number(rows[0].n)).toBe(0);
  });

  it("kasus 6: satu transfer dibagi ke dua pesanan sebagai pembayaran menunggu verifikasi", async () => {
    const a = await pesananUji();
    const b = await pesananUji();
    const invA = await terbitkanTermin(a.penawaranId, 1);
    const d = await catatDana();
    const hasil = (
      await isiDari(
        await cocokkan(d.id, {
          kunciIdempotensi: randomUUID(),
          versiData: d.versiData,
          alokasi: [
            { pesananId: a.pesananId, nominalRp: 100_000 },
            { pesananId: b.pesananId, nominalRp: 50_000 },
          ],
        }),
        skemaResponsDana,
      )
    ).dana;
    expect(hasil).toMatchObject({ status: "DICOCOKKAN", dicocokkanRp: 150_000, sisaRp: 0, bolehCocokkan: false });
    expect(hasil.pembayaran.map((x) => [x.pesanan.id, x.nominalRp, x.status]).sort()).toEqual(
      [
        [a.pesananId, 100_000, "MENUNGGU_VERIFIKASI"],
        [b.pesananId, 50_000, "MENUNGGU_VERIFIKASI"],
      ].sort(),
    );
    const bayarA = hasil.pembayaran.find((x) => x.pesanan.id === a.pesananId);
    expect(await alokasi(bayarA?.id ?? "")).toEqual([{ invoice_id: invA, nominal_rp: "100000" }]);
    const detailA = (await isiDari(await getPembayaran(minta("ADMIN", `/pembayaran/${bayarA?.id ?? ""}`), konteks(bayarA?.id ?? "")), skemaResponsPembayaran)).pembayaran;
    expect(detailA).toMatchObject({ tanggalBayar: d.tanggalDana, rekeningTujuan: d.rekeningTujuan, namaPengirim: "Pengirim Tanpa Berita" });
    expect((await daftar()).map((x) => x.id)).not.toContain(d.id);
    expect((await daftar("DICOCOKKAN")).map((x) => x.id)).toContain(d.id);
  });

  it("pencocokan melebihi sisa dana ditolak (R16) dan dana tetap utuh", async () => {
    const a = await pesananUji();
    const d = await catatDana({ nominalRp: 100_000 });
    const pesan = await galat(
      await cocokkan(d.id, { kunciIdempotensi: randomUUID(), versiData: d.versiData, alokasi: [{ pesananId: a.pesananId, nominalRp: 100_001 }] }),
      409,
      "ALOKASI_MELEBIHI_DANA",
    );
    expect(pesan).toContain("melebihi sisa dana");
    const sesudah = (await isiDari(await getDana(minta("ADMIN", `/dana-belum-teridentifikasi/${d.id}`), konteks(d.id)), skemaResponsDana)).dana;
    expect(sesudah).toMatchObject({ sisaRp: 100_000, versiData: d.versiData, pembayaran: [] });
  });

  it("versi lama ditolak sehingga dua pencocokan bersamaan tidak melewati nominal", async () => {
    const a = await pesananUji();
    const b = await pesananUji();
    const d = await catatDana({ nominalRp: 80_000 });
    const hasil = await Promise.all(
      [a, b].map((x) =>
        cocokkan(d.id, { kunciIdempotensi: randomUUID(), versiData: d.versiData, alokasi: [{ pesananId: x.pesananId, nominalRp: 80_000 }] }),
      ),
    );
    expect(hasil.map((r) => r.status).sort()).toEqual([200, 409]);
    const gagal = hasil.find((r) => r.status === 409);
    if (gagal !== undefined) await galat(gagal, 409, "DANA_SUDAH_DIUBAH");
    const { rows } = await sql<{ total: string }>`SELECT COALESCE(sum(nominal_rp), 0) AS total FROM pembayaran WHERE dana_id = ${d.id}`.execute(db);
    expect(Number(rows[0].total)).toBe(80_000);
  });

  it("pembayaran dari dana yang ditolak mengembalikan sisa dana", async () => {
    const a = await pesananUji();
    const d = await catatDana({ nominalRp: 60_000 });
    const hasil = (
      await isiDari(
        await cocokkan(d.id, { kunciIdempotensi: randomUUID(), versiData: d.versiData, alokasi: [{ pesananId: a.pesananId, nominalRp: 60_000 }] }),
        skemaResponsDana,
      )
    ).dana;
    await sql`UPDATE pembayaran SET status = 'DITOLAK', diverifikasi_oleh = ${id("MANAGER")}, diverifikasi_pada = now()
              WHERE id = ${hasil.pembayaran[0].id}`.execute(db);
    const sesudah = (await isiDari(await getDana(minta("ADMIN", `/dana-belum-teridentifikasi/${d.id}`), konteks(d.id)), skemaResponsDana)).dana;
    expect(sesudah).toMatchObject({ status: "BELUM_DICOCOKKAN", sisaRp: 60_000, bolehCocokkan: true });
  });

  it("dana tanpa rekening resmi belum bisa dicatat", async () => {
    await aturRekeningToko({ transfer: null, qris: null, batasWaktuBayarJam: null });
    await galat(await postDana(minta("ADMIN", "/dana-belum-teridentifikasi", "POST", isiDana())), 409, "METODE_TIDAK_TERSEDIA");
    const res = await isiDari(await getDaftarDana(minta("ADMIN", "/dana-belum-teridentifikasi")), skemaResponsDaftarDana);
    expect(res).toMatchObject({ bolehCatat: false, rekeningTujuan: [] });
  });
});
