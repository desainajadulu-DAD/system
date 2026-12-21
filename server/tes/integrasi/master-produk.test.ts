import { GET as getRekap } from "@/app/api/v1/master/rekap/route";
import { rekapMaster } from "@/modul/master/rekap";
import { ajukanHargaProduk } from "@/modul/master/harga";
import { bacaRilis } from "@/modul/master/rilis";
import { dataKendali } from "@/modul/master/kendali";
import { bacaAlur } from "@/modul/master/alur";
import { inventori, hargaSegmen } from "@/modul/master/inventori";
import { tarifUntuk, simulasi } from "@/modul/master/simulasi";
import { kelolaMaster, biayaProduk, referensi, bahanAktif } from "@/modul/master/operasional";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getDaftar } from "@/app/api/v1/master/produk/route";
import { GET as getDetail, PUT as putProduk } from "@/app/api/v1/master/produk/[kode]/route";
import { POST as postKonfirmasi } from "@/app/api/v1/master/produk/[kode]/konfirmasi/route";
import { POST as postStatus } from "@/app/api/v1/master/produk/[kode]/status/route";
import { denganTransaksi } from "@/db/transaksi";
import {
  endpointDaftarProduk,
  skemaDetailProduk,
  type PermintaanUbahProduk,
  type Produk,
} from "@/kontrak/master/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatProdukAwal } from "@/modul/master/data-awal";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  urutanAuditTerakhir,
} from "../bantuan";

/**
 * TASK-020: master produk dan data awal P01–W06 (F-018; MST-02, MST-03, MST-06; keputusan N30).
 * Kriteria: produk tanpa satuan jual atau MOQ tidak bisa diaktifkan; data awal 18 produk sesuai keputusan B1–B8;
 * perubahan memakai kunci idempotensi dan tercatat di jejak audit.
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
  const owner = await buatAkunOwnerAwal(db, {
    nama: "Pemilik",
    nomorHp: "081200000001",
    kataSandi: "sandi-owner-uji-1",
  });
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 40;
  for (const peran of ["MANAGER", "ADMIN", "PERIKLANAN", "DESAINER"]) {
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

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

function minta(peran: string, jalur: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1/master${jalur}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (kode: string) => ({ params: Promise.resolve({ kode }) });

async function detail(kode: string, peran = "OWNER") {
  const res = await getDetail(minta(peran, `/produk/${kode}`), konteks(kode));
  expect(res.status).toBe(200);
  return skemaDetailProduk.parse(await res.json());
}

/** Permintaan ubah yang menyalin isi produk saat ini, untuk diubah sebagian di tiap tes. */
function permintaanDari(p: Produk, ubah: Partial<PermintaanUbahProduk> = {}): PermintaanUbahProduk {
  return {
    kunciIdempotensi: randomUUID(),
    nama: p.nama,
    kategori: p.kategori,
    subkategori: p.subkategori,
    satuanJual: p.satuanJual,
    satuanProduksi: p.satuanProduksi,
    satuanPembelian: p.satuanPembelian,
    estimasi: p.estimasi,
    bolehKasir: p.bolehKasir,
    wajibCatatanKasir: p.wajibCatatanKasir,
    perluDikerjakanKasir: p.perluDikerjakanKasir,
    varian: p.varian.map((v) => ({ ...v })),
    ...ubah,
  };
}

async function galat(res: Response): Promise<{ status: number; kode: string; pesan: string }> {
  const isi = (await res.json()) as { kode: string; pesan: string };
  return { status: res.status, kode: isi.kode, pesan: isi.pesan };
}

