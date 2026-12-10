import { randomBytes } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import {
  skemaPeran,
  skemaPermintaanDuaLangkah,
  skemaPermintaanPendaftaranDuaLangkah,
  skemaResponsPendaftaranDuaLangkah,
  skemaSesiBaru,
  type SesiBaru,
} from "@/kontrak/akses/kontrak";
import type { z } from "zod";

type ResponsPendaftaranDuaLangkah = z.infer<typeof skemaResponsPendaftaranDuaLangkah>;
import { buatGalat, validasi, type KodeGalat } from "@/umum/galat";
import {
  auditAkun,
  BATAS_GAGAL_MASUK,
  buatSesi,
  hashToken,
  kunciPenguncian,
  MENIT_KUNCI,
  tulisPenguncian,
} from "./sesi";
import {
  base32,
  buatKodeCadangan,
  cocokkanTotp,
  dekripsiRahasia,
  enkripsiRahasia,
  hashKodeCadangan,
  JUMLAH_KODE_CADANGAN,
  PANJANG_RAHASIA,
  uriOtpauth,
} from "./totp";

/**
 * Verifikasi dua langkah TOTP untuk Owner dan Manager (TASK-012; F-011; AKS-03).
 *
 * Alur: masuk (kata sandi benar) → token tantangan → bila belum terdaftar, pendaftaran (kode QR dan kode cadangan)
 * → kode pertama yang benar mengaktifkan dua langkah dan memberi sesi. Kode salah ikut dihitung penguncian
 * 5 kali gagal (AKS-06), sama seperti kata sandi salah.
 */

const POLA_KODE_TOTP = /^\d{6}$/;

/** Tantangan yang masih berlaku, dikunci agar tidak dipakai dua kali bersamaan. */
async function ambilTantangan(trx: Transaction<Basisdata>, token: string) {
  const tantangan = await trx
    .selectFrom("tantangan_dua_langkah")
    .select(["id", "pengguna_id", "nama_perangkat"])
    .where("token_hash", "=", hashToken(token))
    .where("dipakai_pada", "is", null)
    .where("kedaluwarsa_pada", ">", sql<Date>`now()`)
    .forUpdate()
    .executeTakeFirst();
  if (!tantangan) throw buatGalat("TANTANGAN_KEDALUWARSA");
  return tantangan;
}

/** POST /api/v1/akses/dua-langkah/pendaftaran. */
export async function daftarDuaLangkah(
  db: Kysely<Basisdata>,
  masukan: unknown,
  kunci: Buffer,
): Promise<ResponsPendaftaranDuaLangkah> {
  const { tokenTantangan } = validasi(skemaPermintaanPendaftaranDuaLangkah, masukan);
  const hasil = await denganTransaksi(db, async (trx) => {
    const { pengguna_id: penggunaId, nama_perangkat: perangkat } = await ambilTantangan(trx, tokenTantangan);
    const akun = await trx.selectFrom("pengguna").select("nama").where("id", "=", penggunaId).executeTakeFirstOrThrow();
    const ada = await trx
      .selectFrom("dua_langkah")
      .select("aktif_pada")
      .where("pengguna_id", "=", penggunaId)
      .forUpdate()
      .executeTakeFirst();
    if (ada?.aktif_pada) throw buatGalat("DUA_LANGKAH_SUDAH_AKTIF");

    const rahasia = randomBytes(PANJANG_RAHASIA);
    const terenkripsi = enkripsiRahasia(kunci, rahasia, penggunaId);
    await trx
      .insertInto("dua_langkah")
      .values({ pengguna_id: penggunaId, rahasia_terenkripsi: terenkripsi, dibuat_oleh: penggunaId })
      .onConflict((oc) =>
        oc.column("pengguna_id").doUpdateSet({
          rahasia_terenkripsi: terenkripsi,
          langkah_terakhir: null,
          diubah_pada: sql<Date>`now()`,
          diubah_oleh: penggunaId,
          versi: sql<number>`dua_langkah.versi + 1`,
        }),
      )
      .execute();

    // Kode cadangan dari pendaftaran sebelumnya tidak berlaku lagi (tidak dihapus).
    await trx
      .updateTable("kode_cadangan")
      .set({
        dibatalkan_pada: sql<Date>`now()`,
        diubah_pada: sql<Date>`now()`,
        diubah_oleh: penggunaId,
        versi: sql<number>`versi + 1`,
      })
      .where("pengguna_id", "=", penggunaId)
      .where("dipakai_pada", "is", null)
      .where("dibatalkan_pada", "is", null)
      .execute();
    const kodeCadangan = Array.from({ length: JUMLAH_KODE_CADANGAN }, buatKodeCadangan);
    await trx
      .insertInto("kode_cadangan")
      .values(
        kodeCadangan.map((kode) => ({
          pengguna_id: penggunaId,
          kode_hash: hashKodeCadangan(kode),
          dibuat_oleh: penggunaId,
        })),
      )
      .execute();

    // Rahasia dan kode cadangan tidak pernah masuk jejak audit.
    await auditAkun(trx, "DUA_LANGKAH_DIDAFTARKAN", penggunaId, penggunaId, { perangkat });
    return {
      penggunaId,
      respons: { uriOtpauth: uriOtpauth(rahasia, akun.nama), rahasia: base32(rahasia), kodeCadangan },
    };
  });
  return skemaResponsPendaftaranDuaLangkah.parse(hasil.respons);
}

type HasilVerifikasi = { ok: true; sesi: SesiBaru } | { ok: false; kode: KodeGalat };

