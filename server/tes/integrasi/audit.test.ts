import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsCariAudit } from "@/kontrak/audit/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { cariAudit, catatAudit } from "@/modul/audit/layanan";
import { GalatAplikasi } from "@/umum/galat";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-014: jejak audit append-only (APV-03, APV-04, APV-05; R10).
 * Kriteria: UPDATE/DELETE ditolak basis data, dan catatan audit ikut batal bila tindakannya gagal.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
let idOwner: string;

async function jumlahAudit(): Promise<number> {
  const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM jejak_audit`.execute(db);
  return rows[0].n;
}

async function kodeGalat(janji: Promise<unknown>): Promise<string> {
  try {
    await janji;
  } catch (galat) {
    if (galat instanceof GalatAplikasi) return galat.kode;
    return (galat as { code?: string }).code ?? String(galat);
  }
  throw new Error("Seharusnya galat.");
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" }))
    .id;
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("catatAudit", () => {
  it("menyimpan pelaku, tindakan, objek, data sebelum dan sesudah, alasan, dan perangkat", async () => {
    await denganTransaksi(db, (trx) =>
      catatAudit(trx, {
        pelakuId: idOwner,
        tindakan: "AKUN_DIBLOKIR",
        jenisObjek: "PENGGUNA",
        objekId: idOwner,
        dataSebelum: { status: "AKTIF" },
        dataSesudah: { status: "DIBLOKIR" },
        alasan: "HP hilang",
        perangkat: "Laptop toko",
      }),
    );
    const { rows } = await sql<Record<string, unknown>>`
      SELECT pelaku_id, tindakan, jenis_objek, objek_id, data_sebelum, data_sesudah, alasan, perangkat FROM jejak_audit`.execute(
      db,
    );
    expect(rows).toEqual([
      {
        pelaku_id: idOwner,
        tindakan: "AKUN_DIBLOKIR",
        jenis_objek: "PENGGUNA",
        objek_id: idOwner,
        data_sebelum: { status: "AKTIF" },
        data_sesudah: { status: "DIBLOKIR" },
        alasan: "HP hilang",
        perangkat: "Laptop toko",
      },
    ]);
  });

  it("ikut batal bila tindakan di transaksi yang sama gagal (R10)", async () => {
    const sebelum = await jumlahAudit();
    await expect(
      denganTransaksi(db, async (trx) => {
        await catatAudit(trx, { pelakuId: idOwner, tindakan: "UJI_BATAL", jenisObjek: "PENGGUNA", objekId: idOwner });
        throw new Error("tindakan gagal");
      }),
    ).rejects.toThrow("tindakan gagal");
    expect(await jumlahAudit()).toBe(sebelum);
  });

  it("menolak dipanggil di luar transaksi", async () => {
    await expect(catatAudit(db as never, { pelakuId: null, tindakan: "UJI", jenisObjek: "UJI" })).rejects.toThrow(
      /di dalam transaksi/,
    );
  });

  it("tidak pernah menyimpan kata sandi, token, PIN, atau rahasia, termasuk di data bersarang", async () => {
    await denganTransaksi(db, (trx) =>
      catatAudit(trx, {
        pelakuId: idOwner,
        tindakan: "UJI_SANITASI",
        jenisObjek: "PENGGUNA",
        dataSesudah: {
          nama: "Budi",
          kataSandi: "x",
          kata_sandi_hash: "y",
          rincian: { token: "z", pin: "1234", aman: 1 },
        },
      }),
    );
    const { rows } = await sql<{
      d: unknown;
    }>`SELECT data_sesudah AS d FROM jejak_audit WHERE tindakan = 'UJI_SANITASI'`.execute(db);
    expect(rows[0].d).toEqual({ nama: "Budi", rincian: { aman: 1 } });
  });
});

describe("append-only (APV-04)", () => {
  it("UPDATE dan DELETE ditolak basis data: role aplikasi tanpa hak (42501), pemilik tabel oleh trigger (23001)", async () => {
    expect(await kodeGalat(sql`UPDATE jejak_audit SET alasan = 'diubah'`.execute(db))).toBe("42501");
    expect(await kodeGalat(sql`DELETE FROM jejak_audit`.execute(db))).toBe("42501");
    expect(await kodeGalat(sql`UPDATE jejak_audit SET alasan = 'diubah'`.execute(dbMigrasi))).toBe("23001");
    expect(await kodeGalat(sql`DELETE FROM jejak_audit`.execute(dbMigrasi))).toBe("23001");
    expect(await jumlahAudit()).toBeGreaterThan(0);
  });

  it("role aplikasi tidak punya hak UPDATE, DELETE, atau TRUNCATE pada jejak_audit", async () => {
    const { rows } = await sql<{ ubah: boolean; hapus: boolean; kosongkan: boolean }>`
      SELECT has_table_privilege(current_user, 'jejak_audit', 'UPDATE') AS ubah,
             has_table_privilege(current_user, 'jejak_audit', 'DELETE') AS hapus,
             has_table_privilege(current_user, 'jejak_audit', 'TRUNCATE') AS kosongkan`.execute(db);
    expect(rows[0]).toEqual({ ubah: false, hapus: false, kosongkan: false });
  });
});

describe("cariAudit (APV-05)", () => {
  beforeAll(async () => {
    await denganTransaksi(db, async (trx) => {
      for (let i = 0; i < 5; i++) {
        await catatAudit(trx, {
          pelakuId: null,
          tindakan: "UJI_HALAMAN",
          jenisObjek: "SESI",
          objekId: `sesi-${String(i)}`,
        });
      }
    });
    await sql`INSERT INTO jejak_audit (pelaku_id, tindakan, jenis_objek, dibuat_pada)
              VALUES (${idOwner}, 'UJI_LAMA', 'PENGGUNA', '2026-01-10T10:00:00+07:00')`.execute(db);
  });

  it("menyaring per pelaku, objek, dan rentang tanggal WIB; hasil lolos skema kontrak", async () => {
    const perPelaku = await cariAudit(db, { pelaku: idOwner });
    expect(skemaResponsCariAudit.parse(perPelaku)).toEqual(perPelaku);
    expect(perPelaku.entri.every((e) => e.pelaku?.id === idOwner)).toBe(true);
    expect(perPelaku.entri[0].pelaku?.nama).toBe("Pemilik");

    const perObjek = await cariAudit(db, { jenisObjek: "SESI", objekId: "sesi-3" });
    expect(perObjek.entri.map((e) => e.objekId)).toEqual(["sesi-3"]);

    const januari = await cariAudit(db, { dari: "2026-01-10", sampai: "2026-01-10" });
    expect(januari.entri.map((e) => e.tindakan)).toEqual(["UJI_LAMA"]);
    expect(januari.entri[0].waktu).toBe("2026-01-10T10:00:00+07:00");
  });

  it("halaman berurutan dengan kursor, terbaru dulu, tanpa entri ganda", async () => {
    const pertama = await cariAudit(db, { jenisObjek: "SESI", batas: "2" });
    expect(pertama.entri).toHaveLength(2);
    const kedua = await cariAudit(db, { jenisObjek: "SESI", batas: "2", sebelum: pertama.kursorBerikutnya ?? "" });
    const ketiga = await cariAudit(db, { jenisObjek: "SESI", batas: "2", sebelum: kedua.kursorBerikutnya ?? "" });
    const semua = [...pertama.entri, ...kedua.entri, ...ketiga.entri].map((e) => e.objekId);
    expect(new Set(semua).size).toBe(5);
    expect(ketiga.kursorBerikutnya).toBeNull();
  });

  it("filter tidak valid ditolak VALIDASI_GAGAL", async () => {
    expect(await kodeGalat(cariAudit(db, { dari: "2026-02-01", sampai: "2026-01-01" }))).toBe("VALIDASI_GAGAL");
    expect(await kodeGalat(cariAudit(db, { sebelum: "kursor-rusak" }))).toBe("VALIDASI_GAGAL");
    expect(await kodeGalat(cariAudit(db, { batas: "1000" }))).toBe("VALIDASI_GAGAL");
  });
});
