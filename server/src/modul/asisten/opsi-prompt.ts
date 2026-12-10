import type { PromptOptions } from "@openuidev/lang-core";
import { openuiPromptOptions } from "@openuidev/react-ui/genui-lib/prompt-options";

/**
 * Aturan bawaan yang DIBUANG karena melanggar CLAUDE.md bagian 2 ("jangan mengarang angka bisnis"):
 * model diminta membuat data yang "terlihat masuk akal" bila ditanya data.
 */
export const ATURAN_DIBUANG = ["When asked about data, generate realistic/plausible data"];

/** Aturan tambahan DAD untuk tampilan jawaban (milik aplikasi, bukan tulisan pengguna). */
const ATURAN_DAD = [
  "Never invent data, prices, or numbers. Use only values returned by tools; if a tool has no data, say so.",
  "Every visible text (titles, labels, buttons, table headers, chart labels) must be in Bahasa Indonesia.",
  'Format money as "Rp 105.000" (dot thousands separator, no decimals).',
  "Offer follow-up Buttons that continue the conversation (for example: Lihat rincian, Bandingkan, Tampilkan grafik).",
  "When the user needs to choose filters, show a small Form whose submit button continues the conversation.",
  "Links to app pages (for example /pesanan/CONTOH-0001) open in the app; cite every web source URL used.",
];

/** Opsi prompt pustaka bawaan OpenUI dengan aturan DAD; aman diimpor di server. */
export const promptOptions: PromptOptions = {
  ...openuiPromptOptions,
  additionalRules: [
    ...(openuiPromptOptions.additionalRules ?? []).filter((aturan) => !ATURAN_DIBUANG.includes(aturan)),
    ...ATURAN_DAD,
  ],
};
