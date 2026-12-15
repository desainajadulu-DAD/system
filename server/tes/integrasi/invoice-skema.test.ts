import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan } from "../bantuan";
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-035: batasan basis data invoice (migrasi 0032; BYR-01, BYR-02) sebagai pengaman terakhir. Aturan lengkap
 * diperiksa server di `src/modul/keuangan/invoice`.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let admin = "";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash)
    VALUES ('Uji Admin Invoice', '081299980011', '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ') RETURNING id`.execute(db);
  admin = rows[0].id;
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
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

interface DrafUji {
  id: string;
  terminId: string;
  versiId: string;
  penawaranId: string;
}

async function terminPenawaran(status: "DISETUJUI" | "TERKIRIM" = "DISETUJUI") {
  const p = await buatPenawaranUji(db, admin, {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status,
  });
  const { rows } = await sql<{ id: string }>`SELECT id FROM termin_penawaran WHERE versi_penawaran_id = ${p.versiId} AND urutan = 1`.execute(db);
  return { ...p, terminId: rows[0].id };
}

async function drafUji(status: "DISETUJUI" | "TERKIRIM" = "DISETUJUI", item = true): Promise<DrafUji> {
  const p = await terminPenawaran(status);
  const { rows } = await sql<{ id: string }>`
    INSERT INTO invoice (jenis, penawaran_id, versi_penawaran_id, termin_penawaran_id, pelanggan_id, nama_pelanggan,
      termin_urutan, termin_nama, termin_persen_bp, nominal_rp, total_pekerjaan_rp, termin_sebelumnya_rp, dibuat_oleh)
    VALUES ('DP', ${p.penawaranId}, ${p.versiId}, ${p.terminId}, ${p.pelangganId}, 'Pelanggan Uji', 1, 'DP', 5000,
      ${p.terminRp[0]}, ${p.totalRp}, 0, ${admin})
    RETURNING id`.execute(db);
  if (item) {
    await sql`INSERT INTO item_invoice (invoice_id, urutan, deskripsi, nominal_rp, dibuat_oleh)
              VALUES (${rows[0].id}, 1, 'Termin 1 - DP', ${p.terminRp[0]}, ${admin})`.execute(db);
  }
  return { id: rows[0].id, terminId: p.terminId, versiId: p.versiId, penawaranId: p.penawaranId };
}

async function terbitkan(id: string, nomor = "INV-2026-0001"): Promise<void> {
  await sql`UPDATE invoice SET status = 'TERBIT', nomor = ${nomor}, rekening_resmi = 'Rekening uji', terbit_pada = now()
            WHERE id = ${id}`.execute(db);
}

async function persetujuanVoid(invoiceId: string, status: "MENUNGGU" | "DISETUJUI" | "DITOLAK", rujukanId = invoiceId): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO persetujuan (nomor, jenis, ringkasan, rujukan_jenis, rujukan_id, rujukan_nomor, pemohon_id, pemohon_nama,
      pemohon_peran, status, diputuskan_pada)
    VALUES (${`APV-2026-${String(Math.floor(Math.random() * 9000) + 1000)}`}, 'VOID', 'Void invoice uji', 'INVOICE', ${rujukanId},
      'INV-2026-0001', ${admin}, 'Uji Admin Invoice', 'ADMIN', ${status}, ${status === "MENUNGGU" ? null : sql`now()`})
    RETURNING id`.execute(db);
  return rows[0].id;
}

