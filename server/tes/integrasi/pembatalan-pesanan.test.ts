import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getKeuangan, POST as postCatat } from "@/app/api/v1/pesanan/[id]/pembayaran/route";
import { POST as postJalankan } from "@/app/api/v1/pesanan/[id]/pembatalan/jalankan/route";
import { GET as getPratinjau, POST as postAjukan } from "@/app/api/v1/pesanan/[id]/pembatalan/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { POST as postVerifikasi } from "@/app/api/v1/pembayaran/[id]/verifikasi/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPembatalan, type ResponsPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import { skemaResponsKeuanganPesanan, skemaResponsPembayaran, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { bacaDetailPesanan } from "@/modul/pesanan/baca";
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
 * TASK-043a: pembatalan pesanan dengan persetujuan Owner (F-038; PSN-07; U13; KB-S, KB-A, KB-L; keputusan N65).
 * Angka uang di sini data uji, bukan data asli.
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
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000501", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 510;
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
    alasan: "Uji pembatalan pesanan",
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

/** Pesanan dari penawaran (2 x Rp100.000 = Rp200.000, termin 50/50, jadi syarat DP Rp100.000). */
async function pesananUji(): Promise<{ pesananId: string; nomor: string }> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji pembatalan",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  return { pesananId: pesanan.id, nomor: pesanan.nomor };
}

async function catat(pesananId: string, nominalRp: number): Promise<DetailPembayaran> {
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
  return (await isiDari(await postCatat(minta("ADMIN", `/pesanan/${pesananId}/pembayaran`, "POST", isi), konteks(pesananId)), skemaResponsPembayaran, 201))
    .pembayaran;
}

async function bayarTerverifikasi(pesananId: string, nominalRp: number): Promise<void> {
  const b = await catat(pesananId, nominalRp);
  const isi = { kunciIdempotensi: randomUUID(), versiData: b.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null };
  await isiDari(await postVerifikasi(minta("MANAGER", `/pembayaran/${b.id}/verifikasi`, "POST", isi), konteks(b.id)), skemaResponsPembayaran);
}

const pratinjau = async (pesananId: string, peran = "ADMIN"): Promise<ResponsPembatalan> =>
  isiDari(await getPratinjau(minta(peran, `/pesanan/${pesananId}/pembatalan`), konteks(pesananId)), skemaResponsPembatalan);
const isiAjukan = (versiData: number, alasan = "Pelanggan membatalkan karena acara diundur.") => ({
  kunciIdempotensi: randomUUID(),
  versiData,
  alasan,
  biayaKeluarRp: 40_000,
  catatanBiaya: "Bahan spanduk sudah dipotong.",
});
const ajukan = (pesananId: string, isi: unknown, peran = "ADMIN") =>
  postAjukan(minta(peran, `/pesanan/${pesananId}/pembatalan`, "POST", isi), konteks(pesananId));
const jalankan = (pesananId: string, versiData: number, peran = "ADMIN", kunci = randomUUID()) =>
  postJalankan(minta(peran, `/pesanan/${pesananId}/pembatalan/jalankan`, "POST", { kunciIdempotensi: kunci, versiData }), konteks(pesananId));

/** Owner memutuskan semua langkah (pengajuan Admin: periksa Manager lalu setujui Owner; Owner boleh keduanya, N17). */
async function putuskan(persetujuanId: string, keputusan: "SETUJU" | "TOLAK", alasan: string | null = null): Promise<void> {
  const hasil = await putuskanPersetujuan(db, pelaku("OWNER"), persetujuanId, { keputusan, alasan });
  if (keputusan === "SETUJU" && hasil.status !== "DISETUJUI") await putuskanPersetujuan(db, pelaku("OWNER"), persetujuanId, { keputusan, alasan });
}