describe("data awal 18 produk (MST-06, keputusan A4 dan B1–B8)", () => {
  it("sama persis dengan data contoh layar TASK-023: semua Draf, tanpa harga", async () => {
    const res = await getDaftar(minta("ADMIN", "/produk"), { params: Promise.resolve({}) });
    expect(res.status).toBe(200);
    const isi = endpointDaftarProduk.respons.skema.parse(await res.json());
    expect(isi.produk.map((r) => r.produk)).toEqual(buatProdukAwal());
    expect(new Set(isi.produk.map((r) => r.harga))).toEqual(new Set(["PENAWARAN"]));
    expect(isi.usulanMenunggu).toEqual([]);
  });

  it("konversi kemasan nota: 1 blok = 50 lembar (A4), terikat ke varian P07", async () => {
    const { rows } = await sql<{ asal: string; tujuan: string; pembilang: string; penyebut: string }>`
      SELECT sa.kode AS asal, st.kode AS tujuan, k.pembilang, k.penyebut
      FROM konversi_satuan k JOIN varian_produk v ON v.id = k.varian_produk_id
      JOIN satuan sa ON sa.id = k.satuan_asal_id JOIN satuan st ON st.id = k.satuan_tujuan_id
      WHERE v.kode = 'P07-V1'`.execute(db);
    expect(rows).toEqual([{ asal: "BLOK", tujuan: "LBR", pembilang: "50", penyebut: "1" }]);
  });

  it("produk tidak dikenal dijawab 404", async () => {
    const res = await getDetail(minta("OWNER", "/produk/P99"), konteks("P99"));
    expect(await galat(res)).toMatchObject({ status: 404, kode: "TIDAK_DITEMUKAN" });
  });
});

describe("ubah produk (N30)", () => {
  it("Manager mengubah produk Draf; varian baru mendapat kode berikutnya; tercatat di jejak audit", async () => {
    const awal = (await detail("P01")).produk;
    const penanda = await urutanAuditTerakhir(db);
    const isi = permintaanDari(awal, {
      subkategori: "Kertas",
      varian: [
        { ...awal.varian[0], kelipatan: 50, spesifikasi: "Kraft 20 × 30 cm" },
        { id: null, nama: "Ukuran besar", spesifikasi: "Kraft 30 × 40 cm", moq: 100, kelipatan: 50, aktif: true },
      ],
    });
    const res = await putProduk(minta("MANAGER", "/produk/P01", "PUT", isi), konteks("P01"));
    expect(res.status).toBe(200);
    const sesudah = skemaDetailProduk.parse(await res.json()).produk;
    expect(sesudah.subkategori).toBe("Kertas");
    expect(sesudah.varian.map((v) => [v.id, v.kelipatan])).toEqual([
      ["P01-V1", 50],
      ["P01-V2", 50],
    ]);
    expect((await detail("P01")).produk).toEqual(sesudah);

    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => a.tindakan)).toEqual(["PRODUK_DIUBAH"]);
    expect(audit[0].dataSesudah).toMatchObject({ kode: "P01", subkategori: "Kertas" });

    // Kirim ulang dengan kunci yang sama: respons sama, tidak ada varian atau catatan audit ganda.
    const ulang = await putProduk(minta("MANAGER", "/produk/P01", "PUT", isi), konteks("P01"));
    expect(skemaDetailProduk.parse(await ulang.json()).produk).toEqual(sesudah);
    expect((await detail("P01")).produk.varian).toHaveLength(2);
    expect(await bacaAuditSetelah(db, penanda)).toHaveLength(1);

    // Kunci yang sama dengan isi berbeda ditolak.
    const beda = await putProduk(
      minta("MANAGER", "/produk/P01", "PUT", { ...isi, nama: "Paperbag lain" }),
      konteks("P01"),
    );
    expect(await galat(beda)).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
  });

  it("varian tidak bisa dihapus, hanya dinonaktifkan", async () => {
    const awal = (await detail("P04")).produk;
    const res = await putProduk(
      minta("MANAGER", "/produk/P04", "PUT", permintaanDari(awal, { varian: [awal.varian[0]] })),
      konteks("P04"),
    );
    const isi = await galat(res);
    expect(isi).toMatchObject({ status: 400, kode: "VALIDASI_GAGAL" });
    expect(isi.pesan).toMatch(/tidak bisa dihapus/);
  });

  it("Admin dan Periklanan hanya melihat; Desainer tidak membuka katalog", async () => {
    const awal = (await detail("P02", "PERIKLANAN")).produk;
    const res = await putProduk(minta("ADMIN", "/produk/P02", "PUT", permintaanDari(awal)), konteks("P02"));
    expect(await galat(res)).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });
    const lihat = await getDetail(minta("DESAINER", "/produk/P02"), konteks("P02"));
    expect(lihat.status).toBe(403);
  });

  it("isi yang tidak sesuai kontrak ditolak dengan pesan bahasa Indonesia", async () => {
    const res = await putProduk(minta("OWNER", "/produk/P02", "PUT", { nama: "" }), konteks("P02"));
    const isi = await galat(res);
    expect(skemaGalatUntuk(["VALIDASI_GAGAL"]).safeParse({ kode: isi.kode, pesan: isi.pesan }).success).toBe(true);
    expect(isi.status).toBe(400);
  });
});

