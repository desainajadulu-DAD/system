import { sql, type Kysely, type Transaction } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  skemaPermintaanMasuk,
  skemaPeran,
  type ResponsMasuk,
} from "@/kontrak/akses/kontrak";
import { catatAudit } from "@/modul/audit/catat";
import { buatGalat, type KodeGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { akibatGagalMasuk } from "./aturan-masuk";
import { cocokkanKataSandi, hashKataSandi } from "./kata-sandi";
import { buatToken, hashToken } from "./token-sesi";

/**
 * Login, periksa sesi, dan keluar (TASK-011; AKS-02, AKS-03, AKS-04, AKS-06).
 * Bentuk masukan dan keluaran mengikuti kontrak `server/src/kontrak/akses`.
 */

export interface OpsiSesi {
  /** Masa berlaku sesi dalam hari (keputusan N12, dari `SESI_MASA_BERLAKU_HARI`). */
  masaSesiHari: number;
}

/** Peran yang wajib verifikasi dua langkah sebelum mendapat sesi (AKS-03). */
const PERAN_DUA_LANGKAH = new Set(["OWNER", "MANAGER"]);

/** Masa berlaku token tantangan dua langkah, sama dengan data contoh kontrak (5 menit). */
const LAMA_TANTANGAN_MD = 5 * 60 * 1000;

/** Nama perangkat yang disimpan; nama kosong setelah dipangkas diganti "Perangkat". */
export function namaPerangkatBersih(nama: string): string {
  return nama.trim() || "Perangkat";
}

export interface SesiTersimpan {
  token: string;
  kedaluwarsa: Date;
}

/**
 * Buat perangkat dan sesi baru di dalam transaksi pemanggil. Dipakai login tanpa dua langkah (`masuk`)
 * dan setelah kode dua langkah benar (`verifikasiDuaLangkah`), sehingga keduanya membuat sesi dengan cara sama.
 */
export async function buatSesiBaru(
  trx: Transaction<Basisdata>,
  penggunaId: string,
  namaPerangkat: string,
  masaSesiHari: number,
): Promise<SesiTersimpan> {
  const token = buatToken();
  const { id: perangkatId } = await trx
    .insertInto("perangkat")
    .values({ pengguna_id: penggunaId, nama: namaPerangkatBersih(namaPerangkat), dibuat_oleh: penggunaId })
    .returning("id")
    .executeTakeFirstOrThrow();
  const { kedaluwarsa_pada } = await trx
    .insertInto("sesi")
    .values({
      pengguna_id: penggunaId,
      perangkat_id: perangkatId,
      token_hash: hashToken(token),
      kedaluwarsa_pada: sql<Date>`now() + make_interval(days => ${masaSesiHari})`,
      dibuat_oleh: penggunaId,
    })
    .returning("kedaluwarsa_pada")
    .executeTakeFirstOrThrow();
  await trx.updateTable("pengguna").set({ terakhir_aktif_pada: sql`now()` }).where("id", "=", penggunaId).execute();
  return { token, kedaluwarsa: kedaluwarsa_pada };
}

/**
 * Hash tiruan untuk nomor HP yang tidak terdaftar. Kata sandi tetap dicocokkan agar waktu jawaban
 * sama dengan nomor terdaftar, sehingga penyerang tidak bisa menebak nomor mana yang punya akun.
 */
let hashTiruan: Promise<string> | undefined;
function ambilHashTiruan(): Promise<string> {
  hashTiruan ??= hashKataSandi("bukan-kata-sandi-siapa-pun");
  return hashTiruan;
}

type HasilPercobaan =
  | { jenis: "galat"; kode: KodeGalat }
  | { jenis: "dua_langkah"; tokenTantangan: string; kedaluwarsa: Date; perluPendaftaran: boolean }
  | { jenis: "sesi"; token: string; kedaluwarsa: Date; pengguna: { id: string; nama: string; peran: string } };

/** POST /api/v1/akses/masuk */
export async function masuk(db: Kysely<Basisdata>, permintaan: unknown, opsi: OpsiSesi): Promise<ResponsMasuk> {
  const data = skemaPermintaanMasuk.parse(permintaan);

  // Galat aturan dikembalikan sebagai nilai, bukan dilempar di dalam transaksi, supaya
  // hitungan gagal dan kuncinya tetap tersimpan (lemparan akan membatalkan transaksi).
  const hasil = await denganTransaksi(db, async (trx): Promise<HasilPercobaan> => {
    const akun = await trx
      .selectFrom("pengguna as p")
      .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
      .innerJoin("peran as r", "r.id", "pp.peran_id")
      .select([
        "p.id",
        "p.nama",
        "p.kata_sandi_hash",
        "p.status",
        "p.gagal_masuk_berturut",
        "p.terkunci_sampai",
        "r.kode as peran",
        sql<Date>`now()`.as("sekarang"),
      ])
      .where("p.nomor_hp", "=", sql<string>`normalisasi_nomor_hp(${data.nomorHp})`)
      .forUpdate("p")
      .executeTakeFirst();

    if (!akun) {
      await cocokkanKataSandi(data.kataSandi, await ambilHashTiruan());
      return { jenis: "galat", kode: "KREDENSIAL_SALAH" };
    }

    const { sekarang } = akun;
    if (akun.terkunci_sampai !== null && akun.terkunci_sampai > sekarang) {
      return { jenis: "galat", kode: "AKUN_TERKUNCI" };
    }

    if (!(await cocokkanKataSandi(data.kataSandi, akun.kata_sandi_hash))) {
      const akibat = akibatGagalMasuk(akun.gagal_masuk_berturut, sekarang);
      await trx
        .updateTable("pengguna")
        .set({ gagal_masuk_berturut: akibat.gagalBerturut, terkunci_sampai: akibat.terkunciSampai })
        .where("id", "=", akun.id)
        .execute();
      // Transaksi ini tetap disimpan walau login ditolak, jadi catatan gagal masuk dan kunci ikut tersimpan.
      await catatAudit(trx, {
        tindakan: "MASUK_GAGAL",
        pelakuId: akun.id,
        jenisObjek: "pengguna",
        objekId: akun.id,
        dataSesudah: { gagalMasukBerturut: akun.gagal_masuk_berturut + 1 },
        namaPerangkat: namaPerangkatBersih(data.namaPerangkat),
      });
      if (akibat.terkunciSampai === null) return { jenis: "galat", kode: "KREDENSIAL_SALAH" };
      await catatAudit(trx, {
        tindakan: "AKUN_TERKUNCI",
        pelakuId: akun.id,
        jenisObjek: "pengguna",
        objekId: akun.id,
        dataSesudah: { terkunciSampai: waktuWib(akibat.terkunciSampai) },
      });
      return { jenis: "galat", kode: "AKUN_TERKUNCI" };
    }

    // Status akun baru diungkap setelah kata sandi terbukti benar.
    if (akun.status === "DIBLOKIR") return { jenis: "galat", kode: "AKUN_DIBLOKIR" };
    if (akun.status === "NONAKTIF") return { jenis: "galat", kode: "AKUN_NONAKTIF" };

    if (PERAN_DUA_LANGKAH.has(akun.peran)) {
      // Owner dan Manager belum mendapat sesi; token tantangan sekali pakai disimpan sebagai hash (TASK-012).
      // Hitungan gagal sengaja tidak dinolkan di sini: baru nol setelah kode dua langkah benar, sehingga
      // salah kode tidak bisa diulang tanpa batas dengan masuk ulang memakai kata sandi yang sudah diketahui.
      const tokenTantangan = buatToken();
      const kedaluwarsa = new Date(sekarang.getTime() + LAMA_TANTANGAN_MD);
      await trx
        .insertInto("tantangan_dua_langkah")
        .values({
          pengguna_id: akun.id,
          token_hash: hashToken(tokenTantangan),
          nama_perangkat: namaPerangkatBersih(data.namaPerangkat),
          dibuat_pada: sekarang,
          kedaluwarsa_pada: kedaluwarsa,
          dibuat_oleh: akun.id,
        })
        .execute();
      const terdaftar = await trx
        .selectFrom("dua_langkah_pengguna")
        .select("id")
        .where("pengguna_id", "=", akun.id)
        .where("aktif_pada", "is not", null)
        .executeTakeFirst();
      return { jenis: "dua_langkah", tokenTantangan, kedaluwarsa, perluPendaftaran: terdaftar === undefined };
    }

    await trx
      .updateTable("pengguna")
      .set({ gagal_masuk_berturut: 0, terkunci_sampai: null })
      .where("id", "=", akun.id)
      .execute();
    const sesiBaru = await buatSesiBaru(trx, akun.id, data.namaPerangkat, opsi.masaSesiHari);
    await catatAudit(trx, {
      tindakan: "MASUK_BERHASIL",
      pelakuId: akun.id,
      jenisObjek: "pengguna",
      objekId: akun.id,
      namaPerangkat: namaPerangkatBersih(data.namaPerangkat),
    });
    return {
      jenis: "sesi",
      token: sesiBaru.token,
      kedaluwarsa: sesiBaru.kedaluwarsa,
      pengguna: { id: akun.id, nama: akun.nama, peran: akun.peran },
    };
  });

  switch (hasil.jenis) {
    case "galat":
      throw buatGalat(hasil.kode);
    case "dua_langkah":
      return {
        langkah: "verifikasi_dua_langkah",
        tokenTantangan: hasil.tokenTantangan,
        kedaluwarsa: waktuWib(hasil.kedaluwarsa),
        perluPendaftaran: hasil.perluPendaftaran,
      };
    case "sesi":
      return {
        langkah: "selesai",
        sesi: {
          token: hasil.token,
          kedaluwarsa: waktuWib(hasil.kedaluwarsa),
          pengguna: { ...hasil.pengguna, peran: skemaPeran.parse(hasil.pengguna.peran) },
        },
      };
  }
}

export interface SesiBerlaku {
  sesiId: string;
  /** Nama perangkat sesi ini, disalin ke jejak audit tindakan yang dilakukan lewat sesi ini (APV-03). */
  namaPerangkat: string;
  /** Data akun pemilik sesi, untuk pemeriksaan hak akses di endpoint. */
  pelaku: { id: string; peran: string };
  /** Isi respons GET /api/v1/akses/sesi. */
  respons: {
    kedaluwarsa: string;
    pengguna: { id: string; nama: string; peran: ReturnType<typeof skemaPeran.parse> };
  };
}

/**
 * Periksa token pada setiap permintaan. Sesi yang dicabut Owner ditolak `SESI_DICABUT` (AKS-04);
 * token tak dikenal, sesi yang sudah keluar, dan sesi kedaluwarsa ditolak `SESI_KEDALUWARSA`.
 */
export async function periksaSesi(db: Kysely<Basisdata>, token: string | null): Promise<SesiBerlaku> {
  if (token === null || token === "") throw buatGalat("SESI_KEDALUWARSA");

  const sesi = await db
    .selectFrom("sesi as s")
    .innerJoin("pengguna as p", "p.id", "s.pengguna_id")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .innerJoin("perangkat as pr", "pr.id", "s.perangkat_id")
    .select([
      "s.id",
      "pr.nama as nama_perangkat",
      "s.kedaluwarsa_pada",
      "s.cara_berakhir",
      "p.id as pengguna_id",
      "p.nama",
      "r.kode as peran",
      sql<boolean>`s.kedaluwarsa_pada > now()`.as("belum_kedaluwarsa"),
    ])
    .where("s.token_hash", "=", hashToken(token))
    .executeTakeFirst();

  if (!sesi) throw buatGalat("SESI_KEDALUWARSA");
  if (sesi.cara_berakhir === "DICABUT") throw buatGalat("SESI_DICABUT");
  if (sesi.cara_berakhir !== null || !sesi.belum_kedaluwarsa) throw buatGalat("SESI_KEDALUWARSA");

  await db.updateTable("sesi").set({ terakhir_dipakai_pada: sql`now()` }).where("id", "=", sesi.id).execute();
  await db
    .updateTable("pengguna")
    .set({ terakhir_aktif_pada: sql`now()` })
    .where("id", "=", sesi.pengguna_id)
    .execute();

  const peran = skemaPeran.parse(sesi.peran);
  return {
    sesiId: sesi.id,
    namaPerangkat: sesi.nama_perangkat,
    pelaku: { id: sesi.pengguna_id, peran },
    respons: {
      kedaluwarsa: waktuWib(sesi.kedaluwarsa_pada),
      pengguna: { id: sesi.pengguna_id, nama: sesi.nama, peran },
    },
  };
}

/** POST /api/v1/akses/keluar — akhiri sesi ini. Token yang sudah tidak berlaku tetap dijawab berhasil. */
export async function keluar(db: Kysely<Basisdata>, token: string | null): Promise<{ status: "keluar" }> {
  if (token !== null && token !== "") {
    await db
      .updateTable("sesi")
      .set({
        diakhiri_pada: sql`now()`,
        cara_berakhir: "KELUAR",
        diubah_pada: sql`now()`,
        versi: sql`versi + 1`,
      })
      .where("token_hash", "=", hashToken(token))
      .where("diakhiri_pada", "is", null)
      .execute();
  }
  return { status: "keluar" };
}
