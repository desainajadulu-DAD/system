"use server";

import { headers } from "next/headers";
import type { HasilApi } from "@/contoh/jenis";
import { lacakPesanan } from "../../_data/repositori-status";

/** Lacak pesanan; kunci pembatas laju dari alamat IP pengirim (TTS-06). */
export async function aksiLacakPesanan(isi: unknown): Promise<HasilApi<{ kode: string }>> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "tanpa-ip";
  return lacakPesanan(isi, ip);
}
