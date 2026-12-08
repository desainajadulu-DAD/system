import { randomBytes, randomInt } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { skemaPeran } from "@/kontrak/akses/kontrak";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-010 (F-010, F-013; AKS-01, AKS-04, AKS-07, R04, R12): batasan basis data untuk akun, peran, dan sesi.
 * Semua tindakan memakai role aplikasi, sama seperti server sungguhan.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();

/** Hash contoh berformat PHC Argon2id; isinya tidak diverifikasi di tes skema. */
const HASH_CONTOH = "$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA";

function nomorAcak(): string {
  return `0812${String(randomInt(10_000_000, 99_999_999))}`;
}

async function buatPengguna(nomorHp = nomorAcak(), peran = "ADMIN"): Promise<string> {
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES ('Uji', ${nomorHp}, ${HASH_CONTOH})
    RETURNING id`.execute(db);
  const id = rows[0].id;
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id)
            SELECT ${id}, id FROM peran WHERE kode = ${peran}`.execute(db);
  return id;
}

async function buatSesi(penggunaId: string, perangkatId?: string): Promise<string> {
  const idPerangkat =
    perangkatId ??
    (
      await sql<{ id: string }>`INSERT INTO perangkat (pengguna_id, nama) VALUES (${penggunaId}, 'HP uji') RETURNING id`.execute(
        db,
      )
    ).rows[0].id;
  const { rows } = await sql<{ id: string }>`
    INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
    VALUES (${penggunaId}, ${idPerangkat}, ${randomBytes(32)}, now() + interval '1 day')
    RETURNING id`.execute(db);
  return rows[0].id;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("pengguna: satu nomor HP untuk satu akun (AKS-01, R12)", () => {
  it("menyimpan nomor dalam bentuk 08… walau dikirim +628… atau 628…", async () => {
    const nomor = nomorAcak();
    const id = await buatPengguna(`+62${nomor.slice(1)}`);
    const { rows } = await sql<{ nomor_hp: string }>`SELECT nomor_hp FROM pengguna WHERE id = ${id}`.execute(db);
    expect(rows[0]?.nomor_hp).toBe(nomor);
  });

  it.each([
    ["sama persis", (n: string) => n],
    ["awalan +62", (n: string) => `+62${n.slice(1)}`],
    ["awalan 62", (n: string) => `62${n.slice(1)}`],
  ])("nomor HP ganda (%s) ditolak basis data", async (_nama, ubah) => {
    const nomor = nomorAcak();
    await buatPengguna(nomor);
    await expect(
      sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES ('Ganda', ${ubah(nomor)}, ${HASH_CONTOH})`.execute(db),
    ).rejects.toMatchObject({ code: "23505", constraint: "pengguna_nomor_hp_unik" });
  });

  it("mengubah nomor menjadi nomor akun lain ditolak", async () => {
    const nomorA = nomorAcak();
    await buatPengguna(nomorA);
    const idB = await buatPengguna();
    await expect(
      sql`UPDATE pengguna SET nomor_hp = ${`+62${nomorA.slice(1)}`} WHERE id = ${idB}`.execute(db),
    ).rejects.toMatchObject({ code: "23505", constraint: "pengguna_nomor_hp_unik" });
  });

  it.each(["0712345678", "08abc", "+6512345678", ""])("nomor tidak sah %j ditolak", async (nomor) => {
    await expect(
      sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES ('Uji', ${nomor}, ${HASH_CONTOH})`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("kata sandi polos (bukan hash Argon2id) ditolak", async () => {
    await expect(
      sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES ('Uji', ${nomorAcak()}, 'rahasia123')`.execute(db),
    ).rejects.toMatchObject({ code: "23514", constraint: "pengguna_kata_sandi_hash_argon2id" });
  });

  it.each([" Budi", "", "x".repeat(101)])("nama tidak sah %j ditolak", async (nama) => {
    await expect(
      sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES (${nama}, ${nomorAcak()}, ${HASH_CONTOH})`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
  });
});

describe("pengguna: status dan alasan (AKS-04, AKS-07)", () => {
  it("akun diblokir wajib punya alasan; akun aktif tidak boleh punya alasan", async () => {
    const id = await buatPengguna();
    await expect(sql`UPDATE pengguna SET status = 'DIBLOKIR' WHERE id = ${id}`.execute(db)).rejects.toMatchObject({
      code: "23514",
      constraint: "pengguna_alasan_sesuai_status",
    });
    await expect(sql`UPDATE pengguna SET alasan_status = 'iseng' WHERE id = ${id}`.execute(db)).rejects.toMatchObject({
      code: "23514",
      constraint: "pengguna_alasan_sesuai_status",
    });
    await expect(
      sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'HP hilang' WHERE id = ${id}`.execute(db),
    ).resolves.toBeDefined();
  });

  it("status di luar AKTIF, DIBLOKIR, NONAKTIF ditolak", async () => {
    const id = await buatPengguna();
    await expect(
      sql`UPDATE pengguna SET status = 'DIHAPUS', alasan_status = 'x' WHERE id = ${id}`.execute(db),
    ).rejects.toMatchObject({ code: "23514", constraint: "pengguna_status_valid" });
  });
});

describe("pengguna: akun tidak bisa dihapus, hanya dinonaktifkan (AKS-07, R04)", () => {
  it("akun yang punya riwayat sesi tidak bisa dihapus", async () => {
    const id = await buatPengguna();
    await buatSesi(id);
    await expect(sql`DELETE FROM pengguna WHERE id = ${id}`.execute(db)).rejects.toMatchObject({
      code: "23001",
      message: "Akun pengguna tidak boleh dihapus. Nonaktifkan akun agar riwayatnya tetap utuh.",
    });
  });

  it("akun yang pernah membuat akun lain tidak bisa dihapus", async () => {
    const idPembuat = await buatPengguna();
    await sql`INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
              VALUES ('Baru', ${nomorAcak()}, ${HASH_CONTOH}, ${idPembuat})`.execute(db);
    await expect(sql`DELETE FROM pengguna WHERE id = ${idPembuat}`.execute(db)).rejects.toMatchObject({ code: "23001" });
  });

  it("akun baru tanpa riwayat pun tidak dihapus (kontrak: akun tidak pernah dihapus)", async () => {
    const id = await buatPengguna();
    await expect(sql`DELETE FROM pengguna WHERE id = ${id}`.execute(db)).rejects.toMatchObject({ code: "23001" });
  });

  it("menonaktifkan akun tetap boleh dan datanya tetap ada", async () => {
    const id = await buatPengguna();
    await buatSesi(id);
    await sql`UPDATE pengguna SET status = 'NONAKTIF', alasan_status = 'Keluar kerja' WHERE id = ${id}`.execute(db);
    const { rows } = await sql<{ status: string }>`SELECT status FROM pengguna WHERE id = ${id}`.execute(db);
    expect(rows[0]?.status).toBe("NONAKTIF");
  });
});

describe("peran_pengguna: satu peran internal per akun", () => {
  it("peran PELANGGAN tidak bisa dipasang ke akun internal", async () => {
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash) VALUES ('Uji', ${nomorAcak()}, ${HASH_CONTOH})
      RETURNING id`.execute(db);
    await expect(
      sql`INSERT INTO peran_pengguna (pengguna_id, peran_id)
          SELECT ${rows[0].id}, id FROM peran WHERE kode = 'PELANGGAN'`.execute(db),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("akun tidak bisa punya dua peran sekaligus", async () => {
    const id = await buatPengguna(nomorAcak(), "ADMIN");
    await expect(
      sql`INSERT INTO peran_pengguna (pengguna_id, peran_id) SELECT ${id}, id FROM peran WHERE kode = 'MANAGER'`.execute(db),
    ).rejects.toMatchObject({ code: "23505", constraint: "peran_pengguna_satu_peran" });
  });

  it("peran yang dipakai akun tidak bisa dihapus", async () => {
    await buatPengguna(nomorAcak(), "DESAINER");
    // ON DELETE RESTRICT menghasilkan restrict_violation (23001).
    await expect(sql`DELETE FROM peran WHERE kode = 'DESAINER'`.execute(db)).rejects.toMatchObject({ code: "23001" });
  });
});

describe("sesi dan perangkat (AKS-04)", () => {
  it("memblokir akun mengakhiri semua sesi aktifnya sebagai DICABUT", async () => {
    const id = await buatPengguna();
    await buatSesi(id);
    await buatSesi(id);
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'HP hilang' WHERE id = ${id}`.execute(db);
    const { rows } = await sql<{ cara_berakhir: string | null; diakhiri: boolean }>`
      SELECT cara_berakhir, diakhiri_pada IS NOT NULL AS diakhiri FROM sesi WHERE pengguna_id = ${id}`.execute(db);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.cara_berakhir === "DICABUT" && r.diakhiri)).toBe(true);
  });

  it("menonaktifkan akun juga mengakhiri semua sesinya", async () => {
    const id = await buatPengguna();
    await buatSesi(id);
    await sql`UPDATE pengguna SET status = 'NONAKTIF', alasan_status = 'Keluar kerja' WHERE id = ${id}`.execute(db);
    const { rows } = await sql<{ n: number }>`
      SELECT count(*)::int AS n FROM sesi WHERE pengguna_id = ${id} AND diakhiri_pada IS NULL`.execute(db);
    expect(rows[0]?.n).toBe(0);
  });

  it("sesi yang sudah berakhir karena KELUAR tidak diubah saat akun diblokir", async () => {
    const id = await buatPengguna();
    const idSesi = await buatSesi(id);
    await sql`UPDATE sesi SET diakhiri_pada = now(), cara_berakhir = 'KELUAR' WHERE id = ${idSesi}`.execute(db);
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'HP hilang' WHERE id = ${id}`.execute(db);
    const { rows } = await sql<{ cara_berakhir: string }>`SELECT cara_berakhir FROM sesi WHERE id = ${idSesi}`.execute(db);
    expect(rows[0]?.cara_berakhir).toBe("KELUAR");
  });

  it.each(["DIBLOKIR", "NONAKTIF"])("sesi baru untuk akun %s ditolak", async (status) => {
    const id = await buatPengguna();
    const { rows } = await sql<{ id: string }>`
      INSERT INTO perangkat (pengguna_id, nama) VALUES (${id}, 'HP uji') RETURNING id`.execute(db);
    await sql`UPDATE pengguna SET status = ${status}, alasan_status = 'uji' WHERE id = ${id}`.execute(db);
    await expect(buatSesi(id, rows[0].id)).rejects.toMatchObject({
      code: "23001",
      message: "Sesi baru ditolak karena akun tidak aktif.",
    });
  });

  it("sesi dengan perangkat milik akun lain ditolak", async () => {
    const idA = await buatPengguna();
    const idB = await buatPengguna();
    const { rows } = await sql<{ id: string }>`
      INSERT INTO perangkat (pengguna_id, nama) VALUES (${idA}, 'HP A') RETURNING id`.execute(db);
    await expect(buatSesi(idB, rows[0].id)).rejects.toMatchObject({ code: "23503" });
  });

  it("hash token harus 32 byte dan unik", async () => {
    const id = await buatPengguna();
    const { rows } = await sql<{ id: string }>`
      INSERT INTO perangkat (pengguna_id, nama) VALUES (${id}, 'HP uji') RETURNING id`.execute(db);
    const idPerangkat = rows[0].id;
    await expect(
      sql`INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
          VALUES (${id}, ${idPerangkat}, ${Buffer.from("token-polos")}, now() + interval '1 day')`.execute(db),
    ).rejects.toMatchObject({ code: "23514" });
    const hash = randomBytes(32);
    await sql`INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
              VALUES (${id}, ${idPerangkat}, ${hash}, now() + interval '1 day')`.execute(db);
    await expect(
      sql`INSERT INTO sesi (pengguna_id, perangkat_id, token_hash, kedaluwarsa_pada)
          VALUES (${id}, ${idPerangkat}, ${hash}, now() + interval '1 day')`.execute(db),
    ).rejects.toMatchObject({ code: "23505", constraint: "sesi_token_hash_unik" });
  });

  it("cara berakhir wajib diisi bersama waktu berakhir", async () => {
    const id = await buatPengguna();
    const idSesi = await buatSesi(id);
    await expect(sql`UPDATE sesi SET diakhiri_pada = now() WHERE id = ${idSesi}`.execute(db)).rejects.toMatchObject({
      code: "23514",
      constraint: "sesi_berakhir_lengkap",
    });
  });

  it("perangkat yang punya sesi tidak bisa dihapus", async () => {
    const id = await buatPengguna();
    await buatSesi(id);
    await expect(sql`DELETE FROM perangkat WHERE pengguna_id = ${id}`.execute(db)).rejects.toMatchObject({
      code: "23001",
    });
  });
});

describe("data awal peran dan hak akses", () => {
  it("memuat 8 peran PRD bagian 2; tujuh peran akun internal sama dengan kontrak", async () => {
    const { rows } = await sql<{ kode: string; akun_internal: boolean }>`
      SELECT kode, akun_internal FROM peran ORDER BY kode`.execute(db);
    expect(rows).toHaveLength(8);
    expect(rows.filter((r) => r.akun_internal).map((r) => r.kode).sort()).toEqual([...skemaPeran.options].sort());
    expect(rows.find((r) => r.kode === "PELANGGAN")?.akun_internal).toBe(false);
  });

  async function pemegang(modul: string, tindakan: string): Promise<string[]> {
    const { rows } = await sql<{ kode: string }>`
      SELECT p.kode FROM hak_akses h JOIN peran p ON p.id = h.peran_id
      WHERE h.modul = ${modul} AND h.tindakan = ${tindakan} ORDER BY p.kode`.execute(db);
    return rows.map((r) => r.kode);
  }

  it("Pengguna (AKS) dan Pengaturan (PGT) hanya untuk Owner (keputusan N16)", async () => {
    for (const tindakan of ["LIHAT", "KELOLA"]) {
      expect(await pemegang("AKS", tindakan)).toEqual(["OWNER"]);
      expect(await pemegang("PGT", tindakan)).toEqual(["OWNER"]);
    }
  });

  it("antrean persetujuan dilihat Owner, Manager, Admin; diputuskan Owner dan Manager (N16, N17)", async () => {
    expect(await pemegang("APV", "LIHAT")).toEqual(["ADMIN", "MANAGER", "OWNER"]);
    expect(await pemegang("APV", "SETUJUI")).toEqual(["MANAGER", "OWNER"]);
  });

  it("verifikasi pembayaran hanya Owner dan Manager (BYR-05); Admin hanya mencatat (BYR-04)", async () => {
    expect(await pemegang("BYR", "SETUJUI")).toEqual(["MANAGER", "OWNER"]);
    expect(await pemegang("BYR", "KELOLA")).toContain("ADMIN");
  });

  it("Desainer, Periklanan, Kepala Produksi, dan Produksi tidak punya akses pembayaran", async () => {
    const { rows } = await sql<{ kode: string }>`
      SELECT DISTINCT p.kode FROM hak_akses h JOIN peran p ON p.id = h.peran_id
      WHERE h.modul IN ('BYR', 'KSR', 'KAS') AND p.kode IN ('DESAINER', 'PERIKLANAN', 'KEPALA_PRODUKSI', 'PRODUKSI')`.execute(
      db,
    );
    expect(rows).toEqual([]);
  });

  it("Pelanggan hanya melihat tautan status dan aplikasi member", async () => {
    const { rows } = await sql<{ modul: string; tindakan: string }>`
      SELECT h.modul, h.tindakan FROM hak_akses h JOIN peran p ON p.id = h.peran_id
      WHERE p.kode = 'PELANGGAN' ORDER BY h.modul`.execute(db);
    expect(rows).toEqual([
      { modul: "MBR", tindakan: "LIHAT" },
      { modul: "TTS", tindakan: "LIHAT" },
    ]);
  });

  it("setiap peran internal punya minimal satu hak akses", async () => {
    const { rows } = await sql<{ kode: string; n: number }>`
      SELECT p.kode, count(h.id)::int AS n FROM peran p LEFT JOIN hak_akses h ON h.peran_id = p.id
      GROUP BY p.kode`.execute(db);
    expect(rows.every((r) => r.n > 0)).toBe(true);
  });

  it("tindakan di luar LIHAT, KELOLA, SETUJUI ditolak", async () => {
    await expect(
      sql`INSERT INTO hak_akses (peran_id, modul, tindakan) SELECT id, 'PSN', 'HAPUS' FROM peran WHERE kode = 'ADMIN'`.execute(
        db,
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
