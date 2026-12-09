import { sql, type Kysely, type Transaction } from "kysely";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  skemaPeran,
  skemaPermintaanDuaLangkah,
  skemaPermintaanPendaftaranDuaLangkah,
  type ResponsPendaftaranDuaLangkah,
  type SesiBaru,
} from "@/kontrak/akses/kontrak";
import { catatAudit } from "@/modul/audit/catat";
import { buatGalat, type KodeGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { akibatGagalMasuk } from "./aturan-masuk";
import {
  buatKodeCadangan,
  dekripsiRahasia,
  enkripsiRahasia,
  hashKodeCadangan,
} from "./rahasia-dua-langkah";
import { buatSesiBaru, type OpsiSesi } from "./sesi";
import { hashToken } from "./token-sesi";
import { buatRahasiaTotp, cariLangkahCocok, enkodeBase32, uriOtpauth } from "./totp";

/**
 * Verifikasi dua langkah Owner dan Manager (TASK-012; AKS-03).
 *
 * Alur: `masuk` (kata sandi benar) → token tantangan 5 menit → bila belum terdaftar, `daftarDuaLangkah`
 * memberi kode QR dan kode cadangan → `verifikasiDuaLangkah` dengan kode TOTP (atau kode cadangan) → sesi.
 * Salah kode dihitung bersama salah kata sandi (aturan kunci AKS-06, keputusan terbuka N21).
 */

export interface OpsiDuaLangkah extends OpsiSesi {
  /** Kunci AES-256 (32 byte) dari `DUA_LANGKAH_KUNCI` untuk membuka rahasia TOTP. */
  kunciRahasia: Buffer;
}

interface Tantangan {
  id: string;
  pengguna_id: string;
  nama_perangkat: string;
  nama: string;
  peran: string;
  gagal_masuk_berturut: number;
  sekarang: Date;
}

/**
 * Ambil dan kunci tantangan yang masih berlaku beserta akunnya. Token tak dikenal, sudah dipakai,
 * lewat 5 menit, atau milik akun yang kini tidak aktif/terkunci dianggap kedaluwarsa: pengguna diminta
 * masuk lagi, dan saat itulah alasan sebenarnya (misalnya akun diblokir) ditampilkan.
 */
async function ambilTantanganBerlaku(trx: Transaction<Basisdata>, tokenTantangan: string): Promise<Tantangan | null> {
  const tantangan = await trx
    .selectFrom("tantangan_dua_langkah as t")
    .innerJoin("pengguna as p", "p.id", "t.pengguna_id")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select([
      "t.id",
      "t.pengguna_id",
      "t.nama_perangkat",
      "p.nama",
      "r.kode as peran",
      "p.gagal_masuk_berturut",
      sql<Date>`now()`.as("sekarang"),
      sql<boolean>`t.dipakai_pada IS NULL AND t.kedaluwarsa_pada > now()
        AND p.status = 'AKTIF' AND (p.terkunci_sampai IS NULL OR p.terkunci_sampai <= now())`.as("berlaku"),
    ])
    .where("t.token_hash", "=", hashToken(tokenTantangan))
    .forUpdate(["t", "p"])
    .executeTakeFirst();
  if (!tantangan?.berlaku) return null;
  return tantangan;
}

/** POST /api/v1/akses/dua-langkah/pendaftaran — rahasia TOTP baru (kode QR) dan kode cadangan. */
export async function daftarDuaLangkah(
  db: Kysely<Basisdata>,
  permintaan: unknown,
  opsi: OpsiDuaLangkah,
): Promise<ResponsPendaftaranDuaLangkah> {
  const data = skemaPermintaanPendaftaranDuaLangkah.parse(permintaan);

  return denganTransaksi(db, async (trx) => {
    const tantangan = await ambilTantanganBerlaku(trx, data.tokenTantangan);
    if (!tantangan) throw buatGalat("TANTANGAN_KEDALUWARSA");

    const lama = await trx
      .selectFrom("dua_langkah_pengguna")
      .select(["id", "aktif_pada"])
      .where("pengguna_id", "=", tantangan.pengguna_id)
      .forUpdate()
      .executeTakeFirst();
    if (lama?.aktif_pada) throw buatGalat("DUA_LANGKAH_SUDAH_AKTIF");

    const rahasia = buatRahasiaTotp();
    const rahasiaTerenkripsi = enkripsiRahasia(opsi.kunciRahasia, rahasia);
    let duaLangkahId: string;
    if (lama) {
      // Pendaftaran yang belum dikonfirmasi diganti seluruhnya: rahasia baru dan kode cadangan baru.
      await trx.deleteFrom("kode_cadangan_dua_langkah").where("dua_langkah_id", "=", lama.id).execute();
      await trx
        .updateTable("dua_langkah_pengguna")
        .set({
          rahasia_terenkripsi: rahasiaTerenkripsi,
          langkah_terakhir: null,
          diubah_pada: sql`now()`,
          diubah_oleh: tantangan.pengguna_id,
          versi: sql`versi + 1`,
        })
        .where("id", "=", lama.id)
        .execute();
      duaLangkahId = lama.id;
    } else {
      ({ id: duaLangkahId } = await trx
        .insertInto("dua_langkah_pengguna")
        .values({
          pengguna_id: tantangan.pengguna_id,
          rahasia_terenkripsi: rahasiaTerenkripsi,
          dibuat_oleh: tantangan.pengguna_id,
        })
        .returning("id")
        .executeTakeFirstOrThrow());
    }

    const kodeCadangan = buatKodeCadangan();
    await trx
      .insertInto("kode_cadangan_dua_langkah")
      .values(
        kodeCadangan.map((kode) => ({
          dua_langkah_id: duaLangkahId,
          kode_hash: hashKodeCadangan(kode),
          dibuat_oleh: tantangan.pengguna_id,
        })),
      )
      .execute();

    await catatAudit(trx, {
      tindakan: "DUA_LANGKAH_DIDAFTARKAN",
      pelakuId: tantangan.pengguna_id,
      jenisObjek: "pengguna",
      objekId: tantangan.pengguna_id,
      namaPerangkat: tantangan.nama_perangkat,
    });

    const base32 = enkodeBase32(rahasia);
    return {
      uriOtpauth: uriOtpauth({ rahasia, namaAkun: tantangan.nama }),
      kunciManual: base32.match(/.{1,4}/g)?.join(" ") ?? base32,
      kodeCadangan,
    };
  });
}

type CaraVerifikasi = "TOTP" | "KODE_CADANGAN";

type HasilVerifikasi =
  | { jenis: "galat"; kode: KodeGalat }
  | { jenis: "sesi"; sesi: SesiBaru };

/** Periksa kode TOTP atau kode cadangan; kode yang benar langsung ditandai terpakai. */
async function periksaKode(
  trx: Transaction<Basisdata>,
  tantangan: Tantangan,
  data: { kode: string } | { kodeCadangan: string },
  opsi: OpsiDuaLangkah,
): Promise<{ cara: CaraVerifikasi; baruAktif: boolean; sisaKodeCadangan?: number } | null> {
  const duaLangkah = await trx
    .selectFrom("dua_langkah_pengguna")
    .select(["id", "rahasia_terenkripsi", "aktif_pada", "langkah_terakhir"])
    .where("pengguna_id", "=", tantangan.pengguna_id)
    .forUpdate()
    .executeTakeFirst();
  if (!duaLangkah) return null;

  if ("kode" in data) {
    const rahasia = dekripsiRahasia(opsi.kunciRahasia, duaLangkah.rahasia_terenkripsi);
    const langkahTerakhir = duaLangkah.langkah_terakhir === null ? null : Number(duaLangkah.langkah_terakhir);
    const langkah = cariLangkahCocok(rahasia, data.kode, tantangan.sekarang, langkahTerakhir);
    if (langkah === null) return null;
    await trx
      .updateTable("dua_langkah_pengguna")
      .set({
        langkah_terakhir: langkah,
        aktif_pada: duaLangkah.aktif_pada ?? tantangan.sekarang,
        diubah_pada: sql`now()`,
        diubah_oleh: tantangan.pengguna_id,
        versi: sql`versi + 1`,
      })
      .where("id", "=", duaLangkah.id)
      .execute();
    return { cara: "TOTP", baruAktif: duaLangkah.aktif_pada === null };
  }

  // Kode cadangan baru berlaku setelah pendaftaran dikonfirmasi dengan kode TOTP pertama.
  if (duaLangkah.aktif_pada === null) return null;
  const terpakai = await trx
    .updateTable("kode_cadangan_dua_langkah")
    .set({
      dipakai_pada: sql`now()`,
      diubah_pada: sql`now()`,
      diubah_oleh: tantangan.pengguna_id,
      versi: sql`versi + 1`,
    })
    .where("dua_langkah_id", "=", duaLangkah.id)
    .where("kode_hash", "=", hashKodeCadangan(data.kodeCadangan))
    .where("dipakai_pada", "is", null)
    .executeTakeFirst();
  if (Number(terpakai.numUpdatedRows) === 0) return null;
  const { sisa } = await trx
    .selectFrom("kode_cadangan_dua_langkah")
    .select(sql<number>`count(*)::int`.as("sisa"))
    .where("dua_langkah_id", "=", duaLangkah.id)
    .where("dipakai_pada", "is", null)
    .executeTakeFirstOrThrow();
  return { cara: "KODE_CADANGAN", baruAktif: false, sisaKodeCadangan: sisa };
}

/** POST /api/v1/akses/dua-langkah — kode benar membuat sesi baru (AKS-03). */
export async function verifikasiDuaLangkah(
  db: Kysely<Basisdata>,
  permintaan: unknown,
  opsi: OpsiDuaLangkah,
): Promise<SesiBaru> {
  const data = skemaPermintaanDuaLangkah.parse(permintaan);

  // Seperti `masuk`, galat aturan dikembalikan sebagai nilai agar hitungan gagal dan kunci tetap tersimpan.
  const hasil = await denganTransaksi(db, async (trx): Promise<HasilVerifikasi> => {
    const tantangan = await ambilTantanganBerlaku(trx, data.tokenTantangan);
    if (!tantangan) return { jenis: "galat", kode: "TANTANGAN_KEDALUWARSA" };
    const { pengguna_id: penggunaId } = tantangan;

    const cocok = await periksaKode(trx, tantangan, data, opsi);
    if (!cocok) {
      const akibat = akibatGagalMasuk(tantangan.gagal_masuk_berturut, tantangan.sekarang);
      await trx
        .updateTable("pengguna")
        .set({ gagal_masuk_berturut: akibat.gagalBerturut, terkunci_sampai: akibat.terkunciSampai })
        .where("id", "=", penggunaId)
        .execute();
      // Seperti salah kata sandi, transaksi tetap disimpan sehingga catatan ini ikut tersimpan.
      await catatAudit(trx, {
        tindakan: "DUA_LANGKAH_GAGAL",
        pelakuId: penggunaId,
        jenisObjek: "pengguna",
        objekId: penggunaId,
        dataSesudah: {
          gagalMasukBerturut: tantangan.gagal_masuk_berturut + 1,
          cara: "kode" in data ? "TOTP" : "KODE_CADANGAN",
        },
        namaPerangkat: tantangan.nama_perangkat,
      });
      if (akibat.terkunciSampai === null) return { jenis: "galat", kode: "KODE_VERIFIKASI_SALAH" };
      // Akun terkunci: tantangan ini batal, jadi setelah kunci habis pengguna wajib masuk lagi dengan kata sandi.
      await trx
        .updateTable("tantangan_dua_langkah")
        .set({ dipakai_pada: sql`now()`, diubah_pada: sql`now()`, diubah_oleh: penggunaId, versi: sql`versi + 1` })
        .where("id", "=", tantangan.id)
        .execute();
      await catatAudit(trx, {
        tindakan: "AKUN_TERKUNCI",
        pelakuId: penggunaId,
        jenisObjek: "pengguna",
        objekId: penggunaId,
        dataSesudah: { terkunciSampai: waktuWib(akibat.terkunciSampai) },
      });
      return { jenis: "galat", kode: "AKUN_TERKUNCI" };
    }

    await trx
      .updateTable("tantangan_dua_langkah")
      .set({ dipakai_pada: sql`now()`, diubah_pada: sql`now()`, diubah_oleh: penggunaId, versi: sql`versi + 1` })
      .where("id", "=", tantangan.id)
      .execute();
    await trx
      .updateTable("pengguna")
      .set({ gagal_masuk_berturut: 0, terkunci_sampai: null })
      .where("id", "=", penggunaId)
      .execute();
    const sesi = await buatSesiBaru(trx, penggunaId, tantangan.nama_perangkat, opsi.masaSesiHari);

    const objek = { pelakuId: penggunaId, jenisObjek: "pengguna", objekId: penggunaId } as const;
    if (cocok.baruAktif) {
      await catatAudit(trx, { ...objek, tindakan: "DUA_LANGKAH_DIAKTIFKAN", namaPerangkat: tantangan.nama_perangkat });
    }
    if (cocok.sisaKodeCadangan !== undefined) {
      await catatAudit(trx, {
        ...objek,
        tindakan: "KODE_CADANGAN_DIPAKAI",
        dataSesudah: { sisaKodeCadangan: cocok.sisaKodeCadangan },
        namaPerangkat: tantangan.nama_perangkat,
      });
    }
    await catatAudit(trx, {
      ...objek,
      tindakan: "MASUK_BERHASIL",
      dataSesudah: { cara: cocok.cara },
      namaPerangkat: tantangan.nama_perangkat,
    });

    return {
      jenis: "sesi",
      sesi: {
        token: sesi.token,
        kedaluwarsa: waktuWib(sesi.kedaluwarsa),
        pengguna: { id: penggunaId, nama: tantangan.nama, peran: skemaPeran.parse(tantangan.peran) },
      },
    };
  });

  if (hasil.jenis === "galat") throw buatGalat(hasil.kode);
  return hasil.sesi;
}
