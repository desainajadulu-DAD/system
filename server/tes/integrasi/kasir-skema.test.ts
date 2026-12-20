import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-070: batasan basis data kasir, pesanan, dan pembayaran (migrasi 0019; KSR-01, KSR-06, R13) sebagai
 * pengaman terakhir. Aturan lengkap diperiksa server di `src/modul/kasir`.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let kasir = "";
let manager = "";
let varian = { id: "", produkId: "" };

async function akun(nama: string, nomor: string): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
    VALUES (${nama}, ${nomor}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
  return rows[0].id;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  kasir = await akun("Uji Kasir", "081299990001");
  manager = await akun("Uji Manager", "081299990002");
  const { rows } = await sql<{ id: string; produk_id: string }>`SELECT id, produk_id FROM varian_produk ORDER BY kode LIMIT 1`.execute(db);
  varian = { id: rows[0].id, produkId: rows[0].produk_id };
});

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, keputusan_penawaran, tautan_pelanggan, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, sesi_kasir, penghitung_dokumen`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

async function galat(kerja: Promise<unknown>): Promise<string> {
  try {
    await kerja;
  } catch (e) {
    return (e as { constraint?: string; message: string }).constraint ?? (e as Error).message;
  }
  throw new Error("Perintah seharusnya ditolak basis data.");
}

async function bukaSesi(nomor = "KSR-2026-0001"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO sesi_kasir (nomor, kasir_id, saldo_awal_rp, dibuka_pada) VALUES (${nomor}, ${kasir}, 200000, now()) RETURNING id`.execute(db);
  return rows[0].id;
}

async function tutup(id: string, uangFisik: number, seharusnya: number, alasan: string | null = null): Promise<void> {
  await sql`
    UPDATE sesi_kasir SET status = 'DITUTUP', rincian_pecahan = '[]'::jsonb, uang_fisik_rp = ${uangFisik}, seharusnya_rp = ${seharusnya},
      selisih_rp = ${uangFisik - seharusnya}, alasan_selisih = ${alasan}, ditutup_oleh = ${kasir}, ditutup_pada = now()
    WHERE id = ${id}`.execute(db);
}

async function pesanan(sesiId: string, nomor = "PSN-2026-00001"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pesanan (nomor, sumber, status, sesi_kasir_id, total_rp, dibuat_oleh)
    VALUES (${nomor}, 'KASIR', 'SELESAI', ${sesiId}, 75000, ${kasir}) RETURNING id`.execute(db);
  return rows[0].id;
}

async function bayar(pesananId: string, sesiId: string | null, metode = "TUNAI"): Promise<string> {
  const tunai = metode === "TUNAI";
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pembayaran (pesanan_id, sesi_kasir_id, metode, nominal_rp, diterima_rp, kembalian_rp, status, dicatat_oleh, dicatat_pada)
    VALUES (${pesananId}, ${sesiId}, ${metode}, 75000, ${tunai ? 100000 : null}, ${tunai ? 25000 : null}, 'MENUNGGU_VERIFIKASI', ${kasir}, now())
    RETURNING id`.execute(db);
  return rows[0].id;
}

