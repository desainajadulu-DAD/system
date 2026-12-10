import { generateSystemPrompt } from "@openuidev/lang-core";
import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { DEKLARASI_ALAT, jalankanAlat, statusAlat, type KonteksAlat } from "./alat";
import type { KonfigurasiAsisten } from "./konfigurasi";
import { INSTRUKSI_ASISTEN } from "./konteks";
import spesifikasiAndroid from "./openui-android.spec.json";
import spesifikasi from "./openui.spec.json";
import { promptOptions, promptOptionsAndroid } from "./opsi-prompt";
import type { KlienAsisten, PesanAsisten } from "./permintaan";

/** Satu baris NDJSON yang dikirim ke browser. */
export type PotonganAliran =
  | { jenis: "teks"; isi: string }
  | { jenis: "status"; isi: string }
  | { jenis: "galat"; pesan: string };

/** Potongan Chat Completions yang dipakai; Gateway bisa mengirim `error` di tengah aliran. */
export interface PotonganModel {
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
    };
  }[];
  error?: { message?: string; type?: string; code?: number };
}

/** Pemanggil model; diganti tiruan di tes agar tidak memanggil jaringan. */
export type PemanggilModel = (pesan: ChatCompletionMessageParam[], sinyal: AbortSignal) => Promise<AsyncIterable<PotonganModel>>;

/** Batas putaran alat per pertanyaan, agar model tidak berputar tanpa akhir (dan biaya tetap terkendali). */
export const MAKS_PUTARAN_ALAT = 4;

/** Prompt sistem OpenUI (mode cloud: Gateway memeriksa dan membetulkan keluaran saat mengalir). */
export const PROMPT_SISTEM = generateSystemPrompt({
  cloud: true,
  library: spesifikasi,
  promptOptions,
  instructions: INSTRUKSI_ASISTEN,
});

/**
 * Prompt untuk aplikasi Android, dari spesifikasi pustaka Compose DAD (`./gradlew :fitur:asisten:openuiExportSpec`).
 * Bukan mode cloud: pustakanya milik aplikasi, jadi prompt lengkap dikirim sesuai panduan OpenUI Android.
 * Di luar mode cloud `instructions` diabaikan lang-core, jadi instruksi DAD ditempel di akhir.
 */
export const PROMPT_SISTEM_ANDROID = `${generateSystemPrompt({
  library: spesifikasiAndroid,
  promptOptions: promptOptionsAndroid,
})}\n\n${INSTRUKSI_ASISTEN}`;

/** Pemanggil sungguhan ke OpenUI Gateway lewat klien OpenAI. Kunci hanya ada di server. */
export function pemanggilGateway(konfigurasi: KonfigurasiAsisten): PemanggilModel {
  const klien = new OpenAI({ apiKey: konfigurasi.kunci, baseURL: konfigurasi.alamatGateway });
  return async (pesan, sinyal) =>
    klien.chat.completions.create(
      { model: konfigurasi.model, messages: pesan, tools: DEKLARASI_ALAT, stream: true },
      { signal: sinyal },
    );
}

const PESAN_GAGAL = "Layanan AI sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.";

class GalatLayanan extends Error {}

/** Pesan galat Gateway ditampilkan apa adanya: isinya menyebut batas yang tercapai dan cara membereskannya. */
function pesanGalat(galat: unknown): string {
  if (galat instanceof GalatLayanan) return galat.message;
  if (galat instanceof OpenAI.APIError && galat.message) return `${PESAN_GAGAL} Rincian dari layanan: ${galat.message}`;
  return PESAN_GAGAL;
}

interface PanggilanAlat {
  id: string;
  nama: string;
  argumen: string;
}

/** Baca satu putaran aliran model: teks langsung diteruskan, panggilan alat dikumpulkan. */
async function bacaPutaran(aliran: AsyncIterable<PotonganModel>, kirimTeks: (teks: string) => void): Promise<PanggilanAlat[]> {
  const panggilan: PanggilanAlat[] = [];
  for await (const potongan of aliran) {
    if (potongan.error) throw new GalatLayanan(`${PESAN_GAGAL} Rincian dari layanan: ${potongan.error.message ?? "tidak ada"}`);
    const delta = potongan.choices?.[0]?.delta;
    if (delta?.content) kirimTeks(delta.content);
    for (const bagian of delta?.tool_calls ?? []) {
      const ada = (panggilan[bagian.index] ??= { id: "", nama: "", argumen: "" });
      if (bagian.id) ada.id = bagian.id;
      if (bagian.function?.name) ada.nama += bagian.function.name;
      if (bagian.function?.arguments) ada.argumen += bagian.function.arguments;
    }
  }
  return panggilan.filter((p) => p.nama !== "");
}

/**
 * Jalankan satu giliran obrolan dan ubah menjadi aliran NDJSON `PotonganAliran`.
 * Bila model memanggil alat, server menjalankannya lalu memanggil model lagi (maksimal {@link MAKS_PUTARAN_ALAT} kali).
 * Galat sesudah aliran dimulai dikirim sebagai baris `galat`, bukan memutus aliran diam-diam.
 */
export function alirkanJawaban(
  pesan: readonly PesanAsisten[],
  panggil: PemanggilModel,
  konteks: KonteksAlat,
  sinyal: AbortSignal,
  klien: KlienAsisten = "web",
): ReadableStream<Uint8Array> {
  const penyandi = new TextEncoder();
  const riwayat: ChatCompletionMessageParam[] = [
    { role: "system", content: klien === "android" ? PROMPT_SISTEM_ANDROID : PROMPT_SISTEM },
    ...pesan.map((p): ChatCompletionMessageParam =>
      p.peran === "pengguna" ? { role: "user", content: p.isi } : { role: "assistant", content: p.isi },
    ),
  ];

  return new ReadableStream<Uint8Array>({
    async start(pengendali) {
      const kirim = (potongan: PotonganAliran): void => {
        pengendali.enqueue(penyandi.encode(`${JSON.stringify(potongan)}\n`));
      };
      try {
        for (let putaran = 0; putaran <= MAKS_PUTARAN_ALAT; putaran++) {
          const aliran = await panggil(riwayat, sinyal);
          const panggilan = await bacaPutaran(aliran, (isi) => {
            kirim({ jenis: "teks", isi });
          });
          if (panggilan.length === 0) return;
          if (putaran === MAKS_PUTARAN_ALAT) throw new GalatLayanan("Asisten terlalu banyak mengambil data untuk satu pertanyaan. Coba persempit pertanyaannya.");
          riwayat.push({
            role: "assistant",
            content: null,
            tool_calls: panggilan.map((p) => ({ id: p.id, type: "function", function: { name: p.nama, arguments: p.argumen } })),
          });
          for (const p of panggilan) {
            kirim({ jenis: "status", isi: statusAlat(p.nama) });
            riwayat.push({ role: "tool", tool_call_id: p.id, content: await jalankanAlat(p.nama, p.argumen, konteks) });
          }
        }
      } catch (galat) {
        if (!sinyal.aborted) {
          console.error("[asisten] gagal", galat instanceof Error ? galat.message : galat);
          kirim({ jenis: "galat", pesan: pesanGalat(galat) });
        }
      } finally {
        pengendali.close();
      }
    },
  });
}
