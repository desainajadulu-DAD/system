import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getDaftar, POST as postBuat } from "@/app/api/v1/pelanggan/route";
import { GET as getCek } from "@/app/api/v1/pelanggan/cek-whatsapp/route";
import { GET as getDetail, PUT as putUbah } from "@/app/api/v1/pelanggan/[id]/route";
import { POST as postAnonimkan } from "@/app/api/v1/pelanggan/[id]/anonimkan/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaResponsAnonimkanPelanggan,
  skemaResponsCekWhatsapp,
  skemaResponsDaftarPelanggan,
  skemaResponsPelanggan,
  type PermintaanUbahPelanggan,
} from "@/kontrak/pelanggan/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-024: data pelanggan di server (F-021; PLG-01 sampai PLG-06).
 * Kriteria: nomor ganda ditolak dan dinormalisasi ke 628…; anonimisasi menghapus data pribadi tetapi baris dan
 * saldonya tetap; peran PRODUKSI tidak menerima nomor HP pelanggan; jejak audit tanpa data pribadi.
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

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 60;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "PRODUKSI"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

beforeEach(async () => {
  await sql`ALTER TABLE pelanggan DISABLE TRIGGER pelanggan_tolak_hapus`.execute(dbMigrasi);
  await sql`ALTER TABLE saldo_pelanggan DISABLE TRIGGER saldo_pelanggan_tolak_hapus`.execute(dbMigrasi);
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, item_invoice, invoice, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, saldo_pelanggan, izin_pelanggan, alamat_pelanggan, pelanggan`.execute(dbMigrasi);
  await sql`ALTER TABLE pelanggan ENABLE TRIGGER pelanggan_tolak_hapus`.execute(dbMigrasi);
  await sql`ALTER TABLE saldo_pelanggan ENABLE TRIGGER saldo_pelanggan_tolak_hapus`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/pelanggan${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

const TAUTAN_BERTITIK = "https://www.google.com/maps/place/Toko/@3.3285,99.1625,17z/data=!3d3.32851!4d99.162513";

function isian(ubah: Partial<PermintaanUbahPelanggan> = {}): PermintaanUbahPelanggan {
  return {
    nama: "Sari Wulandari",
    namaUsaha: "Kedai Kopi Sari",
    whatsapp: "081200001001",
    jenis: "UMKM",
    sumber: "IG",
    alamat: [{ label: "PASANG", alamat: "Jl. Contoh Raya No. 12", tautanMaps: TAUTAN_BERTITIK }],
    izin: { promosiWhatsapp: true, portofolio: false },
    ...ubah,
  };
}

async function buat(peran = "OWNER", ubah: Partial<PermintaanUbahPelanggan> = {}, kunci = randomUUID()) {
  return postBuat(minta(peran, "", "POST", { kunciIdempotensi: kunci, ...isian(ubah) }));
}

async function buatSah(ubah: Partial<PermintaanUbahPelanggan> = {}) {
  const res = await buat("OWNER", ubah);
  expect(res.status).toBe(201);
  return skemaResponsPelanggan.parse(await res.json()).pelanggan;
}

async function kodeGalat(res: Response): Promise<{ status: number; kode: string }> {
  return { status: res.status, kode: ((await res.json()) as { kode: string }).kode };
}

describe("menambah pelanggan (PLG-01, PLG-02, PLG-03)", () => {
  it("menyimpan nomor 628…, titik dari tautan Maps, izin bersumber STAF, dan saldo 0", async () => {
    const p = await buatSah();
    expect(p.whatsapp).toBe("6281200001001");
    expect(p.alamat[0].titik).toEqual({ lintang: 3.32851, bujur: 99.162513 });
    expect(p.izin.promosiWhatsapp).toMatchObject({ aktif: true, sumber: "STAF" });
    expect(p.izin.portofolio).toEqual({ aktif: false, diubahPada: null, sumber: null });
    expect(p).toMatchObject({ saldoRp: 0, jumlahPesanan: 0, terakhirTransaksi: null, riwayat: [] });
  });

  it("tautan pendek disimpan tanpa titik; tautan bukan Google Maps ditolak", async () => {
    const p = await buatSah({ alamat: [{ label: "KIRIM", alamat: "Gg. Contoh No. 3", tautanMaps: "https://maps.app.goo.gl/ContohPendek1" }] });
    expect(p.alamat[0]).toMatchObject({ tautanMaps: "https://maps.app.goo.gl/ContohPendek1", titik: null });
    const res = await buat("OWNER", { whatsapp: "081200001009", alamat: [{ label: "KIRIM", alamat: "Jl. B", tautanMaps: "https://contoh.com/peta" }] });
    expect(await kodeGalat(res)).toEqual({ status: 400, kode: "VALIDASI_GAGAL" });
  });

  it("nomor yang sama dalam tulisan lain ditolak sebagai nomor ganda", async () => {
    await buatSah();
    expect(await kodeGalat(await buat("OWNER", { nama: "Orang Lain", whatsapp: "6281200001001" }))).toEqual({
      status: 409,
      kode: "NOMOR_WA_SUDAH_TERDAFTAR",
    });
  });

  it("kiriman ulang dengan kunci yang sama tidak membuat pelanggan ganda", async () => {
    const kunci = randomUUID();
    const pertama = skemaResponsPelanggan.parse(await (await buat("OWNER", {}, kunci)).json()).pelanggan;
    const kedua = await buat("OWNER", {}, kunci);
    expect(kedua.status).toBe(201);
    expect(skemaResponsPelanggan.parse(await kedua.json()).pelanggan.id).toBe(pertama.id);
    const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM pelanggan`.execute(db);
    expect(rows[0].n).toBe(1);
  });

  it("jejak audit mencatat tindakan tanpa data pribadi", async () => {
    const penanda = await urutanAuditTerakhir(db);
    const p = await buatSah();
    const [audit] = await bacaAuditSetelah(db, penanda);
    expect(audit).toMatchObject({ tindakan: "PELANGGAN_DIBUAT", jenisObjek: "PELANGGAN", objekId: p.id });
    const teks = JSON.stringify(audit);
    for (const pribadi of ["Sari", "6281200001001", "Contoh Raya", "Kedai"]) expect(teks).not.toContain(pribadi);
  });
});

