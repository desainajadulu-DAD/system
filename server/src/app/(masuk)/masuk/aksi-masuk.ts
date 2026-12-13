"use server";

import { cookies, headers } from "next/headers";
import type { HasilApi } from "@/contoh/jenis";
import type { SesiBaru } from "@/kontrak/akses/kontrak";
import { namaPerangkatWeb, tujuanSetelahMasuk } from "@/modul/akses/masuk-web";
import { COOKIE_PERAN_CONTOH } from "../../(kelola)/_umum/peran-contoh";
import { repositoriMasuk, type PendaftaranDuaLangkah } from "./_data/repositori-masuk";

/**
 * Aksi halaman masuk (TASK-143, tahap frontend). Token sesi tidak pernah dikirim ke browser: aksi ini yang
 * memasang cookie. Pada data contoh, cookie yang dipasang hanya cookie peran contoh; di tahap backend diganti
 * cookie sesi `httpOnly` dari `POST /api/v1/akses/masuk`.
 */

export type HasilMasuk =
  { langkah: "selesai"; tujuan: string } | { langkah: "verifikasi_dua_langkah"; tokenTantangan: string; kedaluwarsa: string };

async function pasangSesi(sesi: SesiBaru, lanjut: string | undefined): Promise<{ langkah: "selesai"; tujuan: string }> {
  (await cookies()).set(COOKIE_PERAN_CONTOH, sesi.pengguna.peran, { httpOnly: true, sameSite: "lax", path: "/" });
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
