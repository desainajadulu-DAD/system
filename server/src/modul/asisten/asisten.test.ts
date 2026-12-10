import { describe, expect, it } from "vitest";
import { GalatAplikasi } from "@/umum/galat";
import { DEKLARASI_ALAT, jalankanAlat, type KonteksAlat } from "./alat";
import { bacaKonfigurasiAsisten } from "./konfigurasi";
import { alirkanJawaban, MAKS_PUTARAN_ALAT, PROMPT_SISTEM, PROMPT_SISTEM_ANDROID, type PemanggilModel, type PotonganAliran, type PotonganModel } from "./layanan";
import { ATURAN_DIBUANG, promptOptions } from "./opsi-prompt";
import { pencariWebGateway } from "./pencari-web";
import { BATAS_PESAN, skemaPermintaanAsisten } from "./permintaan";

const envLengkap = { ASISTEN_AI_AKTIF: "1", THESYS_API_KEY: "kunci-uji", ASISTEN_AI_MODEL: "openai/gpt-5" };
const konteks: KonteksAlat = { cariWeb: () => Promise.resolve({ sumber: "web", hasil: [] }), hariIni: "2026-12-10" };

async function bacaSemua(aliran: ReadableStream<Uint8Array>): Promise<PotonganAliran[]> {
  const teks = await new Response(aliran).text();
  return teks.trim().split("\n").filter(Boolean).map((baris) => JSON.parse(baris) as PotonganAliran);
}

/** Model tiruan: tiap pemanggilan memakai daftar potongan berikutnya; pesan yang dikirim dicatat. */
function tiruan(putaran: PotonganModel[][], catatan: Parameters<PemanggilModel>[0][] = []): PemanggilModel {
  let ke = 0;
  return (pesan) => {
    catatan.push(structuredClone(pesan));
    const potongan = putaran[Math.min(ke++, putaran.length - 1)] ?? [];
    return Promise.resolve(
      (async function* () {
        await Promise.resolve();
        yield* potongan;
      })(),
    );
  };
}

const teks = (isi: string): PotonganModel => ({ choices: [{ delta: { content: isi } }] });
const panggilAlat = (id: string, nama: string, argumen: string): PotonganModel => ({
  choices: [{ delta: { tool_calls: [{ index: 0, id, function: { name: nama, arguments: argumen } }] } }],
});

describe("konfigurasi asisten", () => {
  it("aktif hanya bila saklar, kunci, dan model terisi", () => {
    expect(bacaKonfigurasiAsisten(envLengkap).model).toBe("openai/gpt-5");
  });

  it("alamat tiruan hanya diterima untuk komputer sendiri", () => {
    const lokal = bacaKonfigurasiAsisten({ ...envLengkap, ASISTEN_AI_ALAMAT_TIRUAN: "http://127.0.0.1:4010/v1" });
    expect(lokal.alamatGateway).toBe("http://127.0.0.1:4010/v1");
    const asing = bacaKonfigurasiAsisten({ ...envLengkap, ASISTEN_AI_ALAMAT_TIRUAN: "https://contoh.invalid/v1" });
    expect(asing.alamatGateway).toBe("https://api.thesys.dev/v1");
  });

  it.each([
    { ...envLengkap, ASISTEN_AI_AKTIF: undefined },
    { ...envLengkap, ASISTEN_AI_AKTIF: "0" },
    { ...envLengkap, THESYS_API_KEY: "" },
    { ...envLengkap, ASISTEN_AI_MODEL: "gpt-5" },
  ])("mati bila pengaturan tidak lengkap (%#)", (env) => {
    expect(() => bacaKonfigurasiAsisten(env)).toThrow(GalatAplikasi);
  });
});

describe("skema permintaan asisten", () => {
  it("menerima obrolan yang diakhiri pesan pengguna", () => {
    expect(skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "pengguna", isi: "Ringkas kasir hari ini" }] }).success).toBe(true);
  });

  it("menolak pesan terakhir dari asisten, pesan kosong, dan riwayat terlalu panjang", () => {
    expect(skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "asisten", isi: "hai" }] }).success).toBe(false);
    expect(skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "pengguna", isi: "   " }] }).success).toBe(false);
    const panjang = Array.from({ length: BATAS_PESAN + 1 }, () => ({ peran: "pengguna" as const, isi: "a" }));
    expect(skemaPermintaanAsisten.safeParse({ pesan: panjang }).success).toBe(false);
  });
});

