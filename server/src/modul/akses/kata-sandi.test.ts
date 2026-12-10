import { describe, expect, it } from "vitest";
import { cocokkanKataSandi, hashKataSandi } from "./kata-sandi";

describe("hash kata sandi Argon2id (PRD 8.2)", () => {
  it("menghasilkan string PHC Argon2id, bukan kata sandi polos", async () => {
    const hash = await hashKataSandi("kata-sandi-panjang-1");
    expect(hash).toMatch(
      /^\$argon2id\$v=19\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/,
    );
    expect(hash).not.toContain("kata-sandi-panjang-1");
  });

  it("kata sandi sama menghasilkan hash berbeda karena garam acak", async () => {
    expect(await hashKataSandi("sama-persis-123")).not.toBe(
      await hashKataSandi("sama-persis-123"),
    );
  });

  it("mencocokkan kata sandi yang benar", async () => {
    const hash = await hashKataSandi("benar-sekali-99");
    await expect(cocokkanKataSandi("benar-sekali-99", hash)).resolves.toBe(
      true,
    );
  });

  it("menolak kata sandi yang salah, termasuk beda satu huruf besar-kecil", async () => {
    const hash = await hashKataSandi("benar-sekali-99");
    await expect(cocokkanKataSandi("Benar-sekali-99", hash)).resolves.toBe(
      false,
    );
    await expect(cocokkanKataSandi("", hash)).resolves.toBe(false);
  });

  it("hash tersimpan yang rusak dilaporkan sebagai galat, tidak dianggap cocok atau ditelan", async () => {
    await expect(
      cocokkanKataSandi("apa-saja", "$argon2id$rusak"),
    ).rejects.toThrow(/Hash kata sandi tidak dikenali/);
    await expect(
      cocokkanKataSandi("apa-saja", "$bcrypt$v=19$m=1,t=1,p=1$YQ$YQ"),
    ).rejects.toThrow(/Hash kata sandi tidak dikenali/);
  });
});