describe("sesi kasir", () => {
  it("hanya satu sesi dibuka sekaligus (satu laci)", async () => {
    await bukaSesi();
    expect(await galat(bukaSesi("KSR-2026-0002"))).toBe("sesi_kasir_satu_dibuka");
  });

  it("selisih tidak nol wajib beralasan dan harus uang fisik dikurangi seharusnya", async () => {
    const id = await bukaSesi();
    expect(await galat(tutup(id, 304000, 305000))).toBe("sesi_kasir_selisih_beralasan");
    expect(
      await galat(sql`UPDATE sesi_kasir SET status = 'DITUTUP', rincian_pecahan = '[]', uang_fisik_rp = 1, seharusnya_rp = 1,
        selisih_rp = 5, ditutup_oleh = ${kasir}, ditutup_pada = now() WHERE id = ${id}`.execute(db)),
    ).toBe("sesi_kasir_selisih_benar");
    await tutup(id, 304000, 305000, "Kembalian terlebih.");
  });

  it("hasil tutup terkunci dan status tidak bisa mundur", async () => {
    const id = await bukaSesi();
    await tutup(id, 200000, 200000);
    await expect(sql`UPDATE sesi_kasir SET uang_fisik_rp = 210000, selisih_rp = 10000, alasan_selisih = 'x' WHERE id = ${id}`.execute(db))
      .rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`UPDATE sesi_kasir SET status = 'DIBUKA' WHERE id = ${id}`.execute(db)).rejects.toThrow(/tidak boleh berubah/);
  });

  it("pemverifikasi bukan kasirnya, dan sesi terverifikasi terkunci", async () => {
    const id = await bukaSesi();
    await tutup(id, 200000, 200000);
    expect(
      await galat(sql`UPDATE sesi_kasir SET status = 'TERVERIFIKASI', diverifikasi_oleh = ${kasir}, diverifikasi_pada = now() WHERE id = ${id}`.execute(db)),
    ).toBe("sesi_kasir_pemverifikasi_bukan_pencatat");
    await sql`UPDATE sesi_kasir SET status = 'TERVERIFIKASI', diverifikasi_oleh = ${manager}, diverifikasi_pada = now() WHERE id = ${id}`.execute(db);
    await expect(sql`UPDATE sesi_kasir SET catatan_verifikasi = 'ubah' WHERE id = ${id}`.execute(db)).rejects.toThrow(/sudah diverifikasi/);
  });

  it("sesi tidak bisa dihapus", async () => {
    const id = await bukaSesi();
    await expect(sql`DELETE FROM sesi_kasir WHERE id = ${id}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM sesi_kasir WHERE id = ${id}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });
});

describe("pesanan dan item pesanan", () => {
  it("item menyimpan subtotal = harga × jumlah dan tidak bisa diubah", async () => {
    const p = await pesanan(await bukaSesi());
    const sisip = (subtotal: number) =>
      sql`INSERT INTO item_pesanan (pesanan_id, urutan, produk_id, varian_produk_id, kode_varian, nama_produk, nama_varian, satuan,
            harga_satuan_rp, jumlah, subtotal_rp) VALUES (${p}, 1, ${varian.produkId}, ${varian.id}, 'P01-V1', 'Stempel', 'Persegi', 'pcs',
            75000, 1, ${subtotal})`.execute(db);
    expect(await galat(sisip(70000))).toBe("item_pesanan_subtotal_benar");
    await sisip(75000);
    await expect(sql`UPDATE item_pesanan SET harga_satuan_rp = 1, subtotal_rp = 1`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
  });

  it("total pesanan terkunci dan pesanan tidak bisa dihapus", async () => {
    const p = await pesanan(await bukaSesi());
    await expect(sql`UPDATE pesanan SET total_rp = 1 WHERE id = ${p}`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
    await expect(sql`DELETE FROM pesanan WHERE id = ${p}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });
});

