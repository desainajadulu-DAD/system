import { GalatKontrak, type PenyediaData } from "@/contoh/jenis";
import { skemaGalatUntuk } from "@/kontrak/jenis";

export interface OpsiPenyediaApi {
  /** Awalan alamat API, misalnya `https://staging.contoh`. Kosong berarti asal (origin) yang sama. */
  alamatDasar: string;
  /** Bisa diganti di tes. */
  fetch?: typeof fetch;
}

async function bacaJson(res: Response, jalur: string): Promise<unknown> {
  try {
    return await res.json();
  } catch (galat) {
    throw new GalatKontrak(`Respons ${jalur} (status ${String(res.status)}) bukan JSON.`, { cause: galat });
  }
}

/** Penyedia data dari API server sungguhan; setiap respons divalidasi dengan skema kontrak. */
export function buatPenyediaApi({ alamatDasar, fetch: ambil = fetch }: OpsiPenyediaApi): PenyediaData {
  return {
    sumber: "api",
    async panggil(endpoint, opsi = {}) {
      const adaIsi = opsi.isi !== undefined;
      const headers: Record<string, string> = { Accept: "application/json" };
      if (adaIsi) headers["Content-Type"] = "application/json";
      const res = await ambil(`${alamatDasar}${endpoint.jalur}`, {
        method: endpoint.metode,
        headers,
        body: adaIsi ? JSON.stringify(opsi.isi) : undefined,
        cache: "no-store",
      });
      const isi = await bacaJson(res, endpoint.jalur);

      if (res.status === endpoint.respons.status) {
        const hasil = endpoint.respons.skema.safeParse(isi);
        if (!hasil.success) {
          throw new GalatKontrak(`Respons ${endpoint.jalur} tidak sesuai kontrak ${endpoint.id}.`, {
            cause: hasil.error,
          });
        }
        return { ok: true, status: res.status, data: hasil.data };
      }

      // Di sini semua kode galat yang dikenal diterima; tes kontrak server yang memastikan
      // endpoint hanya mengembalikan kode yang didaftarkan.
      const galat = skemaGalatUntuk().safeParse(isi);
      if (!galat.success) {
        const status = String(res.status);
        throw new GalatKontrak(`Respons galat ${endpoint.jalur} (status ${status}) tidak berbentuk { kode, pesan }.`, {
          cause: galat.error,
        });
      }
      return { ok: false, status: res.status, galat: galat.data };
    },
  };
}
