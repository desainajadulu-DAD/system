import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postTindakan } from "@/app/api/v1/pesanan/[id]/perubahan/tindakan/route";
import { GET as getPerubahan, POST as postCatat } from "@/app/api/v1/pesanan/[id]/perubahan/route";
import { POST as postVersiBaru } from "@/app/api/v1/penawaran/[id]/versi-baru/route";
import { denganTransaksi } from "@/db/transaksi";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { skemaResponsPerubahanOrder, type ResponsPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatInvoiceDpOtomatis } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { kirimPenawaran } from "@/modul/penjualan/penawaran/simpan";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { bacaDetailPesanan } from "@/modul/pesanan/baca";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { bacaPenawaranPelanggan, putuskanPenawaranPelanggan } from "@/modul/tautan/penawaran";
import { tanggalWib } from "@/umum/waktu";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, kosongkanRiwayatPengaturan } from "../bantuan";
import { buatPenawaranUji, TABEL_PESANAN_UJI } from "../bantuan-pesanan";

/**
 * TASK-043b: permintaan perubahan order (F-038; PSN-06; SOP 03 bagian 12; keputusan N67). Kriteria: perubahan tanpa
 * persetujuan pelanggan dan Owner tidak mengubah spesifikasi produksi; Owner memutuskan semua perubahan; uang
 * mengikuti sistem (invoice selisih DP). Angka uang di sini data uji, bukan data asli.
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
let ipUrut = 0;

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000601", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 610;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PERIKLANAN"]) {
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
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji perubahan order",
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
const klien = () => {
  ipUrut += 1;
  return { ip: `10.9.${String(Math.floor(ipUrut / 200))}.${String(ipUrut % 200)}`, perangkat: "Peramban Uji" };
};

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json", "User-Agent": "Peramban Uji" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (x: string) => ({ params: Promise.resolve({ id: x }) });

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status, await res.clone().text()).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

async function isiDari(res: Response, status = 200): Promise<ResponsPerubahanOrder> {
  if (res.status !== status) throw new Error(`${String(res.status)} ${await res.text()}`);
  return skemaResponsPerubahanOrder.parse(await res.json());
}

/** Pesanan Jalur Cetak dari penawaran (2 x Rp100.000, termin 50/50) dengan invoice DP Rp100.000 yang sudah terbit. */
async function pesananUji(): Promise<{ pesananId: string; nomor: string; penawaranId: string }> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", spesifikasi: "Spesifikasi awal", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  await denganTransaksi(db, (trx) => buatInvoiceDpOtomatis(trx, p.penawaranId, new Date()));
  const { pesanan } = await buatPesananDariPenawaran(db, pelaku("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji perubahan",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  return { pesananId: pesanan.id, nomor: pesanan.nomor, penawaranId: p.penawaranId };
}

async function baca(peran: string, pesananId: string): Promise<ResponsPerubahanOrder> {
  return isiDari(await getPerubahan(minta(peran, `/pesanan/${pesananId}/perubahan`), konteks(pesananId)));
}

async function catat(peran: string, pesananId: string, versiData?: number): Promise<Response> {
  const vd = versiData ?? (await baca("OWNER", pesananId)).pesanan.versiData;
  return postCatat(
    minta(peran, `/pesanan/${pesananId}/perubahan`, "POST", { kunciIdempotensi: randomUUID(), versiData: vd, permintaan: "Pelanggan minta ukuran diganti" }),
    konteks(pesananId),
  );
}

async function tindakan(peran: string, pesananId: string, isi: Record<string, unknown>): Promise<Response> {
  const r = await baca("OWNER", pesananId);
  const aktif = r.aktif;
  if (aktif === null) throw new Error("Tidak ada permintaan aktif.");
  return postTindakan(
    minta(peran, `/pesanan/${pesananId}/perubahan/tindakan`, "POST", {
      kunciIdempotensi: randomUUID(),
      perubahanId: aktif.id,
      versiData: aktif.versiData,
      ...isi,
    }),
    konteks(pesananId),
  );
}

const PENILAIAN = { bahan: "Bahan bertambah sedikit", jadwal: "Mundur satu hari", pekerjaanBerjalan: "Belum ada yang dicetak" };

/** Catat, nilai, buat revisi, ubah harga draf revisi, lalu kirim ke pelanggan. Mengembalikan kode tautan. */
async function sampaiTerkirim(pesananId: string, hargaBaruRp: number): Promise<{ kode: string; versiId: string; nomorVersi: number }> {
  await isiDari(await catat("ADMIN", pesananId), 201);
  await isiDari(await tindakan("DESAINER", pesananId, { tindakan: "NILAI_DAMPAK", penilaian: PENILAIAN }));
  const r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "BUAT_REVISI" }));
  const revisi = r.aktif?.revisi;
  if (revisi === undefined || revisi === null) throw new Error("Revisi tidak terbentuk.");
  expect(r.aktif?.status).toBe("MENYIAPKAN_REVISI");
  const totalRp = hargaBaruRp * 2;
  await db.transaction().execute(async (trx) => {
    await sql`UPDATE item_penawaran SET harga_satuan_rp = ${hargaBaruRp}, subtotal_rp = ${totalRp}, spesifikasi = 'Spesifikasi revisi'
              WHERE versi_penawaran_id = ${revisi.versiId}`.execute(trx);
    await sql`UPDATE versi_penawaran SET subtotal_rp = ${totalRp}, total_rp = ${totalRp}, berlaku_sampai = '2099-12-31'
              WHERE id = ${revisi.versiId}`.execute(trx);
    await sql`UPDATE termin_penawaran SET nominal_rp = ${totalRp / 2} WHERE versi_penawaran_id = ${revisi.versiId}`.execute(trx);
  });
  const { penawaran } = await kirimPenawaran(db, pelaku("ADMIN"), revisi.versiId, { kunciIdempotensi: randomUUID() });
  const kode = (penawaran.tautan?.url ?? "").split("/p/")[1];
  expect(kode).toBeTruthy();
  return { kode, versiId: revisi.versiId, nomorVersi: revisi.nomorVersi };
}

