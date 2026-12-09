import { randomBytes } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  skemaResponsMasuk,
  skemaResponsPendaftaranDuaLangkah,
  skemaSesiBaru,
} from "@/kontrak/akses/kontrak";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { daftarDuaLangkah, verifikasiDuaLangkah, type OpsiDuaLangkah } from "@/modul/akses/dua-langkah";
import { hashKataSandi } from "@/modul/akses/kata-sandi";
import { masuk, periksaSesi } from "@/modul/akses/sesi";
import { hashToken } from "@/modul/akses/token-sesi";
import { dekodeBase32, kodeTotp, langkahWaktu } from "@/modul/akses/totp";
import { GalatAplikasi, type KodeGalat } from "@/umum/galat";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  urutanAuditTerakhir,
} from "../bantuan";

/**
 * TASK-012: verifikasi dua langkah (TOTP) wajib untuk Owner dan Manager (AKS-03).
 * Kriteria: tanpa kode ditolak, kode salah ditolak, kode benar diterima, kode cadangan hanya sekali.
 */

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();

const SANDI = "sandi-uji-panjang-1";
const HP_OWNER = "081200000001";
const HP_MANAGER = "081200000005";

const opsi: OpsiDuaLangkah = { masaSesiHari: 30, kunciRahasia: randomBytes(32) };

/** Penanda catatan audit terakhir sebelum tiap tes; jejak audit tidak bisa dihapus, jadi dibaca yang sesudahnya. */
let penandaAudit = "0";
const audit = () => bacaAuditSetelah(db, penandaAudit);

let idOwner: string;
let idManager: string;

async function harapGalat(janji: Promise<unknown>, kode: KodeGalat): Promise<void> {
  const galat = await janji.then(
    () => null,
    (g: unknown) => g,
  );
  expect(galat).toBeInstanceOf(GalatAplikasi);
  expect((galat as GalatAplikasi).kode).toBe(kode);
}

/** Login kata sandi Owner/Manager; selalu berhenti di langkah verifikasi dua langkah. */
async function tantangan(nomorHp = HP_OWNER) {
  const hasil = await masuk(db, { nomorHp, kataSandi: SANDI, namaPerangkat: "Samsung A55" }, opsi);
  if (hasil.langkah !== "verifikasi_dua_langkah") throw new Error("Owner dan Manager wajib dua langkah.");
  return hasil;
}

/** Daftarkan TOTP lewat tantangan login; kembalikan rahasia yang dibaca dari kunci manual. */
async function daftarkan(nomorHp = HP_OWNER) {
  const { tokenTantangan } = await tantangan(nomorHp);
  const respons = await daftarDuaLangkah(db, { tokenTantangan }, opsi);
  return { tokenTantangan, respons, rahasia: dekodeBase32(respons.kunciManual) };
}

/** Kode TOTP pada langkah waktu sekarang + `geser` (satu langkah = 30 detik). */
const kodePada = (rahasia: Buffer, geser = 0) => kodeTotp(rahasia, langkahWaktu(new Date()) + geser);

/** Daftarkan lalu aktifkan dengan kode pertama, seperti Owner menyelesaikan pendaftaran. */
async function daftarkanDanAktifkan(nomorHp = HP_OWNER) {
  const hasil = await daftarkan(nomorHp);
  // Langkah sebelumnya dipakai agar kode langkah sekarang masih bisa dipakai tes berikutnya.
  const kodeTerpakai = kodePada(hasil.rahasia, -1);
  await verifikasiDuaLangkah(db, { tokenTantangan: hasil.tokenTantangan, kode: kodeTerpakai }, opsi);
  return { ...hasil, kodeTerpakai };
}

async function jumlahSesi(penggunaId: string): Promise<number> {
  const { rows } = await sql<{ n: number }>`
    SELECT count(*)::int AS n FROM sesi WHERE pengguna_id = ${penggunaId} AND diakhiri_pada IS NULL`.execute(db);
  return rows[0].n;
}

