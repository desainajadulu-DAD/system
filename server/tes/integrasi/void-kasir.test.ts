import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAntrean } from "@/app/api/v1/kasir/antrean/route";
import { GET as getSesiAktif } from "@/app/api/v1/kasir/sesi-aktif/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { GET as getTransaksiSesi } from "@/app/api/v1/kasir/sesi/[id]/transaksi/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { POST as postAjukan } from "@/app/api/v1/kasir/transaksi/[id]/void/route";
import { GET as getVoid } from "@/app/api/v1/kasir/void/route";
import { POST as postKeputusan } from "@/app/api/v1/kasir/void/[id]/keputusan/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaResponsDaftarVoid,
  skemaResponsPengajuanVoid,
  skemaResponsTransaksiSesi,
  type PengajuanVoid,
} from "@/kontrak/kasir-void/kontrak";
import { skemaResponsAntrean, skemaResponsSesi, skemaResponsSesiAktif, skemaResponsTransaksi, type TransaksiKasir } from "@/kontrak/kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-117: batal (void) transaksi kasir dengan alasan dan persetujuan (keputusan Owner N21, 14 Desember 2026).
 * PERHATIAN: semua harga di berkas ini angka uji fiktif untuk memeriksa alur, bukan harga DAD.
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
const idPengguna = new Map<string, string>();
const PERAN_UJI = ["MANAGER", "ADMIN", "PRODUKSI"];

/** P06 (stempel) perlu dikerjakan; P10 tidak. Harga uji fiktif. */
async function siapkanProdukUji(ownerId: string): Promise<void> {
  for (const [kode, rp, perlu] of [
    ["P06", 75_000, true],
    ["P10", 12_000, false],
  ] as const) {
    await sql`UPDATE produk SET status = 'AKTIF', boleh_kasir = true, perlu_dikerjakan_kasir = ${perlu} WHERE kode = ${kode}`.execute(dbMigrasi);
    await sql`UPDATE varian_produk SET moq = NULL, kelipatan = NULL WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
    const { rows } = await sql<{ id: string }>`
      INSERT INTO daftar_harga (kode, produk_id, nomor, status, berlaku_mulai, alasan, diajukan_oleh, diajukan_pada,
        langsung_owner, diputuskan_oleh, diputuskan_pada)
      SELECT ${`HRG-${kode}-1`}, id, 1, 'DISETUJUI', DATE '2026-01-01', 'Harga uji fiktif', ${ownerId}, now(), true, ${ownerId}, now()
      FROM produk WHERE kode = ${kode} RETURNING id`.execute(dbMigrasi);
    await sql`INSERT INTO item_daftar_harga (daftar_harga_id, varian_produk_id, jumlah_min, jumlah_maks, harga_rp)
              SELECT ${rows[0].id}, id, 1, NULL, ${rp} FROM varian_produk WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
  }
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  idPengguna.set("OWNER", owner.id);
  let nomor = 70;
  for (const peran of PERAN_UJI) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
    idPengguna.set(peran, rows[0].id);
  }
  await siapkanProdukUji(owner.id);
});

let sesiId = "";
let kasir = "ADMIN";
async function bukaKasir(peran: string): Promise<void> {
  const res = await postBuka(minta(peran, "/kasir/sesi", "POST", { kunciIdempotensi: randomUUID(), saldoAwalRp: 100_000 }));
  sesiId = skemaResponsSesi.parse(await res.json()).sesi.id;
  kasir = peran;
}

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
  await bukaKasir("ADMIN");
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

const STEMPEL = { kodeProduk: "P06-V1", jumlah: 1, catatan: "CV CONTOH JAYA" };
const KERTAS = { kodeProduk: "P10-V1", jumlah: 2 };

async function jual(baris: unknown[], metode = "TUNAI"): Promise<TransaksiKasir> {
  const res = await postTransaksi(
    minta(kasir, "/kasir/transaksi", "POST", { kunciIdempotensi: randomUUID(), sesiId, baris, metode, diterimaRp: metode === "TUNAI" ? 200_000 : null }),
  );
  expect(res.status).toBe(201);
  return skemaResponsTransaksi.parse(await res.json()).transaksi;
}

