import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postInquiry } from "@/app/api/v1/inquiry/route";
import { POST as postBuat } from "@/app/api/v1/penawaran/route";
import { GET as getDetail } from "@/app/api/v1/penawaran/[id]/route";
import { POST as postKirim } from "@/app/api/v1/penawaran/[id]/kirim/route";
import { POST as postTautanBaru } from "@/app/api/v1/penawaran/[id]/tautan-baru/route";
import { POST as postVersiBaru } from "@/app/api/v1/penawaran/[id]/versi-baru/route";
import { GET as getPublik } from "@/app/api/v1/tautan/[kode]/penawaran/route";
import { POST as postKeputusan } from "@/app/api/v1/tautan/[kode]/penawaran/keputusan/route";
import { GET as getPdfPublik } from "@/app/api/v1/tautan/[kode]/penawaran/pdf/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointBuatInquiry, endpointBuatPenawaran } from "@/kontrak/penawaran/kontrak";
import { endpointKeputusanPelanggan, endpointPenawaranPelanggan } from "@/kontrak/tautan-penawaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { putuskanPenawaranPelanggan } from "@/modul/tautan/penawaran";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-033: tautan pelanggan dan persetujuan penawaran (F-033; TTS-01, TTS-04, TTS-06; keputusan N51).
 * Kriteria: kode salah atau dicabut menjadi "tidak ditemukan" tanpa data; persetujuan versi lama ditolak bila ada
 * versi lebih baru; pembatasan laju teruji; keputusan menyimpan versi, waktu, IP, dan perangkat.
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
vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));
const token = new Map<string, string>();
const idAkun = new Map<string, string>();
const skemaRespons = endpointBuatPenawaran.respons.skema;

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 70;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "PRODUKSI"]) {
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
  // Data awal W05 belum punya satuan jual; satuan uji dipinjam dari P12 agar bisa diaktifkan.
  await sql`UPDATE produk SET satuan_jual_id = (SELECT satuan_jual_id FROM produk WHERE kode = 'P12') WHERE kode = 'W05'`.execute(dbMigrasi);
  await sql`UPDATE produk SET status = 'AKTIF' WHERE kode IN ('W05', 'P12')`.execute(dbMigrasi);
});

let pelangganId: string;

