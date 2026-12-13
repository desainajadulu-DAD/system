import { describe, expect, it } from "vitest";
import { buatRepositoriMasukContoh, KODE_TOTP_DEMO } from "./repositori-masuk";

const ADMIN = { nomorHp: "081200000003", kataSandi: "contoh-sandi-admin", namaPerangkat: "Chrome (web)" };
const OWNER = { nomorHp: "6281200000001", kataSandi: "contoh-sandi-owner", namaPerangkat: "Chrome (web)" };
const MANAGER = { nomorHp: "081200000002", kataSandi: "contoh-sandi-manager", namaPerangkat: "Chrome (web)" };

async function tantangan(repo: ReturnType<typeof buatRepositoriMasukContoh>, isi: typeof OWNER): Promise<string> {
  const h = await repo.masuk(isi);
  if (!h.ok || h.data.langkah !== "verifikasi_dua_langkah") throw new Error("seharusnya perlu dua langkah");
  return h.data.tokenTantangan;
}

describe("repositori masuk contoh", () => {
  it("Admin langsung masuk; Owner perlu dua langkah", async () => {
    const repo = buatRepositoriMasukContoh();
    expect(await repo.masuk(ADMIN)).toMatchObject({
      ok: true,
      data: { langkah: "selesai", sesi: { pengguna: { peran: "ADMIN" } } },
    });
    const token = await tantangan(repo, OWNER);
    expect(await repo.verifikasiDuaLangkah({ tokenTantangan: token, kode: "111111" })).toMatchObject({
      ok: false,
      galat: { kode: "KODE_VERIFIKASI_SALAH" },
    });
    expect(await repo.verifikasiDuaLangkah({ tokenTantangan: token, kode: KODE_TOTP_DEMO })).toMatchObject({
      ok: true,
      data: { pengguna: { peran: "OWNER" } },
    });
    expect(await repo.verifikasiDuaLangkah({ tokenTantangan: token, kode: KODE_TOTP_DEMO })).toMatchObject({
      galat: { kode: "TANTANGAN_KEDALUWARSA" },
    });
  });

  it("Manager mendaftarkan autentikator dulu, lalu kode pertama memberi sesi", async () => {
    const repo = buatRepositoriMasukContoh();
    const token = await tantangan(repo, MANAGER);
    expect(await repo.verifikasiDuaLangkah({ tokenTantangan: token, kode: KODE_TOTP_DEMO })).toMatchObject({
      galat: { kode: "DUA_LANGKAH_BELUM_AKTIF" },
    });
    const daftar = await repo.daftarDuaLangkah({ tokenTantangan: token });
    expect(daftar.ok && daftar.data.kodeCadangan).toHaveLength(10);
    expect(await repo.daftarDuaLangkah({ tokenTantangan: token })).toMatchObject({ galat: { kode: "DUA_LANGKAH_SUDAH_AKTIF" } });
    expect(await repo.verifikasiDuaLangkah({ tokenTantangan: token, kode: KODE_TOTP_DEMO })).toMatchObject({
      data: { pengguna: { peran: "MANAGER" } },
    });
  });

  it("kata sandi salah 5 kali mengunci akun; nomor tak dikenal tidak dibedakan", async () => {
    const repo = buatRepositoriMasukContoh();
    expect(await repo.masuk({ ...ADMIN, nomorHp: "081299999999" })).toMatchObject({ galat: { kode: "KREDENSIAL_SALAH" } });
    for (let i = 0; i < 4; i += 1) {
      expect(await repo.masuk({ ...ADMIN, kataSandi: "salah" })).toMatchObject({ galat: { kode: "KREDENSIAL_SALAH" } });
    }
    expect(await repo.masuk({ ...ADMIN, kataSandi: "salah" })).toMatchObject({ galat: { kode: "AKUN_TERKUNCI" } });
    expect(await repo.masuk(ADMIN)).toMatchObject({ galat: { kode: "AKUN_TERKUNCI" } });
  });
});