const ajukan = (peran: string, transaksiId: string, alasan = "Salah pilih varian; pelanggan minta ganti.", kunci = randomUUID()) =>
  postAjukan(minta(peran, `/kasir/transaksi/${transaksiId}/void`, "POST", { kunciIdempotensi: kunci, alasan }), {
    params: Promise.resolve({ id: transaksiId }),
  });

async function ajukanOk(peran: string, transaksiId: string): Promise<PengajuanVoid> {
  const res = await ajukan(peran, transaksiId);
  expect(res.status).toBe(201);
  return skemaResponsPengajuanVoid.parse(await res.json()).void;
}

const putuskan = (peran: string, id: string, keputusan: "SETUJUI" | "TOLAK", catatan: string | null = null, kunci = randomUUID()) =>
  postKeputusan(minta(peran, `/kasir/void/${id}/keputusan`, "POST", { kunciIdempotensi: kunci, keputusan, catatan }), {
    params: Promise.resolve({ id }),
  });

async function putuskanOk(peran: string, id: string, keputusan: "SETUJUI" | "TOLAK", catatan: string | null = null): Promise<PengajuanVoid> {
  const res = await putuskan(peran, id, keputusan, catatan);
  expect(res.status).toBe(200);
  return skemaResponsPengajuanVoid.parse(await res.json()).void;
}

async function transaksiSesi(peran = "ADMIN") {
  const res = await getTransaksiSesi(minta(peran, `/kasir/sesi/${sesiId}/transaksi`), { params: Promise.resolve({ id: sesiId }) });
  expect(res.status).toBe(200);
  return skemaResponsTransaksiSesi.parse(await res.json()).transaksi;
}

async function sesiAktif() {
  const res = await getSesiAktif(minta(kasir, "/kasir/sesi-aktif"));
  const sesi = skemaResponsSesiAktif.parse(await res.json()).sesi;
  if (sesi === null) throw new Error("sesi tidak aktif");
  return sesi;
}

const tutup = (uangFisikRp: number, alasanSelisih: string | null = null) =>
  postTutup(
    minta(kasir, `/kasir/sesi/${sesiId}/tutup`, "POST", {
      kunciIdempotensi: randomUUID(),
      rincianPecahan: uangFisikRp === 0 ? [] : [{ pecahanRp: 1_000, jumlah: uangFisikRp / 1_000 }],
      uangFisikRp,
      alasanSelisih,
    }),
    { params: Promise.resolve({ id: sesiId }) },
  );

