/** Satu pesan di obrolan. `tampil` dipakai bila teks untuk model berbeda dari yang ditampilkan (klik tombol). */
export interface PesanObrolan {
  peran: "pengguna" | "asisten";
  isi: string;
  tampil?: string;
}

const PESAN_PUTUS = "Sambungan ke server terputus. Periksa internet lalu coba lagi.";

/**
 * Kirim riwayat ke POST /api/v1/asisten dan baca aliran NDJSON.
 * `diperbarui` menerima seluruh jawaban sejauh ini setiap ada potongan baru.
 * `berstatus` menerima teks kemajuan dari server (mis. "Mengambil data kasir…") saat asisten memakai alat.
 * Galat dari server dilempar sebagai `Error` dengan pesan berbahasa Indonesia apa adanya.
 */
export async function bacaAliranAsisten(
  riwayat: readonly PesanObrolan[],
  sinyal: AbortSignal,
  diperbarui: (jawaban: string) => void,
  ambil: typeof fetch = fetch,
  berstatus: (status: string) => void = () => undefined,
): Promise<string> {
  let respons: Response;
  try {
    respons = await ambil("/api/v1/asisten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pesan: riwayat.map(({ peran, isi }) => ({ peran, isi })) }),
      signal: sinyal,
    });
  } catch (galat) {
    if (sinyal.aborted) throw galat;
    throw new Error(PESAN_PUTUS, { cause: galat });
  }
  if (!respons.ok || respons.body === null) {
    const isi = (await respons.json().catch(() => null)) as { pesan?: string } | null;
    throw new Error(isi?.pesan ?? PESAN_PUTUS);
  }

  const pembaca = respons.body.getReader();
  const pengurai = new TextDecoder();
  let sisa = "";
  let jawaban = "";
  for (;;) {
    const { done, value } = await pembaca.read();
    if (done) break;
    sisa += pengurai.decode(value, { stream: true });
    const baris = sisa.split("\n");
    sisa = baris.pop() ?? "";
    for (const satu of baris) {
      if (satu.trim() === "") continue;
      const potongan = JSON.parse(satu) as
        | { jenis: "teks"; isi: string }
        | { jenis: "status"; isi: string }
        | { jenis: "galat"; pesan: string };
      if (potongan.jenis === "galat") throw new Error(potongan.pesan);
      if (potongan.jenis === "status") {
        berstatus(potongan.isi);
        continue;
      }
      jawaban += potongan.isi;
      diperbarui(jawaban);
    }
  }
  return jawaban;
}
