import { describe, expect, it } from "vitest";
import { GalatAplikasi } from "@/umum/galat";
import { bacaKonfigurasiAsisten } from "./konfigurasi";
import { alirkanJawaban, PROMPT_SISTEM, type PemanggilModel, type PotonganAliran, type PotonganModel } from "./layanan";
import { BATAS_PESAN, skemaPermintaanAsisten } from "./permintaan";

const envLengkap = { ASISTEN_AI_AKTIF: "1", THESYS_API_KEY: "kunci-uji", ASISTEN_AI_MODEL: "openai/gpt-5" };

async function bacaSemua(aliran: ReadableStream<Uint8Array>): Promise<PotonganAliran[]> {
  const teks = await new Response(aliran).text();
  return teks.trim().split("\n").filter(Boolean).map((baris) => JSON.parse(baris) as PotonganAliran);
}

function tiruan(potongan: PotonganModel[], catat?: (pesan: Parameters<PemanggilModel>[0]) => void): PemanggilModel {
  return (pesan) => {
    catat?.(pesan);
    return Promise.resolve(
      (async function* () {
        await Promise.resolve();
        yield* potongan;
      })(),
    );
  };
}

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
    const hasil = skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "pengguna", isi: "Ringkas kasir hari ini" }] });
    expect(hasil.success).toBe(true);
  });

  it("menolak pesan terakhir dari asisten, pesan kosong, dan riwayat terlalu panjang", () => {
    expect(skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "asisten", isi: "hai" }] }).success).toBe(false);
    expect(skemaPermintaanAsisten.safeParse({ pesan: [{ peran: "pengguna", isi: "   " }] }).success).toBe(false);
    const panjang = Array.from({ length: BATAS_PESAN + 1 }, () => ({ peran: "pengguna" as const, isi: "a" }));
    expect(skemaPermintaanAsisten.safeParse({ pesan: panjang }).success).toBe(false);
  });
});

describe("aliran jawaban", () => {
  it("prompt sistem memuat aturan bahasa, larangan mengarang harga, dan data contoh", () => {
    expect(PROMPT_SISTEM).toContain("Bahasa Indonesia");
    expect(PROMPT_SISTEM).toContain("Jangan pernah mengarang harga");
    expect(PROMPT_SISTEM).toContain("KSR-CONTOH-20261210-01");
  });

  it("meneruskan potongan teks dan mengirim riwayat dengan peran yang benar", async () => {
    let dikirim: Parameters<PemanggilModel>[0] = [];
    const panggil = tiruan(
      [{ choices: [{ delta: { content: "root = " } }] }, { choices: [{ delta: { content: "Stack([])" } }] }],
      (p) => (dikirim = p),
    );
    const hasil = await bacaSemua(
      alirkanJawaban(
        [
          { peran: "pengguna", isi: "Halo" },
          { peran: "asisten", isi: "root = Stack([])" },
          { peran: "pengguna", isi: "Ringkas kasir" },
        ],
        panggil,
        new AbortController().signal,
      ),
    );
    expect(hasil).toEqual([
      { jenis: "teks", isi: "root = " },
      { jenis: "teks", isi: "Stack([])" },
    ]);
    expect(dikirim.map((p) => p.role)).toEqual(["system", "user", "assistant", "user"]);
  });

  it("galat di tengah aliran dikirim sebagai baris galat dengan pesan layanan apa adanya", async () => {
    const panggil = tiruan([
      { choices: [{ delta: { content: "root" } }] },
      { error: { message: "Free model limit reached; resets at 00:00 UTC.", type: "promotion_blocked", code: 429 } },
    ]);
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Halo" }], panggil, new AbortController().signal));
    const terakhir = hasil.at(-1);
    expect(terakhir?.jenis).toBe("galat");
    expect(terakhir?.jenis === "galat" ? terakhir.pesan : "").toContain("Free model limit reached; resets at 00:00 UTC.");
  });

  it("gagal sebelum aliran dimulai menjadi pesan galat yang ramah", async () => {
    const panggil: PemanggilModel = () => Promise.reject(new Error("jaringan putus"));
    const hasil = await bacaSemua(alirkanJawaban([{ peran: "pengguna", isi: "Halo" }], panggil, new AbortController().signal));
    expect(hasil).toEqual([{ jenis: "galat", pesan: "Layanan AI sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi." }]);
  });
});
