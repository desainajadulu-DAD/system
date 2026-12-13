"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { ambilDb } from "@/db/koneksi";
import { NAMA_COOKIE_SESI } from "@/modul/akses/masuk-web";
import { keluar } from "@/modul/akses/sesi";
import { COOKIE_PERAN_CONTOH } from "./peran-contoh";

/**
 * Keluar dari web manajemen (TASK-143). Pada sumber data `api`, sesi diakhiri di server (tercatat di jejak
 * audit) lalu cookie sesi dihapus; pada data contoh hanya cookie peran contoh yang dihapus.
 * Cookie tetap dihapus walau server gagal mengakhiri sesi, agar browser ini tidak lagi memakainya.
 */
export async function aksiKeluar(): Promise<never> {
  const toples = await cookies();
  if (konfigurasiDariEnv().sumber === "api") {
    const token = toples.get(NAMA_COOKIE_SESI)?.value ?? null;
    try {
      await keluar(ambilDb(), token);
    } finally {
      toples.delete(NAMA_COOKIE_SESI);
    }
  } else {
    toples.delete(COOKIE_PERAN_CONTOH);
  }
  redirect("/masuk");
}