describe("checklist dan status (MST-03)", () => {
  it("konfirmasi butir hanya Owner; mengganti satuan mencabut konfirmasi konversi", async () => {
    const manager = await postKonfirmasi(
      minta("MANAGER", "/produk/P11/konfirmasi", "POST", {
        kunciIdempotensi: randomUUID(),
        butir: "KONVERSI",
        terpenuhi: true,
      }),
      konteks("P11"),
    );
    expect(await galat(manager)).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });

    const res = await postKonfirmasi(
      minta("OWNER", "/produk/P11/konfirmasi", "POST", {
        kunciIdempotensi: randomUUID(),
        butir: "KONVERSI",
        terpenuhi: true,
      }),
      konteks("P11"),
    );
    expect(res.status).toBe(200);
    const sesudah = skemaDetailProduk.parse(await res.json()).produk;
    expect(sesudah.konfirmasi.map((k) => [k.butir, k.oleh.nama, k.oleh.peran])).toEqual([
      ["KONVERSI", "Pemilik", "OWNER"],
    ]);

    const ganti = await putProduk(
      minta("MANAGER", "/produk/P11", "PUT", permintaanDari(sesudah, { satuanJual: "SET" })),
      konteks("P11"),
    );
    expect(skemaDetailProduk.parse(await ganti.json()).produk.konfirmasi).toEqual([]);
  });

  it("produk tanpa satuan jual atau MOQ tidak bisa diaktifkan", async () => {
    const tanpaSatuan = await postStatus(
      minta("OWNER", "/produk/W05/status", "POST", {
        kunciIdempotensi: randomUUID(),
        status: "AKTIF",
        alasan: "Uji aktivasi",
      }),
      konteks("W05"),
    );
    const g1 = await galat(tanpaSatuan);
    expect(g1).toMatchObject({ status: 409, kode: "PRODUK_BELUM_LENGKAP" });
    expect(g1.pesan).toMatch(/Satuan jual/);

    const tanpaMoq = await postStatus(
      minta("OWNER", "/produk/P03/status", "POST", {
        kunciIdempotensi: randomUUID(),
        status: "AKTIF",
        alasan: "Uji aktivasi",
      }),
      konteks("P03"),
    );
    const g2 = await galat(tanpaMoq);
    expect(g2).toMatchObject({ status: 409, kode: "PRODUK_BELUM_LENGKAP" });
    expect(g2.pesan).toMatch(/MOQ/);
    expect((await detail("P03")).produk.status).toBe("DRAF");
  });

  it("status hanya diubah Owner; alasannya tercatat di jejak audit", async () => {
    const manager = await postStatus(
      minta("MANAGER", "/produk/P06/status", "POST", {
        kunciIdempotensi: randomUUID(),
        status: "PERLU_VERIFIKASI",
        alasan: "Siap dicek",
      }),
      konteks("P06"),
    );
    expect(await galat(manager)).toMatchObject({ status: 403, kode: "AKSES_DITOLAK" });

    const penanda = await urutanAuditTerakhir(db);
    const res = await postStatus(
      minta("OWNER", "/produk/P06/status", "POST", {
        kunciIdempotensi: randomUUID(),
        status: "PERLU_VERIFIKASI",
        alasan: "Siap dicek",
      }),
      konteks("P06"),
    );
    expect(res.status).toBe(200);
    expect(skemaDetailProduk.parse(await res.json()).produk.status).toBe("PERLU_VERIFIKASI");
    const audit = await bacaAuditSetelah(db, penanda);
    expect(audit.map((a) => [a.tindakan, a.alasan])).toEqual([["PRODUK_STATUS_DIUBAH", "Siap dicek"]]);
  });
});