describe("mencari, memeriksa nomor, dan membuka pelanggan", () => {
  it("cari nama, nama usaha, atau nomor; saring jenis; urut nama", async () => {
    await buatSah();
    await buatSah({ nama: "Budi Santoso", namaUsaha: null, whatsapp: "081200001002", jenis: "PERORANGAN", alamat: [] });
    const daftar = async (kueri: string) => {
      const res = await getDaftar(minta("OWNER", kueri));
      expect(res.status).toBe(200);
      return skemaResponsDaftarPelanggan.parse(await res.json()).pelanggan.map((p) => p.nama);
    };
    expect(await daftar("")).toEqual(["Budi Santoso", "Sari Wulandari"]);
    expect(await daftar("?cari=kopi")).toEqual(["Sari Wulandari"]);
    expect(await daftar("?cari=0812%200000%201002")).toEqual(["Budi Santoso"]);
    expect(await daftar("?cari=100")).toEqual([]);
    expect(await daftar("?jenis=UMKM")).toEqual(["Sari Wulandari"]);
    expect(await daftar("?cari=50%25")).toEqual([]);
  });

  it("cek nomor mengembalikan pemiliknya atau null", async () => {
    const p = await buatSah();
    const cek = async (nomor: string) =>
      skemaResponsCekWhatsapp.parse(await (await getCek(minta("ADMIN", `/cek-whatsapp?nomor=${nomor}`))).json()).terdaftar;
    expect(await cek("081200001001")).toEqual({ id: p.id, nama: "Sari Wulandari" });
    expect(await cek("081200009999")).toBeNull();
  });

  it("id yang tidak ada atau tidak sah menjadi TIDAK_DITEMUKAN", async () => {
    expect(await kodeGalat(await getDetail(minta("OWNER", "/x"), konteks(randomUUID())))).toEqual({ status: 404, kode: "TIDAK_DITEMUKAN" });
    expect(await kodeGalat(await getDetail(minta("OWNER", "/x"), konteks("plg-contoh-01")))).toEqual({ status: 404, kode: "TIDAK_DITEMUKAN" });
  });
});