async function setujuiOwner(persetujuanId: string): Promise<void> {
  const hasil = await putuskanPersetujuan(db, pelaku("OWNER"), persetujuanId, { keputusan: "SETUJU", alasan: null });
  if (hasil.status !== "DISETUJUI") await putuskanPersetujuan(db, pelaku("OWNER"), persetujuanId, { keputusan: "SETUJU", alasan: null });
}

async function invoicePenawaran(penawaranId: string) {
  return db.selectFrom("invoice").select(["jenis", "nominal_rp", "status", "termin_sebelumnya_rp"]).where("penawaran_id", "=", penawaranId).orderBy("dibuat_pada").execute();
}

describe("alur lengkap perubahan order (PSN-06, N67)", () => {
  it("spesifikasi produksi tetap lama sampai pelanggan dan Owner setuju, lalu pesanan memakai revisi dan selisih DP ditagih", async () => {
    const { pesananId, penawaranId } = await pesananUji();
    const { kode, nomorVersi } = await sampaiTerkirim(pesananId, 120_000);

    // Pelanggan melihat revisi di tautan yang sama; pesanan masih memakai spesifikasi dan total lama.
    const lihat = await bacaPenawaranPelanggan(db, kode, klien());
    expect(lihat.penawaran.versi).toBe(nomorVersi);
    expect(lihat.penawaran.status).toBe("MENUNGGU_KEPUTUSAN");
    let detail = await bacaDetailPesanan(db, pelaku("OWNER"), pesananId);
    expect(detail.pesanan.pekerjaan.flatMap((k) => k.item.map((i) => i.spesifikasi))).toEqual(["Spesifikasi awal"]);
    expect((await baca("ADMIN", pesananId)).aktif?.status).toBe("MENUNGGU_PELANGGAN");

    await putuskanPenawaranPelanggan(db, kode, { versi: nomorVersi, keputusan: "SETUJU", alasan: null }, klien());
    // Persetujuan pelanggan tidak membuat invoice DP baru dan belum mengubah pesanan.
    expect(await invoicePenawaran(penawaranId)).toHaveLength(1);
    detail = await bacaDetailPesanan(db, pelaku("OWNER"), pesananId);
    expect(detail.pesanan.pekerjaan.flatMap((k) => k.item.map((i) => i.spesifikasi))).toEqual(["Spesifikasi awal"]);

    let r = await baca("ADMIN", pesananId);
    expect(r.aktif?.status).toBe("DISETUJUI_PELANGGAN");
    expect(r.aktif?.tindakan).toEqual(["AJUKAN_OWNER", "BATALKAN"]);
    expect(r.aktif?.revisi?.uang).toEqual({ totalLamaRp: 200_000, totalBaruRp: 240_000, selisihRp: 40_000, dpSyaratLamaRp: 100_000, dpSyaratBaruRp: 120_000 });

    // N67: Admin tidak bisa menerapkan tanpa Owner, berapa pun selisihnya.
    await galat(await tindakan("ADMIN", pesananId, { tindakan: "TERAPKAN" }), 409, "PERSETUJUAN_BELUM_DISETUJUI");
    r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "AJUKAN_OWNER" }));
    expect(r.aktif?.status).toBe("MENUNGGU_OWNER");
    expect(r.aktif?.persetujuan?.status).toBe("MENUNGGU");
    await galat(await tindakan("ADMIN", pesananId, { tindakan: "BATALKAN", alasan: "Batal saja" }), 409, "TRANSISI_TIDAK_SAH");

    await setujuiOwner(r.aktif?.persetujuan?.id ?? "");
    expect((await baca("ADMIN", pesananId)).aktif?.status).toBe("SIAP_DITERAPKAN");
    r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "TERAPKAN" }));
    expect(r.aktif).toBeNull();
    expect(r.riwayat[0].status).toBe("DITERAPKAN");
    expect(r.bolehDicatat).toBe(true);

    detail = await bacaDetailPesanan(db, pelaku("OWNER"), pesananId);
    expect(detail.pesanan.pekerjaan.flatMap((k) => k.item.map((i) => i.spesifikasi))).toEqual(["Spesifikasi revisi"]);
    const p = await db.selectFrom("pesanan").select(["total_rp", "dp_syarat_rp"]).where("id", "=", pesananId).executeTakeFirstOrThrow();
    expect([Number(p.total_rp), Number(p.dp_syarat_rp)]).toEqual([240_000, 120_000]);
    // Ikuti sistem: DP lama Rp100.000 tetap; selisih DP Rp20.000 ditagih lewat invoice baru.
    const inv = await invoicePenawaran(penawaranId);
    expect(inv.map((i) => [i.jenis, Number(i.nominal_rp), Number(i.termin_sebelumnya_rp)])).toEqual([
      ["DP", 100_000, 0],
      ["DP", 20_000, 100_000],
    ]);
    const { rows: audit } = await sql<{ tindakan: string }>`
      SELECT tindakan FROM jejak_audit WHERE objek_id = ${pesananId} AND tindakan LIKE 'PERUBAHAN_ORDER_%' ORDER BY dibuat_pada, id`.execute(dbMigrasi);
    expect(audit.map((a) => a.tindakan)).toEqual([
      "PERUBAHAN_ORDER_DICATAT",
      "PERUBAHAN_ORDER_DINILAI",
      "PERUBAHAN_ORDER_REVISI_DIBUAT",
      "PERUBAHAN_ORDER_DIAJUKAN",
      "PERUBAHAN_ORDER_DITERAPKAN",
    ]);
  });

  it("Owner menerapkan langsung setelah pelanggan setuju; harga turun tidak menambah invoice", async () => {
    const { pesananId, penawaranId } = await pesananUji();
    const { kode, nomorVersi } = await sampaiTerkirim(pesananId, 80_000);
    await putuskanPenawaranPelanggan(db, kode, { versi: nomorVersi, keputusan: "SETUJU", alasan: null }, klien());
    const r0 = await baca("OWNER", pesananId);
    expect(r0.aktif?.tindakan).toEqual(["TERAPKAN", "BATALKAN"]);
    const r = await isiDari(await tindakan("OWNER", pesananId, { tindakan: "TERAPKAN" }));
    expect(r.riwayat[0].persetujuan).toBeNull();
    expect(await invoicePenawaran(penawaranId)).toHaveLength(1);
    const p = await db.selectFrom("pesanan").select(["total_rp"]).where("id", "=", pesananId).executeTakeFirstOrThrow();
    expect(Number(p.total_rp)).toBe(160_000);
  });
});

