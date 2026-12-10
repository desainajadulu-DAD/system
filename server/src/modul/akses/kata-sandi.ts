import { argon2, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Hash kata sandi Argon2id (PRD 8.2) memakai `node:crypto` bawaan Node 24 (tanpa dependensi tambahan).
 * Disimpan dalam format PHC `$argon2id$v=19$m=…,t=…,p=…$garam$hash` agar parameter bisa dinaikkan
 * nanti tanpa membuat hash lama tidak terbaca.
 *
 * Parameter mengikuti rekomendasi minimum OWASP untuk Argon2id: memori 19 MiB, 2 putaran, 1 jalur.
 */
const PARAMETER = { memory: 19_456, passes: 2, parallelism: 1 } as const;
const PANJANG_GARAM = 16;
const PANJANG_HASH = 32;

const POLA_PHC =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

function turunkan(
  kataSandi: string,
  garam: Buffer,
  parameter: { memory: number; passes: number; parallelism: number },
  panjang: number,
): Promise<Buffer> {
  return new Promise((selesai, gagal) => {
    argon2(
      "argon2id",
      { message: kataSandi, nonce: garam, tagLength: panjang, ...parameter },
      (galat, kunci) => {
        if (galat) gagal(galat);
        else selesai(kunci);
      },
    );
  });
}

const keBase64 = (b: Buffer) => b.toString("base64").replace(/=+$/, "");

/** Buat hash Argon2id baru dengan garam acak. */
export async function hashKataSandi(kataSandi: string): Promise<string> {
  const garam = randomBytes(PANJANG_GARAM);
  const hash = await turunkan(kataSandi, garam, PARAMETER, PANJANG_HASH);
  const { memory, passes, parallelism } = PARAMETER;
  return `$argon2id$v=19$m=${String(memory)},t=${String(passes)},p=${String(parallelism)}$${keBase64(garam)}$${keBase64(hash)}`;
}

/**
 * Cocokkan kata sandi dengan hash tersimpan, dengan perbandingan waktu tetap.
 * Hash yang rusak adalah galat data, jadi dilempar (tidak dianggap "tidak cocok" diam-diam).
 */
export async function cocokkanKataSandi(
  kataSandi: string,
  hashTersimpan: string,
): Promise<boolean> {
  const cocok = POLA_PHC.exec(hashTersimpan);
  if (!cocok) throw new Error("Hash kata sandi tidak dikenali.");
  const [, m, t, p, garamB64, hashB64] = cocok as unknown as [
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  const harapan = Buffer.from(hashB64, "base64");
  const hasil = await turunkan(
    kataSandi,
    Buffer.from(garamB64, "base64"),
    { memory: Number(m), passes: Number(t), parallelism: Number(p) },
    harapan.length,
  );
  return timingSafeEqual(hasil, harapan);
}
