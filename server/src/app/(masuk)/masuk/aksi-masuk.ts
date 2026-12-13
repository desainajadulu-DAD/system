"use server";

import { cookies, headers } from "next/headers";
import type { HasilApi } from "@/contoh/jenis";
import type { SesiBaru } from "@/kontrak/akses/kontrak";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { NAMA_COOKIE_SESI, namaPerangkatWeb, tujuanSetelahMasuk } from "@/modul/akses/masuk-web";
import { COOKIE_PERAN_CONTOH } from "../../(kelola)/_umum/peran-contoh";
import { repositoriMasuk, type PendaftaranDuaLangkah } from "./_data/repositori-masuk";

/**
 * Aksi halaman masuk (TASK-143). Token sesi tidak pernah dikirim ke browser: aksi ini yang memasang cookie.
 * - Sumber data `api`: cookie sesi `httpOnly` yang sama dengan `POST /api/v1/akses/masuk`
 *   (`SameSite=Strict`, `Secure` di produksi, berlaku sampai sesi kedaluwarsa).
 * - Data contoh: hanya cookie peran contoh untuk meninjau layar per peran.
 */

export type HasilMasuk =
  { langkah: "selesai"; tujuan: string } | { langkah: "verifikasi_dua_langkah"; tokenTantangan: string; kedaluwarsa: string };

async function pasangSesi(sesi: SesiBaru, lanjut: string | undefined): Promise<{ langkah: "selesai"; tujuan: string }> {
  const toples = await cookies();
  if (konfigurasiDariEnv().sumber === "api") {
    toples.set(NAMA_COOKIE_SESI, sesi.token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: new Date(sesi.kedaluwarsa),
    });
  } else {
    toples.set(COOKIE_PERAN_CONTOH, sesi.pengguna.peran, { httpOnly: true, sameSite: "lax", path: "/" });
  }
  return { langkah: "selesai", tujuan: tujuanSetelahMasuk(lanjut) };
}

export async function aksiMasuk(nomorHp: string, kataSandi: string, lanjut?: string): Promise<HasilApi<HasilMasuk>> {
  const namaPerangkat = namaPerangkatWeb((await headers()).get("user-agent"));
  const hasil = await repositoriMasuk().masuk({ nomorHp: nomorHp.trim(), kataSandi, namaPerangkat });
  if (!hasil.ok) return hasil;
  if (hasil.data.langkah === "selesai") return { ok: true, status: 200, data: await pasangSesi(hasil.data.sesi, lanjut) };
  return { ok: true, status: 200, data: hasil.data };
}

export async function aksiDaftarDuaLangkah(tokenTantangan: string): Promise<HasilApi<PendaftaranDuaLangkah>> {
  return repositoriMasuk().daftarDuaLangkah({ tokenTantangan });
}

export async function aksiVerifikasiDuaLangkah(
  tokenTantangan: string,
  kode: string,
  lanjut?: string,
): Promise<HasilApi<{ langkah: "selesai"; tujuan: string }>> {
  const hasil = await repositoriMasuk().verifikasiDuaLangkah({ tokenTantangan, kode });
  if (!hasil.ok) return hasil;
  return { ok: true, status: 200, data: await pasangSesi(hasil.data, lanjut) };
}