async function gagalBerturut(penggunaId: string): Promise<number> {
  const { rows } = await sql<{ n: number }>`
    SELECT gagal_masuk_berturut AS n FROM pengguna WHERE id = ${penggunaId}`.execute(db);
  return rows[0].n;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  idOwner = (await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: HP_OWNER, kataSandi: SANDI })).id;
  const { rows } = await sql<{ id: string }>`
    INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
    VALUES ('Manager Uji', ${HP_MANAGER}, ${await hashKataSandi(SANDI)}, ${idOwner}) RETURNING id`.execute(db);
  idManager = rows[0].id;
  await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
            SELECT ${idManager}, id, ${idOwner} FROM peran WHERE kode = 'MANAGER'`.execute(db);
});

beforeEach(async () => {
  penandaAudit = await urutanAuditTerakhir(db);
  // Setiap tes mulai dari akun tanpa dua langkah, tanpa sesi, dan tanpa hitungan gagal.
  await sql`TRUNCATE kode_cadangan_dua_langkah, dua_langkah_pengguna, tantangan_dua_langkah`.execute(dbMigrasi);
  await sql`UPDATE sesi SET diakhiri_pada = now(), cara_berakhir = 'KELUAR' WHERE diakhiri_pada IS NULL`.execute(db);
  await sql`UPDATE pengguna SET status = 'AKTIF', alasan_status = NULL, gagal_masuk_berturut = 0, terkunci_sampai = NULL`.execute(
    db,
  );
});

afterAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

describe("tantangan dua langkah setelah kata sandi benar", () => {
  it("disimpan sebagai hash SHA-256, bukan token aslinya, dan belum membuat sesi", async () => {
    const { tokenTantangan } = await tantangan();
    const { rows } = await sql<{ n: number }>`
      SELECT count(*)::int AS n FROM tantangan_dua_langkah WHERE token_hash = ${hashToken(tokenTantangan)}`.execute(db);
    expect(rows[0].n).toBe(1);
    const { rows: polos } = await sql<{ n: number }>`
      SELECT count(*)::int AS n FROM tantangan_dua_langkah
      WHERE encode(token_hash, 'escape') LIKE ${"%" + tokenTantangan + "%"}`.execute(db);
    expect(polos[0].n).toBe(0);
    expect(await jumlahSesi(idOwner)).toBe(0);
  });

  it("memberi tahu klien bila akun belum mendaftarkan aplikasi autentikator", async () => {
    const sebelum = await tantangan();
    expect(skemaResponsMasuk.parse(sebelum)).toEqual(sebelum);
    expect(sebelum.perluPendaftaran).toBe(true);
    await daftarkanDanAktifkan();
    expect((await tantangan()).perluPendaftaran).toBe(false);
  });
});

describe("pendaftaran TOTP dengan kode QR dan kode cadangan", () => {
  it("mengembalikan URI otpauth untuk kode QR, kunci manual, dan kode cadangan sesuai kontrak", async () => {
    const { respons, rahasia } = await daftarkan();
    expect(skemaResponsPendaftaranDuaLangkah.parse(respons)).toEqual(respons);
    const uri = new URL(respons.uriOtpauth);
    expect(uri.protocol).toBe("otpauth:");
    expect(dekodeBase32(uri.searchParams.get("secret") ?? "")).toEqual(rahasia);
    expect(respons.kodeCadangan).toHaveLength(10);
    expect((await audit()).map((p) => p.tindakan)).toContain("DUA_LANGKAH_DIDAFTARKAN");
  });

  it("basis data hanya menyimpan rahasia terenkripsi dan hash kode cadangan", async () => {
    const { respons, rahasia } = await daftarkan();
    const { rows } = await sql<{ rahasia_terenkripsi: Buffer }>`
      SELECT rahasia_terenkripsi FROM dua_langkah_pengguna WHERE pengguna_id = ${idOwner}`.execute(db);
    expect(rows[0].rahasia_terenkripsi.includes(rahasia)).toBe(false);
    const { rows: kode } = await sql<{ kode_hash: Buffer }>`
      SELECT k.kode_hash FROM kode_cadangan_dua_langkah k
      JOIN dua_langkah_pengguna d ON d.id = k.dua_langkah_id WHERE d.pengguna_id = ${idOwner}`.execute(db);
    expect(kode).toHaveLength(10);
    for (const { kode_hash } of kode) {
      expect(kode_hash).toHaveLength(32);
      for (const k of respons.kodeCadangan) expect(kode_hash.includes(Buffer.from(k))).toBe(false);
    }
  });

  it("terlarang: pendaftaran ulang saat dua langkah sudah aktif ditolak DUA_LANGKAH_SUDAH_AKTIF", async () => {
    await daftarkanDanAktifkan();
    const { tokenTantangan } = await tantangan();
    await harapGalat(daftarDuaLangkah(db, { tokenTantangan }, opsi), "DUA_LANGKAH_SUDAH_AKTIF");
  });

  it("pendaftaran ulang sebelum aktif mengganti rahasia dan kode cadangan lama", async () => {
    const lama = await daftarkan();
    const baru = await daftarDuaLangkah(db, { tokenTantangan: lama.tokenTantangan }, opsi);
    expect(baru.kunciManual).not.toBe(lama.respons.kunciManual);
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan: lama.tokenTantangan, kode: kodePada(lama.rahasia) }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
    const sesi = await verifikasiDuaLangkah(
      db,
      { tokenTantangan: lama.tokenTantangan, kode: kodePada(dekodeBase32(baru.kunciManual)) },
      opsi,
    );
    expect(sesi.pengguna.id).toBe(idOwner);
  });

  it("terlarang: token tantangan tak dikenal ditolak TANTANGAN_KEDALUWARSA", async () => {
    await harapGalat(daftarDuaLangkah(db, { tokenTantangan: "x".repeat(43) }, opsi), "TANTANGAN_KEDALUWARSA");
  });
});

describe("verifikasi kode TOTP (AKS-03)", () => {
  it("terlarang: tanpa kode ditolak dan tidak ada sesi", async () => {
    const { tokenTantangan } = await daftarkan();
    const galat = await verifikasiDuaLangkah(db, { tokenTantangan }, opsi).catch((g: unknown) => g);
    expect((galat as { name?: string }).name).toBe("ZodError");
    expect(await jumlahSesi(idOwner)).toBe(0);
  });

  it("terlarang: kode salah ditolak KODE_VERIFIKASI_SALAH, tidak ada sesi, dan tercatat", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 5) }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
    expect(await jumlahSesi(idOwner)).toBe(0);
    expect(await gagalBerturut(idOwner)).toBe(1);
    expect((await audit()).at(-1)).toMatchObject({
      tindakan: "DUA_LANGKAH_GAGAL",
      pelakuId: idOwner,
      objekId: idOwner,
      dataSesudah: { gagalMasukBerturut: 1, cara: "TOTP" },
    });
  });

  it("normal: kode benar diterima, sesi 30 hari dibuat, dan sesi itu berlaku", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    const sesi = await verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi);
    expect(skemaSesiBaru.parse(sesi)).toEqual(sesi);
    expect(sesi.pengguna).toEqual({ id: idOwner, nama: "Pemilik", peran: "OWNER" });
    const selisihHari = (Date.parse(sesi.kedaluwarsa) - Date.now()) / 86_400_000;
    expect(selisihHari).toBeGreaterThan(29.9);
    expect(selisihHari).toBeLessThanOrEqual(30);
    expect((await periksaSesi(db, sesi.token)).pelaku).toEqual({ id: idOwner, peran: "OWNER" });
    const { rows } = await sql<{ nama: string }>`
      SELECT p.nama FROM sesi s JOIN perangkat p ON p.id = s.perangkat_id
      WHERE s.token_hash = ${hashToken(sesi.token)}`.execute(db);
    expect(rows[0].nama).toBe("Samsung A55");
    expect((await audit()).map((p) => p.tindakan)).toEqual(
      expect.arrayContaining(["DUA_LANGKAH_DIAKTIFKAN", "MASUK_BERHASIL"]),
    );
  });

  it("Manager juga wajib dan bisa masuk dengan kode benar", async () => {
    const { tokenTantangan, rahasia } = await daftarkan(HP_MANAGER);
    const sesi = await verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi);
    expect(sesi.pengguna.peran).toBe("MANAGER");
    expect(await jumlahSesi(idManager)).toBe(1);
  });

  it("batas: kode satu langkah (30 detik) sebelumnya masih diterima karena selisih jam HP", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    const sesi = await verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, -1) }, opsi);
    expect(sesi.pengguna.id).toBe(idOwner);
  });

  it("terlarang: token tantangan hanya sekali pakai", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    await verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, -1) }, opsi);
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi),
      "TANTANGAN_KEDALUWARSA",
    );
    expect(await jumlahSesi(idOwner)).toBe(1);
  });

  it("terlarang: kode TOTP yang sudah dipakai tidak bisa dipakai lagi di tantangan baru", async () => {
    const { kodeTerpakai } = await daftarkanDanAktifkan();
    const { tokenTantangan } = await tantangan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodeTerpakai }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
  });

  it("batas: tantangan lewat 5 menit ditolak TANTANGAN_KEDALUWARSA", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    await sql`UPDATE tantangan_dua_langkah SET dibuat_pada = now() - interval '6 minutes',
              kedaluwarsa_pada = now() - interval '1 second'
              WHERE token_hash = ${hashToken(tokenTantangan)}`.execute(db);
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi),
      "TANTANGAN_KEDALUWARSA",
    );
  });

  it("tantangan berlaku 5 menit sesuai kontrak", async () => {
    const { kedaluwarsa } = await tantangan();
    const selisihDetik = (Date.parse(kedaluwarsa) - Date.now()) / 1000;
    expect(selisihDetik).toBeGreaterThan(290);
    expect(selisihDetik).toBeLessThanOrEqual(300);
  });

  it("terlarang: akun yang diblokir setelah kata sandi benar tidak mendapat sesi", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    await sql`UPDATE pengguna SET status = 'DIBLOKIR', alasan_status = 'HP hilang' WHERE id = ${idOwner}`.execute(db);
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi),
      "TANTANGAN_KEDALUWARSA",
    );
    expect(await jumlahSesi(idOwner)).toBe(0);
  });
});

describe("kode cadangan sekali pakai", () => {
  it("normal: kode cadangan diterima sekali, lalu ditolak bila dipakai lagi", async () => {
    const { respons } = await daftarkanDanAktifkan();
    const [kodeCadangan] = respons.kodeCadangan;

    const pertama = await tantangan();
    const sesi = await verifikasiDuaLangkah(db, { tokenTantangan: pertama.tokenTantangan, kodeCadangan }, opsi);
    expect(sesi.pengguna.id).toBe(idOwner);
    const catatan = await audit();
    expect(catatan.at(-1)).toMatchObject({
      tindakan: "MASUK_BERHASIL",
      dataSesudah: { cara: "KODE_CADANGAN" },
      namaPerangkat: "Samsung A55",
    });
    expect(catatan).toContainEqual(
      expect.objectContaining({ tindakan: "KODE_CADANGAN_DIPAKAI", dataSesudah: { sisaKodeCadangan: 9 } }),
    );

    const kedua = await tantangan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan: kedua.tokenTantangan, kodeCadangan }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
  });

  it("batas: kode cadangan boleh diketik huruf kecil tanpa tanda hubung", async () => {
    const { respons } = await daftarkanDanAktifkan();
    const kodeCadangan = respons.kodeCadangan[1].replace("-", "").toLowerCase();
    const { tokenTantangan } = await tantangan();
    const sesi = await verifikasiDuaLangkah(db, { tokenTantangan, kodeCadangan }, opsi);
    expect(sesi.pengguna.id).toBe(idOwner);
  });

  it("terlarang: kode cadangan belum berlaku sebelum pendaftaran dikonfirmasi dengan kode TOTP", async () => {
    const { tokenTantangan, respons } = await daftarkan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kodeCadangan: respons.kodeCadangan[0] }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
  });

  it("terlarang: kode cadangan milik akun lain ditolak", async () => {
    const { respons } = await daftarkanDanAktifkan(HP_OWNER);
    await daftarkanDanAktifkan(HP_MANAGER);
    const { tokenTantangan } = await tantangan(HP_MANAGER);
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kodeCadangan: respons.kodeCadangan[0] }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
  });
});

describe("batas salah kode mengikuti kunci gagal masuk (AKS-06)", () => {
  it("lima kali salah berturut-turut mengunci akun dan membatalkan tantangan", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    for (let i = 0; i < 4; i++) {
      await harapGalat(
        verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 10 + i) }, opsi),
        "KODE_VERIFIKASI_SALAH",
      );
    }
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 20) }, opsi),
      "AKUN_TERKUNCI",
    );
    expect((await audit()).map((p) => p.tindakan)).toContain("AKUN_TERKUNCI");
    // Kode benar pun tidak lagi diterima dengan tantangan yang sama.
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi),
      "TANTANGAN_KEDALUWARSA",
    );
    await harapGalat(
      masuk(db, { nomorHp: HP_OWNER, kataSandi: SANDI, namaPerangkat: "Samsung A55" }, opsi),
      "AKUN_TERKUNCI",
    );
  });

  it("terlarang: masuk ulang dengan kata sandi benar tidak mengembalikan hitungan salah kode ke nol", async () => {
    const { rahasia } = await daftarkan();
    for (let i = 0; i < 4; i++) {
      const { tokenTantangan } = await tantangan();
      await harapGalat(
        verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 10 + i) }, opsi),
        "KODE_VERIFIKASI_SALAH",
      );
    }
    expect(await gagalBerturut(idOwner)).toBe(4);
    const { tokenTantangan } = await tantangan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 20) }, opsi),
      "AKUN_TERKUNCI",
    );
  });

  it("kode benar mengembalikan hitungan gagal ke nol", async () => {
    const { tokenTantangan, rahasia } = await daftarkan();
    await harapGalat(
      verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia, 10) }, opsi),
      "KODE_VERIFIKASI_SALAH",
    );
    await verifikasiDuaLangkah(db, { tokenTantangan, kode: kodePada(rahasia) }, opsi);
    expect(await gagalBerturut(idOwner)).toBe(0);
  });
});