/** POST /api/v1/akses/dua-langkah. `waktuMs` hanya diganti oleh tes. */
export async function verifikasiDuaLangkah(
  db: Kysely<Basisdata>,
  masukan: unknown,
  kunci: Buffer,
  waktuMs: number = Date.now(),
): Promise<SesiBaru> {
  const data = validasi(skemaPermintaanDuaLangkah, masukan);

  const hasil = await denganTransaksi(db, async (trx): Promise<HasilVerifikasi> => {
    const tantangan = await ambilTantangan(trx, data.tokenTantangan);
    const penggunaId = tantangan.pengguna_id;
    const perangkat = tantangan.nama_perangkat;
    const penguncian = await kunciPenguncian(trx, penggunaId);
    if (penguncian.terkunci) return { ok: false, kode: "AKUN_TERKUNCI" };

    const akun = await trx
      .selectFrom("pengguna as p")
      .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
      .innerJoin("peran as r", "r.id", "pp.peran_id")
      .select(["p.nama", "p.status", "r.kode as peran"])
      .where("p.id", "=", penggunaId)
      .executeTakeFirstOrThrow();
    if (akun.status === "DIBLOKIR") return { ok: false, kode: "AKUN_DIBLOKIR" };
    if (akun.status === "NONAKTIF") return { ok: false, kode: "AKUN_NONAKTIF" };

    const dl = await trx
      .selectFrom("dua_langkah")
      .select(["rahasia_terenkripsi", "aktif_pada", "langkah_terakhir"])
      .where("pengguna_id", "=", penggunaId)
      .forUpdate()
      .executeTakeFirst();
    if (!dl) return { ok: false, kode: "DUA_LANGKAH_BELUM_AKTIF" };

    let langkahBaru: number | null = null;
    let benar = false;
    if (POLA_KODE_TOTP.test(data.kode)) {
      const rahasia = dekripsiRahasia(kunci, dl.rahasia_terenkripsi, penggunaId);
      const terakhir = dl.langkah_terakhir === null ? null : Number(dl.langkah_terakhir);
      langkahBaru = cocokkanTotp(rahasia, data.kode, waktuMs, terakhir);
      benar = langkahBaru !== null;
    } else if (dl.aktif_pada !== null) {
      // Kode cadangan hanya berlaku setelah pendaftaran dikonfirmasi, dan hanya sekali.
      const dipakai = await trx
        .updateTable("kode_cadangan")
        .set({
          dipakai_pada: sql<Date>`now()`,
          diubah_pada: sql<Date>`now()`,
          diubah_oleh: penggunaId,
          versi: sql<number>`versi + 1`,
        })
        .where("pengguna_id", "=", penggunaId)
        .where("kode_hash", "=", hashKodeCadangan(data.kode))
        .where("dipakai_pada", "is", null)
        .where("dibatalkan_pada", "is", null)
        .returning("id")
        .executeTakeFirst();
      benar = dipakai !== undefined;
      if (benar) await auditAkun(trx, "KODE_CADANGAN_DIPAKAI", penggunaId, penggunaId, { perangkat });
    }

    if (!benar) {
      const gagal = penguncian.gagal_berturut + 1;
      if (gagal >= BATAS_GAGAL_MASUK) {
        await tulisPenguncian(trx, penggunaId, 0, true);
        await auditAkun(trx, "AKUN_TERKUNCI", penggunaId, null, {
          perangkat,
          dataSesudah: { menit: MENIT_KUNCI, sebab: "KODE_VERIFIKASI_SALAH" },
        });
        return { ok: false, kode: "AKUN_TERKUNCI" };
      }
      await tulisPenguncian(trx, penggunaId, gagal, false);
      await auditAkun(trx, "KODE_VERIFIKASI_SALAH", penggunaId, null, {
        perangkat,
        dataSesudah: { gagalBerturut: gagal },
      });
      return { ok: false, kode: "KODE_VERIFIKASI_SALAH" };
    }

    if (dl.aktif_pada === null) await auditAkun(trx, "DUA_LANGKAH_DIAKTIFKAN", penggunaId, penggunaId, { perangkat });
    await trx
      .updateTable("dua_langkah")
      .set({
        aktif_pada: sql<Date>`coalesce(aktif_pada, now())`,
        ...(langkahBaru === null ? {} : { langkah_terakhir: langkahBaru }),
        diubah_pada: sql<Date>`now()`,
        diubah_oleh: penggunaId,
        versi: sql<number>`versi + 1`,
      })
      .where("pengguna_id", "=", penggunaId)
      .execute();
    await trx
      .updateTable("tantangan_dua_langkah")
      .set({
        dipakai_pada: sql<Date>`now()`,
        diubah_pada: sql<Date>`now()`,
        diubah_oleh: penggunaId,
        versi: sql<number>`versi + 1`,
      })
      .where("id", "=", tantangan.id)
      .execute();
    if (penguncian.gagal_berturut > 0) await tulisPenguncian(trx, penggunaId, 0, false);

    const sesi = await buatSesi(trx, penggunaId, tantangan.nama_perangkat);
    await auditAkun(trx, "MASUK_BERHASIL", penggunaId, penggunaId, { perangkat });
    return {
      ok: true,
      sesi: { ...sesi, pengguna: { id: penggunaId, nama: akun.nama, peran: skemaPeran.parse(akun.peran) } },
    };
  });

  if (!hasil.ok) throw buatGalat(hasil.kode);
  return skemaSesiBaru.parse(hasil.sesi);
}
