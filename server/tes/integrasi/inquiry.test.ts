import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postBuat } from "@/app/api/v1/inquiry/route";
import { GET as getDetail, PUT as putUbah } from "@/app/api/v1/inquiry/[id]/route";
import { POST as postTugaskan } from "@/app/api/v1/inquiry/[id]/survei/petugas/route";
import { POST as postAnonimkan } from "@/app/api/v1/pelanggan/[id]/anonimkan/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointBuatInquiry, endpointTugaskanSurvei, endpointUbahInquiry } from "@/kontrak/penawaran/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, urutanAuditTerakhir } from "../bantuan";

/**
 * TASK-030: inquiry dan survei lokasi (F-030; PSN-10, PNW-01).
 * Kriteria: inquiry tanpa pelanggan atau produk ditolak; survei hanya untuk Jalur Proyek; nomor INQ berurutan;
 * hak akses PNW (Owner dan Admin mengelola, Manager melihat, peran lain ditolak); survei ditugaskan ke Kepala
 * Produksi; perubahan memakai penguncian optimis; jejak audit tanpa alamat pelanggan.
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
const skemaRespons = endpointBuatInquiry.respons.skema;

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 70;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"]) {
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

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/inquiry${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });

const SURVEI = {
  alamat: "Jl. Uji No. 12, Tebing Tinggi",
  tautanMaps: "https://www.google.com/maps/@3.3285,99.1625,17z",
  jadwal: "2026-12-16T10:00:00+07:00",
  catatan: "Ukur fasad lantai 2.",
};
const ITEM_PROYEK = {
  jalur: "PROYEK",
  kodeProduk: "W05",
  idVarian: "W05-V1",
  deskripsi: "Neon box akrilik 2 sisi",
  ukuran: { lebarCm: 200, tinggiCm: 80 },
  jumlah: 2,
  satuan: "unit",
  catatan: "Lampu LED putih.",
};
const ITEM_CUSTOM = { ...ITEM_PROYEK, kodeProduk: null, idVarian: null, deskripsi: "Huruf timbul stainless", ukuran: null, catatan: null };
const ITEM_CETAK = { ...ITEM_PROYEK, jalur: "CETAK", kodeProduk: "P12", idVarian: "P12-V1", deskripsi: "Spanduk flexi", satuan: "pcs" };

function permintaan(ubah: Record<string, unknown> = {}) {
  return {
    kunciIdempotensi: randomUUID(),
    pelangganId,
    kanal: "WA",
    jalur: ["CETAK", "PROYEK"],
    kebutuhan: "Neon box dan huruf timbul untuk fasad ruko, ditambah spanduk pembukaan.",
    survei: SURVEI,
    tenggat: "2027-01-10",
    item: [ITEM_PROYEK, ITEM_CUSTOM, ITEM_CETAK],
    ...ubah,
  };
}

async function buat(isi: unknown = permintaan(), peran = "ADMIN") {
  const res = await postBuat(minta(peran, "", "POST", isi));
  return { res, isi: (await res.json()) as Record<string, unknown> };
}

async function inquiryBaru(ubah: Record<string, unknown> = {}) {
  const { res, isi } = await buat(permintaan(ubah));
  expect(res.status).toBe(201);
  return skemaRespons.parse(isi).inquiry;
}

function isiUbah(versiData: number, ubah: Record<string, unknown> = {}) {
  const isi: Record<string, unknown> = { versiData, ...permintaan(ubah) };
  delete isi.kunciIdempotensi;
  delete isi.pelangganId;
  return isi;
}

describe("POST /api/v1/inquiry", () => {
  it("mencatat inquiry sesuai kontrak dengan nomor INQ berurutan, item, dan survei terjadwal", async () => {
    const pertama = await inquiryBaru();
    expect(pertama.nomor).toMatch(/^INQ-\d{4}-0001$/);
    expect(pertama.status).toBe("INQUIRY");
    expect(pertama.jalur).toEqual(["CETAK", "PROYEK"]);
    expect(pertama.pelanggan).toEqual({ id: pelangganId, nama: "Sari Uji", namaUsaha: "Kedai Uji" });
    expect(pertama.survei).toMatchObject({ alamat: SURVEI.alamat, status: "TERJADWAL", petugas: null, jadwal: "2026-12-16T10:00:00+07:00" });
    expect(pertama.item.map((i) => [i.kodeProduk, i.idVarian, i.jumlah])).toEqual([
      ["W05", "W05-V1", 2],
      [null, null, 2],
      ["P12", "P12-V1", 2],
    ]);
    expect(pertama.tenggat).toBe("2027-01-10");
    expect(pertama.versi).toBe(1);
    const kedua = await inquiryBaru({ jalur: ["CETAK"], survei: null, item: [ITEM_CETAK] });
    expect(kedua.nomor).toMatch(/^INQ-\d{4}-0002$/);
    expect(kedua.survei).toBeNull();

    const titik = await sql<{ lintang: string; bujur: string }>`SELECT lintang, bujur FROM survei_lokasi`.execute(dbMigrasi);
    expect(titik.rows).toEqual([{ lintang: "3.328500", bujur: "99.162500" }]);
  });

  it("kunci idempotensi yang sama tidak membuat inquiry ganda", async () => {
    const isi = permintaan();
    const a = await buat(isi);
    const b = await buat(isi);
    expect(b.res.status).toBe(201);
    expect(b.isi).toEqual(a.isi);
    const n = await sql<{ n: number }>`SELECT count(*)::int AS n FROM inquiry`.execute(dbMigrasi);
    expect(n.rows[0]?.n).toBe(1);
  });

  it("menolak inquiry tanpa pelanggan, untuk pelanggan yang dianonimkan, atau tanpa item", async () => {
    expect((await buat(permintaan({ pelangganId: randomUUID() }))).res.status).toBe(404);
    expect((await buat(permintaan({ pelangganId: "bukan-uuid" }))).res.status).toBe(404);
    expect((await buat(permintaan({ item: [] }))).res.status).toBe(400);

    const anonim = await postAnonimkan(
      new Request(`http://localhost/api/v1/pelanggan/${pelangganId}/anonimkan`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token.get("OWNER") ?? ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ kunciIdempotensi: randomUUID(), alasan: "Permintaan pelanggan (uji)." }),
      }),
      konteks(pelangganId),
    );
    expect(anonim.status).toBe(200);
    expect((await buat()).res.status).toBe(404);
  });

  it("menolak produk yang tidak ada, tidak aktif, atau jalurnya berbeda", async () => {
    const tidakAda = await buat(permintaan({ item: [{ ...ITEM_PROYEK, kodeProduk: "W99", idVarian: "W99-V1" }] }));
    expect(tidakAda.res.status).toBe(400);
    expect(tidakAda.isi.pesan).toBe("Item ke-1: produk atau varian tidak ada di katalog.");

    const salahProduk = await buat(permintaan({ item: [{ ...ITEM_PROYEK, kodeProduk: "W01" }] }));
    expect(salahProduk.isi.pesan).toBe("Item ke-1: produk atau varian tidak ada di katalog.");

    const draf = await buat(permintaan({ item: [{ ...ITEM_PROYEK, kodeProduk: "W01", idVarian: "W01-V1" }] }));
    expect(draf.isi.pesan).toBe("Item ke-1: produk atau varian sedang tidak aktif.");

    const jalur = await buat(permintaan({ item: [{ ...ITEM_CETAK, jalur: "PROYEK" }] }));
    expect(jalur.isi.pesan).toBe("Item ke-1: jalur item harus sama dengan jalur produknya.");
    const n = await sql<{ n: number }>`SELECT count(*)::int AS n FROM inquiry`.execute(dbMigrasi);
    expect(n.rows[0]?.n).toBe(0);
  });

  it("survei lokasi hanya untuk Jalur Proyek dan tautannya harus Google Maps (PSN-10)", async () => {
    const cetak = await buat(permintaan({ jalur: ["CETAK"], item: [ITEM_CETAK] }));
    expect(cetak.res.status).toBe(400);
    const tautan = await buat(permintaan({ survei: { ...SURVEI, tautanMaps: "https://contoh.test/lokasi" } }));
    expect(tautan.res.status).toBe(400);
    expect(tautan.isi.pesan).toBe("Tautan lokasi survei harus tautan Google Maps.");
  });

  it("Owner dan Admin boleh membuat; Manager, Desainer, Kepala Produksi, dan Produksi ditolak", async () => {
    expect((await buat(permintaan(), "OWNER")).res.status).toBe(201);
    for (const peran of ["MANAGER", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI"]) {
      expect((await buat(permintaan(), peran)).res.status).toBe(403);
    }
  });

  it("mencatat jejak audit tanpa alamat survei dan isi kebutuhan", async () => {
    const urutan = await urutanAuditTerakhir(db);
    const inquiry = await inquiryBaru();
    const [audit] = await bacaAuditSetelah(db, urutan);
    expect(audit).toMatchObject({ tindakan: "INQUIRY_DIBUAT", jenisObjek: "INQUIRY", objekId: inquiry.id });
    const teks = JSON.stringify(audit);
    expect(teks).not.toContain(SURVEI.alamat);
    expect(teks).not.toContain("fasad ruko");
  });
});

describe("GET /api/v1/inquiry/{id}", () => {
  it("Owner, Manager, dan Admin bisa melihat; peran lain ditolak; id tidak dikenal 404", async () => {
    const inquiry = await inquiryBaru();
    for (const peran of ["OWNER", "MANAGER", "ADMIN"]) {
      const res = await getDetail(minta(peran, `/${inquiry.id}`), konteks(inquiry.id));
      expect(res.status).toBe(200);
      expect(skemaRespons.parse(await res.json()).inquiry).toEqual(inquiry);
    }
    for (const peran of ["DESAINER", "PRODUKSI"]) {
      expect((await getDetail(minta(peran, `/${inquiry.id}`), konteks(inquiry.id))).status).toBe(403);
    }
    expect((await getDetail(minta("ADMIN", `/${randomUUID()}`), konteks(randomUUID()))).status).toBe(404);
    expect((await getDetail(minta("ADMIN", "/x"), konteks("x"))).status).toBe(404);
  });
});

describe("PUT /api/v1/inquiry/{id}", () => {
  it("mengganti brief, item, dan survei lalu menaikkan versi", async () => {
    const lama = await inquiryBaru();
    const res = await putUbah(
      minta("ADMIN", `/${lama.id}`, "PUT", isiUbah(1, { tenggat: "2027-01-15", item: [ITEM_PROYEK, { ...ITEM_CETAK, jumlah: 3 }] })),
      konteks(lama.id),
    );
    expect(res.status).toBe(200);
    const baru = endpointUbahInquiry.respons.skema.parse(await res.json()).inquiry;
    expect(baru.versi).toBe(2);
    expect(baru.nomor).toBe(lama.nomor);
    expect(baru.tenggat).toBe("2027-01-15");
    expect(baru.item.map((i) => i.jumlah)).toEqual([2, 3]);

    // Jalur Proyek dihapus: survei ikut dihapus.
    const cetak = await putUbah(
      minta("ADMIN", `/${lama.id}`, "PUT", isiUbah(2, { jalur: ["CETAK"], survei: null, item: [ITEM_CETAK] })),
      konteks(lama.id),
    );
    expect(cetak.status).toBe(200);
    const hasil = skemaRespons.parse(await cetak.json()).inquiry;
    expect(hasil.survei).toBeNull();
    expect(hasil.jalur).toEqual(["CETAK"]);
  });

  it("menolak versi lama (INQUIRY_SUDAH_DIUBAH), inquiry yang sudah ditawarkan (INQUIRY_TERKUNCI), dan Manager", async () => {
    const lama = await inquiryBaru();
    const pertama = await putUbah(minta("ADMIN", `/${lama.id}`, "PUT", isiUbah(1)), konteks(lama.id));
    expect(pertama.status).toBe(200);
    const basi = await putUbah(minta("OWNER", `/${lama.id}`, "PUT", isiUbah(1)), konteks(lama.id));
    expect(basi.status).toBe(409);
    expect(((await basi.json()) as { kode: string }).kode).toBe("INQUIRY_SUDAH_DIUBAH");

    expect((await putUbah(minta("MANAGER", `/${lama.id}`, "PUT", isiUbah(2)), konteks(lama.id))).status).toBe(403);

    await sql`UPDATE inquiry SET status = 'DIBATALKAN' WHERE id = ${lama.id}`.execute(dbMigrasi);
    const terkunci = await putUbah(minta("ADMIN", `/${lama.id}`, "PUT", isiUbah(2)), konteks(lama.id));
    expect(terkunci.status).toBe(409);
    expect(((await terkunci.json()) as { kode: string }).kode).toBe("INQUIRY_TERKUNCI");
  });
});

describe("POST /api/v1/inquiry/{id}/survei/petugas", () => {
  const tugaskan = (id: string, isi: unknown, peran = "ADMIN") => postTugaskan(minta(peran, `/${id}/survei/petugas`, "POST", isi), konteks(id));

  it("menugaskan survei ke Kepala Produksi, menjaga petugas saat jadwal diubah, dan mencatat kejadian", async () => {
    const lama = await inquiryBaru();
    const petugasId = idAkun.get("KEPALA_PRODUKSI") ?? "";
    const res = await tugaskan(lama.id, { versiData: 1, petugasId });
    expect(res.status).toBe(200);
    const hasil = endpointTugaskanSurvei.respons.skema.parse(await res.json()).inquiry;
    expect(hasil.survei).toMatchObject({ status: "DITUGASKAN", petugas: { id: petugasId, nama: "Uji KEPALA_PRODUKSI" } });
    expect(hasil.versi).toBe(2);

    const kejadian = await sql<{ jenis: string; peran_tujuan: string; data: { petugasId: string; nomor: string } }>`
      SELECT jenis, peran_tujuan, data FROM kejadian`.execute(dbMigrasi);
    expect(kejadian.rows).toEqual([
      { jenis: "SURVEI_DITUGASKAN", peran_tujuan: "KEPALA_PRODUKSI", data: expect.objectContaining({ petugasId, nomor: lama.nomor }) as unknown },
    ]);

    const ubah = await putUbah(
      minta("ADMIN", `/${lama.id}`, "PUT", isiUbah(2, { survei: { ...SURVEI, jadwal: "2026-12-17T09:00:00+07:00" } })),
      konteks(lama.id),
    );
    const sesudah = skemaRespons.parse(await ubah.json()).inquiry;
    expect(sesudah.survei).toMatchObject({ jadwal: "2026-12-17T09:00:00+07:00", status: "DITUGASKAN", petugas: { id: petugasId } });
  });

  it("menolak petugas yang bukan Kepala Produksi aktif, inquiry tanpa survei, versi lama, dan Manager", async () => {
    const lama = await inquiryBaru();
    for (const petugasId of [idAkun.get("PRODUKSI"), randomUUID(), "x"]) {
      const res = await tugaskan(lama.id, { versiData: 1, petugasId });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { pesan: string }).pesan).toBe("Petugas survei harus akun aktif berperan Kepala Produksi.");
    }
    const kp = idAkun.get("KEPALA_PRODUKSI") ?? "";
    await sql`UPDATE pengguna SET status = 'NONAKTIF', alasan_status = 'Uji nonaktif.' WHERE id = ${kp}`.execute(dbMigrasi);
    expect((await tugaskan(lama.id, { versiData: 1, petugasId: kp })).status).toBe(400);
    await sql`UPDATE pengguna SET status = 'AKTIF', alasan_status = NULL WHERE id = ${kp}`.execute(dbMigrasi);

    expect((await tugaskan(lama.id, { versiData: 1, petugasId: kp }, "MANAGER")).status).toBe(403);
    expect((await tugaskan(lama.id, { versiData: 9, petugasId: kp })).status).toBe(409);

    const tanpaSurvei = await inquiryBaru({ jalur: ["CETAK"], survei: null, item: [ITEM_CETAK] });
    const res = await tugaskan(tanpaSurvei.id, { versiData: 1, petugasId: kp });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { pesan: string }).pesan).toBe("Inquiry ini tidak punya survei lokasi.");
  });
});

describe("anonimisasi pelanggan (PLG-05)", () => {
  it("menghapus alamat dan titik survei lokasi milik pelanggan", async () => {
    const inquiry = await inquiryBaru();
    const res = await postAnonimkan(
      new Request(`http://localhost/api/v1/pelanggan/${pelangganId}/anonimkan`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token.get("OWNER") ?? ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ kunciIdempotensi: randomUUID(), alasan: "Permintaan pelanggan (uji)." }),
      }),
      konteks(pelangganId),
    );
    expect(res.status).toBe(200);
    const detail = skemaRespons.parse(await (await getDetail(minta("ADMIN", `/${inquiry.id}`), konteks(inquiry.id))).json()).inquiry;
    expect(detail.pelanggan.nama).toBe("Pelanggan dihapus");
    expect(detail.survei).toMatchObject({ alamat: "Alamat dihapus", tautanMaps: null, catatan: null });
  });
});

describe("skema basis data inquiry", () => {
  it("menolak penghapusan inquiry dan survei berpetugas tanpa status DITUGASKAN", async () => {
    const inquiry = await inquiryBaru();
    await expect(sql`DELETE FROM inquiry WHERE id = ${inquiry.id}`.execute(dbMigrasi)).rejects.toMatchObject({ code: "23001" });
    await expect(
      sql`UPDATE survei_lokasi SET petugas_id = ${idAkun.get("KEPALA_PRODUKSI") ?? ""}`.execute(dbMigrasi),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