describe("pembuatan invoice", () => {
  it("selalu dimulai sebagai draf tanpa nomor", async () => {
    const p = await terminPenawaran();
    expect(
      await galat(sql`
        INSERT INTO invoice (jenis, status, penawaran_id, versi_penawaran_id, termin_penawaran_id, pelanggan_id, nama_pelanggan,
          termin_urutan, termin_nama, termin_persen_bp, nominal_rp, total_pekerjaan_rp, termin_sebelumnya_rp)
        VALUES ('DP', 'TERBIT', ${p.penawaranId}, ${p.versiId}, ${p.terminId}, ${p.pelangganId}, 'X', 1, 'DP', 5000, 100000, 200000, 0)`.execute(db)),
    ).toContain("draf");
  });

  it("hanya untuk termin dari versi penawaran yang disetujui", async () => {
    expect(await galat(drafUji("TERKIRIM"))).toContain("disetujui");
  });

  it("satu invoice aktif per termin; setelah void boleh dibuat lagi", async () => {
    const d = await drafUji();
    const ulang = sql`
      INSERT INTO invoice (jenis, penawaran_id, versi_penawaran_id, termin_penawaran_id, pelanggan_id, nama_pelanggan,
        termin_urutan, termin_nama, termin_persen_bp, nominal_rp, total_pekerjaan_rp, termin_sebelumnya_rp)
      SELECT jenis, penawaran_id, versi_penawaran_id, termin_penawaran_id, pelanggan_id, nama_pelanggan, termin_urutan,
        termin_nama, termin_persen_bp, nominal_rp, total_pekerjaan_rp, termin_sebelumnya_rp FROM invoice WHERE id = ${d.id}`;
    expect(await galat(ulang.execute(db))).toBe("invoice_satu_per_termin");
    await sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Draf salah termin', void_dasar = 'DRAF', void_pada = now() WHERE id = ${d.id}`.execute(db);
    await ulang.execute(db);
  });
});

describe("penerbitan", () => {
  it("wajib bernomor dan membawa rekening resmi", async () => {
    const d = await drafUji();
    expect(await galat(sql`UPDATE invoice SET status = 'TERBIT' WHERE id = ${d.id}`.execute(db))).toBe("invoice_nomor_sesuai_status");
    expect(
      await galat(sql`UPDATE invoice SET status = 'TERBIT', nomor = 'INV-2026-0001', terbit_pada = now() WHERE id = ${d.id}`.execute(db)),
    ).toBe("invoice_terbit_lengkap");
  });

  it("rincian wajib ada dan jumlahnya sama dengan nominal", async () => {
    const tanpaItem = await drafUji("DISETUJUI", false);
    expect(await galat(terbitkan(tanpaItem.id))).toContain("Rincian");
    await sql`INSERT INTO item_invoice (invoice_id, urutan, deskripsi, nominal_rp) VALUES (${tanpaItem.id}, 1, 'Kurang', 1)`.execute(db);
    expect(await galat(terbitkan(tanpaItem.id))).toContain("Rincian");
  });

  it("nomor invoice unik", async () => {
    const a = await drafUji();
    const b = await drafUji();
    await terbitkan(a.id, "INV-2026-0005");
    expect(await galat(terbitkan(b.id, "INV-2026-0005"))).toBe("invoice_nomor_unik");
  });

  it("draf tidak bisa langsung lunas", async () => {
    const d = await drafUji();
    expect(await galat(sql`UPDATE invoice SET status = 'LUNAS' WHERE id = ${d.id}`.execute(db))).toContain("tidak bisa berubah");
  });
});

