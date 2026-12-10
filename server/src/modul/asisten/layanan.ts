import { generateSystemPrompt } from "@openuidev/lang-core";
import OpenAI from "openai";
import type { KonfigurasiAsisten } from "./konfigurasi";
import { INSTRUKSI_ASISTEN } from "./konteks";
import spesifikasi from "./openui.spec.json";
import { promptOptions } from "./opsi-prompt";
import type { PesanAsisten } from "./permintaan";

/** Satu baris NDJSON yang dikirim ke browser. */
export type PotonganAliran = { jenis: "teks"; isi: string } | { jenis: "galat"; pesan: string };

/** Potongan Chat Completions yang dipakai; Gateway bisa mengirim `error` di tengah aliran. */
export interface PotonganModel {
  choices?: { delta?: { content?: string | null } }[];
  error?: { message?: string; type?: string; code?: number };
}

/** Pemanggil model; diganti tiruan di tes agar tidak memanggil jaringan. */
export type PemanggilModel = (
  pesan: { role: "system" | "user" | "assistant"; content: string }[],
  sinyal: AbortSignal,
) => Promise<AsyncIterable<PotonganModel>>;

/** Prompt sistem OpenUI (mode cloud: Gateway memeriksa dan membetulkan keluaran saat mengalir). */
export const PROMPT_SISTEM = generateSystemPrompt({
  cloud: true,
  library: spesifikasi,
  promptOptions,
  instructions: INSTRUKSI_ASISTEN,
});

/** Pemanggil sungguhan ke OpenUI Gateway lewat klien OpenAI. Kunci hanya ada di server. */
export function pemanggilGateway(konfigurasi: KonfigurasiAsisten): PemanggilModel {
  const klien = new OpenAI({ apiKey: konfigurasi.kunci, baseURL: konfigurasi.alamatGateway });
  return async (pesan, sinyal) =>
    klien.chat.completions.create({ model: konfigurasi.model, messages: pesan, stream: true }, { signal: sinyal });
}

const PESAN_GAGAL = "Layanan AI sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.";

/** Pesan galat Gateway ditampilkan apa adanya: isinya menyebut batas yang tercapai dan cara membereskannya. */
function pesanGalat(galat: unknown): string {
  if (galat instanceof OpenAI.APIError && galat.message) return `${PESAN_GAGAL} Rincian dari layanan: ${galat.message}`;
  return PESAN_GAGAL;
}

/**
 * Jalankan satu giliran obrolan dan ubah menjadi aliran NDJSON `PotonganAliran`.
 * Galat sesudah aliran dimulai dikirim sebagai baris `galat`, bukan memutus aliran diam-diam.
 */
export function alirkanJawaban(pesan: readonly PesanAsisten[], panggil: PemanggilModel, sinyal: AbortSignal): ReadableStream<Uint8Array> {
  const penyandi = new TextEncoder();
  const kirim = (pengendali: ReadableStreamDefaultController<Uint8Array>, potongan: PotonganAliran): void => {
    pengendali.enqueue(penyandi.encode(`${JSON.stringify(potongan)}\n`));
  };
  const riwayat = pesan.map((p) => ({ role: p.peran === "pengguna" ? ("user" as const) : ("assistant" as const), content: p.isi }));

  return new ReadableStream<Uint8Array>({
    async start(pengendali) {
      try {
        const aliran = await panggil([{ role: "system", content: PROMPT_SISTEM }, ...riwayat], sinyal);
        for await (const potongan of aliran) {
          if (potongan.error) {
            kirim(pengendali, { jenis: "galat", pesan: `${PESAN_GAGAL} Rincian dari layanan: ${potongan.error.message ?? "tidak ada"}` });
            break;
          }
          const teks = potongan.choices?.[0]?.delta?.content;
          if (teks) kirim(pengendali, { jenis: "teks", isi: teks });
        }
      } catch (galat) {
        if (!sinyal.aborted) {
          console.error("[asisten] gagal memanggil Gateway", galat instanceof Error ? galat.message : galat);
          kirim(pengendali, { jenis: "galat", pesan: pesanGalat(galat) });
        }
      } finally {
        pengendali.close();
      }
    },
  });
}
