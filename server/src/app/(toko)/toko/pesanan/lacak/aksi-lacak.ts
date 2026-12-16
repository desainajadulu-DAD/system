"use server";

import { headers } from "next/headers";
import type { HasilApi } from "@/contoh/jenis";
import { klienDariHeader } from "@/modul/tautan/penawaran";
import { lacakPesanan } from "../../_data/repositori-status";

/** Lacak pesanan; kunci pembatas laju dari alamat IP pengirim (TTS-06). */
export async function aksiLacakPesanan(isi: unknown): Promise<HasilApi<{ kode: string }>> {
  return lacakPesanan(isi, klienDariHeader(await headers()));
}
