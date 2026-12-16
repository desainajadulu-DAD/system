import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as postInquiry } from "@/app/api/v1/inquiry/route";
import { GET as getDaftarInvoice } from "@/app/api/v1/penawaran/[id]/invoice/route";
import { POST as postKirim } from "@/app/api/v1/penawaran/[id]/kirim/route";
import { POST as postBuatPesanan } from "@/app/api/v1/penawaran/[id]/pesanan/route";
import { POST as postPenawaran } from "@/app/api/v1/penawaran/route";
import { GET as getPembayaran } from "@/app/api/v1/pembayaran/[id]/route";
import { POST as postVerifikasi } from "@/app/api/v1/pembayaran/[id]/verifikasi/route";
import { POST as postKeputusanApv } from "@/app/api/v1/persetujuan/[id]/keputusan/route";
import { GET as getPesanan } from "@/app/api/v1/pesanan/[id]/route";
import { POST as postCatat } from "@/app/api/v1/pesanan/[id]/pembayaran/route";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/tindakan/route";
import { POST as postKeputusanPelanggan } from "@/app/api/v1/tautan/[kode]/penawaran/keputusan/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsDaftarInvoice } from "@/kontrak/invoice/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPembayaran, type DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { endpointBuatInquiry, endpointBuatPenawaran } from "@/kontrak/penawaran/kontrak";
import { skemaResponsPesanan, type DetailPesanan, type KodeTindakanPesanan } from "@/kontrak/pesanan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { detailSpk } from "@/modul/produksi/baca";
import { perbaruiTahapSpk } from "@/modul/produksi/simpan";
import { bacaKonteksPenawaran } from "@/modul/penjualan/penawaran/daftar";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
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
import { putuskanQcUji } from "../bantuan-qc";
import { setujuiDesainUji } from "../bantuan-desain";
import { TABEL_PESANAN_UJI } from "../bantuan-pesanan";

