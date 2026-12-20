import { bacaRilis } from "@/modul/master/rilis";
import { dataKendali } from "@/modul/master/kendali";
import { bacaAlur } from "@/modul/master/alur";
import { kelolaMaster } from "@/modul/master/operasional";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getIndikator } from "@/app/api/v1/kasir/indikator/route";
import { GET as getProduk } from "@/app/api/v1/kasir/produk/route";
import { GET as getSesiAktif } from "@/app/api/v1/kasir/sesi-aktif/route";
import { POST as postBuka } from "@/app/api/v1/kasir/sesi/route";
import { POST as postTutup } from "@/app/api/v1/kasir/sesi/[id]/tutup/route";
import { POST as postVerifikasi } from "@/app/api/v1/kasir/sesi/[id]/verifikasi/route";
import { POST as postTransaksi } from "@/app/api/v1/kasir/transaksi/route";
import { POST as postAnonimkan } from "@/app/api/v1/pelanggan/[id]/anonimkan/route";
import { GET as getDetailPelanggan, PUT as putUbahPelanggan } from "@/app/api/v1/pelanggan/[id]/route";
import { POST as postBuatPelanggan } from "@/app/api/v1/pelanggan/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaResponsIndikator,
  skemaResponsProdukKasir,
  skemaResponsSesi,
  skemaResponsSesiAktif,
  skemaResponsTransaksi,
  type SesiKasir,
} from "@/kontrak/kasir/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { bacaProduk } from "@/modul/master/produk";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-070: kasir di server (F-070; KSR-01, KSR-02, KSR-03, KSR-05, KSR-06; U04 dan U14 tingkat server).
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
const idAkun = new Map<string, string>();