describe("invoice terbit terkunci", () => {
  it("nilai, catatan, batas waktu, dan nomor tidak bisa diubah", async () => {
    const d = await drafUji();
    await terbitkan(d.id);
    for (const ubah of [
      sql`UPDATE invoice SET catatan = 'diubah' WHERE id = ${d.id}`,
      sql`UPDATE invoice SET jatuh_tempo = '2099-01-01' WHERE id = ${d.id}`,
      sql`UPDATE invoice SET nomor = 'INV-2026-0099' WHERE id = ${d.id}`,
      sql`UPDATE invoice SET rekening_resmi = 'Rekening lain' WHERE id = ${d.id}`,
    ]) {
      expect(await galat(ubah.execute(db))).toContain("tidak boleh diubah");
    }
  });

  it("nominal tidak pernah bisa diubah, bahkan saat draf", async () => {
    const d = await drafUji();
    expect(await galat(sql`UPDATE invoice SET nominal_rp = 1 WHERE id = ${d.id}`.execute(db))).toContain("tidak boleh diubah");
  });

  it("rincian invoice terbit tidak bisa ditambah atau diubah", async () => {
    const d = await drafUji();
    await terbitkan(d.id);
    expect(await galat(sql`INSERT INTO item_invoice (invoice_id, urutan, deskripsi, nominal_rp) VALUES (${d.id}, 2, 'Tambahan', 0)`.execute(db))).toContain(
      "tidak boleh diubah",
    );
    expect(await galat(sql`UPDATE item_invoice SET deskripsi = 'Ubah' WHERE invoice_id = ${d.id}`.execute(db))).toContain("tidak boleh diubah");
  });

  it("invoice dan rinciannya tidak bisa dihapus", async () => {
    const d = await drafUji();
    expect(await galat(sql`DELETE FROM item_invoice WHERE invoice_id = ${d.id}`.execute(dbMigrasi))).toContain("tidak boleh dihapus");
    expect(await galat(sql`DELETE FROM invoice WHERE id = ${d.id}`.execute(dbMigrasi))).toContain("tidak boleh dihapus");
    // Role aplikasi bahkan tidak punya hak DELETE.
    expect(await galat(sql`DELETE FROM invoice WHERE id = ${d.id}`.execute(db))).toMatch(/permission denied|tidak boleh dihapus/);
  });

  it("status pembayaran masih boleh berubah", async () => {
    const d = await drafUji();
    await terbitkan(d.id);
    await sql`UPDATE invoice SET status = 'SEBAGIAN_DIBAYAR' WHERE id = ${d.id}`.execute(db);
    await sql`UPDATE invoice SET status = 'LUNAS' WHERE id = ${d.id}`.execute(db);
    expect(
      await galat(sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Batal lunas', void_dasar = 'OWNER', void_pada = now() WHERE id = ${d.id}`.execute(db)),
    ).toContain("tidak bisa berubah");
  });
});

describe("void", () => {
  const voidLewatPersetujuan = (id: string, persetujuanId: string) =>
    sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Salah termin', void_dasar = 'PERSETUJUAN', void_persetujuan_id = ${persetujuanId},
          void_pada = now(), void_oleh = ${admin} WHERE id = ${id}`.execute(db);

  it("void invoice terbit tanpa persetujuan ditolak", async () => {
    const d = await drafUji();
    await terbitkan(d.id);
    expect(
      await galat(sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Salah termin', void_dasar = 'PERSETUJUAN', void_pada = now() WHERE id = ${d.id}`.execute(db)),
    ).toContain("belum disetujui");
    expect(
      await galat(sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Salah termin', void_dasar = 'DRAF', void_pada = now() WHERE id = ${d.id}`.execute(db)),
    ).toBe("invoice_void_dasar_sesuai");
  });

  it("persetujuan yang masih menunggu, ditolak, atau untuk invoice lain tidak cukup", async () => {
    const d = await drafUji();
    const lain = await drafUji();
    await terbitkan(d.id);
    expect(await galat(voidLewatPersetujuan(d.id, await persetujuanVoid(d.id, "MENUNGGU")))).toContain("belum disetujui");
    expect(await galat(voidLewatPersetujuan(d.id, await persetujuanVoid(d.id, "DITOLAK")))).toContain("belum disetujui");
    expect(await galat(voidLewatPersetujuan(d.id, await persetujuanVoid(lain.id, "DISETUJUI", lain.id)))).toContain("belum disetujui");
  });

  it("void yang disetujui menyimpan nomor, lalu invoice tidak bisa diubah lagi", async () => {
    const d = await drafUji();
    await terbitkan(d.id, "INV-2026-0042");
    await voidLewatPersetujuan(d.id, await persetujuanVoid(d.id, "DISETUJUI"));
    const { rows } = await sql<{ nomor: string; status: string }>`SELECT nomor, status FROM invoice WHERE id = ${d.id}`.execute(db);
    expect(rows[0]).toEqual({ nomor: "INV-2026-0042", status: "VOID" });
    expect(await galat(sql`UPDATE invoice SET status = 'TERBIT' WHERE id = ${d.id}`.execute(db))).toContain("sudah dibatalkan");
  });

  it("void draf tidak memakai nomor", async () => {
    const d = await drafUji();
    await sql`UPDATE invoice SET status = 'VOID', void_alasan = 'Draf salah', void_dasar = 'DRAF', void_pada = now() WHERE id = ${d.id}`.execute(db);
    expect(
      await galat(sql`UPDATE invoice SET nomor = 'INV-2026-0001' WHERE id = ${d.id}`.execute(db)),
    ).toContain("sudah dibatalkan");
  });
});
