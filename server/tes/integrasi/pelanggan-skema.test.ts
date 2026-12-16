import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-024: batasan basis data pelanggan (migrasi 0018; PLG-01, PLG-03, PLG-05) sebagai pengaman terakhir.
 * Aturan lengkap diperiksa server di `src/modul/pelanggan`.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let staf = "";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
    VALUES ('Uji Skema', '081299998888', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
  staf = rows[0].id;
});

beforeEach(async () => {
  await sql`TRUNCATE detail_mutasi, biaya_pesanan, garansi, log_instalasi, foto_serah_terima, item_serah_terima, penyerahan, serah_terima, foto_qc, hasil_qc, butir_qc, pemeriksaan_qc, keputusan_desain, berkas_versi_desain, versi_desain, pekerjaan_desain, foto_progres, log_produksi, penanggung_jawab_spk, tahap_spk, spk, berkas, item_invoice, invoice, keputusan_penawaran, tautan_pelanggan, termin_penawaran, biaya_penawaran, item_penawaran, versi_penawaran, penawaran, survei_lokasi, item_inquiry, inquiry, pengajuan_void_kasir, riwayat_tahap_pesanan, alokasi_pembayaran, perubahan_order, pembatalan_pesanan, refund, pembayaran, dana_belum_teridentifikasi, item_pesanan, riwayat_status_pesanan, pekerjaan, pesanan, saldo_pelanggan, izin_pelanggan, alamat_pelanggan, pelanggan`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

async function tambah(whatsapp: string | null = "6281200001001"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pelanggan (nama, whatsapp, jenis, sumber) VALUES ('Sari', ${whatsapp}, 'UMKM', 'IG') RETURNING id`.execute(db);
  return rows[0].id;
}

async function galat(kerja: Promise<unknown>): Promise<string> {
  try {
    await kerja;
  } catch (e) {
    return (e as { constraint?: string; message: string }).constraint ?? (e as Error).message;
  }
  throw new Error("Perintah seharusnya ditolak basis data.");
}

describe("tabel pelanggan", () => {
  it("nomor WhatsApp unik dalam bentuk 628…", async () => {
    await tambah();
    expect(await galat(tambah())).toBe("pelanggan_whatsapp_unik");
    expect(await galat(tambah("081200001002"))).toBe("pelanggan_whatsapp_format");
  });

  it("nomor hanya boleh kosong setelah dianonimkan", async () => {
    expect(await galat(tambah(null))).toBe("pelanggan_anonim_lengkap");
  });

  it("jenis dan sumber hanya dari daftar kode", async () => {
    expect(
      await galat(sql`INSERT INTO pelanggan (nama, whatsapp, jenis, sumber) VALUES ('A', '6281200001003', 'LAIN', 'IG')`.execute(db)),
    ).toBe("pelanggan_jenis_valid");
    expect(
      await galat(sql`INSERT INTO pelanggan (nama, whatsapp, jenis, sumber) VALUES ('A', '6281200001003', 'UMKM', 'X')`.execute(db)),
    ).toBe("pelanggan_sumber_valid");
  });

  it("pelanggan tidak bisa dihapus oleh role aplikasi", async () => {
    const id = await tambah();
    await expect(sql`DELETE FROM pelanggan WHERE id = ${id}`.execute(db)).rejects.toThrow();
    await expect(sql`DELETE FROM pelanggan WHERE id = ${id}`.execute(dbMigrasi)).rejects.toThrow(/tidak boleh dihapus/);
  });

  it("anonimisasi tidak bisa dibatalkan: baris anonim ditolak saat diubah", async () => {
    const id = await tambah();
    await sql`UPDATE pelanggan SET nama = 'Pelanggan dihapus', whatsapp = NULL, dianonimkan_pada = now(), dianonimkan_oleh = ${staf}
              WHERE id = ${id}`.execute(db);
    await expect(sql`UPDATE pelanggan SET whatsapp = '6281200001001' WHERE id = ${id}`.execute(db)).rejects.toThrow(
      /sudah dianonimkan tidak boleh diubah/,
    );
  });
});

describe("alamat, izin, dan saldo pelanggan", () => {
  it("paling banyak 5 alamat dan titik wajib bertautan Google Maps", async () => {
    const id = await tambah();
    expect(
      await galat(sql`INSERT INTO alamat_pelanggan (pelanggan_id, urutan, label, alamat) VALUES (${id}, 6, 'KIRIM', 'Jl. A')`.execute(db)),
    ).toBe("alamat_pelanggan_urutan_valid");
    expect(
      await galat(
        sql`INSERT INTO alamat_pelanggan (pelanggan_id, urutan, label, alamat, lintang, bujur)
            VALUES (${id}, 1, 'KIRIM', 'Jl. A', 3.32851, 99.162513)`.execute(db),
      ),
    ).toBe("alamat_pelanggan_titik_bertautan");
    await sql`INSERT INTO alamat_pelanggan (pelanggan_id, urutan, label, alamat, tautan_maps, lintang, bujur)
              VALUES (${id}, 1, 'PASANG', 'Jl. A', 'https://www.google.com/maps/@3.32851,99.162513,17z', 3.32851, 99.162513)`.execute(db);
    const { rows } = await sql<{ lintang: string }>`SELECT lintang FROM alamat_pelanggan WHERE pelanggan_id = ${id}`.execute(db);
    expect(Number(rows[0].lintang)).toBe(3.32851);
  });

  it("izin hanya dua jenis dan satu baris per jenis", async () => {
    const id = await tambah();
    await sql`INSERT INTO izin_pelanggan (pelanggan_id, jenis, aktif, sumber) VALUES (${id}, 'PORTOFOLIO', true, 'STAF')`.execute(db);
    expect(
      await galat(sql`INSERT INTO izin_pelanggan (pelanggan_id, jenis, aktif, sumber) VALUES (${id}, 'PORTOFOLIO', false, 'STAF')`.execute(db)),
    ).toBe("izin_pelanggan_pkey");
    expect(
      await galat(sql`INSERT INTO izin_pelanggan (pelanggan_id, jenis, aktif, sumber) VALUES (${id}, 'EMAIL', true, 'STAF')`.execute(db)),
    ).toBe("izin_pelanggan_jenis_valid");
  });

  it("saldo rupiah bulat tidak boleh negatif", async () => {
    const id = await tambah();
    expect(await galat(sql`INSERT INTO saldo_pelanggan (pelanggan_id, saldo_rp) VALUES (${id}, -1)`.execute(db))).toBe(
      "saldo_pelanggan_tidak_negatif",
    );
  });
});