describe("prompt dan alat", () => {
  it("aturan bawaan yang menyuruh mengarang data dibuang, aturan DAD masuk", () => {
    for (const aturan of ATURAN_DIBUANG) expect(promptOptions.additionalRules).not.toContain(aturan);
    for (const aturan of ATURAN_DIBUANG) expect(PROMPT_SISTEM).not.toContain(aturan);
    expect(PROMPT_SISTEM).toContain("Never invent data");
    expect(PROMPT_SISTEM).toContain("Jangan pernah mengarang harga");
  });

  it("prompt Android memakai komponen Compose DAD, bukan pustaka web, dan tetap tanpa aturan mengarang data", () => {
    for (const nama of ["Screen(", "MetricRow(", "BarChart(", "TextField(", "SourceLink("]) expect(PROMPT_SISTEM_ANDROID).toContain(nama);
    expect(PROMPT_SISTEM_ANDROID).not.toContain("CardHeader(");
    for (const aturan of ATURAN_DIBUANG) expect(PROMPT_SISTEM_ANDROID).not.toContain(aturan);
    expect(PROMPT_SISTEM_ANDROID).toContain("Jangan pernah mengarang harga");
  });

  it("aplikasi Android memilih prompt Android; tanpa kolom klien tetap web", async () => {
    const catatan: Parameters<PemanggilModel>[0][] = [];
    await bacaSemua(
      alirkanJawaban([{ peran: "pengguna", isi: "Halo" }], tiruan([[teks("x")]], catatan), konteks, new AbortController().signal, "android"),
    );
    expect(catatan[0]?.[0]?.content).toBe(PROMPT_SISTEM_ANDROID);
    expect(skemaPermintaanAsisten.parse({ pesan: [{ peran: "pengguna", isi: "a" }] }).klien).toBe("web");
    expect(skemaPermintaanAsisten.safeParse({ klien: "ios", pesan: [{ peran: "pengguna", isi: "a" }] }).success).toBe(false);
  });

  it("data tidak ditempel di prompt; diambil lewat empat alat baca-saja", () => {
    expect(PROMPT_SISTEM).not.toContain("KSR-CONTOH-20261210-01");
    expect(DEKLARASI_ALAT.map((a) => a.function.name)).toEqual(["ringkasan_kasir", "ringkasan_pesanan", "cari_pesanan", "cari_web"]);
  });

  it("ringkasan kasir mengembalikan data contoh bertanda sumber contoh", async () => {
    const hasil = JSON.parse(await jalankanAlat("ringkasan_kasir", "{}", konteks)) as { sumber: string; sesi: { ringkasan: { seharusnyaDiLaciRp: number } } };
    expect(hasil.sumber).toBe("contoh");
    expect(hasil.sesi.ringkasan.seharusnyaDiLaciRp).toBe(305000);
  });

  it("cari pesanan menyaring status dan memberi tautan halaman", async () => {
    const hasil = JSON.parse(await jalankanAlat("cari_pesanan", JSON.stringify({ status: "SIAP_DISERAHKAN" }), konteks)) as {
      baris: { status: string; tautan: string }[];
    };
    expect(hasil.baris.length).toBeGreaterThan(0);
    expect(hasil.baris.every((b) => b.status === "Siap diserahkan" && b.tautan.startsWith("/pesanan/"))).toBe(true);
  });

  it("nama alat asing, JSON rusak, dan argumen di luar skema ditolak sebagai galat untuk model", async () => {
    expect(await jalankanAlat("hapus_pesanan", "{}", konteks)).toContain("tidak dikenal");
    expect(await jalankanAlat("cari_pesanan", "{rusak", konteks)).toContain("bukan JSON");
    expect(await jalankanAlat("cari_pesanan", JSON.stringify({ status: "HILANG" }), konteks)).toContain("Argumen tidak sah");
    expect(await jalankanAlat("ringkasan_kasir", JSON.stringify({ sisipan: 1 }), konteks)).toContain("Argumen tidak sah");
  });

  it("pencarian web memanggil Search API dengan kunci di server dan meringkas hasil", async () => {
    let alamat = "";
    let otorisasi = "";
    const ambil: typeof fetch = (masukan, opsi) => {
      alamat = masukan instanceof Request ? masukan.url : masukan.toString();
      otorisasi = new Headers(opsi?.headers).get("Authorization") ?? "";
      return Promise.resolve(Response.json({ results: [{ title: "Harga MMT", url: "https://contoh.id/mmt", text: "x".repeat(3000) }] }));
    };
    const cari = pencariWebGateway(bacaKonfigurasiAsisten(envLengkap), ambil);
    const hasil = (await cari("harga bahan MMT")) as { hasil: { alamat: string; teks: string }[] };
    expect(alamat).toBe("https://api.thesys.dev/v1/search/web");
    expect(otorisasi).toBe("Bearer kunci-uji");
    expect(hasil.hasil[0]?.alamat).toBe("https://contoh.id/mmt");
    expect(hasil.hasil[0]?.teks.length).toBe(1500);
  });
});