describe("batasan basis data", () => {
  it("produk aktif wajib bersatuan jual; kode produk tidak bisa diubah", async () => {
    await expect(sql`UPDATE produk SET status = 'AKTIF' WHERE kode = 'W04'`.execute(db)).rejects.toMatchObject({
      constraint: "produk_aktif_bersatuan_jual",
    });
    await expect(sql`UPDATE produk SET kode = 'P98' WHERE kode = 'P12'`.execute(db)).rejects.toMatchObject({
      code: "23001",
    });
  });

  it("produk yang dirujuk varian tidak bisa dihapus", async () => {
    // PostgreSQL versi CI menjawab 23001 (restrict_violation), versi lokal lama 23503; keduanya berarti ditolak.
    const galatHapus = await sql`DELETE FROM produk WHERE kode = 'P12'`.execute(db).then(
      () => null,
      (g: unknown) => (g as { code?: string }).code ?? null,
    );
    expect(["23001", "23503"]).toContain(galatHapus);
  });
});

it("memisahkan divisi, menjaga biaya Owner dan menduplikasi ke draf sekali saja", async () => {
  const user = await db
    .selectFrom("pengguna")
    .select(["nama", "id"])
    .where("nama", "=", "Pemilik")
    .executeTakeFirstOrThrow();
  const owner = { ...user, peran: "OWNER" as const };
  const simpan = (data: unknown, kunciIdempotensi = randomUUID()) =>
    kelolaMaster(db, owner, { data, kunciIdempotensi });
  const bahan = { aksi: "BAHAN", kode: "TES-KERTAS", nama: "Uji kertas", satuan: "LBR" };
  await simpan(bahan);
  expect(await bahanAktif(db)).toContainEqual({ kode: bahan.kode, nama: bahan.nama, satuan: bahan.satuan });
  await expect(simpan(bahan)).rejects.toMatchObject({ kode: "VALIDASI_GAGAL" });
  const ref = {
    aksi: "REFERENSI",
    nama: "Kemasan khusus",
    jenis: "KATEGORI",
    jalur: "CETAK",
    induk: null,
    aktif: true,
  };
  await simpan(ref);
  expect(await referensi(db)).toContainEqual({
    nama: ref.nama,
    jenis: ref.jenis,
    jalur: ref.jalur,
    induk: "",
    aktif: true,
  });
  const biaya = {
    varian: "P01-V1",
    hasilBaik: 2,
    marginBp: 2500,
    baris: [{ jenis: "Bahan", nama: "Kertas", satuan: "lembar", jumlahMili: 1500, tarifRp: 1000 }],
  };
  const data = { aksi: "BOM", kode: "P01", biaya };
  await expect(
    kelolaMaster(db, { ...user, peran: "MANAGER" }, { data, kunciIdempotensi: randomUUID() }),
  ).rejects.toMatchObject({ kode: "AKSES_DITOLAK" });
  await simpan(data);
  await simpan({ aksi: "SETUJUI", kode: "P01", versi: 1 });
  const p = { nama: "Salinan", kategori: ref.nama, subkategori: null, sumber: "P01", jalur: "CETAK" };
  const k = randomUUID();
  const operasi = { aksi: "PRODUK", produk: [p] };
  await expect(simpan({ ...operasi, produk: [p, { ...p, jalur: "PROYEK" }] })).rejects.toMatchObject({
    kode: "VALIDASI_GAGAL",
  });
  expect(await simpan(operasi, k)).toEqual({ kodeBaru: ["P13"] });
  expect(await simpan(operasi, k)).toEqual({ kodeBaru: ["P13"] });
  expect((await detail("P13")).produk.status).toBe("DRAF");
  expect(await biayaProduk(db, "P13")).toMatchObject([
    { hppRp: 750, saranRp: 1000, disetujui: false, isi: { varian: "P13-V1" } },
  ]);
  await expect(simpan({ ...ref, aktif: false })).rejects.toMatchObject({ kode: "VALIDASI_GAGAL" });
});