/** Harga uji fiktif: P06 rata, P10 rata dengan MOQ 2, P09 berjenjang (tidak tampil di kasir), P01 bukan produk kasir. */
async function siapkanProdukUji(ownerId: string): Promise<void> {
  const aktifkan = async (kode: string, bolehKasir: boolean, moq: number | null, kelipatan: number | null) => {
    await sql`UPDATE produk SET status = 'AKTIF', boleh_kasir = ${bolehKasir} WHERE kode = ${kode}`.execute(dbMigrasi);
    await sql`UPDATE varian_produk SET moq = ${moq}, kelipatan = ${kelipatan} WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
  };
  await aktifkan("P06", true, null, null);
  await aktifkan("P10", true, 2, 1);
  await aktifkan("P09", true, null, null);
  await aktifkan("P01", false, null, null);
  const harga = async (kode: string, tingkat: [number, number | null, number][]) => {
    const { rows } = await sql<{ id: string }>`
      INSERT INTO daftar_harga (kode, produk_id, nomor, status, berlaku_mulai, alasan, diajukan_oleh, diajukan_pada,
        langsung_owner, diputuskan_oleh, diputuskan_pada)
      SELECT ${`HRG-${kode}-1`}, id, 1, 'DISETUJUI', DATE '2026-01-01', 'Harga uji fiktif', ${ownerId}, now(), true, ${ownerId}, now()
      FROM produk WHERE kode = ${kode} RETURNING id`.execute(dbMigrasi);
    for (const [min, maks, rp] of tingkat) {
      await sql`INSERT INTO item_daftar_harga (daftar_harga_id, varian_produk_id, jumlah_min, jumlah_maks, harga_rp)
                SELECT ${rows[0].id}, id, ${min}, ${maks}, ${rp} FROM varian_produk WHERE kode = ${`${kode}-V1`}`.execute(dbMigrasi);
    }
  };
  await harga("P06", [[1, null, 75_000]]);
  await harga("P10", [[1, null, 12_000]]);
  await harga("P09", [[1, 99, 3_000], [100, null, 2_000]]);
  await harga("P01", [[1, null, 5_000]]);
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 70;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
  await siapkanProdukUji(owner.id);
});

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/kasir${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

const buka = (peran = "ADMIN", saldoAwalRp = 200_000, kunci = randomUUID()) =>
  postBuka(minta(peran, "/sesi", "POST", { kunciIdempotensi: kunci, saldoAwalRp }));

async function bukaSah(peran = "ADMIN", saldoAwalRp = 200_000): Promise<SesiKasir> {
  const res = await buka(peran, saldoAwalRp);
  expect(res.status).toBe(201);
  return skemaResponsSesi.parse(await res.json()).sesi;
}

type Baris = { hargaKonfirmasiRp?: number; kodeProduk: string; jumlah: number; catatan?: string | null }[];
const BELANJA: Baris = [
  { kodeProduk: "P06-V1", jumlah: 1 },
  { kodeProduk: "P10-V1", jumlah: 2 },
];

type OpsiTransaksi = { baris?: Baris; metode?: string; diterimaRp?: number | null; peran?: string; kunci?: string; pelangganId?: string | null };
const transaksi = (sesiId: string, opsi: OpsiTransaksi = {}) =>
  postTransaksi(
    minta(opsi.peran ?? "ADMIN", "/transaksi", "POST", {
      kunciIdempotensi: opsi.kunci ?? randomUUID(),
      sesiId,
      ...(opsi.pelangganId === undefined ? {} : { pelangganId: opsi.pelangganId }),
      baris: opsi.baris ?? BELANJA,
      metode: opsi.metode ?? "TUNAI",
      diterimaRp: opsi.diterimaRp === undefined ? 100_000 : opsi.diterimaRp,
    }),
  );

const tutup = (sesiId: string, pecahan: { pecahanRp: number; jumlah: number }[], alasanSelisih: string | null = null, peran = "ADMIN") =>
  postTutup(
    minta(peran, `/sesi/${sesiId}/tutup`, "POST", {
      kunciIdempotensi: randomUUID(),
      rincianPecahan: pecahan,
      uangFisikRp: pecahan.reduce((j, p) => j + p.pecahanRp * p.jumlah, 0),
      alasanSelisih,
    }),
    konteks(sesiId),
  );

const verifikasi = (sesiId: string, peran = "MANAGER", catatan: string | null = null) =>
  postVerifikasi(minta(peran, `/sesi/${sesiId}/verifikasi`, "POST", { catatan }), konteks(sesiId));

describe("daftar produk kasir (KSR-02, KSR-03)", () => {
  it("hanya varian aktif boleh kasir dengan satu harga rata yang berlaku", async () => {
    const res = await getProduk(minta("ADMIN", "/produk"));
    expect(res.status).toBe(200);
    const { produk } = skemaResponsProdukKasir.parse(await res.json());
    expect(produk.map((p) => p.kode)).toEqual(["P06-V1", "P10-V1"]);
    expect(produk[0]).toMatchObject({ nama: "Stempel", satuan: "pcs", hargaRp: 75_000, moq: 1, kelipatan: null });
    expect(produk[1]).toMatchObject({ satuan: "lembar", hargaRp: 12_000, moq: 2, kelipatan: 1 });
  });

  it("Manager boleh melihat; Desainer ditolak", async () => {
    expect((await getProduk(minta("MANAGER", "/produk"))).status).toBe(200);
    expect((await galat(await getProduk(minta("DESAINER", "/produk")))).kode).toBe("AKSES_DITOLAK");
  });
});

describe("buka kasir (KSR-01)", () => {
  it("membuka sesi bernomor dan sesi aktif hanya milik kasirnya", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const sesi = await bukaSah();
    expect(sesi).toMatchObject({ status: "DIBUKA", saldoAwalRp: 200_000, penutupan: null, verifikasi: null });
    expect(sesi.nomor).toMatch(/^KSR-\d{4}-0001$/);
    expect(sesi.ringkasan).toEqual({ jumlahTransaksi: 0, tunaiMasukRp: 0, nonTunaiMenungguRp: 0, seharusnyaDiLaciRp: 200_000, jumlahVoid: 0, tunaiDikembalikanRp: 0, voidMenunggu: 0 });
    expect(skemaResponsSesiAktif.parse(await (await getSesiAktif(minta("ADMIN", "/sesi-aktif"))).json()).sesi?.id).toBe(sesi.id);
    expect(skemaResponsSesiAktif.parse(await (await getSesiAktif(minta("OWNER", "/sesi-aktif"))).json()).sesi).toBeNull();
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["KASIR_DIBUKA"]);
  });

  it("satu laci: sesi kedua ditolak; kirim ulang kunci yang sama mendapat sesi yang sama", async () => {
    const kunci = randomUUID();
    const pertama = skemaResponsSesi.parse(await (await buka("ADMIN", 200_000, kunci)).json()).sesi;
    const ulang = await buka("ADMIN", 200_000, kunci);
    expect(ulang.status).toBe(201);
    expect(skemaResponsSesi.parse(await ulang.json()).sesi.id).toBe(pertama.id);
    expect(await galat(await buka("ADMIN"))).toMatchObject({ status: 409, kode: "KASIR_SUDAH_DIBUKA" });
    expect(await galat(await buka("OWNER"))).toMatchObject({ status: 409, kode: "KASIR_SUDAH_DIBUKA" });
  });

  it("Manager tidak membuka kasir (KSR LIHAT dan SETUJUI saja)", async () => {
    expect((await galat(await buka("MANAGER"))).kode).toBe("AKSES_DITOLAK");
  });
});

describe("transaksi kasir (KSR-02, U04)", () => {
  it("tunai: harga dari server, salinan nama dan harga, kembalian, LUNAS", async () => {
    const sesi = await bukaSah();
    const penanda = await urutanAuditTerakhir(db);
    const res = await transaksi(sesi.id);
    expect(res.status).toBe(201);
    const t = skemaResponsTransaksi.parse(await res.json()).transaksi;
    expect(t).toMatchObject({ sesiId: sesi.id, totalRp: 99_000, diterimaRp: 100_000, kembalianRp: 1_000, status: "LUNAS", metode: "TUNAI" });
    expect(t.nomor).toMatch(/^PSN-\d{4}-00001$/);
    expect(t.baris[0]).toEqual({
      kodeProduk: "P06-V1",
      nama: "Stempel",
      varian: t.baris[0].varian,
      satuan: "pcs",
      hargaSatuanRp: 75_000,
      jumlah: 1,
      subtotalRp: 75_000,
      catatan: null,
    });
    expect(t.kasir.id).toBe(idAkun.get("ADMIN"));
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["TRANSAKSI_KASIR_DICATAT"]);
    // Produk yang sudah terjual hanya bisa dinonaktifkan (MST-09).
    expect((await bacaProduk(db, "P06"))[0].produk.terpakaiTransaksi).toBe(true);
    expect((await bacaProduk(db, "P09"))[0].produk.terpakaiTransaksi).toBe(false);
  });

  it("kirim ulang dengan kunci yang sama tidak mencatat dua kali", async () => {
    const sesi = await bukaSah();
    const kunci = randomUUID();
    const a = skemaResponsTransaksi.parse(await (await transaksi(sesi.id, { kunci })).json()).transaksi;
    const b = skemaResponsTransaksi.parse(await (await transaksi(sesi.id, { kunci })).json()).transaksi;
    expect(b.id).toBe(a.id);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pembayaran`.execute(db);
    expect(rows[0].n).toBe("1");
  });

  it("QRIS menunggu verifikasi mutasi, tanpa uang diterima", async () => {
    const sesi = await bukaSah();
    const t = skemaResponsTransaksi.parse(await (await transaksi(sesi.id, { metode: "QRIS", diterimaRp: null })).json()).transaksi;
    expect(t).toMatchObject({ status: "MENUNGGU_VERIFIKASI", diterimaRp: null, kembalianRp: null, totalRp: 99_000 });
    // Barang ditahan sampai Admin memverifikasi mutasi (N39); pesanan tunai langsung selesai.
    await transaksi(sesi.id, { metode: "TUNAI", diterimaRp: 100_000 });
    const { rows } = await sql<{ metode: string; status: string }>`
      SELECT b.metode, p.status FROM pesanan p JOIN pembayaran b ON b.pesanan_id = p.id ORDER BY b.metode`.execute(db);
    expect(rows).toEqual([
      { metode: "QRIS", status: "MENUNGGU_PELUNASAN" },
      { metode: "TUNAI", status: "SELESAI" },
    ]);
  });

  it("uang kurang, di bawah MOQ, dan produk bukan kasir ditolak", async () => {
    const sesi = await bukaSah();
    expect(await galat(await transaksi(sesi.id, { diterimaRp: 90_000 }))).toEqual({
      status: 400,
      kode: "VALIDASI_GAGAL",
      pesan: "Uang diterima kurang Rp 9.000.",
    });
    const moq = await galat(await transaksi(sesi.id, { baris: [{ kodeProduk: "P10-V1", jumlah: 1 }] }));
    expect(moq).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(moq.pesan).toContain("minimal");
    for (const kodeProduk of ["P09-V1", "P01-V1", "TIDAK-ADA"]) {
      expect(await galat(await transaksi(sesi.id, { baris: [{ kodeProduk, jumlah: 1 }] }))).toMatchObject({
        status: 404,
        kode: "TIDAK_DITEMUKAN",
      });
    }
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pesanan`.execute(db);
    expect(rows[0].n).toBe("0");
  });

  it("ditolak sebelum kasir dibuka, di sesi orang lain, dan setelah ditutup", async () => {
    expect((await galat(await transaksi(randomUUID()))).kode).toBe("KASIR_BELUM_DIBUKA");
    expect((await galat(await transaksi("bukan-uuid"))).kode).toBe("KASIR_BELUM_DIBUKA");
    const sesi = await bukaSah();
    expect((await galat(await transaksi(sesi.id, { peran: "OWNER" }))).kode).toBe("AKSES_DITOLAK");
    expect((await tutup(sesi.id, [{ pecahanRp: 100_000, jumlah: 2 }])).status).toBe(200);
    expect(await galat(await transaksi(sesi.id))).toMatchObject({ status: 409, kode: "SESI_KASIR_SUDAH_DITUTUP" });
  });

  it("transaksi bersamaan mendapat nomor berurutan tanpa ganda", async () => {
    const sesi = await bukaSah();
    const hasil = await Promise.all(Array.from({ length: 5 }, () => transaksi(sesi.id)));
    const nomor = await Promise.all(hasil.map(async (r) => skemaResponsTransaksi.parse(await r.json()).transaksi.nomor));
    expect(new Set(nomor).size).toBe(5);
    expect(nomor.map((n) => Number(n.slice(-5))).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("tutup dan verifikasi kasir (KSR-06, U14)", () => {
  async function sesiBerisi(): Promise<SesiKasir> {
    const sesi = await bukaSah();
    await transaksi(sesi.id); // tunai 99.000
    await transaksi(sesi.id, { metode: "QRIS", diterimaRp: null }); // QRIS 99.000
    return sesi;
  }
  // Seharusnya di laci 200.000 + 99.000 = 299.000; pecahan ini 298.000 (kurang 1.000).
  const KURANG_SERIBU = [
    { pecahanRp: 100_000, jumlah: 2 },
    { pecahanRp: 50_000, jumlah: 1 },
    { pecahanRp: 20_000, jumlah: 2 },
    { pecahanRp: 5_000, jumlah: 1 },
    { pecahanRp: 2_000, jumlah: 1 },
    { pecahanRp: 1_000, jumlah: 1 },
  ];

  it("selisih wajib beralasan; tercatat dengan ringkasan dan terkunci setelah ditutup", async () => {
    const sesi = await sesiBerisi();
    expect(await galat(await tutup(sesi.id, KURANG_SERIBU))).toEqual({
      status: 400,
      kode: "VALIDASI_GAGAL",
      pesan: "Alasan selisih wajib diisi karena hasil hitung kurang Rp 1.000.",
    });
    const penanda = await urutanAuditTerakhir(db);
    const res = await tutup(sesi.id, KURANG_SERIBU, "Kembalian terlebih Rp 1.000.");
    expect(res.status).toBe(200);
    const ditutup = skemaResponsSesi.parse(await res.json()).sesi;
    expect(ditutup.status).toBe("DITUTUP");
    expect(ditutup.ringkasan).toEqual({ jumlahTransaksi: 2, tunaiMasukRp: 99_000, nonTunaiMenungguRp: 99_000, seharusnyaDiLaciRp: 299_000, jumlahVoid: 0, tunaiDikembalikanRp: 0, voidMenunggu: 0 });
    expect(ditutup.penutupan).toMatchObject({ uangFisikRp: 298_000, selisihRp: -1_000, alasanSelisih: "Kembalian terlebih Rp 1.000." });
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["KASIR_DITUTUP"]);
    expect((await galat(await tutup(sesi.id, KURANG_SERIBU, "Ulang"))).kode).toBe("SESI_KASIR_SUDAH_DITUTUP");
    expect(skemaResponsSesiAktif.parse(await (await getSesiAktif(minta("ADMIN", "/sesi-aktif"))).json()).sesi).toBeNull();
  });

  it("tanpa selisih tidak butuh alasan; sesi lain tidak bisa ditutup orang lain", async () => {
    const sesi = await bukaSah();
    expect((await galat(await tutup(sesi.id, [{ pecahanRp: 100_000, jumlah: 2 }], null, "OWNER"))).kode).toBe("AKSES_DITOLAK");
    const res = await tutup(sesi.id, [{ pecahanRp: 100_000, jumlah: 2 }]);
    expect(skemaResponsSesi.parse(await res.json()).sesi.penutupan).toMatchObject({ selisihRp: 0, alasanSelisih: null });
    expect((await galat(await tutup(randomUUID(), []))).kode).toBe("TIDAK_DITEMUKAN");
  });

  it("Manager memverifikasi; tunai sesi ikut terverifikasi, QRIS tetap menunggu mutasi", async () => {
    const sesi = await sesiBerisi();
    expect((await galat(await verifikasi(sesi.id))).kode).toBe("VALIDASI_GAGAL"); // belum ditutup
    await tutup(sesi.id, KURANG_SERIBU, "Kembalian terlebih Rp 1.000.");
    expect((await galat(await verifikasi(sesi.id, "ADMIN"))).kode).toBe("AKSES_DITOLAK");
    const penanda = await urutanAuditTerakhir(db);
    const res = await verifikasi(sesi.id, "MANAGER", "Selisih sesuai struk.");
    expect(res.status).toBe(200);
    const s = skemaResponsSesi.parse(await res.json()).sesi;
    expect(s.status).toBe("TERVERIFIKASI");
    expect(s.verifikasi).toMatchObject({ oleh: { id: idAkun.get("MANAGER") }, catatan: "Selisih sesuai struk." });
    expect((await bacaAuditSetelah(db, penanda)).map((a) => a.tindakan)).toEqual(["KASIR_DIVERIFIKASI"]);
    const { rows } = await sql<{ metode: string; status: string; diverifikasi_oleh: string | null; sumber_verifikasi: string | null }>`
      SELECT metode, status, diverifikasi_oleh, sumber_verifikasi FROM pembayaran ORDER BY metode`.execute(db);
    expect(rows).toEqual([
      { metode: "QRIS", status: "MENUNGGU_VERIFIKASI", diverifikasi_oleh: null, sumber_verifikasi: null },
      { metode: "TUNAI", status: "TERVERIFIKASI", diverifikasi_oleh: idAkun.get("MANAGER"), sumber_verifikasi: "TUTUP_KASIR" },
    ]);
    // Kirim ulang oleh pemverifikasi yang sama dijawab sesi yang sama; orang lain ditolak.
    expect((await verifikasi(sesi.id, "MANAGER", "Selisih sesuai struk.")).status).toBe(200);
    expect((await galat(await verifikasi(sesi.id, "OWNER"))).kode).toBe("VALIDASI_GAGAL");
  });

  it("kasir tidak memverifikasi tutup kasirnya sendiri", async () => {
    const sesi = await bukaSah("OWNER");
    await tutup(sesi.id, [{ pecahanRp: 100_000, jumlah: 2 }], null, "OWNER");
    expect(await galat(await verifikasi(sesi.id, "OWNER"))).toEqual({
      status: 403,
      kode: "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
      pesan: "Tutup kasir harus diverifikasi orang lain, bukan pencatatnya.",
    });
  });
});

describe("indikator kasir (KSR-05)", () => {
  it("bentuk kontrak; pesanan cepat yang sudah diserahkan tidak dihitung siap diambil", async () => {
    const sesi = await bukaSah();
    await transaksi(sesi.id);
    const res = await getIndikator(minta("ADMIN", "/indikator"));
    expect(skemaResponsIndikator.parse(await res.json()).indikator).toEqual({ siapDiambil: 0, jatuhTempoHariIni: 0, pesananSiap: [] });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// TASK-114: pelanggan di kasir. Nama dan nomor di bawah data uji fiktif.

function mintaPelanggan(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/pelanggan${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}

let urutanNomor = 0;
async function buatPelangganUji(nama = "Pelanggan Uji Kasir"): Promise<{ id: string; whatsapp: string }> {
  urutanNomor += 1;
  const nomor = `0812${String(Date.now() % 1_000_000).padStart(6, "0")}${String(urutanNomor).padStart(2, "0")}`;
  const res = await postBuatPelanggan(
    mintaPelanggan("ADMIN", "", "POST", {
      kunciIdempotensi: randomUUID(),
      nama,
      namaUsaha: null,
      whatsapp: nomor,
      jenis: "PERORANGAN",
      sumber: "DATANG_LANGSUNG",
      alamat: [],
      izin: { promosiWhatsapp: false, portofolio: false },
    }),
  );
  expect(res.status).toBe(201);
  const isi = (await res.json()) as { pelanggan: { id: string; whatsapp: string } };
  return { id: isi.pelanggan.id, whatsapp: isi.pelanggan.whatsapp };
}

describe("pelanggan di kasir (TASK-114)", () => {
  it("tanpa pelanggan tetap bisa sebagai \"Pelanggan umum\"", async () => {
    const sesi = await bukaSah();
    const t = skemaResponsTransaksi.parse(await (await transaksi(sesi.id)).json()).transaksi;
    expect(t.pelanggan).toBeNull();
    const n = skemaResponsTransaksi.parse(await (await transaksi(sesi.id, { pelangganId: null })).json()).transaksi;
    expect(n.pelanggan).toBeNull();
  });

  it("memeriksa harga segmen dan laba bersih di server", async () => {
    const p = await buatPelangganUji("Budi Grosir");
    const sesi = await bukaSah();
    const simpan = (data: unknown) => kelolaMaster(db, { id:idAkun.get("OWNER") ?? "",nama:"Pemilik",peran:"OWNER" }, { data, kunciIdempotensi: randomUUID() });
    await simpan({aksi:"ALUR",isi:{jenis:"SEGMEN",id:p.id,segmen:"Grosir"}});
    await simpan({aksi:"TARIF",varian:"P06-V1",segmen:"Grosir",minimum:2,harga:3000});
    const beli=(hargaKonfirmasiRp:number)=>transaksi(sesi.id,{pelangganId:p.id,baris:[{kodeProduk:"P06-V1",jumlah:2,hargaKonfirmasiRp}]});
    expect((await galat(await beli(100))).kode).toBe("VALIDASI_GAGAL");
    expect((await beli(3000)).status).toBe(201);
    expect((await bacaAlur(db,true)).laba[0].bersih).toBe(0);
    await tutup(sesi.id,[{pecahanRp:100000,jumlah:2},{pecahanRp:5000,jumlah:1},{pecahanRp:1000,jumlah:1}]);
    expect((await verifikasi(sesi.id)).status).toBe(200);
    const [pesanan]=(await bacaAlur(db,true)).laba;
    expect(pesanan).toMatchObject({bersih:6000,tenaga:null});
    await simpan({aksi:"ALUR",isi:{jenis:"BIAYA",id:pesanan.id,tenaga:1000,lain:500}});
    expect((await bacaAlur(db,true)).laba[0]).toMatchObject({tenaga:1000,lain:500});
    expect((await dataKendali(db)).hpp[0].total).toBe(1500);
    const rilis=await bacaRilis(db);
    expect(rilis.arus.map(x=>x.nilai)).toContain(6000);
    expect(rilis.pesan[0].url).toContain("https://wa.me/");
    expect(decodeURIComponent(rilis.pesan[0].url)).toContain(pesanan.nomor);
    expect((await bacaAlur(db,false)).laba).toEqual([]);
  });
  it("menyimpan rujukan dan salinan nama serta nomor; riwayat pelanggan berisi transaksinya", async () => {
    const p = await buatPelangganUji("Budi Uji");
    const sesi = await bukaSah();
    const res = await transaksi(sesi.id, { pelangganId: p.id });
    expect(res.status).toBe(201);
    const t = skemaResponsTransaksi.parse(await res.json()).transaksi;
    expect(t.pelanggan).toEqual({ id: p.id, nama: "Budi Uji", whatsapp: p.whatsapp });

    // Nama pelanggan diubah kemudian: salinan di pesanan tetap.
    const ubah = await putUbahPelanggan(
      mintaPelanggan("ADMIN", `/${p.id}`, "PUT", {
        nama: "Budi Uji Baru",
        namaUsaha: null,
        whatsapp: p.whatsapp,
        jenis: "PERORANGAN",
        sumber: "DATANG_LANGSUNG",
        alamat: [],
        izin: { promosiWhatsapp: false, portofolio: false },
      }),
      konteks(p.id),
    );
    expect(ubah.status).toBe(200);
    const { rows } = await sql<{ nama_pelanggan: string }>`SELECT nama_pelanggan FROM pesanan WHERE nomor = ${t.nomor}`.execute(db);
    expect(rows).toEqual([{ nama_pelanggan: "Budi Uji" }]);

    const baru = (await (await getDetailPelanggan(mintaPelanggan("ADMIN", `/${p.id}`), konteks(p.id))).json()) as {
      pelanggan: { jumlahPesanan: number; terakhirTransaksi: string | null; riwayat: { jenis: string; nomor: string; waktu: string; nilaiRp: number; status: string; ringkasan: string }[] };
    };
    expect(baru.pelanggan.jumlahPesanan).toBe(1);
    expect(baru.pelanggan.terakhirTransaksi).toBe(t.dibuatPada);
    expect(baru.pelanggan.riwayat).toHaveLength(1);
    expect(baru.pelanggan.riwayat[0]).toMatchObject({ jenis: "PESANAN", nomor: t.nomor, waktu: t.dibuatPada, nilaiRp: t.totalRp, status: "Selesai" });
    expect(baru.pelanggan.riwayat[0]?.ringkasan).toMatch(/^Kasir: /);
  });

  it("pelanggan tidak dikenal atau sudah dianonimkan ditolak; anonimisasi menghapus salinan di pesanan", async () => {
    const sesi = await bukaSah();
    for (const id of ["bukan-uuid", randomUUID()]) {
      const g = await galat(await transaksi(sesi.id, { pelangganId: id }));
      expect(g).toEqual({ status: 404, kode: "TIDAK_DITEMUKAN", pesan: "Pelanggan tidak ditemukan atau sudah dihapus. Pilih ulang pelanggan." });
    }
    const p = await buatPelangganUji("Citra Uji");
    const t = skemaResponsTransaksi.parse(await (await transaksi(sesi.id, { pelangganId: p.id, metode: "QRIS", diterimaRp: null })).json()).transaksi;
    const anon = await postAnonimkan(
      mintaPelanggan("OWNER", `/${p.id}/anonimkan`, "POST", { kunciIdempotensi: randomUUID(), alasan: "Permintaan pelanggan uji." }),
      konteks(p.id),
    );
    expect(anon.status).toBe(200);
    const { rows } = await sql<{ nama_pelanggan: string; whatsapp_pelanggan: string | null; total_rp: string }>`
      SELECT nama_pelanggan, whatsapp_pelanggan, total_rp FROM pesanan WHERE nomor = ${t.nomor}`.execute(db);
    expect(rows).toEqual([{ nama_pelanggan: "Pelanggan dihapus", whatsapp_pelanggan: null, total_rp: String(t.totalRp) }]);
    expect((await galat(await transaksi(sesi.id, { pelangganId: p.id }))).kode).toBe("TIDAK_DITEMUKAN");
  });
});

describe("catatan pesanan kasir (TASK-115)", () => {
  beforeAll(async () => {
    await sql`UPDATE produk SET wajib_catatan_kasir = true WHERE kode = 'P06'`.execute(dbMigrasi);
  });
  afterAll(async () => {
    await sql`UPDATE produk SET wajib_catatan_kasir = false WHERE kode = 'P06'`.execute(dbMigrasi);
  });

  it("daftar produk memberi tahu produk yang wajib catatan", async () => {
    const { produk } = skemaResponsProdukKasir.parse(await (await getProduk(minta("ADMIN", "/produk"))).json());
    expect(produk.map((p) => [p.kode, p.wajibCatatan])).toEqual([
      ["P06-V1", true],
      ["P10-V1", false],
    ]);
  });

  it("produk wajib catatan ditolak tanpa catatan; catatan kosong atau terlalu panjang ditolak", async () => {
    const sesi = await bukaSah();
    const tanpa = await galat(await transaksi(sesi.id));
    expect(tanpa).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(tanpa.pesan).toContain("Catatan wajib diisi untuk Stempel");
    const spasi = await transaksi(sesi.id, { baris: [{ kodeProduk: "P06-V1", jumlah: 1, catatan: "   " }] });
    expect((await galat(spasi)).status).toBe(400);
    const panjang = await transaksi(sesi.id, { baris: [{ kodeProduk: "P06-V1", jumlah: 1, catatan: "a".repeat(501) }] });
    expect((await galat(panjang)).status).toBe(400);
    const { rows } = await sql<{ n: string }>`SELECT count(*) AS n FROM pesanan`.execute(db);
    expect(rows[0].n).toBe("0");
  });

  it("catatan tersimpan per baris di salinan transaksi, tidak masuk jejak audit, dan tidak bisa diubah", async () => {
    const sesi = await bukaSah();
    const penanda = await urutanAuditTerakhir(db);
    const res = await transaksi(sesi.id, {
      baris: [
        { kodeProduk: "P06-V1", jumlah: 1, catatan: "  CV MAJU JAYA\nHuruf 14 pt, tinta biru  " },
        { kodeProduk: "P10-V1", jumlah: 2, catatan: null },
      ],
    });
    expect(res.status).toBe(201);
    const t = skemaResponsTransaksi.parse(await res.json()).transaksi;
    expect(t.baris.map((b) => b.catatan)).toEqual(["CV MAJU JAYA\nHuruf 14 pt, tinta biru", null]);
    const audit = await bacaAuditSetelah(db, penanda);
    expect(JSON.stringify(audit)).not.toContain("MAJU JAYA");
    expect(JSON.stringify(audit)).toContain('"adaCatatan":true');
    await expect(sql`UPDATE item_pesanan SET catatan = 'diubah' WHERE pesanan_id = ${t.id}`.execute(dbMigrasi)).rejects.toThrow(
      /tidak boleh diubah/,
    );
  });
});
