import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriPersetujuanServer } from "@/app/(kelola)/persetujuan/_data/repositori-persetujuan-server";
import type { Pelaku } from "@/app/(kelola)/_umum/peran-contoh";
import { denganTransaksi } from "@/db/transaksi";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { ajukanPersetujuan } from "@/modul/persetujuan/ajukan";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses } from "../bantuan";

/**
 * TASK-016 KB-K: layar antrean persetujuan (TASK-018) dengan sumber data `api` memakai layanan server yang sama
 * dengan `/api/v1/persetujuan`, dengan hak akses yang sama.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const pelaku = new Map<string, Pelaku>();
const repo = buatRepositoriPersetujuanServer();
let idPermintaan = "";

const orang = (peran: string): Pelaku => {
  const p = pelaku.get(peran);
  if (p === undefined) throw new Error(peran);
  return p;
};

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  pelaku.set("OWNER", { id: owner.id, nama: "Pemilik", peran: "OWNER" });
  let nomor = 90;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"] as const) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    pelaku.set(peran, { id: rows[0].id, nama: `Uji ${peran}`, peran });
  }
  // Angka uji fiktif: di atas batas awal pengaturan sehingga masuk antrean.
  const hasil = await denganTransaksi(db, (trx) =>
    ajukanPersetujuan(trx, orang("ADMIN"), {
      jenis: "DISKON",
      ringkasan: "Diskon penawaran uji",
      nominalRp: 50_000,
      rujukan: { jenis: "PENAWARAN", id: randomUUID(), nomor: "PNW-UJI-0001" },
      rincian: [],
      lampiran: [],
    }),
  );
  if (!hasil.perluPersetujuan) throw new Error("Permintaan uji seharusnya masuk antrean.");
  idPermintaan = hasil.id;
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("repositori persetujuan sumber api", () => {
  it("Owner, Manager, dan Admin pemohon melihat permintaan; Desainer ditolak", async () => {
    for (const peran of ["OWNER", "MANAGER", "ADMIN"]) {
      const hasil = await repo.daftar(orang(peran));
      expect(hasil.ok && hasil.data.map((p) => p.id), peran).toEqual([idPermintaan]);
    }
    expect(await repo.daftar(orang("DESAINER"))).toMatchObject({ ok: false, status: 403 });
  });

  it("Admin tidak memutuskan; Manager memeriksa lalu Owner menyetujui", async () => {
    expect(await repo.putuskan(orang("ADMIN"), idPermintaan, { keputusan: "SETUJU", alasan: null })).toMatchObject({ ok: false, status: 403 });
    const manager = await repo.putuskan(orang("MANAGER"), idPermintaan, { keputusan: "SETUJU", alasan: null });
    expect(manager.ok && manager.data.status).toBe("MENUNGGU");
    const owner = await repo.putuskan(orang("OWNER"), idPermintaan, { keputusan: "SETUJU", alasan: null });
    expect(owner.ok && owner.data.status).toBe("DISETUJUI");
    const detail = await repo.detail(orang("ADMIN"), idPermintaan);
    expect(detail.ok && detail.data.langkah.map((l) => l.status)).toEqual(["SETUJU", "SETUJU"]);
  });

  it("permintaan yang tidak ada dijawab 404", async () => {
    expect(await repo.detail(orang("OWNER"), randomUUID())).toMatchObject({ ok: false, status: 404 });
  });
});