it("mengunci stok bersamaan, membalik harga beli dan memilih tingkat segmen tanpa membocorkan harga", async () => {
  const user = await db
    .selectFrom("pengguna")
    .select(["id", "nama"])
    .where("nama", "=", "Pemilik")
    .executeTakeFirstOrThrow();
  const simpan = (data: unknown, peran: "OWNER" | "MANAGER" = "OWNER", kunciIdempotensi = randomUUID()) =>
    kelolaMaster(db, { ...user, peran }, { data, kunciIdempotensi });
  const kode = "UJI-STOK";
  await simpan({ aksi: "BAHAN", kode, nama: "Bahan uji", satuan: "LBR" });
  await simpan({ aksi: "PEMASOK", nama: "Pemasok uji", nomor: "081234567890" });
  const pemasok = (await inventori(db)).pemasok[0].id;
  const alur = (isi: unknown) => simpan({ aksi: "ALUR", isi });
  await alur({ jenis: "BATAS", kode, minimum: 5000, target: 12000 });
  await alur({ jenis: "PO", pemasok, kode, jumlah: 7000, harga: 400 });
  const data = await bacaAlur(db, true);
  expect(data.stok.find(b=>b.kode===kode)).toMatchObject({ rendah: true, beli: 5000 });
  const terima = { jenis: "TERIMA", id: data.po[0].id, jumlah: 4000 };
  const coba = await Promise.allSettled([alur(terima), alur(terima)]);
  expect(coba.filter(x=>x.status==="fulfilled")).toHaveLength(1);
  expect((await bacaAlur(db,false)).po[0].sisa).toBe(3000);
  await simpan({ aksi:"BALIK", id:(await inventori(db)).riwayat[0].id, referensi:"Salah terima" });
  expect((await bacaAlur(db,false)).po[0].sisa).toBe(7000);
  const masuk = { aksi: "MUTASI", kode, pemasok, jumlah: 12500, harga: 400, referensi: "INV-01" };
  const key = randomUUID();
  await simpan(masuk, "MANAGER", key);
  await simpan(masuk, "MANAGER", key);
  await simpan({ ...masuk, harga: 500, referensi: "INV-02" });
  const d = await inventori(db);
  expect(d.saldo.find((b) => b.kode === kode)).toMatchObject({ stok: 25000, harga: 500 });
  const balik = { aksi: "BALIK", id: d.riwayat[0].id, referensi: "Koreksi nota" };
  await expect(simpan(balik, "MANAGER")).rejects.toMatchObject({ kode: "AKSES_DITOLAK" });
  await simpan(balik);
  await expect(simpan(balik)).rejects.toMatchObject({ kode: "VALIDASI_GAGAL" });
  const keluar = { ...masuk, jumlah: -10000, pemasok: null, harga: null, referensi: "SPK-01" };
  const hasil = await Promise.allSettled([simpan(keluar), simpan(keluar)]);
  expect(hasil.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect((await inventori(db)).saldo.find((b) => b.kode === kode)).toMatchObject({ stok: 2500, harga: 400 });
  const t = { aksi: "TARIF", varian: "P01-V1", segmen: "Grosir", minimum: 100, harga: 1200 };
  await expect(simpan(t, "MANAGER")).rejects.toMatchObject({ kode: "AKSES_DITOLAK" });
  await simpan(t);
  await simpan({ ...t, minimum: 200, harga: 900 });
  const tarif = await hargaSegmen(db, "P01");
  expect(tarifUntuk(tarif, t.varian, "Grosir", 199)).toBe(1200);
  expect(tarifUntuk(tarif, t.varian, "Grosir", 200)).toBe(900);
  expect(tarifUntuk(tarif, t.varian, "Retail", 200)).toBeNull();
  await simpan({ ...t, minimum: 200, harga: null });
  expect(tarifUntuk(await hargaSegmen(db), t.varian, "Grosir", 200)).toBe(1200);
  expect(
    simulasi(
      [
        { jumlah: 100, harga: 1200, hpp: 750 },
        { jumlah: 2, harga: 2500, hpp: 1000 },
      ],
      3000,
    ),
  ).toEqual({ omzet: 125000, biaya: 80000, laba: 45000, margin: 36 });
  expect(simulasi([{ jumlah: 1, harga: 1200, hpp: null }], 0)).toBeNull();
});

it("menjaga saldo opname dan kewajiban pemasok saat koreksi bersamaan", async () => {
 const user=await db.selectFrom("pengguna").select(["id","nama"]).where("nama","=","Pemilik").executeTakeFirstOrThrow()
 const simpan=(data:unknown,peran:"OWNER"|"MANAGER"="OWNER")=>kelolaMaster(db,{...user,peran},{data,kunciIdempotensi:randomUUID()})
 const catat=(isi:unknown)=>simpan({aksi:"KENDALI",isi})
 const kode="OP-UJI"
 await simpan({aksi:"BAHAN",kode,nama:"Opname uji",satuan:"LBR"})
 await simpan({aksi:"PEMASOK",nama:"Pemasok uji opname",nomor:null})
 const pemasok=(await inventori(db)).pemasok[0].id
 const cek={jenis:"OPNAME",kode,awal:0,fisik:3000,referensi:"Hitung rak A"}
 await expect(simpan({aksi:"KENDALI",isi:cek},"MANAGER")).rejects.toMatchObject({kode:"AKSES_DITOLAK"})
 await catat(cek)
 await expect(catat(cek)).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
 await simpan({aksi:"ALUR",isi:{jenis:"PO",kode,pemasok,jumlah:5000,harga:2000}})
 const po=(await bacaAlur(db,true)).po[0].id
 await simpan({aksi:"ALUR",isi:{jenis:"TERIMA",id:po,jumlah:1500}})
 await catat({jenis:"TEMPO",po,tempo:"2020-01-01",referensi:"Nota"})
 const bayar={jenis:"BAYAR",po,nominal:2500,referensi:"Transfer"}
 const hasil=await Promise.allSettled([catat(bayar),catat(bayar)])
 expect(hasil.filter(r=>r.status==="fulfilled")).toHaveLength(1)
 const data=await dataKendali(db)
 expect(data.utang[0]).toMatchObject({sisa:500,terlambat:true})
 expect(data.stok.find(x=>x.kode===kode)?.stok).toBe(4500)
 const balik={aksi:"BALIK",id:(await inventori(db)).riwayat[0].id,referensi:"Koreksi nota"}
 await expect(simpan(balik)).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
 const koreksi={jenis:"KOREKSI",po,id:data.riwayat[0].id,referensi:"Transfer batal"}
 await catat(koreksi)
 await expect(catat(koreksi)).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
 await simpan(balik)
 expect((await dataKendali(db)).utang).toHaveLength(0)
 expect((await inventori(db)).saldo.find(x=>x.kode===kode)?.stok).toBe(3000)
})

it("memindahkan lokasi tanpa mengubah stok dan membalik beban sekali", async()=>{
const user=await db.selectFrom("pengguna").select(["id","nama"]).where("nama","=","Pemilik").executeTakeFirstOrThrow()
const simpan=(data:unknown,peran:"OWNER"|"MANAGER"="OWNER")=>kelolaMaster(db,{...user,peran},{data,kunciIdempotensi:randomUUID()})
const kode="UJI-LOK"
await simpan({aksi:"BAHAN",kode,nama:"Media",satuan:"LBR"})
const ref={aksi:"REFERENSI",jenis:"GUDANG",nama:"Utama",jalur:"BERSAMA",induk:null,aktif:true}
await simpan(ref)
await simpan({...ref,jenis:"RAK",nama:"R1"})
const {referensi,hari}=await bacaRilis(db)
const isi={jenis:"LOKASI",kode,awal:null,gudang:referensi.find(r=>r.jenis==="GUDANG")?.id,rak:referensi.find(r=>r.jenis==="RAK")?.id,catatan:"Penempatan"}
const data={aksi:"RILIS",isi}
await expect(simpan(data,"MANAGER")).rejects.toMatchObject({kode:"AKSES_DITOLAK"})
await simpan(data)
await expect(simpan(data)).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
await expect(simpan({...ref,aktif:false})).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
await simpan({aksi:"RILIS",isi:{jenis:"BEBAN",nominal:1000,catatan:"Transportasi",tanggal:hari}})
const r=await bacaRilis(db)
expect(r.bahan.find(b=>b.kode===kode)).toMatchObject({stok:0,lokasi:{rak:"R1"}})
expect(r.arus.map(a=>a.nilai)).toContain(-1000)
const koreksi={aksi:"RILIS",isi:{jenis:"BALIK_BEBAN",id:r.biaya[0].id,catatan:"Salah input"}}
await simpan(koreksi)
await expect(simpan(koreksi)).rejects.toMatchObject({kode:"VALIDASI_GAGAL"})
expect((await bacaRilis(db)).arus.reduce((n,a)=>n+a.nilai,0)).toBe(0)
})

describe("rekap internal harga, HPP dan stok", () => {
  it("menolak akses biaya tanpa sesi atau sebagai Manager dan tidak menyimpan CSV di cache", async () => {
    const ctx = { params: Promise.resolve({}) };
    expect((await getRekap(new Request("http://localhost/api/v1/master/rekap"), ctx)).status).toBe(401);
    expect((await getRekap(minta("MANAGER", "/rekap"), ctx)).status).toBe(403);
    const r = await getRekap(minta("OWNER", "/rekap"), ctx);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("content-disposition")).toContain("dad-harga-hpp-");
    const teks = await r.text();
    expect(teks).toContain("Workshop,W06");
    expect(teks).toContain("Printshop,P01");
    expect(teks).toContain("Belum ada HPP disetujui");
  });

  it("memakai harga efektif per tingkat dan mempertahankan HPP resmi saat ada draf baru", async () => {
    const user = await db.selectFrom("pengguna").select(["id", "nama"]).where("nama", "=", "Pemilik").executeTakeFirstOrThrow();
    const owner = { ...user, peran: "OWNER" as const };
    const simpan = (data: unknown) => kelolaMaster(db, owner, { data, kunciIdempotensi: randomUUID() });
    const waktu = new Date("2026-12-21T17:01:00Z");
    const biaya = {
      varian: "W06-V1", hasilBaik: 1, marginBp: null,
      baris: [{ jenis: "Bahan", nama: "RK-1 · Bahan uji", satuan: "PCS", jumlahMili: 1000, tarifRp: 900 }],
    };
    const harga = (tanggal: string, hargaRp: number) => ajukanHargaProduk(db, owner, "W06", {
      kunciIdempotensi: randomUUID(), berlakuMulai: tanggal, alasan: "Harga khusus pengujian",
      tingkat: [
        { idVarian: "W06-V1", jumlahMin: 1, jumlahMaks: 9, hargaRp },
        { idVarian: "W06-V1", jumlahMin: 10, jumlahMaks: null, hargaRp: 800 },
      ],
    }, { sekarang: waktu });
    await simpan({ aksi: "BAHAN", kode: "RK-1", nama: "Bahan uji", satuan: "PCS" });
    await simpan({ aksi: "BOM", kode: "W06", biaya });
    await simpan({ aksi: "SETUJUI", kode: "W06", versi: 1 });
    await simpan({ aksi: "BOM", kode: "W06", biaya: { ...biaya, hasilBaik: 2 } });
    await harga("2026-12-22", 1100);
    await harga("2026-12-23", 1200);
    const baca = async () => (await rekapMaster(db, waktu)).produk.find((p) => p.p.kode === "W06")?.varian[0];
    const v = await baca();
    expect(v?.tingkat.map((t) => t.hargaRp)).toEqual([1100, 800]);
    expect(v).toMatchObject({ hpp: 900, versi: 1 });
    expect(v?.catatan).toEqual(expect.arrayContaining(["Ada draf HPP baru", "Ada harga di bawah HPP", "RK-1 belum tercatat"]));
    await simpan({ aksi: "KENDALI", isi: { jenis: "OPNAME", kode: "RK-1", awal: 0, fisik: 0, referensi: "Hitung uji" } });
    expect((await baca())?.catatan).toContain("RK-1 kurang 1 PCS");
    const stok = await getRekap(minta("OWNER", "/rekap?jenis=bahan"), { params: Promise.resolve({}) });
    expect(await stok.text()).toContain("RK-1,Bahan uji,PCS,0,,Habis");
    await sql`UPDATE varian_produk SET aktif=false WHERE kode='W06-V1'`.execute(db);
    await expect(simpan({ aksi: "SETUJUI", kode: "W06", versi: 2 })).rejects.toMatchObject({ kode: "VALIDASI_GAGAL" });
  });
});
