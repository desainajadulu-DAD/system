import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import { extractText, getDocumentProxy } from "unpdf";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postInquiry } from "@/app/api/v1/inquiry/route";
import { GET as getInquiry } from "@/app/api/v1/inquiry/[id]/route";
import { GET as getDaftar, POST as postBuat } from "@/app/api/v1/penawaran/route";
import { GET as getDetail, PUT as putUbah } from "@/app/api/v1/penawaran/[id]/route";
import { POST as postKirim } from "@/app/api/v1/penawaran/[id]/kirim/route";
import { GET as getPdf } from "@/app/api/v1/penawaran/[id]/pdf/route";
import { POST as postVersiBaru } from "@/app/api/v1/penawaran/[id]/versi-baru/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointBuatInquiry, endpointBuatPenawaran, endpointDaftarPenawaran } from "@/kontrak/penawaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { isiPengaturanKanal } from "@/db/migrasi/0029_pengaturan_kanal";
import { bacaKonteksPenawaran } from "@/modul/penjualan/penawaran/daftar";
import { prosesPenawaranTerjadwal } from "@/modul/penjualan/penawaran/terjadwal";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-031: penawaran berversi (F-031; PNW-01 sampai PNW-05).
 * Kriteria: penawaran gabungan cetak dan proyek; termin wajib 100% (server dan basis data); versi terkirim
 * terkunci dan perubahan lewat versi baru; diskon di atas batas menahan pengiriman sampai disetujui; hak akses
 * PNW; penguncian optimis; kedaluwarsa dan pengingat tindak lanjut; inquiry menjadi DITAWARKAN.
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

const kodeGalat = (isi: Record<string, unknown>) => isi.kode;

describe("buat penawaran", () => {
  it("menyusun penawaran gabungan cetak dan proyek dengan angka yang dihitung server (PNW-02)", async () => {
    const mulai = await urutanAuditTerakhir(dbMigrasi);
    const { inquiry, penawaran } = await penawaranBaru();
    expect(penawaran.nomor).toMatch(/^PNW-\d{4}-\d{4,}$/);
    // `id` adalah id versi; `penawaranId` id penawaran untuk membuat pesanan dan invoice (T-G2-01).
    const asal = await dbMigrasi.selectFrom("versi_penawaran").select("penawaran_id").where("id", "=", penawaran.id).executeTakeFirstOrThrow();
    expect(penawaran.penawaranId).toBe(asal.penawaran_id);
    expect(penawaran.versi).toBe(1);
    expect(penawaran.status).toBe("DRAF");
    expect(new Set(penawaran.baris.map((b) => b.jalur))).toEqual(new Set(["CETAK", "PROYEK"]));
    expect(penawaran.subtotalRp).toBe(3_000_000 + 200_000 + 250_000);
    expect(penawaran.totalRp).toBe(3_450_000);
    expect(penawaran.termin.map((t) => t.nominalRp)).toEqual([1_725_000, 1_725_000]);
    // Gabungan memakai jatah revisi terkecil dari pengaturan; ketentuan pembatalan bawaan G2.
    expect(penawaran.ketentuan.jatahRevisi).toBe(2);
    expect(penawaran.ketentuan.ketentuanPembatalan).toMatch(/DP tidak dikembalikan/);
    expect(penawaran.bolehDikirim).toBe(true);
    expect(penawaran.tautan).toBeNull();

    const detail = await getInquiry(minta("ADMIN", `/inquiry/${inquiry.id}`), konteks(inquiry.id));
    const isiInquiry = (await detail.json()) as { inquiry: { status: string; penawaranId: string } };
    expect(isiInquiry.inquiry.status).toBe("DITAWARKAN");
    expect(isiInquiry.inquiry.penawaranId).toBe(penawaran.id);

    const audit = await bacaAuditSetelah(dbMigrasi, mulai);
    expect(audit.some((a) => a.tindakan === "PENAWARAN_DIBUAT" && a.objekId === penawaran.id)).toBe(true);
    expect(JSON.stringify(audit)).not.toContain("6281200001234");
  });

  it("menolak termin yang tidak 100% (PNW-05)", async () => {
    const inquiry = await inquiryBaru();
    const termin = [{ nama: "DP", persenBp: 4000, syarat: null, wajibFotoBukti: false }];
    const { res } = await buat(isiPenawaran(inquiry.item, { termin }), inquiry.id);
    expect(res.status).toBe(400);
  });

  it("basis data menolak termin yang jumlahnya tidak 100%", async () => {
    const { penawaran } = await penawaranBaru();
    await expect(
      denganTransaksi(dbMigrasi, (trx) =>
        trx.updateTable("termin_penawaran").set({ persen_bp: 4000 }).where("versi_penawaran_id", "=", penawaran.id).where("urutan", "=", 1).execute(),
      ),
    ).rejects.toThrow();
  });

  it("menolak inquiry yang sudah ditawarkan, item inquiry asing, dan diskon sebesar subtotal", async () => {
    const { inquiry } = await penawaranBaru();
    expect((await buat(isiPenawaran(inquiry.item), inquiry.id)).res.status).toBe(400);

    const lain = await inquiryBaru();
    expect((await buat(isiPenawaran(inquiry.item), lain.id)).res.status).toBe(400);

    const diskon = { jenis: "NOMINAL", nilaiBp: null, nominalRp: 3_450_000, alasan: "Uji batas" };
    const { res, isi } = await buat(isiPenawaran(lain.item, { diskon }), lain.id);
    expect(res.status).toBe(400);
    expect(JSON.stringify(isi)).toContain("Diskon harus lebih kecil dari subtotal");
  });

  it("hak akses: Manager hanya melihat, Desainer dan Produksi ditolak", async () => {
    const { inquiry, penawaran } = await penawaranBaru();
    expect((await getDetail(minta("MANAGER", `/penawaran/${penawaran.id}`), konteks(penawaran.id))).status).toBe(200);
    expect((await getDetail(minta("DESAINER", `/penawaran/${penawaran.id}`), konteks(penawaran.id))).status).toBe(403);
    expect((await buat(isiPenawaran(inquiry.item), inquiry.id, "MANAGER")).res.status).toBe(403);
    expect((await kirim(penawaran.id, "PRODUKSI")).res.status).toBe(403);
    expect((await getDetail(minta("ADMIN", `/penawaran/${randomUUID()}`), konteks(randomUUID()))).status).toBe(404);
  });
});