describe("pembayaran", () => {
  it("tunai ditolak tanpa sesi kasir (KSR-01)", async () => {
    const p = await pesanan(await bukaSesi());
    expect(await galat(bayar(p, null))).toBe("pembayaran_tunai_bersesi");
  });

  it("kembalian harus uang diterima dikurangi nominal", async () => {
    const s = await bukaSesi();
    const p = await pesanan(s);
    expect(
      await galat(sql`INSERT INTO pembayaran (pesanan_id, sesi_kasir_id, metode, nominal_rp, diterima_rp, kembalian_rp, status, dicatat_oleh, dicatat_pada)
        VALUES (${p}, ${s}, 'TUNAI', 75000, 100000, 30000, 'MENUNGGU_VERIFIKASI', ${kasir}, now())`.execute(db)),
    ).toBe("pembayaran_kembalian_benar");
  });

  it("nilai terkunci, pencatat tidak memverifikasi sendiri, status diputuskan sekali", async () => {
    const s = await bukaSesi();
    const b = await bayar(await pesanan(s), s, "QRIS");
    await expect(sql`UPDATE pembayaran SET nominal_rp = 1 WHERE id = ${b}`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
    expect(
      await galat(sql`UPDATE pembayaran SET status = 'TERVERIFIKASI', diverifikasi_oleh = ${kasir}, diverifikasi_pada = now() WHERE id = ${b}`.execute(db)),
    ).toBe("pencatat_bukan_pemverifikasi");
    await sql`UPDATE pembayaran SET status = 'TERVERIFIKASI', diverifikasi_oleh = ${manager}, diverifikasi_pada = now() WHERE id = ${b}`.execute(db);
    await expect(sql`UPDATE pembayaran SET status = 'DITOLAK' WHERE id = ${b}`.execute(db)).rejects.toThrow(/sudah diputuskan/);
    await expect(sql`DELETE FROM pembayaran WHERE id = ${b}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });

  it("pembalik wajib merujuk baris asal dan hanya sekali", async () => {
    const s = await bukaSesi();
    const p = await pesanan(s);
    const b = await bayar(p, s, "QRIS");
    const balik = (rujukan: string | null) =>
      sql`INSERT INTO pembayaran (pesanan_id, jenis, merujuk_id, metode, nominal_rp, status, dicatat_oleh, dicatat_pada)
          VALUES (${p}, 'DIBALIK', ${rujukan}, 'QRIS', 75000, 'MENUNGGU_VERIFIKASI', ${kasir}, now())`.execute(db);
    expect(await galat(balik(null))).toBe("pembayaran_rujukan_dibalik");
    await balik(b);
    expect(await galat(balik(b))).toBe("pembayaran_dibalik_sekali");
  });
});

describe("penghitung dokumen", () => {
  it("nomor tidak bisa dimundurkan", async () => {
    await sql`INSERT INTO penghitung_dokumen (jenis, tahun, nomor_terakhir) VALUES ('PSN', 2026, 5)`.execute(db);
    await expect(sql`UPDATE penghitung_dokumen SET nomor_terakhir = 4`.execute(db)).rejects.toThrow(/tidak boleh dimundurkan/);
    await expect(sql`DELETE FROM penghitung_dokumen`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dimundurkan/);
  });
});

describe("salinan pelanggan di pesanan (TASK-114, migrasi 0021)", () => {
  async function pelangganUji(nama: string, nomor: string): Promise<string> {
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pelanggan (nama, whatsapp, jenis, sumber, dibuat_oleh) VALUES (${nama}, ${nomor}, 'PERORANGAN', 'DATANG_LANGSUNG', ${kasir})
      RETURNING id`.execute(db);
    return rows[0].id;
  }

  it("salinan wajib ada bila ada pelanggan, dan kosong untuk pelanggan umum", async () => {
    const s = await bukaSesi();
    const plg = await pelangganUji("Dewi Uji Skema", "6281299990001");
    const isi = (nomor: string, pelangganId: string | null, nama: string | null) =>
      sql`INSERT INTO pesanan (nomor, sumber, status, sesi_kasir_id, total_rp, dibuat_oleh, pelanggan_id, nama_pelanggan)
          VALUES (${nomor}, 'KASIR', 'SELESAI', ${s}, 75000, ${kasir}, ${pelangganId}, ${nama})`.execute(db);
    expect(await galat(isi("PSN-2026-00001", plg, null))).toBe("pesanan_salinan_pelanggan");
    expect(await galat(isi("PSN-2026-00002", null, "Tanpa Rujukan"))).toBe("pesanan_salinan_pelanggan");
    await isi("PSN-2026-00003", plg, "Dewi Uji Skema");
  });

  it("pelanggan tidak bisa dipindah; salinan hanya berubah lewat anonimisasi", async () => {
    const s = await bukaSesi();
    const a = await pelangganUji("Eko Uji Skema", "6281299990002");
    const b = await pelangganUji("Fani Uji Skema", "6281299990003");
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pesanan (nomor, sumber, status, sesi_kasir_id, total_rp, dibuat_oleh, pelanggan_id, nama_pelanggan, whatsapp_pelanggan)
      VALUES ('PSN-2026-00001', 'KASIR', 'SELESAI', ${s}, 75000, ${kasir}, ${a}, 'Eko Uji Skema', '6281299990002') RETURNING id`.execute(db);
    const id = rows[0].id;
    await expect(sql`UPDATE pesanan SET pelanggan_id = ${b} WHERE id = ${id}`.execute(db)).rejects.toThrow(/tidak boleh dipindah/);
    await expect(sql`UPDATE pesanan SET nama_pelanggan = 'Nama Lain' WHERE id = ${id}`.execute(db)).rejects.toThrow(/hanya boleh diubah oleh anonimisasi/);
    await sql`UPDATE pesanan SET nama_pelanggan = 'Pelanggan dihapus', whatsapp_pelanggan = NULL WHERE id = ${id}`.execute(db);
  });
});
