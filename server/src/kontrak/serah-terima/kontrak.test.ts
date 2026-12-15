import { describe, expect, it } from "vitest";
import { skemaDetailSerahTerima, skemaPermintaanSerahkan } from "@/kontrak/serah-terima/kontrak";
import contohAntrean from "./contoh/antrean-berhasil.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohInstalasi from "./contoh/detail-instalasi.json";
import contohTempo from "./contoh/detail-tempo.json";
import contohTerkunci from "./contoh/detail-terkunci.json";
import contohSerahkan from "./contoh/serahkan-permintaan.json";
import contohSerahkanInstalasi from "./contoh/serahkan-permintaan-instalasi.json";

/** Aturan khusus kontrak serah terima (TASK-057; SRT-01 sampai SRT-04) di luar tes contoh umum. */

describe("kontrak serah terima", () => {
  it("tidak memuat nominal uang; pembayaran hanya status lunas dan tempo", () => {
    const kunci = new Set<string>();
    const kumpulkan = (x: unknown): void => {
      if (Array.isArray(x)) x.forEach(kumpulkan);
      else if (typeof x === "object" && x !== null) {
        for (const [k, v] of Object.entries(x)) {
          kunci.add(k);
          kumpulkan(v);
        }
      }
    };
    kumpulkan([contohDetail, contohTerkunci, contohTempo, contohInstalasi, contohAntrean]);
    expect([...kunci].filter((k) => /Rp$|^harga|^nominal|^saldo|^biaya|^hpp/i.test(k))).toEqual([]);
  });

  it("serahkan terkunci selama belum lunas tanpa tempo disetujui (SRT-01)", () => {
    const t = skemaDetailSerahTerima.parse(contohTerkunci.serahTerima);
    expect(t.terkunci).toBe(true);
    expect(t.tindakan.find((x) => x.kode === "SERAHKAN")).toMatchObject({ boleh: false });
    const boleh = t.tindakan.map((x) => (x.kode === "SERAHKAN" ? { ...x, boleh: true, alasanTidakBoleh: null } : x));
    expect(skemaDetailSerahTerima.safeParse({ ...t, tindakan: boleh }).success).toBe(false);
    expect(skemaDetailSerahTerima.safeParse({ ...t, terkunci: false }).success).toBe(false);
  });

  it("tempo disetujui Owner membuka kunci walau belum lunas", () => {
    const t = skemaDetailSerahTerima.parse(contohTempo.serahTerima);
    expect(t.pembayaran.lunas).toBe(false);
    expect(t.terkunci).toBe(false);
  });

  it("instalasi hanya untuk Jalur Proyek", () => {
    const c = skemaDetailSerahTerima.parse(contohDetail.serahTerima);
    expect(c.caraTersedia).not.toContain("INSTALASI");
    expect(skemaDetailSerahTerima.safeParse({ ...c, caraTersedia: ["AMBIL_DI_TOKO", "EKSPEDISI", "INSTALASI"] }).success).toBe(false);
  });

  it("ekspedisi wajib nomor resi, instalasi wajib foto sesudah", () => {
    expect(skemaPermintaanSerahkan.safeParse({ ...contohSerahkan, cara: "EKSPEDISI" }).success).toBe(false);
    expect(skemaPermintaanSerahkan.safeParse({ ...contohSerahkan, cara: "EKSPEDISI", nomorResi: "JNE123456" }).success).toBe(true);
    expect(skemaPermintaanSerahkan.safeParse({ ...contohSerahkanInstalasi, fotoId: [] }).success).toBe(false);
  });

  it("tanda tangan pelanggan wajib berupa PNG base64", () => {
    expect(skemaPermintaanSerahkan.safeParse({ ...contohSerahkan, tandaTanganPng: "bukan base64!" }).success).toBe(false);
    expect(Buffer.from(contohSerahkan.tandaTanganPng, "base64").subarray(1, 4).toString()).toBe("PNG");
  });
});