/** Menyiapkan pekerjaan dan pesanan di status tertentu; pemicu mesin status dimatikan dalam satu transaksi. */
async function aturStatus(pesananId: string, status: string): Promise<void> {
  await dbMigrasi.transaction().execute(async (trx) => {
    await sql`ALTER TABLE pesanan DISABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pekerjaan DISABLE TRIGGER USER`.execute(trx);
    await sql`UPDATE pekerjaan SET status = ${status} WHERE pesanan_id = ${pesananId}`.execute(trx);
    await sql`UPDATE pesanan SET status = ${status}, versi = versi + 1 WHERE id = ${pesananId}`.execute(trx);
    await sql`ALTER TABLE pekerjaan ENABLE TRIGGER USER`.execute(trx);
    await sql`ALTER TABLE pesanan ENABLE TRIGGER USER`.execute(trx);
  });
}

describe("U13: pembatalan setelah DP (PSN-07)", () => {
  it("Admin mengajukan, Owner menyetujui, Admin menjalankan: status DIBATALKAN, DP tidak dikembalikan, audit tercatat", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    const awal = await pratinjau(p.pesananId);
    expect(awal).toMatchObject({ langkah: "AJUKAN", butuhPersetujuan: true, terakhir: null });
    expect(awal.ringkasan).toMatchObject({ totalRp: 200_000, dpSyaratRp: 100_000, terverifikasiRp: 100_000, dpTidakDikembalikanRp: 100_000, kelebihanDpRp: 0 });
    const statusAwal = awal.pesanan.status;
    const penanda = await urutanAuditTerakhir(db);

    const diajukan = await isiDari(await ajukan(p.pesananId, isiAjukan(awal.pesanan.versiData)), skemaResponsPembatalan, 201);
    expect(diajukan.langkah).toBe("MENUNGGU_PERSETUJUAN");
    expect(diajukan.pesanan.status).toBe(statusAwal);
    expect(diajukan.terakhir).toMatchObject({ status: "MENUNGGU_PERSETUJUAN", dasar: "PERSETUJUAN", biayaKeluarRp: 40_000 });
    const apv = diajukan.terakhir?.persetujuan;
    if (apv === null || apv === undefined) throw new Error("Pengajuan wajib punya persetujuan.");
    const baris = await db.selectFrom("persetujuan").selectAll().where("id", "=", apv.id).executeTakeFirstOrThrow();
    expect(baris).toMatchObject({ jenis: "PEMBATALAN_REFUND", rujukan_jenis: "PEMBATALAN", rujukan_id: diajukan.terakhir?.id, status: "MENUNGGU" });

    // Belum disetujui: tidak bisa dijalankan, dan tidak bisa diajukan dua kali.
    expect(await galat(await jalankan(p.pesananId, diajukan.pesanan.versiData), 409, "PERSETUJUAN_BELUM_DISETUJUI")).toContain(apv.nomor);
    expect(await galat(await ajukan(p.pesananId, isiAjukan(diajukan.pesanan.versiData)), 409, "PERSETUJUAN_SUDAH_DIAJUKAN")).toContain(apv.nomor);

    await putuskan(apv.id, "SETUJU");
    const siap = await pratinjau(p.pesananId);
    expect(siap.langkah).toBe("JALANKAN");

    const kunci = randomUUID();
    const selesai = await isiDari(await jalankan(p.pesananId, siap.pesanan.versiData, "ADMIN", kunci), skemaResponsPembatalan);
    expect(selesai).toMatchObject({ langkah: "SUDAH_DIBATALKAN", pesanan: { status: "DIBATALKAN" }, terakhir: { status: "SELESAI" } });
    // Ketukan ganda dengan kunci yang sama mendapat jawaban yang sama, bukan galat.
    const ulang = await isiDari(await jalankan(p.pesananId, siap.pesanan.versiData, "ADMIN", kunci), skemaResponsPembatalan);
    expect(ulang.terakhir?.dijalankan).toEqual(selesai.terakhir?.dijalankan);

    const pekerjaan = await db.selectFrom("pekerjaan").select("status").where("pesanan_id", "=", p.pesananId).execute();
    expect(pekerjaan.every((k) => k.status === "DIBATALKAN")).toBe(true);
    const riwayat = await db
      .selectFrom("riwayat_status_pesanan")
      .select(["ke_status", "tindakan", "catatan"])
      .where("pesanan_id", "=", p.pesananId)
      .where("ke_status", "=", "DIBATALKAN")
      .execute();
    expect(riwayat).toEqual([{ ke_status: "DIBATALKAN", tindakan: "AJUKAN_PEMBATALAN", catatan: "Pelanggan membatalkan karena acara diundur." }]);

    // DP tidak dikembalikan: tidak ada refund dan dana terverifikasi tetap.
    expect(await db.selectFrom("refund").select("id").where("pesanan_id", "=", p.pesananId).execute()).toEqual([]);
    const keuangan = await isiDari(await getKeuangan(minta("MANAGER", `/pesanan/${p.pesananId}/pembayaran`), konteks(p.pesananId)), skemaResponsKeuanganPesanan);
    expect(keuangan.keuangan.terverifikasiRp).toBe(100_000);

    const detail = await bacaDetailPesanan(db, pelaku("ADMIN"), p.pesananId);
    expect(detail.pesanan.tindakan).toEqual([]);
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => a.tindakan)).toEqual(
      expect.arrayContaining(["PERSETUJUAN_DIAJUKAN", "PEMBATALAN_DIAJUKAN", "PERSETUJUAN_DIPUTUSKAN", "PESANAN_DIBATALKAN"]),
    );
    expect(audit.find((a) => a.tindakan === "PESANAN_DIBATALKAN")).toMatchObject({ pelakuId: id("ADMIN"), alasan: "Pelanggan membatalkan karena acara diundur." });

    expect(await galat(await jalankan(p.pesananId, selesai.pesanan.versiData), 409, "TRANSISI_TIDAK_SAH")).toContain("sudah dibatalkan");
  });

  it("Owner menolak: pesanan tetap berjalan, alasan penolakan tampil, dan pembatalan bisa diajukan ulang", async () => {
    const p = await pesananUji();
    await bayarTerverifikasi(p.pesananId, 100_000);
    const awal = await pratinjau(p.pesananId, "MANAGER");
    const diajukan = await isiDari(await ajukan(p.pesananId, isiAjukan(awal.pesanan.versiData), "MANAGER"), skemaResponsPembatalan, 201);
    await putuskan(diajukan.terakhir?.persetujuan?.id ?? "", "TOLAK", "Pelanggan masih bisa dibujuk melanjutkan.");
    const ditolak = await pratinjau(p.pesananId);
    expect(ditolak).toMatchObject({
      langkah: "AJUKAN",
      pesanan: { status: awal.pesanan.status },
      terakhir: { status: "DITOLAK", persetujuan: { alasanDitolak: "Pelanggan masih bisa dibujuk melanjutkan." } },
    });
    await galat(await jalankan(p.pesananId, ditolak.pesanan.versiData), 409, "PERSETUJUAN_BELUM_DISETUJUI");
    const lagi = await isiDari(await ajukan(p.pesananId, isiAjukan(ditolak.pesanan.versiData)), skemaResponsPembatalan, 201);
    expect(lagi.langkah).toBe("MENUNGGU_PERSETUJUAN");
  });

  it("Owner membatalkan sendiri: langsung DIBATALKAN tanpa antrean, tetap tercatat dengan alasan", async () => {
    const p = await pesananUji();
    const awal = await pratinjau(p.pesananId, "OWNER");
    expect(awal.butuhPersetujuan).toBe(false);
    const hasil = await isiDari(await ajukan(p.pesananId, isiAjukan(awal.pesanan.versiData), "OWNER"), skemaResponsPembatalan, 201);
    expect(hasil).toMatchObject({ langkah: "SUDAH_DIBATALKAN", pesanan: { status: "DIBATALKAN" }, terakhir: { dasar: "OWNER", status: "SELESAI", persetujuan: null } });
    expect(await db.selectFrom("persetujuan").select("id").execute()).toEqual([]);
  });
});

