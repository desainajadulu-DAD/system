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

/** Contoh jawaban dengan komponen aplikasi Android (argumen posisi sesuai urutan deklarasi Kotlin). */
const CONTOH_ANDROID = [
  `root = Screen([ringkas, info, grafik, lanjut], "Kasir hari ini")
ringkas = MetricRow([m1, m2, m3])
m1 = Metric("Saldo awal", "Rp 200.000")
m2 = Metric("Tunai masuk", "Rp 105.000", null, "good")
m3 = Metric("Selisih", "-Rp 1.000", "Alasan sudah diisi", "warning")
info = Callout("Data contoh, belum data asli.", "warning")
grafik = BarChart(["Tunai", "Non-tunai"], [Series("Masuk", [105000, 25000])], "rupiah")
lanjut = Buttons([Button("Lihat transaksi"), Button("Pesanan terlambat")])`,
  `$kata = ""
root = Screen([kartu], "Cari pesanan")
kartu = Card("Saring pesanan", [form], "Isi nama pelanggan atau nomor pesanan")
form = Form("cari", [kolom, kirim])
kolom = TextField("kata", "Nama atau nomor", {required: true}, $kata)
kirim = Button("Cari", @ToAssistant("Cari pesanan sesuai isian"), "primary")`,
  `root = Screen([tabel, sumber], "Harga bahan di internet")
tabel = Table(["Bahan", "Kisaran"], [["Contoh bahan", "lihat sumber"]])
sumber = SourceLink("Judul halaman sumber", "https://contoh.id/halaman")`,
];

/**
 * Opsi prompt untuk aplikasi Android: pustakanya komponen Compose DAD (`openui-android.spec.json`),
 * bukan pustaka web. Komponen formulir web (FormControl, Input, Select) tidak ada di aplikasi.
 */
export const promptOptionsAndroid: PromptOptions = {
  bindings: true,
  examples: CONTOH_ANDROID,
  additionalRules: [
    ...ATURAN_DAD,
    "Use ONLY the components listed under Components. FormControl, Input, Select, Stack and TextContent do not exist in this app: put TextField components and the submit Button directly in Form's children list, Form(name, [fields..., button]).",
    "MetricRow and Buttons take a list, even for one item: MetricRow([m1]), Buttons([b1]).",
    "Cite web sources with SourceLink(title, url).",
  ],
};
