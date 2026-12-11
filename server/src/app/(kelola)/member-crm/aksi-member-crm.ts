"use server";

import { refresh, revalidatePath } from "next/cache";
import type { HasilApi } from "@/contoh/jenis";
import type {
  Kampanye,
  PermintaanBuatKampanye,
  PermintaanSaran,
  PermintaanSimpanProgram,
  ProgramStaf,
  SaranKampanye,
} from "@/kontrak/member-crm/kontrak";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriMemberCrm } from "./_data/repositori-member-crm";

/**
 * Aksi panel member dan CRM. Pelaku selalu dibaca dari sesi (sekarang peran contoh), bukan dari formulir,
 * sehingga aturan "hanya Owner" tidak bisa diakali dari browser.
 */
function segarkan<T>(hasil: HasilApi<T>): HasilApi<T> {
  if (hasil.ok) {
    revalidatePath("/member-crm", "layout");
    refresh();
  }
  return hasil;
}

export async function aksiSimpanProgram(isi: PermintaanSimpanProgram): Promise<HasilApi<ProgramStaf>> {
  return segarkan(await repositoriMemberCrm().simpanProgram(await bacaPelakuContoh(), isi));
}

export async function aksiBuatKampanye(isi: PermintaanBuatKampanye): Promise<HasilApi<Kampanye>> {
  return segarkan(await repositoriMemberCrm().buatKampanye(await bacaPelakuContoh(), isi));
}

export async function aksiSetujuiKampanye(id: string, kunciIdempotensi: string): Promise<HasilApi<Kampanye>> {
  return segarkan(await repositoriMemberCrm().setujuiKampanye(await bacaPelakuContoh(), id, kunciIdempotensi));
}

/** Saran tidak mengubah data, jadi tidak menyegarkan layar. */
export async function aksiSaranKampanye(isi: PermintaanSaran): Promise<HasilApi<SaranKampanye>> {
  return repositoriMemberCrm().saran(await bacaPelakuContoh(), isi);
}