describe("ajukan void", () => {
  it("kasir mengajukan dengan alasan; uang dan pesanan belum berubah, penyetuju Manager", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    expect(v).toMatchObject({ status: "MENUNGGU", peranPenyetuju: "MANAGER", keputusan: null, uangDikembalikanRp: null, bolehDiputuskan: false });
    expect(v.transaksi).toMatchObject({ id: trx.id, nomor: trx.nomor, totalRp: 24_000, metode: "TUNAI" });

    const ringkasan = (await sesiAktif()).ringkasan;
    expect(ringkasan).toMatchObject({ tunaiMasukRp: 24_000, voidMenunggu: 1, jumlahVoid: 0, tunaiDikembalikanRp: 0 });
    const [baris] = await transaksiSesi();
    expect(baris).toMatchObject({ dibatalkan: false, bolehDiajukanVoid: false });
    expect(baris.void?.id).toBe(v.id);
  });

  it("alasan wajib; tidak bisa diajukan ganda selama masih menunggu", async () => {
    const trx = await jual([KERTAS]);
    expect(await galat(await ajukan("ADMIN", trx.id, "  "))).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    await ajukanOk("ADMIN", trx.id);
    expect(await galat(await ajukan("ADMIN", trx.id))).toMatchObject({
      status: 409,
      kode: "VOID_TIDAK_BISA_DIAJUKAN",
      pesan: `Void transaksi ${trx.nomor} masih menunggu keputusan Manager.`,
    });
  });

  it("kirim ulang dengan kunci yang sama hanya membuat satu pengajuan", async () => {
    const trx = await jual([KERTAS]);
    const kunci = randomUUID();
    const a = skemaResponsPengajuanVoid.parse(await (await ajukan("ADMIN", trx.id, "Salah input", kunci)).json()).void;
    const b = skemaResponsPengajuanVoid.parse(await (await ajukan("ADMIN", trx.id, "Salah input", kunci)).json()).void;
    expect(b.id).toBe(a.id);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pengajuan_void_kasir`.execute(db);
    expect(Number(rows[0].n)).toBe(1);
  });

  it("Admin hanya di sesi yang ia buka; Produksi tidak berhak; transaksi tidak dikenal ditolak", async () => {
    await tutup(100_000);
    await bukaKasir("OWNER");
    const trx = await jual([KERTAS]);
    expect(await galat(await ajukan("ADMIN", trx.id))).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
    expect(await galat(await ajukan("PRODUKSI", trx.id))).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
    expect(await galat(await ajukan("OWNER", randomUUID()))).toMatchObject({ status: 404, kode: "TIDAK_DITEMUKAN" });
    expect(await galat(await ajukan("OWNER", "bukan-uuid"))).toMatchObject({ status: 404, kode: "TIDAK_DITEMUKAN" });
  });

  it("setelah tutup kasir void ditolak dan diarahkan ke refund", async () => {
    const trx = await jual([KERTAS]);
    expect((await tutup(124_000)).status).toBe(200);
    expect(await galat(await ajukan("ADMIN", trx.id))).toMatchObject({
      status: 409,
      kode: "SESI_KASIR_SUDAH_DITUTUP",
      pesan: "Kasir sudah ditutup. Koreksi transaksi ini lewat refund, bukan void.",
    });
  });
});

describe("keputusan void (N21)", () => {
  it("Manager menyetujui void kasir: pembalik tunai, pesanan dibatalkan, laci berkurang, transaksi asal tetap ada", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    const penanda = await urutanAuditTerakhir(db);
    const hasil = await putuskanOk("MANAGER", v.id, "SETUJUI");
    expect(hasil).toMatchObject({ status: "DISETUJUI", uangDikembalikanRp: 24_000, bolehDiputuskan: false });
    expect(hasil.keputusan?.oleh.id).toBe(idPengguna.get("MANAGER"));

    const { rows } = await sql<{ jenis: string; merujuk_id: string | null; nominal_rp: string; dicatat_oleh: string; status: string }>`
      SELECT jenis, merujuk_id, nominal_rp, dicatat_oleh, status FROM pembayaran WHERE pesanan_id = ${trx.id} ORDER BY dibuat_pada, jenis DESC`.execute(db);
    expect(rows).toHaveLength(2);
    const [asal, pembalik] = rows[0].jenis === "PEMBAYARAN" ? rows : [rows[1], rows[0]];
    expect(pembalik).toMatchObject({ jenis: "DIBALIK", nominal_rp: "24000", dicatat_oleh: idPengguna.get("ADMIN"), status: "MENUNGGU_VERIFIKASI" });
    expect(asal.jenis).toBe("PEMBAYARAN");
    const { rows: pesanan } = await sql<{ status: string }>`SELECT status FROM pesanan WHERE id = ${trx.id}`.execute(db);
    expect(pesanan[0].status).toBe("DIBATALKAN");

    const ringkasan = (await sesiAktif()).ringkasan;
    expect(ringkasan).toMatchObject({ jumlahTransaksi: 1, tunaiMasukRp: 0, seharusnyaDiLaciRp: 100_000, jumlahVoid: 1, tunaiDikembalikanRp: 24_000, voidMenunggu: 0 });
    const [baris] = await transaksiSesi();
    expect(baris).toMatchObject({ id: trx.id, dibatalkan: true, bolehDiajukanVoid: false });

    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => a.tindakan)).toEqual(["VOID_DISETUJUI"]);
    expect(audit[0]).toMatchObject({ pelakuId: idPengguna.get("MANAGER"), jenisObjek: "PESANAN", objekId: trx.id, alasan: "Salah pilih varian; pelanggan minta ganti." });
    expect(audit[0].dataSesudah).toMatchObject({ status: "DIBATALKAN", uangDikembalikanRp: 24_000, diajukanOleh: idPengguna.get("ADMIN") });
  });

  it("pengaju tidak boleh menyetujui sendiri; void Manager disetujui Owner, bukan Manager", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("MANAGER", trx.id);
    expect(v.peranPenyetuju).toBe("OWNER");
    expect(await galat(await putuskan("MANAGER", v.id, "SETUJUI"))).toMatchObject({
      status: 403,
      kode: "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
      pesan: "Void ini Anda ajukan sendiri. Minta Owner yang memutuskan.",
    });
    expect(await galat(await putuskan("ADMIN", v.id, "SETUJUI"))).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
    expect((await putuskanOk("OWNER", v.id, "SETUJUI")).status).toBe("DISETUJUI");
  });

  it("void yang diajukan Owner disetujui Manager; Owner tidak bisa menyetujui sendiri", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("OWNER", trx.id);
    expect(v.peranPenyetuju).toBe("MANAGER");
    expect((await galat(await putuskan("OWNER", v.id, "SETUJUI"))).kode).toBe("TIDAK_BOLEH_MENYETUJUI_SENDIRI");
    expect((await putuskanOk("MANAGER", v.id, "SETUJUI")).status).toBe("DISETUJUI");
  });

  it("menolak wajib beralasan; ditolak tidak mengubah uang dan boleh diajukan ulang", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    expect((await galat(await putuskan("MANAGER", v.id, "TOLAK"))).kode).toBe("VALIDASI_GAGAL");
    const tolak = await putuskanOk("MANAGER", v.id, "TOLAK", "Barang sudah dipakai pelanggan.");
    expect(tolak).toMatchObject({ status: "DITOLAK", uangDikembalikanRp: null, keputusan: { catatan: "Barang sudah dipakai pelanggan." } });
    expect((await sesiAktif()).ringkasan).toMatchObject({ tunaiMasukRp: 24_000, jumlahVoid: 0 });
    expect((await transaksiSesi())[0]).toMatchObject({ dibatalkan: false, bolehDiajukanVoid: true });
    const ulang = await ajukanOk("ADMIN", trx.id);
    expect(ulang.id).not.toBe(v.id);
  });

  it("keputusan kedua ditolak; kirim ulang dengan kunci yang sama menjawab hasil yang sama", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    const kunci = randomUUID();
    expect((await putuskan("MANAGER", v.id, "SETUJUI", null, kunci)).status).toBe(200);
    expect((await putuskan("MANAGER", v.id, "SETUJUI", null, kunci)).status).toBe(200);
    expect(await galat(await putuskan("OWNER", v.id, "TOLAK", "Terlambat"))).toMatchObject({
      status: 409,
      kode: "PERSETUJUAN_SUDAH_DIPUTUSKAN",
      pesan: "Void ini sudah disetujui.",
    });
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran WHERE jenis = 'DIBALIK'`.execute(db);
    expect(Number(rows[0].n)).toBe(1);
    expect(await galat(await ajukan("ADMIN", trx.id))).toMatchObject({ status: 409, kode: "VOID_TIDAK_BISA_DIAJUKAN" });
  });

  it("void QRIS: pembalik non-tunai, laci tidak berubah, tidak lagi menunggu mutasi", async () => {
    const trx = await jual([KERTAS], "QRIS");
    expect((await sesiAktif()).ringkasan.nonTunaiMenungguRp).toBe(24_000);
    const v = await ajukanOk("ADMIN", trx.id);
    expect((await putuskanOk("MANAGER", v.id, "SETUJUI")).uangDikembalikanRp).toBeNull();
    expect((await sesiAktif()).ringkasan).toMatchObject({ tunaiMasukRp: 0, nonTunaiMenungguRp: 0, tunaiDikembalikanRp: 0, jumlahVoid: 1 });
  });

  it("pesanan di antrean yang di-void hilang dari antrean", async () => {
    const trx = await jual([STEMPEL]);
    const v = await ajukanOk("ADMIN", trx.id);
    await putuskanOk("MANAGER", v.id, "SETUJUI");
    const res = await getAntrean(minta("PRODUKSI", "/kasir/antrean"));
    expect(skemaResponsAntrean.parse(await res.json()).pesanan.map((p) => p.nomor)).not.toContain(trx.nomor);
  });
});

