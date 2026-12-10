import { buatGalat } from "@/umum/galat";

/** Pengaturan asisten AI dari variabel lingkungan server. Kunci tidak pernah dikirim ke browser. */
export interface KonfigurasiAsisten {
  kunci: string;
  /** Id model OpenUI Gateway, bentuk `{penyedia}/{model}`, dipilih Owner (menyangkut biaya). */
  model: string;
  alamatGateway: string;
}

const ALAMAT_GATEWAY = "https://api.thesys.dev/v1";
/** Hanya untuk tes: Gateway tiruan di komputer sendiri. Alamat lain diabaikan agar kunci tidak terkirim ke mana-mana. */
const POLA_ALAMAT_TIRUAN = /^http:\/\/(127\.0\.0\.1|localhost):\d+\/v1$/;
const POLA_MODEL = /^[a-z0-9-]+\/[A-Za-z0-9._:-]+$/;

/**
 * Asisten hanya aktif bila `ASISTEN_AI_AKTIF=1`, `THESYS_API_KEY`, dan `ASISTEN_AI_MODEL` terisi.
 * Bawaannya mati: sampai login server (TASK-011) ada, rute ini belum punya pemeriksaan pengguna,
 * jadi jangan diaktifkan di server yang bisa dibuka publik.
 */
export function bacaKonfigurasiAsisten(env: Record<string, string | undefined> = process.env): KonfigurasiAsisten {
  const kunci = env.THESYS_API_KEY?.trim() ?? "";
  const model = env.ASISTEN_AI_MODEL?.trim() ?? "";
  if (env.ASISTEN_AI_AKTIF !== "1" || kunci === "" || !POLA_MODEL.test(model)) {
    throw buatGalat("ASISTEN_TIDAK_AKTIF");
  }
  const alamatTiruan = env.ASISTEN_AI_ALAMAT_TIRUAN?.trim() ?? "";
  return { kunci, model, alamatGateway: POLA_ALAMAT_TIRUAN.test(alamatTiruan) ? alamatTiruan : ALAMAT_GATEWAY };
}