describe("mengubah pelanggan", () => {
  it("nomor sendiri bukan nomor ganda; izin yang tidak berubah menyimpan waktu lamanya", async () => {
    const p = await buatSah();
    const res = await putUbah(
      minta("ADMIN", `/${p.id}`, "PUT", isian({ namaUsaha: "Kedai Kopi Sari Dua", izin: { promosiWhatsapp: true, portofolio: true } })),
      konteks(p.id),
    );
    expect(res.status).toBe(200);
    const baru = skemaResponsPelanggan.parse(await res.json()).pelanggan;
    expect(baru.namaUsaha).toBe("Kedai Kopi Sari Dua");
    expect(baru.izin.promosiWhatsapp).toEqual(p.izin.promosiWhatsapp);
    expect(baru.izin.portofolio).toMatchObject({ aktif: true, sumber: "STAF" });
  });

  it("nomor milik pelanggan lain ditolak; audit mencatat kolom yang berubah saja", async () => {
    const sari = await buatSah();
    const budi = await buatSah({ nama: "Budi Santoso", whatsapp: "081200001002" });
    const ganda = await putUbah(minta("OWNER", `/${budi.id}`, "PUT", isian({ nama: "Budi Santoso" })), konteks(budi.id));
    expect(await kodeGalat(ganda)).toEqual({ status: 409, kode: "NOMOR_WA_SUDAH_TERDAFTAR" });

    const penanda = await urutanAuditTerakhir(db);
    await putUbah(minta("OWNER", `/${sari.id}`, "PUT", isian({ nama: "Sari W." })), konteks(sari.id));
    const [audit] = await bacaAuditSetelah(db, penanda);
    expect(audit.tindakan).toBe("PELANGGAN_DIUBAH");
    expect(audit.dataSesudah).toMatchObject({ kolomBerubah: ["nama"] });
    expect(JSON.stringify(audit)).not.toContain("Sari W.");
  });
});

describe("hak akses (matriks PLG migrasi 0005; PLG-06)", () => {
  it("Manager melihat tetapi tidak menambah atau mengubah", async () => {
    const p = await buatSah();
    expect((await getDaftar(minta("MANAGER", ""))).status).toBe(200);
    expect((await getDetail(minta("MANAGER", `/${p.id}`), konteks(p.id))).status).toBe(200);
    expect(await kodeGalat(await buat("MANAGER", { whatsapp: "081200001005" }))).toEqual({ status: 403, kode: "AKSES_DITOLAK" });
    expect(await kodeGalat(await putUbah(minta("MANAGER", `/${p.id}`, "PUT", isian()), konteks(p.id)))).toEqual({
      status: 403,
      kode: "AKSES_DITOLAK",
    });
  });

  it("PRODUKSI dan DESAINER tidak menerima nomor HP pelanggan dari endpoint mana pun", async () => {
    const p = await buatSah();
    for (const peran of ["PRODUKSI", "DESAINER"]) {
      for (const res of [
        await getDaftar(minta(peran, "")),
        await getDetail(minta(peran, `/${p.id}`), konteks(p.id)),
        await getCek(minta(peran, "/cek-whatsapp?nomor=081200001001")),
      ]) {
        expect(res.status, peran).toBe(403);
        expect(await res.text()).not.toContain("6281200001001");
      }
    }
  });
});