describe("aliran jawaban", () => {
  it("meneruskan potongan teks dan mengirim riwayat dengan peran yang benar", async () => {
    const catatan: Parameters<PemanggilModel>[0][] = [];
    const panggil = tiruan([[teks("root = "), teks("Stack([])")]], catatan);
    const hasil = await bacaSemua(
      alirkanJawaban(
        [
          { peran: "pengguna", isi: "Halo" },
          { peran: "asisten", isi: "root = Stack([])" },
          { peran: "pengguna", isi: "Ringkas kasir" },
        ],
        panggil,
        konteks,
        new AbortController().signal,
      ),
    );
    expect(hasil).toEqual([
      { jenis: "teks", isi: "root = " },
      { jenis: "teks", isi: "Stack([])" },
    ]);
    expect(catatan[0]?.map((p) => p.role)).toEqual(["system", "user", "assistant", "user"]);
  });

  it("panggilan alat dijalankan server, hasilnya dikirim ke model, lalu jawaban mengalir", async () => {
    const catatan: Parameters<PemanggilModel>[0][] = [];
    const panggil = tiruan([[panggilAlat("a1", "ringkasan_kasir", "{}")], [teks("root = Stack([])")]], catatan);
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Kasir?" }], panggil, konteks, new AbortController().signal));
    expect(hasil).toEqual([
      { jenis: "status", isi: "Mengambil data kasir…" },
      { jenis: "teks", isi: "root = Stack([])" },
    ]);
    const putaranKedua = catatan[1] ?? [];
    expect(putaranKedua.map((p) => p.role)).toEqual(["system", "user", "assistant", "tool"]);
    const pesanAlat = putaranKedua[3];
    expect(pesanAlat.role).toBe("tool");
    expect(JSON.stringify(pesanAlat)).toContain("305000");
  });

  it("berhenti dengan galat bila model terus memanggil alat", async () => {
    const catatan: Parameters<PemanggilModel>[0][] = [];
    const panggil = tiruan([[panggilAlat("a", "ringkasan_pesanan", "{}")]], catatan);
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Pesanan?" }], panggil, konteks, new AbortController().signal));
    expect(catatan.length).toBe(MAKS_PUTARAN_ALAT + 1);
    expect(hasil.at(-1)?.jenis).toBe("galat");
  });

  it("galat di tengah aliran dikirim sebagai baris galat dengan pesan layanan apa adanya", async () => {
    const panggil = tiruan([
      [teks("root"), { error: { message: "Free model limit reached; resets at 00:00 UTC.", type: "promotion_blocked", code: 429 } }],
    ]);
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Halo" }], panggil, konteks, new AbortController().signal));
    const terakhir = hasil.at(-1);
    expect(terakhir?.jenis).toBe("galat");
    expect(terakhir?.jenis === "galat" ? terakhir.pesan : "").toContain("Free model limit reached; resets at 00:00 UTC.");
  });

  it("gagal sebelum aliran dimulai menjadi pesan galat yang ramah", async () => {
    const panggil: PemanggilModel = () => Promise.reject(new Error("jaringan putus"));
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Halo" }], panggil, konteks, new AbortController().signal));
    expect(hasil).toEqual([{ jenis: "galat", pesan: "Layanan AI sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi." }]);
  });
});