/**
 * TASK-049: pengujian ujung ke ujung gelombang G2 lewat route API, berurutan seperti di toko.
 * Kriteria G2 (PRD 13): satu pesanan uji bisa dilacak dari penawaran sampai DP terverifikasi, dan U05–U08 terbukti
 * di alur yang sama:
 * - U08: diskon Rp50.000 oleh Admin masuk antrean persetujuan; penawaran tidak bisa dikirim sebelum disetujui.
 * - U06: pesanan tidak bisa masuk desain atau produksi sebelum DP terverifikasi; bukti yang menunggu tidak dihitung.
 * - U05: Admin yang mencatat pembayaran tidak bisa memverifikasinya; Manager memverifikasi dari mutasi rekening.
 * - U07: pekerjaan lulus QC dengan sisa tagihan menunggu pelunasan; tidak ada tindakan yang menyerahkan barang.
 * U09, U10, dan U13 diuji di berkas modulnya (lihat `docs/uji/uat-g2.md`).
 * PERHATIAN: harga, diskon, dan rekening di berkas ini angka uji fiktif untuk memeriksa alur, bukan data DAD.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);
vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const token = new Map<string, string>();
const idAkun = new Map<string, string>();
let pelangganId = "";

const TABEL_PENAWARAN_UJI =
  "item_invoice, invoice, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await sql.raw(`TRUNCATE ${TABEL_PESANAN_UJI}, ${TABEL_PENAWARAN_UJI}, kunci_idempotensi CASCADE`).execute(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000491", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 491;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI"]) {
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
  await sql`UPDATE produk SET status = 'AKTIF' WHERE kode = 'P12'`.execute(dbMigrasi);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pelanggan (nama, nama_usaha, whatsapp, jenis, sumber)
    VALUES ('Pelanggan Uji G2', 'Kedai Uji', '6281200004901', 'UMKM', 'WA') RETURNING id`.execute(dbMigrasi);
  pelangganId = rows[0].id;
  await sql`INSERT INTO saldo_pelanggan (pelanggan_id) VALUES (${pelangganId}) ON CONFLICT DO NOTHING`.execute(dbMigrasi);
  const rekeningUji = { transfer: { bank: "Bank Uji", nomorRekening: "1234567890", atasNama: "Rekening Uji" }, qris: null, batasWaktuBayarJam: 24 };
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('PEMBAYARAN', ${JSON.stringify(rekeningUji)}::jsonb, ${owner.id}, ${owner.id})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
  await ubahPengaturan(db, { id: owner.id }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji gelombang G2",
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

function minta(peran: string | null, alamat: string, metode = "GET", isi?: unknown): Request {
  const header = new Headers({ "Content-Type": "application/json", "User-Agent": "Peramban Uji G2", "X-Forwarded-For": "203.0.113.49, 10.0.0.1" });
  if (peran !== null) header.set("Authorization", `Bearer ${token.get(peran) ?? ""}`);
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: header,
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

const skemaPenawaran = endpointBuatPenawaran.respons.skema;

// Angka uji: 4 x Rp100.000 = Rp400.000, diskon Rp50.000, total Rp350.000, DP 50% = Rp175.000.
const TOTAL_RP = 350_000;
const DP_RP = 175_000;

async function bacaPesanan(peran: string, pesananId: string): Promise<DetailPesanan> {
  return (await isiDari(await getPesanan(minta(peran, `/pesanan/${pesananId}`), konteks(pesananId)), skemaResponsPesanan)).pesanan;
}

function tindakan(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan): Promise<Response> {
  return postTindakan(
    minta(peran, `/pesanan/${p.id}/tindakan`, "POST", { kunciIdempotensi: randomUUID(), versiData: p.versiData, kode, pekerjaanId: null, alasan: null }),
    konteks(p.id),
  );
}

async function berhasil(peran: string, p: DetailPesanan, kode: KodeTindakanPesanan): Promise<DetailPesanan> {
  return (await isiDari(await tindakan(peran, p, kode), skemaResponsPesanan)).pesanan;
}

/** Produksi selesai lewat tahap SPK (TASK-052, N70): pesanan uji Jalur Cetak dikerjakan Desainer. */
async function selesaiProduksi(peran: string, p: DetailPesanan): Promise<DetailPesanan> {
  const { id: spkId } = await db.selectFrom("spk").select("id").where("pesanan_id", "=", p.id).executeTakeFirstOrThrow();
  const pelaku = { id: id(peran), peran };
  let s = (await detailSpk(db, pelaku, spkId)).spk;
  while (s.tahapAktif !== null) {
    const aktif = s.tahap[s.tahapSelesai];
    const aksi = aktif.status === "BELUM" ? "MULAI" : "SELESAI";
    s = (await perbaruiTahapSpk(db, pelaku, spkId, { kunciIdempotensi: randomUUID(), versiData: s.versiData, tahapId: aktif.id, aksi })).spk;
  }
  return bacaPesanan(peran, p.id);
}

function verifikasi(peran: string, b: DetailPembayaran): Promise<Response> {
  return postVerifikasi(
    minta(peran, `/pembayaran/${b.id}/verifikasi`, "POST", {
      kunciIdempotensi: randomUUID(),
      versiData: b.versiData,
      hasil: "TERVERIFIKASI",
      sumber: "MUTASI_REKENING",
      alasan: null,
    }),
    konteks(b.id),
  );
}