beforeEach(async () => {
  await sql`ALTER TABLE pelanggan DISABLE TRIGGER pelanggan_tolak_hapus`.execute(dbMigrasi);
  await sql`ALTER TABLE saldo_pelanggan DISABLE TRIGGER saldo_pelanggan_tolak_hapus`.execute(dbMigrasi);
  await kosongkanDataPersetujuan(dbMigrasi);
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, alokasi_pembayaran, item_invoice, invoice, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry, kunci_idempotensi,
            pengajuan_void_kasir, riwayat_tahap_pesanan, perubahan_order, pembatalan_pesanan, refund, pembayaran, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan,
            saldo_pelanggan, izin_pelanggan, alamat_pelanggan, pelanggan`.execute(dbMigrasi);
  await sql`ALTER TABLE pelanggan ENABLE TRIGGER pelanggan_tolak_hapus`.execute(dbMigrasi);
  await sql`ALTER TABLE saldo_pelanggan ENABLE TRIGGER saldo_pelanggan_tolak_hapus`.execute(dbMigrasi);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pelanggan (nama, nama_usaha, whatsapp, jenis, sumber)
    VALUES ('Sari Uji', 'Kedai Uji', '6281200001234', 'UMKM', 'WA') RETURNING id`.execute(dbMigrasi);
  pelangganId = rows[0].id;
  await sql`INSERT INTO saldo_pelanggan (pelanggan_id) VALUES (${pelangganId})`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

// Harga di bawah ini angka uji (DEMO), bukan harga katalog DAD.
const ITEM_PROYEK = {
  jalur: "PROYEK",
  kodeProduk: "W05",
  idVarian: "W05-V1",
  deskripsi: "Neon box akrilik 2 sisi",
  ukuran: { lebarCm: 200, tinggiCm: 80 },
  jumlah: 2,
  satuan: "unit",
  catatan: null,
};
const ITEM_CETAK = { ...ITEM_PROYEK, jalur: "CETAK", kodeProduk: "P12", idVarian: "P12-V1", deskripsi: "Spanduk flexi", satuan: "pcs" };

async function inquiryBaru(): Promise<{ id: string; item: { id: string; jalur: string }[] }> {
  const res = await postInquiry(
    minta("ADMIN", "/inquiry", "POST", {
      kunciIdempotensi: randomUUID(),
      pelangganId,
      kanal: "WA",
      jalur: ["CETAK", "PROYEK"],
      kebutuhan: "Neon box untuk fasad ruko dan spanduk pembukaan.",
      survei: { alamat: "Jl. Uji No. 12", tautanMaps: null, jadwal: "2026-12-16T10:00:00+07:00", catatan: null },
      tenggat: null,
      item: [ITEM_PROYEK, ITEM_CETAK],
    }),
  );
  expect(res.status).toBe(201);
  return endpointBuatInquiry.respons.skema.parse(await res.json()).inquiry;
}

type Isi = Record<string, unknown>;

function isiPenawaran(itemInquiry: { id: string }[] = [], ubah: Isi = {}): Isi {
  return {
    baris: [
      {
        itemInquiryId: itemInquiry[0]?.id ?? null,
        jalur: "PROYEK",
        kodeProduk: "W05",
        idVarian: "W05-V1",
        deskripsi: "Neon box akrilik 2 sisi",
        spesifikasi: "Lampu LED putih",
        ukuran: { lebarCm: 200, tinggiCm: 80 },
        jumlah: 2,
        satuan: "unit",
        hargaSatuanRp: 1_500_000,
        sumberHarga: "MANUAL",
      },
      {
        itemInquiryId: itemInquiry[1]?.id ?? null,
        jalur: "CETAK",
        kodeProduk: "P12",
        idVarian: "P12-V1",
        deskripsi: "Spanduk flexi",
        spesifikasi: null,
        ukuran: { lebarCm: 300, tinggiCm: 100 },
        jumlah: 2,
        satuan: "pcs",
        hargaSatuanRp: 100_000,
        sumberHarga: "MANUAL",
      },
    ],
    biayaTambahan: [{ deskripsi: "Pemasangan", nominalRp: 250_000 }],
    diskon: null,
    termin: [
      { nama: "DP", persenBp: 5000, syarat: null, wajibFotoBukti: false },
      { nama: "Pelunasan", persenBp: 5000, syarat: "Setelah terpasang", wajibFotoBukti: true },
    ],
    berlakuSampai: "2026-12-31",
    ketentuan: { estimasiPengerjaan: "7 hari kerja", jatahRevisi: null, pengecualian: null, garansi: null, ketentuanPembatalan: null },
    catatan: null,
    ...ubah,
  };
}

async function buat(isi: Isi, inquiryId: string, peran = "ADMIN") {
  const res = await postBuat(minta(peran, "/penawaran", "POST", { kunciIdempotensi: randomUUID(), inquiryId, isi }));
  return { res, isi: (await res.json()) as Record<string, unknown> };
}

async function penawaranBaru(ubah: Isi = {}, peran = "ADMIN") {
  const inquiry = await inquiryBaru();
  const { res, isi } = await buat(isiPenawaran(inquiry.item, ubah), inquiry.id, peran);
  expect(res.status, JSON.stringify(isi)).toBe(201);
  return { inquiry, penawaran: skemaRespons.parse(isi).penawaran };
}

async function kirim(id: string, peran = "ADMIN") {
  const res = await postKirim(minta(peran, `/penawaran/${id}/kirim`, "POST", { kunciIdempotensi: randomUUID() }), konteks(id));
  return { res, isi: (await res.json()) as Record<string, unknown> };
}

const skemaPelanggan = endpointPenawaranPelanggan.respons.skema;
const skemaKeputusan = endpointKeputusanPelanggan.respons.skema;
const PERANGKAT = "Mozilla/5.0 (Linux; Android 14) HP Uji";
let nomorIp = 0;
/** Setiap tes memakai IP sendiri agar pembatas laju satu proses tidak saling memengaruhi. */
const ipBaru = (): string => `203.0.113.${String((nomorIp += 1))}`;

function mintaPublik(alamat: string, ip: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `${ip}, 10.0.0.1`, "User-Agent": PERANGKAT },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteksKode = (kode: string) => ({ params: Promise.resolve({ kode }) });
const kodeDari = (url: string): string => url.split("/p/")[1];

async function lihat(kode: string, ip: string) {
  const res = await getPublik(mintaPublik(`/tautan/${kode}/penawaran`, ip), konteksKode(kode));
  return { res, isi: (await res.json()) as Record<string, unknown> };
}

async function putuskan(kode: string, ip: string, isi: unknown) {
  const res = await postKeputusan(mintaPublik(`/tautan/${kode}/penawaran/keputusan`, ip, "POST", isi), konteksKode(kode));
  return { res, isi: (await res.json()) as Record<string, unknown> };
}

async function terkirim() {
  const { penawaran } = await penawaranBaru();
  const { res, isi } = await kirim(penawaran.id);
  expect(res.status, JSON.stringify(isi)).toBe(200);
  const p = skemaRespons.parse(isi).penawaran;
  expect(p.tautan).not.toBeNull();
  return { penawaran: p, kode: kodeDari(p.tautan?.url ?? "") };
}

async function versiBaru(id: string) {
  const res = await postVersiBaru(minta("ADMIN", `/penawaran/${id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(id));
  expect(res.status).toBe(201);
  return skemaRespons.parse(await res.json()).penawaran;
}

describe("membuka tautan penawaran", () => {
  it("menampilkan versi terkirim tanpa data internal; basis data hanya menyimpan hash kodenya (TTS-01)", async () => {
    const { penawaran, kode } = await terkirim();
    expect(kode).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const { res, isi } = await lihat(kode, ipBaru());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const p = skemaPelanggan.parse(isi).penawaran;
    expect(p).toMatchObject({ nomor: penawaran.nomor, versi: 1, status: "MENUNGGU_KEPUTUSAN", bolehDiputuskan: true, totalRp: penawaran.totalRp });
    expect(p.pelanggan).toEqual({ nama: "Sari Uji", namaUsaha: "Kedai Uji" });
    const teks = JSON.stringify(isi);
    for (const rahasia of [penawaran.id, pelangganId, "6281200001234", "Jl. Uji"]) expect(teks).not.toContain(rahasia);

    const { rows } = await sql<{ kode_hash: Buffer; kode_terenkripsi: Buffer | null }>`
      SELECT kode_hash, kode_terenkripsi FROM tautan_pelanggan`.execute(dbMigrasi);
    expect(rows).toHaveLength(1);
    expect(rows[0].kode_hash.equals(createHash("sha256").update(kode).digest())).toBe(true);
    expect(rows[0].kode_terenkripsi?.toString("utf8") ?? "").not.toContain(kode);
  });

  it("kode salah, rusak, atau dicabut dijawab sama: tidak ditemukan tanpa data", async () => {
    const { penawaran, kode } = await terkirim();
    const ip = ipBaru();
    const salah = await lihat(randomBytes(16).toString("base64url"), ip);
    const rusak = await lihat("bukan-kode", ip);
    expect(salah.res.status).toBe(404);
    expect(rusak.res.status).toBe(404);
    expect(rusak.isi).toEqual(salah.isi);
    expect(Object.keys(salah.isi).sort()).toEqual(["kode", "pesan"]);

    const resBaru = await postTautanBaru(
      minta("ADMIN", `/penawaran/${penawaran.id}/tautan-baru`, "POST", { kunciIdempotensi: randomUUID(), alasan: "Tautan terkirim ke nomor yang salah." }),
      konteks(penawaran.id),
    );
    expect(resBaru.status).toBe(200);
    const kodeBaru = kodeDari(skemaRespons.parse(await resBaru.json()).penawaran.tautan?.url ?? "");
    expect(kodeBaru).not.toBe(kode);
    const dicabut = await lihat(kode, ip);
    expect(dicabut.res.status).toBe(404);
    expect(dicabut.isi).toEqual(salah.isi);
    expect((await lihat(kodeBaru, ip)).res.status).toBe(200);
    const putusLama = await putuskan(kode, ip, { versi: 1, keputusan: "SETUJU", alasan: null });
    expect(putusLama.res.status).toBe(404);
  });

  it("membatasi laju percobaan kode salah per IP, termasuk untuk kode yang benar (TTS-06)", async () => {
    const { kode } = await terkirim();
    const ip = ipBaru();
    for (let i = 0; i < 10; i += 1) expect((await lihat(randomBytes(16).toString("base64url"), ip)).res.status).toBe(404);
    const ditahan = await lihat(kode, ip);
    expect(ditahan.res.status).toBe(429);
    expect(ditahan.isi.kode).toBe("TERLALU_BANYAK_PERMINTAAN");
    expect((await putuskan(kode, ip, { versi: 1, keputusan: "SETUJU", alasan: null })).res.status).toBe(429);
    // IP lain tidak terpengaruh.
    expect((await lihat(kode, ipBaru())).res.status).toBe(200);
  });

  it("menyediakan PDF berkop versi yang dilihat pelanggan", async () => {
    const { kode } = await terkirim();
    const res = await getPdfPublik(mintaPublik(`/tautan/${kode}/penawaran/pdf`, ipBaru()), konteksKode(kode));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  });
});

describe("keputusan pelanggan", () => {
  it("setuju mencatat versi, waktu, IP, dan perangkat; keputusan kedua ditolak (TTS-04)", async () => {
    const { penawaran, kode } = await terkirim();
    const ip = ipBaru();
    const mulai = await urutanAuditTerakhir(dbMigrasi);
    const { res, isi } = await putuskan(kode, ip, { versi: 1, keputusan: "SETUJU", alasan: null });
    expect(res.status, JSON.stringify(isi)).toBe(200);
    const p = skemaKeputusan.parse(isi).penawaran;
    expect(p.status).toBe("DISETUJUI");
    expect(p.keputusan?.jenis).toBe("SETUJU");
    expect(p.bolehDiputuskan).toBe(false);

    const keputusan = await dbMigrasi.selectFrom("keputusan_penawaran").selectAll().execute();
    expect(keputusan).toHaveLength(1);
    expect(keputusan[0]).toMatchObject({ versi_penawaran_id: penawaran.id, keputusan: "SETUJU", alamat_ip: ip, perangkat: PERANGKAT, alasan: null });
    const audit = await bacaAuditSetelah(dbMigrasi, mulai);
    expect(audit.map((a) => a.tindakan)).toContain("PENAWARAN_DISETUJUI_PELANGGAN");
    const kejadian = await dbMigrasi.selectFrom("kejadian").select(["jenis", "peran_tujuan", "objek_id"]).where("jenis", "=", "PENAWARAN_DIPUTUSKAN_PELANGGAN").execute();
    expect(kejadian).toEqual([{ jenis: "PENAWARAN_DIPUTUSKAN_PELANGGAN", peran_tujuan: "ADMIN", objek_id: penawaran.id }]);

    const staf = skemaRespons.parse(await (await getDetail(minta("ADMIN", `/penawaran/${penawaran.id}`), konteks(penawaran.id))).json()).penawaran;
    expect(staf.status).toBe("DISETUJUI");
    // TASK-035: invoice DP termin pertama dibuat di transaksi yang sama; rekening resmi belum diatur, jadi tetap draf.
    const invoice = await dbMigrasi.selectFrom("invoice").select(["jenis", "status", "nomor", "termin_urutan"]).execute();
    expect(invoice).toEqual([{ jenis: "DP", status: "DRAF", nomor: null, termin_urutan: 1 }]);

    const lagi = await putuskan(kode, ip, { versi: 1, keputusan: "TOLAK", alasan: "Berubah pikiran." });
    expect(lagi.res.status).toBe(409);
    expect(lagi.isi.kode).toBe("PENAWARAN_SUDAH_DIPUTUSKAN");
    await expect(sql`UPDATE keputusan_penawaran SET keputusan = 'TOLAK'`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh diubah/);
  });

  it("menolak wajib dengan alasan", async () => {
    const { kode } = await terkirim();
    const ip = ipBaru();
    const tanpa = await putuskan(kode, ip, { versi: 1, keputusan: "TOLAK", alasan: null });
    expect(tanpa.res.status).toBe(400);
    const { res, isi } = await putuskan(kode, ip, { versi: 1, keputusan: "TOLAK", alasan: "  Anggaran belum cukup.  " });
    expect(res.status).toBe(200);
    const p = skemaKeputusan.parse(isi).penawaran;
    expect(p.status).toBe("DITOLAK");
    expect(p.keputusan?.alasan).toBe("Anggaran belum cukup.");
  });

  it("persetujuan versi lama ditolak bila ada versi lebih baru, termasuk draf yang sedang disusun", async () => {
    const { penawaran, kode } = await terkirim();
    const ip = ipBaru();
    const v2 = await versiBaru(penawaran.id);
    const saatDraf = skemaPelanggan.parse((await lihat(kode, ip)).isi).penawaran;
    expect(saatDraf).toMatchObject({ versi: 1, status: "SEDANG_DIPERBARUI", bolehDiputuskan: false });
    const lama = await putuskan(kode, ip, { versi: 1, keputusan: "SETUJU", alasan: null });
    expect(lama.res.status).toBe(409);
    expect(lama.isi.kode).toBe("PENAWARAN_BERUBAH");

    // Versi 2 dikirim memakai tautan yang sama; pelanggan sekarang melihat versi 2.
    const k2 = skemaRespons.parse((await kirim(v2.id)).isi).penawaran;
    expect(k2.tautan?.url).toBe(penawaran.tautan?.url);
    expect(skemaPelanggan.parse((await lihat(kode, ip)).isi).penawaran).toMatchObject({ versi: 2, status: "MENUNGGU_KEPUTUSAN" });
    expect((await putuskan(kode, ip, { versi: 1, keputusan: "SETUJU", alasan: null })).isi.kode).toBe("PENAWARAN_BERUBAH");
    const baru = await putuskan(kode, ip, { versi: 2, keputusan: "SETUJU", alasan: null });
    expect(baru.res.status).toBe(200);
    const keputusan = await dbMigrasi.selectFrom("keputusan_penawaran").select("versi_penawaran_id").execute();
    expect(keputusan).toEqual([{ versi_penawaran_id: v2.id }]);
  });

  it("penawaran yang lewat masa berlaku tidak bisa diputuskan", async () => {
    const { kode } = await terkirim();
    const klien = { ip: ipBaru(), perangkat: null, sekarang: new Date("2027-02-01T03:00:00Z") };
    await expect(putuskanPenawaranPelanggan(db, kode, { versi: 1, keputusan: "SETUJU", alasan: null }, klien)).rejects.toMatchObject({
      kode: "PENAWARAN_KEDALUWARSA",
    });
  });
});

describe("tautan baru oleh staf", () => {
  it("hanya peran PNW KELOLA dan hanya untuk penawaran yang sudah dikirim", async () => {
    const { penawaran } = await penawaranBaru();
    const isi = { kunciIdempotensi: randomUUID(), alasan: "Tautan bocor ke grup lain." };
    const draf = await postTautanBaru(minta("ADMIN", `/penawaran/${penawaran.id}/tautan-baru`, "POST", isi), konteks(penawaran.id));
    expect(draf.status).toBe(400);
    await kirim(penawaran.id);
    const produksi = await postTautanBaru(minta("PRODUKSI", `/penawaran/${penawaran.id}/tautan-baru`, "POST", isi), konteks(penawaran.id));
    expect(produksi.status).toBe(403);
    const mulai = await urutanAuditTerakhir(dbMigrasi);
    const ok = await postTautanBaru(minta("OWNER", `/penawaran/${penawaran.id}/tautan-baru`, "POST", isi), konteks(penawaran.id));
    expect(ok.status).toBe(200);
    const audit = await bacaAuditSetelah(dbMigrasi, mulai);
    expect(audit.find((a) => a.tindakan === "TAUTAN_PENAWARAN_DIBUAT_ULANG")?.alasan).toBe(isi.alasan);
    const tautan = await dbMigrasi.selectFrom("tautan_pelanggan").select(["dicabut_pada", "alasan_cabut"]).orderBy("dibuat_pada").execute();
    expect(tautan).toHaveLength(2);
    expect(tautan[0].alasan_cabut).toBe(isi.alasan);
    expect(tautan[1].dicabut_pada).toBeNull();
    // Respons idempotensi tidak menyimpan kode tautan.
    const { rows } = await sql<{ respons: unknown }>`SELECT respons FROM kunci_idempotensi WHERE endpoint LIKE 'tautanBaruPenawaran%'`.execute(dbMigrasi);
    expect(JSON.stringify(rows)).not.toContain("/p/");
  });

  it("tanpa kunci server tautan hanya tampil sekali saat dibuat", async () => {
    vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", "");
    try {
      const { penawaran, kode } = await terkirim();
      const detail = skemaRespons.parse(await (await getDetail(minta("ADMIN", `/penawaran/${penawaran.id}`), konteks(penawaran.id))).json());
      expect(detail.penawaran.tautan).toBeNull();
      expect((await lihat(kode, ipBaru())).res.status).toBe(200);
      const { rows } = await sql<{ kode_terenkripsi: Buffer | null }>`SELECT kode_terenkripsi FROM tautan_pelanggan`.execute(dbMigrasi);
      expect(rows[0].kode_terenkripsi).toBeNull();
    } finally {
      vi.stubEnv("KUNCI_TAUTAN_PELANGGAN", randomBytes(32).toString("base64"));
    }
  });
});
