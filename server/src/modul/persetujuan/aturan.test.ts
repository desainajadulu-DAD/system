import { describe, expect, it } from "vitest";
import { skemaJenisPersetujuan, type JenisPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { bolehMemutuskan, JENIS_BERBATAS, lewatiBatas, susunLangkah } from "./aturan";

/**
 * Aturan antrean persetujuan tanpa basis data (TASK-016; APV-01, APV-02, keputusan N17).
 * Rute langkah mengikuti `docs/workflow-tim.md` bagian 6: Ananda (Manager) memeriksa, Surya (Owner) menyetujui.
 */

const SEMUA_JENIS = skemaJenisPersetujuan.options;
const PEMOHON_BUKAN_OWNER = ["MANAGER", "ADMIN", "DESAINER", "PERIKLANAN", "KEPALA_PRODUKSI", "PRODUKSI"] as const;

describe("lewatiBatas: nilai di atas batas masuk antrean (APV-01, A5 'di atas Rp30.000')", () => {
  it("normal: nilai di atas batas masuk antrean", () => {
    expect(lewatiBatas(50_000, 30_000)).toBe(true);
  });

  it("batas: tepat sama dengan batas tidak masuk antrean; satu rupiah di atasnya masuk", () => {
    expect(lewatiBatas(30_000, 30_000)).toBe(false);
    expect(lewatiBatas(30_001, 30_000)).toBe(true);
  });

  it("batas: nol tidak pernah masuk antrean, termasuk bila batas nol", () => {
    expect(lewatiBatas(0, 30_000)).toBe(false);
    expect(lewatiBatas(0, 0)).toBe(false);
    expect(lewatiBatas(1, 0)).toBe(true);
  });
});

describe("JENIS_BERBATAS: hanya kegiatan 'di atas batas' atau 'di luar limit' yang memakai batas nominal", () => {
  it("diskon, perubahan order, dan PO memakai batas; kegiatan lain selalu masuk antrean", () => {
    expect([...JENIS_BERBATAS].sort()).toEqual(["DISKON", "PERUBAHAN_ORDER", "PO"]);
  });
});

describe("susunLangkah: rute pemeriksa dan penyetuju (workflow-tim bagian 6)", () => {
  it("normal: diskon dari Admin diperiksa Manager lalu disetujui Owner", () => {
    expect(susunLangkah("DISKON", "ADMIN", 50_000)).toEqual([
      { peranPenyetuju: "MANAGER", tindakan: "PERIKSA" },
      { peranPenyetuju: "OWNER", tindakan: "SETUJUI" },
    ]);
  });

  it("normal: permintaan dari Manager langsung ke Owner (Manager tidak memeriksa permintaannya sendiri)", () => {
    expect(susunLangkah("PERUBAHAN_HARGA", "MANAGER", null)).toEqual([{ peranPenyetuju: "OWNER", tindakan: "SETUJUI" }]);
  });

  it("QC tolak tanpa biaya cukup diputuskan Manager; dengan biaya diteruskan ke Owner", () => {
    expect(susunLangkah("QC_TOLAK", "ADMIN", 0)).toEqual([{ peranPenyetuju: "MANAGER", tindakan: "SETUJUI" }]);
    expect(susunLangkah("QC_TOLAK", "ADMIN", null)).toEqual([{ peranPenyetuju: "MANAGER", tindakan: "SETUJUI" }]);
    expect(susunLangkah("QC_TOLAK", "ADMIN", 80_000)).toEqual([
      { peranPenyetuju: "MANAGER", tindakan: "PERIKSA" },
      { peranPenyetuju: "OWNER", tindakan: "SETUJUI" },
    ]);
  });

  it("QC tolak tanpa biaya yang diajukan Manager diputuskan Owner", () => {
    expect(susunLangkah("QC_TOLAK", "MANAGER", 0)).toEqual([{ peranPenyetuju: "OWNER", tindakan: "SETUJUI" }]);
  });

  it.each(SEMUA_JENIS.flatMap((jenis) => PEMOHON_BUKAN_OWNER.map((peran) => [jenis, peran] as const)))(
    "%s dari %s: langkah terakhir SETUJUI, tidak ada langkah untuk peran pemohon, langkah sebelum terakhir PERIKSA",
    (jenis: JenisPersetujuan, peran) => {
      const langkah = susunLangkah(jenis, peran, 50_000);
      expect(langkah.length).toBeGreaterThanOrEqual(1);
      expect(langkah.at(-1)?.tindakan).toBe("SETUJUI");
      expect(langkah.slice(0, -1).every((l) => l.tindakan === "PERIKSA")).toBe(true);
      expect(langkah.some((l) => l.peranPenyetuju === peran)).toBe(false);
    },
  );
});

describe("bolehMemutuskan (keputusan N17)", () => {
  const langkahManager = { peranPenyetuju: "MANAGER" as const };
  const langkahOwner = { peranPenyetuju: "OWNER" as const };

  it("normal: Manager memutuskan langkah Manager; Owner memutuskan langkah Owner", () => {
    expect(bolehMemutuskan("MANAGER", langkahManager)).toBe(true);
    expect(bolehMemutuskan("OWNER", langkahOwner)).toBe(true);
  });

  it("Owner boleh meneruskan langkah Manager saat Manager berhalangan", () => {
    expect(bolehMemutuskan("OWNER", langkahManager)).toBe(true);
  });

  it("terlarang: Manager tidak memutuskan langkah Owner; Admin dan peran lain tidak memutuskan apa pun", () => {
    expect(bolehMemutuskan("MANAGER", langkahOwner)).toBe(false);
    for (const peran of ["ADMIN", "DESAINER", "PERIKLANAN", "KEPALA_PRODUKSI", "PRODUKSI", "PELANGGAN"]) {
      expect(bolehMemutuskan(peran, langkahManager)).toBe(false);
      expect(bolehMemutuskan(peran, langkahOwner)).toBe(false);
    }
  });
});
