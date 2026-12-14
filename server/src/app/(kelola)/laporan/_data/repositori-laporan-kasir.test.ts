import { describe, expect, it } from "vitest";
import { buatRepositoriLaporanKasirContoh } from "./repositori-laporan-kasir";

const OWNER = { id: "o", nama: "Owner", peran: "OWNER" } as const;
const MANAGER = { id: "m", nama: "Manager", peran: "MANAGER" } as const;

describe("repositori laporan kasir (contoh)", () => {
  const repo = buatRepositoriLaporanKasirContoh();

  it("Owner dan Manager melihat laporan; peran lain ditolak", async () => {
    const tanggal = repo.tanggalBawaan();
    expect((await repo.laporan(OWNER, tanggal)).ok).toBe(true);
    expect((await repo.laporan(MANAGER, tanggal)).ok).toBe(true);
    for (const peran of ["ADMIN", "PERIKLANAN", "PRODUKSI"] as const) {
      const hasil = await repo.laporan({ id: "x", nama: "X", peran }, tanggal);
      expect(hasil).toMatchObject({ ok: false, status: 403, galat: { kode: "AKSES_DITOLAK" } });
      expect((await repo.csv({ id: "x", nama: "X", peran }, tanggal)).ok).toBe(false);
    }
  });

  it("tanggal lain kosong; tanggal salah ditolak", async () => {
    const hasil = await repo.laporan(OWNER, "2026-01-02");
    expect(hasil.ok && hasil.data.sesi.length === 0 && hasil.data.tanggal === "2026-01-02").toBe(true);
    expect(await repo.laporan(OWNER, "02-01-2026")).toMatchObject({ ok: false, galat: { kode: "VALIDASI_GAGAL" } });
  });

  it("CSV dibuat dari laporan yang sama", async () => {
    const hasil = await repo.csv(OWNER, repo.tanggalBawaan());
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(hasil.data).toContain('"Penjualan bersih (Rp)","246000"');
  });
});