describe("satu pesanan uji dari inquiry sampai DP terverifikasi (G2, U05–U08)", () => {
  const jejak = { versiId: "", penawaranId: "", pesananId: "", pembayaranId: "", persetujuanId: "", qcId: "", penanda: 0 };

  it("inquiry dan penawaran berdiskon dari Admin tertahan sampai Owner menyetujui (U08, PNW-03, APV-01)", async () => {
    jejak.penanda = await urutanAuditTerakhir(dbMigrasi);
    const item = {
      jalur: "CETAK",
      kodeProduk: "P12",
      idVarian: "P12-V1",
      deskripsi: "Spanduk flexi pembukaan",
      ukuran: { lebarCm: 300, tinggiCm: 100 },
      jumlah: 4,
      satuan: "pcs",
      catatan: null,
    };
    const inquiry = await isiDari(
      await postInquiry(
        minta("ADMIN", "/inquiry", "POST", {
          kunciIdempotensi: randomUUID(),
          pelangganId,
          kanal: "WA",
          jalur: ["CETAK"],
          kebutuhan: "Spanduk pembukaan toko untuk uji gelombang G2.",
          survei: null,
          tenggat: null,
          item: [item],
        }),
      ),
      endpointBuatInquiry.respons.skema,
      201,
    );
    const isi = {
      baris: [{ ...item, itemInquiryId: inquiry.inquiry.item[0].id, spesifikasi: null, hargaSatuanRp: 100_000, sumberHarga: "MANUAL", catatan: undefined }],
      biayaTambahan: [],
      diskon: { jenis: "NOMINAL", nilaiBp: null, nominalRp: 50_000, alasan: "Pelanggan langganan" },
      termin: [
        { nama: "DP", persenBp: 5000, syarat: null, wajibFotoBukti: false },
        { nama: "Pelunasan", persenBp: 5000, syarat: "Sebelum barang diambil", wajibFotoBukti: false },
      ],
      berlakuSampai: "2026-12-31",
      ketentuan: { estimasiPengerjaan: "3 hari kerja", jatahRevisi: null, pengecualian: null, garansi: null, ketentuanPembatalan: null },
      catatan: null,
    };
    const { penawaran } = await isiDari(
      await postPenawaran(minta("ADMIN", "/penawaran", "POST", { kunciIdempotensi: randomUUID(), inquiryId: inquiry.inquiry.id, isi })),
      skemaPenawaran,
      201,
    );
    jejak.versiId = penawaran.id;
    expect(penawaran).toMatchObject({ status: "MENUNGGU_PERSETUJUAN_INTERNAL", totalRp: TOTAL_RP, bolehDikirim: false });
    expect(penawaran.persetujuan).toHaveLength(1);
    jejak.persetujuanId = penawaran.persetujuan[0].id;

    const kirimDini = postKirim(minta("ADMIN", `/penawaran/${penawaran.id}/kirim`, "POST", { kunciIdempotensi: randomUUID() }), konteks(penawaran.id));
    await galat(await kirimDini, 409, "PERSETUJUAN_BELUM_DISETUJUI");

    // Admin (pemohon) tidak berhak memutuskan; Owner atau Manager yang memutuskan sesuai langkah persetujuan.
    const putus = (peran: string) =>
      postKeputusanApv(minta(peran, `/persetujuan/${jejak.persetujuanId}/keputusan`, "POST", { keputusan: "SETUJU", alasan: null }), konteks(jejak.persetujuanId));
    expect((await putus("ADMIN")).status).toBe(403);
    for (const peran of ["MANAGER", "OWNER"]) {
      const res = await putus(peran);
      expect(res.status, `${peran}: ${await res.clone().text()}`).toBe(200);
    }
  });

  it("penawaran terkirim lewat tautan dan disetujui pelanggan; invoice DP terbit otomatis (PNW-04, TTS-04, INV-02)", async () => {
    const terkirim = await isiDari(
      await postKirim(minta("ADMIN", `/penawaran/${jejak.versiId}/kirim`, "POST", { kunciIdempotensi: randomUUID() }), konteks(jejak.versiId)),
      skemaPenawaran,
    );
    expect(terkirim.penawaran.status).toBe("TERKIRIM");
    const kode = (terkirim.penawaran.tautan?.url ?? "").split("/p/")[1];
    expect(kode.length).toBeGreaterThan(10);

    const keputusan = await postKeputusanPelanggan(
      minta(null, `/tautan/${kode}/penawaran/keputusan`, "POST", { versi: 1, keputusan: "SETUJU", alasan: null }),
      { params: Promise.resolve({ kode }) },
    );
    expect(keputusan.status, await keputusan.clone().text()).toBe(200);

    // Id penawaran (bukan id versi) dibaca seperti halaman web: API belum mengembalikannya (temuan T-G2-01).
    jejak.penawaranId = (await bacaKonteksPenawaran(db, jejak.versiId)).penawaranId;
    const { invoice } = await isiDari(
      await getDaftarInvoice(minta("ADMIN", `/penawaran/${jejak.penawaranId}/invoice`), konteks(jejak.penawaranId)),
      skemaResponsDaftarInvoice,
    );
    expect(invoice).toHaveLength(1);
    expect(invoice[0]).toMatchObject({ jenis: "DP", status: "TERBIT", nominalRp: DP_RP });
    expect(invoice[0].nomor).toMatch(/^INV-\d{4}-\d{4,}$/);
  });

  it("pesanan dibuat dari penawaran dan tertahan sebelum DP terverifikasi, juga saat bukti masih menunggu (U06, PSN-04)", async () => {
    const res = await postBuatPesanan(
      minta("ADMIN", `/penawaran/${jejak.penawaranId}/pesanan`, "POST", {
        kunciIdempotensi: randomUUID(),
        judul: "Spanduk pembukaan (uji G2)",
        tenggat: null,
        penanggungJawabId: null,
        catatan: null,
      }),
      konteks(jejak.penawaranId),
    );
    const { pesanan } = await isiDari(res, skemaResponsPesanan, 201);
    jejak.pesananId = pesanan.id;
    expect(pesanan.status).toBe("MENUNGGU_DP");
    expect(pesanan.pembayaran).toMatchObject({ totalRp: TOTAL_RP, terverifikasiRp: 0, dpTerverifikasi: false });
    await galat(await tindakan("ADMIN", pesanan, "MULAI_PRODUKSI"), 409, "DP_BELUM_TERVERIFIKASI");

    const catat = await postCatat(
      minta("ADMIN", `/pesanan/${pesanan.id}/pembayaran`, "POST", {
        kunciIdempotensi: randomUUID(),
        metode: "TRANSFER",
        nominalRp: DP_RP,
        tanggalBayar: tanggalWib(new Date()),
        rekeningTujuanId: "TRANSFER",
        namaPengirim: "Pelanggan Uji G2",
        catatan: "Bukti transfer dikirim lewat WhatsApp",
        jumlahBuktiDirencanakan: 1,
      }),
      konteks(pesanan.id),
    );
    const { pembayaran } = await isiDari(catat, skemaResponsPembayaran, 201);
    jejak.pembayaranId = pembayaran.id;
    expect(pembayaran.status).toBe("MENUNGGU_VERIFIKASI");

    const menunggu = await bacaPesanan("ADMIN", pesanan.id);
    expect(menunggu.pembayaran).toMatchObject({ menungguVerifikasiRp: DP_RP, terverifikasiRp: 0, dpTerverifikasi: false });
    await galat(await tindakan("ADMIN", menunggu, "MULAI_PRODUKSI"), 409, "DP_BELUM_TERVERIFIKASI");
    await galat(await tindakan("ADMIN", menunggu, "MULAI_DESAIN"), 409, "DP_BELUM_TERVERIFIKASI");
  });

  it("Admin yang mencatat tidak bisa memverifikasi; Manager memverifikasi dari mutasi rekening (U05, BYR-05, R07)", async () => {
    const x = jejak.pembayaranId;
    const { pembayaran } = await isiDari(await getPembayaran(minta("MANAGER", `/pembayaran/${x}`), konteks(x)), skemaResponsPembayaran);
    expect((await verifikasi("ADMIN", pembayaran)).status).toBe(403);
    const hasil = (await isiDari(await verifikasi("MANAGER", pembayaran), skemaResponsPembayaran)).pembayaran;
    expect(hasil).toMatchObject({ status: "TERVERIFIKASI" });
    expect(hasil.verifikasi).toMatchObject({ oleh: { id: id("MANAGER") }, sumber: "MUTASI_REKENING" });

    // DP terverifikasi memindahkan pekerjaan ke desain secara otomatis (N61); desain disetujui lalu produksi.
    let p = await bacaPesanan("ADMIN", jejak.pesananId);
    expect(p.pembayaran).toMatchObject({ terverifikasiRp: DP_RP, dpTerverifikasi: true });
    expect(p.status).toBe("PROSES_DESAIN");
    await setujuiDesainUji(db, p.id, { id: id("DESAINER"), peran: "DESAINER" });
    p = await berhasil("ADMIN", await bacaPesanan("ADMIN", p.id), "MULAI_PRODUKSI");
    expect(p.status).toBe("PRODUKSI");
  });

  it("lulus QC dengan sisa tagihan menunggu pelunasan; tidak ada tindakan untuk menyerahkan barang (U07)", async () => {
    let p = await selesaiProduksi("DESAINER", await bacaPesanan("DESAINER", jejak.pesananId));
    // Jalur Cetak diperiksa Admin lewat modul QC (TASK-053, N72).
    [jejak.qcId] = await putuskanQcUji(db, p.id, { id: id("ADMIN"), peran: "ADMIN" }, "LULUS");
    p = await bacaPesanan("ADMIN", p.id);
    expect(p.status).toBe("MENUNGGU_PELUNASAN");
    // Invoice pelunasan (termin terakhir) terbit otomatis saat seluruh pesanan menunggu pelunasan.
    const { invoice } = await isiDari(
      await getDaftarInvoice(minta("ADMIN", `/penawaran/${jejak.penawaranId}/invoice`), konteks(jejak.penawaranId)),
      skemaResponsDaftarInvoice,
    );
    expect(invoice.filter((i) => i.status !== "VOID").map((i) => [i.jenis, i.nominalRp])).toEqual(
      expect.arrayContaining([["DP", DP_RP], [expect.stringMatching(/^(PELUNASAN|TERMIN)$/), TOTAL_RP - DP_RP]]),
    );
    for (const peran of ["OWNER", "MANAGER", "ADMIN", "KEPALA_PRODUKSI"]) {
      const lihat = await bacaPesanan(peran, p.id);
      // Peran produksi tidak melihat uang (hak akses seminimal mungkin); peran keuangan melihat sisa tagihan.
      expect(lihat.pembayaran?.sisaRp ?? null, peran).toBe(peran === "KEPALA_PRODUKSI" ? null : TOTAL_RP - DP_RP);
      const bolehLanjut = lihat.tindakan.filter((t) => t.boleh && t.kode !== "AJUKAN_PEMBATALAN").map((t) => t.kode);
      expect(bolehLanjut, peran).toEqual([]);
    }
    await galat(await tindakan("OWNER", p, "TUTUP_PESANAN"), 409, "TRANSISI_TIDAK_SAH");
  });

  it("seluruh langkah bisa dilacak di jejak audit dengan pelaku yang benar (R08)", async () => {
    const audit = await bacaAuditSetelah(dbMigrasi, jejak.penanda);
    const dari = (objekId: string) => audit.filter((a) => a.objekId === objekId);
    expect([...dari(jejak.versiId), ...dari(jejak.penawaranId)].length).toBeGreaterThanOrEqual(2);
    expect(dari(jejak.persetujuanId).map((a) => a.pelakuId)).toEqual(expect.arrayContaining([id("MANAGER"), id("OWNER")]));
    expect(dari(jejak.pembayaranId).map((a) => [a.tindakan, a.pelakuId])).toEqual(
      expect.arrayContaining([
        [expect.stringContaining("PEMBAYARAN"), id("ADMIN")],
        ["PEMBAYARAN_DIVERIFIKASI", id("MANAGER")],
      ]),
    );
    expect(dari(jejak.pesananId).map((a) => a.pelakuId)).toEqual(expect.arrayContaining([id("ADMIN"), id("DESAINER")]));
    expect(dari(jejak.qcId).map((a) => [a.tindakan, a.pelakuId])).toEqual(expect.arrayContaining([["QC_HASIL_DISIMPAN", id("ADMIN")]]));
    expect(JSON.stringify(audit)).not.toMatch(/kata_?sandi|token/i);
  });
});