describe("penolakan dan pembatalan", () => {
  it("pelanggan menolak: revisi baru boleh; setelah dibatalkan tautan kembali ke versi yang dipakai pesanan", async () => {
    const { pesananId } = await pesananUji();
    const { kode, nomorVersi } = await sampaiTerkirim(pesananId, 150_000);
    await putuskanPenawaranPelanggan(db, kode, { versi: nomorVersi, keputusan: "TOLAK", alasan: "Terlalu mahal" }, klien());
    let r = await baca("ADMIN", pesananId);
    expect(r.aktif?.status).toBe("DITOLAK_PELANGGAN");
    expect(r.aktif?.tindakan).toEqual(["BUAT_REVISI", "BATALKAN"]);
    r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "BUAT_REVISI" }));
    expect(r.aktif?.revisi?.nomorVersi).toBe(nomorVersi + 1);
    r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "BATALKAN", alasan: "Pelanggan tetap pakai pesanan awal" }));
    expect(r.aktif).toBeNull();
    expect(r.riwayat[0].dibatalkan?.alasan).toBe("Pelanggan tetap pakai pesanan awal");
    const lihat = await bacaPenawaranPelanggan(db, kode, klien());
    expect([lihat.penawaran.versi, lihat.penawaran.status]).toEqual([1, "DISETUJUI"]);

    // Draf yang tertinggal dipakai lagi oleh permintaan berikutnya.
    await isiDari(await catat("ADMIN", pesananId), 201);
    await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "NILAI_DAMPAK", penilaian: PENILAIAN }));
    r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "BUAT_REVISI" }));
    expect(r.aktif?.revisi?.nomorVersi).toBe(nomorVersi + 1);
    expect(r.aktif?.revisi?.uang?.totalBaruRp).toBe(200_000);
  });

  it("revisi permintaan yang dibatalkan tidak bisa diputuskan pelanggan", async () => {
    const { pesananId } = await pesananUji();
    const { kode, nomorVersi } = await sampaiTerkirim(pesananId, 150_000);
    await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "BATALKAN", alasan: "Salah catat permintaan" }));
    await expect(putuskanPenawaranPelanggan(db, kode, { versi: nomorVersi, keputusan: "SETUJU", alasan: null }, klien())).rejects.toThrow();
    const p = await db.selectFrom("pesanan").select("total_rp").where("id", "=", pesananId).executeTakeFirstOrThrow();
    expect(Number(p.total_rp)).toBe(200_000);
  });

  it("Owner menolak: tidak bisa diterapkan, hanya dibatalkan", async () => {
    const { pesananId } = await pesananUji();
    const { kode, nomorVersi } = await sampaiTerkirim(pesananId, 120_000);
    await putuskanPenawaranPelanggan(db, kode, { versi: nomorVersi, keputusan: "SETUJU", alasan: null }, klien());
    const r = await isiDari(await tindakan("ADMIN", pesananId, { tindakan: "AJUKAN_OWNER" }));
    await putuskanPersetujuan(db, pelaku("OWNER"), r.aktif?.persetujuan?.id ?? "", { keputusan: "TOLAK", alasan: "Bahan tidak tersedia" });
    const sesudah = await baca("ADMIN", pesananId);
    expect(sesudah.aktif?.status).toBe("DITOLAK_OWNER");
    expect(sesudah.aktif?.tindakan).toEqual(["BATALKAN"]);
    await galat(await tindakan("ADMIN", pesananId, { tindakan: "TERAPKAN" }), 409, "TRANSISI_TIDAK_SAH");
  });
});

