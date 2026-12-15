import { describe, expect, it } from "vitest";
import { skemaDetailQc, skemaPermintaanHasilQc } from "@/kontrak/qc/kontrak";
import contohAntrean from "./contoh/antrean-berhasil.json";
import contohCetak from "./contoh/detail-cetak.json";
import contohDetail from "./contoh/detail-berhasil.json";
import contohPerbaikan from "./contoh/detail-perbaikan.json";
import contohTanpaFoto from "./contoh/detail-tanpa-foto.json";
import contohLulus from "./contoh/hasil-permintaan-lulus.json";
import contohMintaPerbaikan from "./contoh/hasil-permintaan-perbaikan.json";

/** Aturan khusus kontrak QC (TASK-057; QC-01 sampai QC-04) di luar tes contoh umum. */

const detail = () => skemaDetailQc.parse(contohDetail.qc);

describe("kontrak QC", () => {
  it("tidak memuat data uang apa pun", () => {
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
    kumpulkan([contohDetail, contohCetak, contohPerbaikan, contohAntrean]);
    expect([...kunci].filter((k) => /Rp$|^harga|^nominal|^pembayaran|^biaya|^hpp/i.test(k))).toEqual([]);
  });

  it("foto bukti selalu wajib untuk Jalur Proyek (QC-04)", () => {
    expect(skemaDetailQc.safeParse({ ...detail(), fotoWajib: false }).success).toBe(false);
    expect(skemaDetailQc.parse(contohCetak.qc).fotoWajib).toBe(false);
  });

  it("simpan hasil tidak boleh sebelum foto wajib diambil", () => {
    const q = skemaDetailQc.parse(contohTanpaFoto.qc);
    expect(q.tindakan.find((t) => t.kode === "SIMPAN_HASIL")?.boleh).toBe(false);
    const boleh = q.tindakan.map((t) => (t.kode === "SIMPAN_HASIL" ? { ...t, boleh: true, alasanTidakBoleh: null } : t));
    expect(skemaDetailQc.safeParse({ ...q, tindakan: boleh }).success).toBe(false);
  });

  it("hasil lulus hanya bila semua butir sesuai", () => {
    const butir = contohLulus.butir.map((b, i) => (i === 0 ? { ...b, sesuai: false, catatan: "Ukuran kurang." } : b));
    expect(skemaPermintaanHasilQc.safeParse({ ...contohLulus, butir }).success).toBe(false);
  });

  it("perbaikan wajib alasan dan penanggung jawab; tolak tanpa penanggung jawab (QC-03)", () => {
    expect(skemaPermintaanHasilQc.safeParse({ ...contohMintaPerbaikan, penanggungJawabId: null }).success).toBe(false);
    expect(skemaPermintaanHasilQc.safeParse({ ...contohMintaPerbaikan, alasan: null }).success).toBe(false);
    expect(skemaPermintaanHasilQc.safeParse({ ...contohMintaPerbaikan, hasil: "TOLAK" }).success).toBe(false);
    expect(skemaPermintaanHasilQc.safeParse({ ...contohMintaPerbaikan, hasil: "TOLAK", penanggungJawabId: null }).success).toBe(true);
  });

  it("butir tidak sesuai wajib bercatatan", () => {
    const butir = contohMintaPerbaikan.butir.map((b) => (b.sesuai ? b : { ...b, catatan: null }));
    expect(skemaPermintaanHasilQc.safeParse({ ...contohMintaPerbaikan, butir }).success).toBe(false);
  });

  it("status harus sesuai riwayat putaran", () => {
    expect(skemaDetailQc.safeParse({ ...detail(), status: "LULUS" }).success).toBe(false);
    const p = skemaDetailQc.parse(contohPerbaikan.qc);
    expect(skemaDetailQc.safeParse({ ...p, status: "MENUNGGU" }).success).toBe(false);
  });
});