describe("ubah, kirim, dan versi baru", () => {
  it("menyimpan ulang draf dengan penguncian optimis", async () => {
    const { penawaran } = await penawaranBaru();
    const ubah = (versiData: number) =>
      putUbah(minta("ADMIN", `/penawaran/${penawaran.id}`, "PUT", { versiData, isi: isiPenawaran([], { catatan: "Harga termasuk desain." }) }), konteks(penawaran.id));
    const res = await ubah(penawaran.versiData);
    expect(res.status).toBe(200);
    const baru = skemaRespons.parse(await res.json()).penawaran;
    expect(baru.catatan).toBe("Harga termasuk desain.");
    expect(baru.versiData).toBe(penawaran.versiData + 1);
    const lama = await ubah(penawaran.versiData);
    expect(lama.status).toBe(409);
    expect(kodeGalat((await lama.json()) as Record<string, unknown>)).toBe("PENAWARAN_SUDAH_DIUBAH");
  });

  it("kirim mengunci versi; perubahan lewat versi baru (PNW-04)", async () => {
    const { penawaran } = await penawaranBaru();
    const { res, isi } = await kirim(penawaran.id);
    expect(res.status).toBe(200);
    const terkirim = skemaRespons.parse(isi).penawaran;
    expect(terkirim.status).toBe("TERKIRIM");
    expect(terkirim.tautan?.url).toMatch(/\/p\/[A-Za-z0-9_-]{16,}$/);
    // Kirim ulang mengembalikan tautan yang sama.
    const ulang = skemaRespons.parse((await kirim(penawaran.id)).isi).penawaran;
    expect(ulang.tautan?.url).toBe(terkirim.tautan?.url);

    const ubah = await putUbah(minta("ADMIN", `/penawaran/${penawaran.id}`, "PUT", { versiData: terkirim.versiData, isi: isiPenawaran() }), konteks(penawaran.id));
    expect(ubah.status).toBe(409);
    expect(kodeGalat((await ubah.json()) as Record<string, unknown>)).toBe("PENAWARAN_TERKUNCI");
    await expect(
      denganTransaksi(dbMigrasi, (trx) => trx.updateTable("item_penawaran").set({ deskripsi: "Diubah diam-diam" }).where("versi_penawaran_id", "=", penawaran.id).execute()),
    ).rejects.toThrow();
    await expect(
      denganTransaksi(dbMigrasi, (trx) => trx.updateTable("versi_penawaran").set({ total_rp: 1 }).where("id", "=", penawaran.id).execute()),
    ).rejects.toThrow();

    const resBaru = await postVersiBaru(minta("ADMIN", `/penawaran/${penawaran.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(penawaran.id));
    expect(resBaru.status).toBe(201);
    const v2 = skemaRespons.parse(await resBaru.json()).penawaran;
    expect(v2.versi).toBe(2);
    expect(v2.status).toBe("DRAF");
    expect(v2.nomor).toBe(penawaran.nomor);
    expect(v2.id).not.toBe(penawaran.id);
    expect(v2.totalRp).toBe(penawaran.totalRp);
    expect(v2.baris.map((b) => b.deskripsi)).toEqual(penawaran.baris.map((b) => b.deskripsi));

    // Versi baru hanya dari versi terakhir, dan tidak dari draf.
    const dariLama = await postVersiBaru(minta("ADMIN", `/penawaran/${penawaran.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(penawaran.id));
    expect(dariLama.status).toBe(400);
    const dariDraf = await postVersiBaru(minta("ADMIN", `/penawaran/${v2.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(v2.id));
    expect(dariDraf.status).toBe(400);
  });

  it("menolak kirim bila masa berlaku kosong", async () => {
    const { penawaran } = await penawaranBaru({ berlakuSampai: null });
    expect(penawaran.bolehDikirim).toBe(false);
    expect(penawaran.alasanTidakBisaDikirim).toBe("Isi masa berlaku penawaran dulu.");
    expect((await kirim(penawaran.id)).res.status).toBe(400);
  });
});

describe("daftar penawaran (TASK-042a)", () => {
  const daftar = async (peran: string, kueri = "") => {
    const res = await getDaftar(minta(peran, `/penawaran${kueri}`));
    return { res, isi: (await res.json()) as Record<string, unknown> };
  };
  const parse = (isi: unknown) => endpointDaftarPenawaran.respons.skema.parse(isi);

  it("menampilkan versi terbaru tiap penawaran dengan status efektif, saringan, dan cari", async () => {
    const a = await penawaranBaru();
    await kirim(a.penawaran.id);
    const resBaru = await postVersiBaru(minta("ADMIN", `/penawaran/${a.penawaran.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(a.penawaran.id));
    const v2 = skemaRespons.parse(await resBaru.json()).penawaran;
    const b = await penawaranBaru({
      baris: [(isiPenawaran([]).baris as Isi[])[1]],
    });
    await kirim(b.penawaran.id);

    const semua = parse((await daftar("MANAGER")).isi);
    expect(semua.penawaran.map((p) => p.id).sort()).toEqual([v2.id, b.penawaran.id].sort());
    const barisA = semua.penawaran.find((p) => p.id === v2.id);
    expect(barisA).toMatchObject({ nomor: a.penawaran.nomor, versi: 2, status: "DRAF", jalur: ["CETAK", "PROYEK"], totalRp: v2.totalRp, pesanan: null });
    expect(barisA?.pelanggan).toEqual({ id: pelangganId, nama: "Sari Uji", namaUsaha: "Kedai Uji" });

    expect(parse((await daftar("ADMIN", "?status=TERKIRIM")).isi).penawaran.map((p) => p.id)).toEqual([b.penawaran.id]);
    expect(parse((await daftar("ADMIN", "?jalur=PROYEK")).isi).penawaran.map((p) => p.id)).toEqual([v2.id]);
    expect(parse((await daftar("ADMIN", `?cari=${encodeURIComponent(b.penawaran.nomor)}`)).isi).penawaran.map((p) => p.id)).toEqual([b.penawaran.id]);
    expect(parse((await daftar("ADMIN", "?cari=kedai%20uji")).isi).penawaran).toHaveLength(2);
    expect(parse((await daftar("ADMIN", "?cari=100%25")).isi).penawaran).toHaveLength(0);

    const konteksV2 = await bacaKonteksPenawaran(db, v2.id);
    expect(konteksV2.versi.map((v) => [v.versi, v.status])).toEqual([
      [2, "DRAF"],
      [1, "TERKIRIM"],
    ]);
    expect(konteksV2.pesanan).toBeNull();
    expect((await bacaKonteksPenawaran(db, a.penawaran.id)).penawaranId).toBe(konteksV2.penawaranId);
    await expect(bacaKonteksPenawaran(db, randomUUID())).rejects.toThrow("Penawaran tidak ditemukan.");

    // Kedaluwarsa dibaca dari masa berlaku walau pekerjaan terjadwal belum berjalan.
    const lewat = await getDaftar(minta("ADMIN", "/penawaran?status=KEDALUWARSA"));
    expect(parse(await lewat.json()).penawaran).toHaveLength(0);
  });

  it("halaman memakai kursor dan menolak kursor rusak", async () => {
    for (let n = 0; n < 31; n += 1) await penawaranBaru();
    const pertama = parse((await daftar("ADMIN")).isi);
    expect(pertama.penawaran).toHaveLength(30);
    expect(pertama.kursorBerikutnya).not.toBeNull();
    const kedua = parse((await daftar("ADMIN", `?kursor=${pertama.kursorBerikutnya ?? ""}`)).isi);
    expect(kedua.penawaran).toHaveLength(1);
    expect(kedua.kursorBerikutnya).toBeNull();
    expect(pertama.penawaran.map((p) => p.id)).not.toContain(kedua.penawaran[0].id);
    const rusak = await daftar("ADMIN", "?kursor=bukan-kursor");
    expect(rusak.res.status).toBe(400);
    expect(kodeGalat(rusak.isi)).toBe("VALIDASI_GAGAL");
    expect((await daftar("ADMIN", "?status=ASAL")).res.status).toBe(400);
  });

  it("hak akses: Owner, Manager, dan Admin melihat; Desainer dan Produksi ditolak", async () => {
    for (const peran of ["OWNER", "MANAGER", "ADMIN"]) expect((await daftar(peran)).res.status).toBe(200);
    for (const peran of ["DESAINER", "PRODUKSI"]) expect((await daftar(peran)).res.status).toBe(403);
  });
});

describe("diskon dan persetujuan (PNW-03)", () => {
  const DISKON_BESAR = { jenis: "NOMINAL", nilaiBp: null, nominalRp: 50_000, alasan: "Pelanggan langganan" };

  it("diskon Admin di atas batas menahan kirim sampai disetujui", async () => {
    const { penawaran } = await penawaranBaru({ diskon: DISKON_BESAR });
    expect(penawaran.status).toBe("MENUNGGU_PERSETUJUAN_INTERNAL");
    expect(penawaran.totalRp).toBe(3_400_000);
    expect(penawaran.persetujuan).toHaveLength(1);
    expect(penawaran.bolehDikirim).toBe(false);
    const { res, isi } = await kirim(penawaran.id);
    expect(res.status).toBe(409);
    expect(kodeGalat(isi)).toBe("PERSETUJUAN_BELUM_DISETUJUI");

    // Selama menunggu, diskon tidak boleh diubah.
    const ubah = await putUbah(
      minta("ADMIN", `/penawaran/${penawaran.id}`, "PUT", { versiData: penawaran.versiData, isi: isiPenawaran([], { diskon: null }) }),
      konteks(penawaran.id),
    );
    expect(ubah.status).toBe(400);

    const idPersetujuan = penawaran.persetujuan[0].id;
    for (let i = 0; i < 3; i += 1) {
      const sekarang = skemaRespons.parse(await (await getDetail(minta("ADMIN", `/penawaran/${penawaran.id}`), konteks(penawaran.id))).json()).penawaran;
      const menunggu = sekarang.persetujuan[0].menungguPeran;
      if (menunggu === null) break;
      await putuskanPersetujuan(db, { id: idAkun.get(menunggu) ?? "", peran: menunggu }, idPersetujuan, { keputusan: "SETUJU", alasan: null });
    }
    const hasil = await kirim(penawaran.id);
    expect(hasil.res.status, JSON.stringify(hasil.isi)).toBe(200);
    expect(skemaRespons.parse(hasil.isi).penawaran.status).toBe("TERKIRIM");
  });

  it("diskon oleh Owner atau di bawah batas tidak butuh persetujuan", async () => {
    const owner = await penawaranBaru({ diskon: DISKON_BESAR }, "OWNER");
    expect(owner.penawaran.persetujuan).toHaveLength(0);
    expect(owner.penawaran.status).toBe("DRAF");
    const kecil = await penawaranBaru({ diskon: { ...DISKON_BESAR, nominalRp: 20_000 } });
    expect(kecil.penawaran.persetujuan).toHaveLength(0);
    expect(kecil.penawaran.bolehDikirim).toBe(true);
  });
});

describe("pekerjaan terjadwal", () => {
  it("menandai kedaluwarsa dan membuat pengingat tindak lanjut sekali", async () => {
    const a = await penawaranBaru();
    await kirim(a.penawaran.id);
    const b = await penawaranBaru({ berlakuSampai: "2099-12-31" });
    await kirim(b.penawaran.id);

    const besok = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const hasil = await prosesPenawaranTerjadwal(db, besok);
    expect(hasil.diingatkan).toBeGreaterThanOrEqual(1);
    const ulang = await prosesPenawaranTerjadwal(db, besok);
    expect(ulang.diingatkan).toBe(0);
    const { rows } = await sql<{ jumlah: number }>`SELECT count(*)::int AS jumlah FROM kejadian WHERE jenis = 'PENAWARAN_PERLU_TINDAK_LANJUT'`.execute(dbMigrasi);
    expect(rows[0].jumlah).toBe(2);

    const lewat = await prosesPenawaranTerjadwal(db, new Date("2027-01-05T03:00:00Z"));
    expect(lewat.kedaluwarsa).toBe(1);
    const detail = skemaRespons.parse(await (await getDetail(minta("ADMIN", `/penawaran/${a.penawaran.id}`), konteks(a.penawaran.id))).json()).penawaran;
    expect(detail.status).toBe("KEDALUWARSA");
    const v2 = await postVersiBaru(minta("ADMIN", `/penawaran/${a.penawaran.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(a.penawaran.id));
    expect(v2.status).toBe(201);
  });
});

describe("PDF berkop (TASK-032)", () => {
  async function teksPdf(id: string, peran = "ADMIN"): Promise<{ status: number; jenis: string | null; berkas: string | null; teks: string }> {
    const res = await getPdf(minta(peran, `/penawaran/${id}/pdf`), konteks(id));
    if (res.status !== 200) return { status: res.status, jenis: res.headers.get("Content-Type"), berkas: null, teks: "" };
    const bita = new Uint8Array(await res.arrayBuffer());
    expect(new TextDecoder().decode(bita.slice(0, 5))).toBe("%PDF-");
    const { text } = await extractText(await getDocumentProxy(bita), { mergePages: true });
    return { status: 200, jenis: res.headers.get("Content-Type"), berkas: res.headers.get("Content-Disposition"), teks: text.replace(/\s+/g, " ") };
  }

  it("memuat kop dan semua butir wajib PNW-01, termasuk ketentuan DP tidak dikembalikan", async () => {
    const { penawaran } = await penawaranBaru({
      ketentuan: {
        estimasiPengerjaan: "7 hari kerja",
        jatahRevisi: null,
        pengecualian: "Tidak termasuk listrik ke titik pasang",
        garansi: "Garansi lampu 6 bulan",
        ketentuanPembatalan: null,
      },
      catatan: "Harga termasuk desain.",
    });
    await kirim(penawaran.id);
    const hasil = await teksPdf(penawaran.id);
    expect(hasil.status).toBe(200);
    expect(hasil.jenis).toBe("application/pdf");
    expect(hasil.berkas).toContain(`Penawaran-${penawaran.nomor}-v1.pdf`);
    const t = hasil.teks;
    // Kop dari pengaturan kanal.
    for (const isi of ["Desain Aja Dulu", "Jl. P. Sumatera", "0812-3491-5936", "disainaja_dulu", "Lokasi di Google Maps"]) expect(t).toContain(isi);
    // Butir wajib PNW-01.
    for (const isi of [
      "PENAWARAN HARGA",
      penawaran.nomor,
      "Tanggal",
      "Sari Uji",
      "Kedai Uji",
      "Neon box akrilik 2 sisi",
      "Lampu LED putih",
      "Ukuran 200 x 80 cm",
      "Spanduk flexi",
      "Pemasangan",
      "Estimasi pengerjaan",
      "7 hari kerja",
      "Berlaku sampai",
      "31 Desember 2026",
      "Pengecualian",
      "Tidak termasuk listrik",
      "Jatah revisi gratis",
      "2 kali",
      "Garansi lampu 6 bulan",
      "DP tidak dikembalikan",
      "TERMIN PEMBAYARAN",
      "DP (50%)",
      "Pelunasan (50%)",
      "foto bukti",
      "Harga termasuk desain.",
    ]) expect(t, isi).toContain(isi);
    // Angka uang (angka tabular ditulis per digit; ekstraksi bisa memberi spasi antar karakter).
    const rapat = t.replace(/\s+/g, "");
    for (const angka of ["Rp1.500.000", "Rp3.000.000", "Rp100.000", "Rp250.000", "Rp3.450.000", "Rp1.725.000"]) expect(rapat, angka).toContain(angka);
    expect(t).not.toContain("DRAF");
  });

  it("menandai draf, menampilkan diskon, dan mengikuti hak akses", async () => {
    const { penawaran } = await penawaranBaru({ diskon: { jenis: "PERSEN", nilaiBp: 1000, nominalRp: null, alasan: "Uji" } }, "OWNER");
    const hasil = await teksPdf(penawaran.id, "MANAGER");
    expect(hasil.status).toBe(200);
    expect(hasil.teks).toContain("DRAF");
    expect(hasil.teks).toContain("Diskon 10%");
    expect(hasil.teks.replace(/\s+/g, "")).toContain("-Rp345.000");
    expect((await teksPdf(penawaran.id, "DESAINER")).status).toBe(403);
    expect((await teksPdf(randomUUID())).status).toBe(404);
  });

  it("kanal yang dikosongkan tidak dicetak", async () => {
    // Kanal tanpa nilai: baris pengaturan dibuat ulang tanpa nilai awal (nilai teks tidak bisa dikosongkan lewat riwayat).
    await sql`DELETE FROM pengaturan WHERE kunci IN ('kanal_google_maps', 'kanal_media_sosial')`.execute(dbMigrasi);
    await sql`INSERT INTO pengaturan (kunci, jenis, label, kelompok, keterangan, sumber, urutan)
              SELECT k, 'teks', k, 'Kanal dan kontak', 'Uji', 'Uji', (SELECT max(urutan) FROM pengaturan) + n
              FROM (VALUES ('kanal_google_maps', 1), ('kanal_media_sosial', 2)) AS v(k, n)`.execute(dbMigrasi);
    try {
      const { penawaran } = await penawaranBaru();
      const { teks } = await teksPdf(penawaran.id);
      expect(teks).toContain("0812-3491-5936");
      expect(teks).not.toContain("Lokasi di Google Maps");
      expect(teks).not.toContain("disainaja_dulu");
    } finally {
      await sql`DELETE FROM pengaturan WHERE kunci IN ('kanal_google_maps', 'kanal_media_sosial')`.execute(dbMigrasi);
      await isiPengaturanKanal(dbMigrasi as never);
    }
  });
});