describe("hak akses dan pengaman", () => {
  it("Desainer hanya menilai dan tidak melihat uang; peran tanpa hak pesanan ditolak", async () => {
    const { pesananId } = await pesananUji();
    await galat(await catat("DESAINER", pesananId), 403, "AKSES_DITOLAK");
    await sampaiTerkirim(pesananId, 120_000);
    const r = await baca("DESAINER", pesananId);
    expect(r.aktif?.revisi?.uang).toBeNull();
    expect(r.aktif?.tindakan).toEqual([]);
    expect(r.bolehDicatat).toBe(false);
    await galat(await tindakan("DESAINER", pesananId, { tindakan: "BATALKAN", alasan: "Coba batalkan" }), 403, "AKSES_DITOLAK");
    await galat(await getPerubahan(minta("PERIKLANAN", `/pesanan/${pesananId}/perubahan`), konteks(pesananId)), 403, "AKSES_DITOLAK");
  });

  it("Kepala produksi tidak menilai pesanan Jalur Cetak", async () => {
    const { pesananId } = await pesananUji();
    await isiDari(await catat("ADMIN", pesananId), 201);
    await galat(await tindakan("KEPALA_PRODUKSI", pesananId, { tindakan: "NILAI_DAMPAK", penilaian: PENILAIAN }), 403, "AKSES_DITOLAK");
  });

  it("satu permintaan terbuka per pesanan, versi data basi ditolak, revisi penawaran biasa ditolak", async () => {
    const { pesananId, penawaranId } = await pesananUji();
    await isiDari(await catat("ADMIN", pesananId), 201);
    expect(await galat(await catat("ADMIN", pesananId), 409, "TRANSISI_TIDAK_SAH")).toMatch(/belum selesai/);
    const aktif = (await baca("ADMIN", pesananId)).aktif;
    const basi = await postTindakan(
      minta("ADMIN", `/pesanan/${pesananId}/perubahan/tindakan`, "POST", {
        kunciIdempotensi: randomUUID(),
        perubahanId: aktif?.id,
        versiData: (aktif?.versiData ?? 1) + 5,
        tindakan: "NILAI_DAMPAK",
        penilaian: PENILAIAN,
      }),
      konteks(pesananId),
    );
    await galat(basi, 409, "PERUBAHAN_SUDAH_DIUBAH");
    const versi = await db.selectFrom("versi_penawaran").select("id").where("penawaran_id", "=", penawaranId).executeTakeFirstOrThrow();
    await galat(
      await postVersiBaru(minta("ADMIN", `/penawaran/${versi.id}/versi-baru`, "POST", { kunciIdempotensi: randomUUID() }), konteks(versi.id)),
      400,
      "VALIDASI_GAGAL",
    );
  });

  it("kunci idempotensi yang sama tidak mencatat dua kali", async () => {
    const { pesananId } = await pesananUji();
    const { pesanan } = await baca("ADMIN", pesananId);
    const isi = { kunciIdempotensi: randomUUID(), versiData: pesanan.versiData, permintaan: "Ganti warna latar" };
    const a = await isiDari(await postCatat(minta("ADMIN", `/pesanan/${pesananId}/perubahan`, "POST", isi), konteks(pesananId)), 201);
    const b = await isiDari(await postCatat(minta("ADMIN", `/pesanan/${pesananId}/perubahan`, "POST", isi), konteks(pesananId)), 201);
    expect(b.aktif?.id).toBe(a.aktif?.id);
  });

  it("basis data menolak pindah versi pesanan tanpa penerapan dan mengunci isi permintaan", async () => {
    const { pesananId } = await pesananUji();
    await expect(sql`UPDATE pesanan SET total_rp = 1 WHERE id = ${pesananId}`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`UPDATE pesanan SET dp_syarat_rp = 1 WHERE id = ${pesananId}`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
    const r = await isiDari(await catat("ADMIN", pesananId), 201);
    const oid = r.aktif?.id ?? "";
    await expect(sql`UPDATE perubahan_order SET permintaan = 'Diganti diam-diam' WHERE id = ${oid}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM perubahan_order WHERE id = ${oid}`.execute(db)).rejects.toThrow();
    await expect(sql`UPDATE perubahan_order SET diterapkan_oleh = ${id("OWNER")}, diterapkan_pada = now() WHERE id = ${oid}`.execute(db)).rejects.toThrow();
  });
});