describe("anonimisasi atas permintaan pelanggan (PLG-05)", () => {
  const permintaan = (alasan = "Pelanggan meminta datanya dihapus lewat WhatsApp.") => ({ kunciIdempotensi: randomUUID(), alasan });

  // Keputusan Owner N34: Owner dan Manager boleh menganonimkan; peran lain ditolak.
  it("Owner dan Manager boleh; Admin dan Produksi ditolak", async () => {
    const p = await buatSah();
    for (const peran of ["ADMIN", "PRODUKSI"]) {
      expect(await kodeGalat(await postAnonimkan(minta(peran, `/${p.id}/anonimkan`, "POST", permintaan()), konteks(p.id)))).toEqual({
        status: 403,
        kode: "AKSES_DITOLAK",
      });
    }
    const res = await postAnonimkan(minta("MANAGER", `/${p.id}/anonimkan`, "POST", permintaan()), konteks(p.id));
    expect(res.status).toBe(200);
  });

  it("alasan wajib", async () => {
    const p = await buatSah();
    const res = await postAnonimkan(minta("OWNER", `/${p.id}/anonimkan`, "POST", permintaan("hapus")), konteks(p.id));
    expect(await kodeGalat(res)).toEqual({ status: 400, kode: "VALIDASI_GAGAL" });
  });

  it("menghapus data pribadi, menjaga baris dan saldo, dan tidak bisa diulang", async () => {
    const p = await buatSah();
    await sql`UPDATE saldo_pelanggan SET saldo_rp = 25000 WHERE pelanggan_id = ${p.id}`.execute(db);
    const penanda = await urutanAuditTerakhir(db);

    const res = await postAnonimkan(minta("OWNER", `/${p.id}/anonimkan`, "POST", permintaan()), konteks(p.id));
    expect(res.status).toBe(200);
    expect(skemaResponsAnonimkanPelanggan.parse(await res.json()).id).toBe(p.id);

    const { rows } = await sql<{ nama: string; nama_usaha: string | null; whatsapp: string | null; saldo_rp: string; alamat: number; izin_aktif: number }>`
      SELECT p.nama, p.nama_usaha, p.whatsapp, s.saldo_rp::text,
             (SELECT count(*)::int FROM alamat_pelanggan a WHERE a.pelanggan_id = p.id) AS alamat,
             (SELECT count(*)::int FROM izin_pelanggan i WHERE i.pelanggan_id = p.id AND i.aktif) AS izin_aktif
      FROM pelanggan p JOIN saldo_pelanggan s ON s.pelanggan_id = p.id WHERE p.id = ${p.id}`.execute(db);
    expect(rows[0]).toEqual({ nama: "Pelanggan dihapus", nama_usaha: null, whatsapp: null, saldo_rp: "25000", alamat: 0, izin_aktif: 0 });

    const [audit] = await bacaAuditSetelah(db, penanda);
    expect(audit).toMatchObject({ tindakan: "PELANGGAN_DIANONIMKAN", objekId: p.id, alasan: "Pelanggan meminta datanya dihapus lewat WhatsApp." });
    expect(JSON.stringify(audit)).not.toContain("6281200001001");

    expect((await getDetail(minta("OWNER", `/${p.id}`), konteks(p.id))).status).toBe(404);
    expect(skemaResponsDaftarPelanggan.parse(await (await getDaftar(minta("OWNER", ""))).json()).pelanggan).toEqual([]);
    const ulang = await postAnonimkan(minta("OWNER", `/${p.id}/anonimkan`, "POST", permintaan()), konteks(p.id));
    expect(await kodeGalat(ulang)).toEqual({ status: 404, kode: "TIDAK_DITEMUKAN" });
    // Nomornya bebas lagi untuk pelanggan baru.
    expect((await buat("OWNER")).status).toBe(201);
  });

  it("kunci idempotensi tidak menyimpan data pribadi", async () => {
    await buatSah();
    const { rows } = await sql<{ respons: string }>`SELECT respons::text FROM kunci_idempotensi WHERE endpoint = 'buatPelanggan'`.execute(db);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.respons).not.toContain("6281200001001");
  });
});