describe("tutup kasir", () => {
  it("pengajuan yang belum diputuskan menjadi kedaluwarsa dan tidak bisa disetujui lagi", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    const penanda = await urutanAuditTerakhir(db);
    expect((await tutup(124_000)).status).toBe(200);
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.find((a) => a.tindakan === "KASIR_DITUTUP")?.dataSesudah).toMatchObject({ voidKedaluwarsa: 1 });

    const daftar = skemaResponsDaftarVoid.parse(await (await getVoid(minta("MANAGER", "/kasir/void"))).json()).void;
    expect(daftar.find((d) => d.id === v.id)).toMatchObject({ status: "KEDALUWARSA", bolehDiputuskan: false });
    expect(await galat(await putuskan("MANAGER", v.id, "SETUJUI"))).toMatchObject({
      status: 409,
      kode: "PERSETUJUAN_SUDAH_DIPUTUSKAN",
      pesan: "Void ini sudah kedaluwarsa karena kasir sudah ditutup.",
    });
  });

  it("menghitung void: jumlah seharusnya sudah dikurangi tunai yang dikembalikan; Manager penyetuju tetap boleh memverifikasi", async () => {
    const a = await jual([KERTAS]);
    await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", a.id);
    await putuskanOk("MANAGER", v.id, "SETUJUI");
    const res = await tutup(124_000);
    const sesi = skemaResponsSesi.parse(await res.json()).sesi;
    expect(sesi.ringkasan).toMatchObject({ jumlahTransaksi: 2, tunaiMasukRp: 24_000, seharusnyaDiLaciRp: 124_000, jumlahVoid: 1, tunaiDikembalikanRp: 24_000 });
    expect(sesi.penutupan?.selisihRp).toBe(0);

    const verifikasi = await postVerifikasi(minta("MANAGER", `/kasir/sesi/${sesiId}/verifikasi`, "POST", { catatan: null }), {
      params: Promise.resolve({ id: sesiId }),
    });
    expect(verifikasi.status).toBe(200);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran WHERE sesi_kasir_id = ${sesiId} AND status = 'TERVERIFIKASI'`.execute(db);
    expect(Number(rows[0].n)).toBe(3);
  });
});

describe("daftar void", () => {
  it("saring menunggu; bolehDiputuskan mengikuti N21 untuk peminta", async () => {
    const a = await jual([KERTAS]);
    const b = await jual([KERTAS]);
    await ajukanOk("ADMIN", a.id);
    const vb = await ajukanOk("MANAGER", b.id);
    await putuskanOk("OWNER", vb.id, "TOLAK", "Bukan salah input.");

    const lihat = async (peran: string, kueri = "") =>
      skemaResponsDaftarVoid.parse(await (await getVoid(minta(peran, `/kasir/void${kueri}`))).json()).void;
    const menungguManager = await lihat("MANAGER", "?status=MENUNGGU");
    expect(menungguManager).toHaveLength(1);
    expect(menungguManager[0]).toMatchObject({ transaksi: { id: a.id }, bolehDiputuskan: true });
    expect((await lihat("ADMIN", "?status=MENUNGGU"))[0].bolehDiputuskan).toBe(false);
    expect(await lihat("OWNER")).toHaveLength(2);
    expect((await galat(await getVoid(minta("MANAGER", "/kasir/void?status=SALAH")))).kode).toBe("VALIDASI_GAGAL");
    expect((await galat(await getVoid(minta("PRODUKSI", "/kasir/void")))).kode).toBe("AKSES_DITOLAK");
  });
});

describe("skema basis data", () => {
  it("pengajuan void tidak bisa dihapus, isi dan keputusan final tidak bisa diubah", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    await expect(sql`UPDATE pengajuan_void_kasir SET alasan = 'ubah' WHERE id = ${v.id}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
    await putuskanOk("MANAGER", v.id, "TOLAK", "Bukan salah input.");
    await expect(sql`UPDATE pengajuan_void_kasir SET catatan_keputusan = 'lain' WHERE id = ${v.id}`.execute(dbMigrasi)).rejects.toThrow(
      /tidak boleh diubah/,
    );
    await expect(sql`DELETE FROM pengajuan_void_kasir WHERE id = ${v.id}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });

  it("pemutus tidak boleh sama dengan pengaju (batasan basis data)", async () => {
    const trx = await jual([KERTAS]);
    const v = await ajukanOk("ADMIN", trx.id);
    await expect(
      sql`UPDATE pengajuan_void_kasir SET status = 'DITOLAK', diputuskan_oleh = ${idPengguna.get("ADMIN") ?? ""}, diputuskan_pada = now(),
          catatan_keputusan = 'x' WHERE id = ${v.id}`.execute(dbMigrasi),
    ).rejects.toThrow(/pemohon_bukan_penyetuju/);
  });
});
