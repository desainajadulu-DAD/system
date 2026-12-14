import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postInquiry } from "@/app/api/v1/inquiry/route";
import { GET as getInquiry } from "@/app/api/v1/inquiry/[id]/route";
import { POST as postBuat } from "@/app/api/v1/penawaran/route";
import { GET as getDetail, PUT as putUbah } from "@/app/api/v1/penawaran/[id]/route";
import { POST as postKirim } from "@/app/api/v1/penawaran/[id]/kirim/route";
import { POST as postVersiBaru } from "@/app/api/v1/penawaran/[id]/versi-baru/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointBuatInquiry, endpointBuatPenawaran } from "@/kontrak/penawaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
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
  await sql`TRUNCATE termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry, kunci_idempotensi,
            pengajuan_void_kasir, riwayat_tahap_pesanan, pembayaran, item_pesanan, pesanan,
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