describe("syarat dan hak pembatalan", () => {
  it("menahan pembatalan selama ada pembayaran yang menunggu verifikasi", async () => {
    const p = await pesananUji();
    await catat(p.pesananId, 100_000);
    const r = await pratinjau(p.pesananId);
    expect(r).toMatchObject({ langkah: "TIDAK_BOLEH", ringkasan: { menungguVerifikasiRp: 100_000 } });
    expect(await galat(await ajukan(p.pesananId, isiAjukan(r.pesanan.versiData)), 409, "TRANSISI_TIDAK_SAH")).toContain("menunggu verifikasi");
  });

  it("menolak pesanan yang sudah lewat produksi", async () => {
    const p = await pesananUji();
    await aturStatus(p.pesananId, "QC");
    const r = await pratinjau(p.pesananId);
    expect(r.langkah).toBe("TIDAK_BOLEH");
    expect(await galat(await ajukan(p.pesananId, isiAjukan(r.pesanan.versiData)), 409, "TRANSISI_TIDAK_SAH")).toContain("sampai tahap produksi");
  });

  it("menolak peran tanpa hak kelola pesanan, versi lama, pesanan tak dikenal, dan tombol tindakan umum", async () => {
    const p = await pesananUji();
    const r = await pratinjau(p.pesananId);
    await galat(await getPratinjau(minta("DESAINER", `/pesanan/${p.pesananId}/pembatalan`), konteks(p.pesananId)), 403, "AKSES_DITOLAK");
    await galat(await ajukan(p.pesananId, isiAjukan(r.pesanan.versiData), "DESAINER"), 403, "AKSES_DITOLAK");
    await galat(await ajukan(p.pesananId, isiAjukan(r.pesanan.versiData + 1)), 409, "PESANAN_SUDAH_DIUBAH");
    await galat(await getPratinjau(minta("ADMIN", `/pesanan/${randomUUID()}/pembatalan`), konteks(randomUUID())), 404, "TIDAK_DITEMUKAN");
    await galat(await ajukan(p.pesananId, { ...isiAjukan(r.pesanan.versiData), alasan: "abc" }), 400, "VALIDASI_GAGAL");
    const tindakan = { kunciIdempotensi: randomUUID(), versiData: r.pesanan.versiData, kode: "AJUKAN_PEMBATALAN", pekerjaanId: null, alasan: "Dibatalkan pelanggan." };
    expect(await galat(await postTindakan(minta("ADMIN", `/pesanan/${p.pesananId}/tindakan`, "POST", tindakan), konteks(p.pesananId)), 409, "TRANSISI_TIDAK_SAH")).toContain(
      "formulir pembatalan",
    );
  });

  it("pemicu basis data menolak ubah, hapus, dan menjalankan sebelum disetujui", async () => {
    const p = await pesananUji();
    const r = await pratinjau(p.pesananId);
    const diajukan = await isiDari(await ajukan(p.pesananId, isiAjukan(r.pesanan.versiData)), skemaResponsPembatalan, 201);
    const bid = diajukan.terakhir?.id ?? "";
    await expect(sql`UPDATE pembatalan_pesanan SET alasan = 'Diganti diam-diam' WHERE id = ${bid}`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE pembatalan_pesanan SET dijalankan_oleh = ${id("ADMIN")}, dijalankan_pada = now() WHERE id = ${bid}`.execute(db)).rejects.toThrow(
      /setelah Owner menyetujui/,
    );
    await expect(sql`DELETE FROM pembatalan_pesanan WHERE id = ${bid}`.execute(db)).rejects.toThrow();
  });
});
