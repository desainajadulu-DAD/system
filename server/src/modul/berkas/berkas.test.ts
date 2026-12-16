import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { deteksiTipe, ekstensiCocok, rapikanNama, teksUkuranBerkas } from "./jenis";
import { buatKunciSimpan, PenyimpananDiskLokal } from "./penyimpanan";
import { buatTokenUnduh, buatUrlUnduh, periksaTokenUnduh, UMUR_URL_UNDUH_DETIK } from "./tanda";
import { alasanUnggahDitutup } from "@/modul/tautan/unggah";

const teks = (t: string) => new TextEncoder().encode(t);

describe("deteksi jenis berkas dari isi (TASK-050)", () => {
  it("mengenali JPEG, PNG, WEBP, dan PDF dari tanda tangan biner", () => {
    expect(deteksiTipe(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(deteksiTipe(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(deteksiTipe(teks("RIFF\x10\x00\x00\x00WEBPVP8 "))).toBe("image/webp");
    expect(deteksiTipe(teks("%PDF-1.4\n"))).toBe("application/pdf");
  });

  it("menolak HTML, SVG, skrip, program, arsip, dan berkas terlalu pendek", () => {
    for (const isi of [
      teks("<!doctype html><script>"),
      teks("<svg xmlns='http://www.w3.org/2000/svg'>"),
      teks("#!/bin/sh\nrm -rf /"),
      Uint8Array.from([0x4d, 0x5a, 0x90, 0]),
      Uint8Array.from([0x50, 0x4b, 0x03, 0x04]),
      teks("RIFF\x10\x00\x00\x00AVI "),
      Uint8Array.from([0xff, 0xd8]),
      new Uint8Array(0),
    ]) {
      expect(deteksiTipe(isi)).toBeNull();
    }
  });

  it("ekstensi nama wajib cocok dengan isi", () => {
    expect(ekstensiCocok("Logo.JPG", "image/jpeg")).toBe(true);
    expect(ekstensiCocok("logo.jpeg", "image/jpeg")).toBe(true);
    expect(ekstensiCocok("logo.png", "image/jpeg")).toBe(false);
    expect(ekstensiCocok("logo.pdf.exe", "application/pdf")).toBe(false);
    expect(ekstensiCocok("tanpa-ekstensi", "application/pdf")).toBe(false);
  });

  it("nama berkas dirapikan: tanpa folder, karakter kendali, atau tanda kutip, maksimal 200 huruf", () => {
    expect(rapikanNama("../../etc/passwd")).toBe("passwd");
    expect(rapikanNama("C:\\Users\\sari\\logo kedai.png")).toBe("logo kedai.png");
    expect(rapikanNama('a"\u0000b<c>.pdf')).toBe("abc.pdf");
    expect(rapikanNama("   ")).toBeNull();
    expect(rapikanNama("..")).toBeNull();
    const panjang = rapikanNama(`${"x".repeat(300)}.pdf`);
    expect(panjang?.length).toBe(200);
    expect(panjang?.endsWith(".pdf")).toBe(true);
  });

  it("teks ukuran memakai koma desimal Indonesia", () => {
    expect(teksUkuranBerkas(4_200_000)).toBe("4,2 MB");
    expect(teksUkuranBerkas(20_000_000)).toBe("20 MB");
    expect(teksUkuranBerkas(800)).toBe("1 KB");
  });
});

describe("URL unduh bertanda tangan", () => {
  const id = "0b8a6a52-6a3a-4c51-9a55-2f1f3a2b9c10";
  const t0 = new Date("2026-12-15T07:00:00Z");

  it("token sah sampai kedaluwarsa, lalu ditolak", () => {
    const token = buatTokenUnduh(id, t0);
    expect(periksaTokenUnduh(token, t0)).toBe(id);
    expect(periksaTokenUnduh(token, new Date(t0.getTime() + (UMUR_URL_UNDUH_DETIK - 1) * 1000))).toBe(id);
    expect(periksaTokenUnduh(token, new Date(t0.getTime() + UMUR_URL_UNDUH_DETIK * 1000))).toBeNull();
    expect(buatUrlUnduh(id, t0)).toBe(`/api/v1/berkas/unduh?t=${token}`);
  });

  it("token yang diubah id, waktu, atau tandanya ditolak", () => {
    const [bagianId, waktu, tanda] = buatTokenUnduh(id, t0).split(".");
    const lain = "1b8a6a52-6a3a-4c51-9a55-2f1f3a2b9c10";
    expect(periksaTokenUnduh(`${lain}.${waktu}.${tanda}`, t0)).toBeNull();
    expect(periksaTokenUnduh(`${bagianId}.${String(Number(waktu) + 3600)}.${tanda}`, t0)).toBeNull();
    expect(periksaTokenUnduh(`${bagianId}.${waktu}.${"A".repeat(43)}`, t0)).toBeNull();
    expect(periksaTokenUnduh("rusak", t0)).toBeNull();
  });
});

describe("penyimpanan disk lokal", () => {
  const folder = mkdtemp(join(tmpdir(), "dad-penyimpanan-"));
  afterAll(async () => {
    await rm(await folder, { recursive: true, force: true });
  });

  it("menyimpan, membaca, dan menghapus dengan kunci buatan server", async () => {
    const p = new PenyimpananDiskLokal(await folder);
    const kunci = buatKunciSimpan("0b8a6a52-6a3a-4c51-9a55-2f1f3a2b9c10", new Date("2026-03-05T01:00:00Z"));
    expect(kunci).toBe("2026/03/0b8a6a52-6a3a-4c51-9a55-2f1f3a2b9c10");
    await p.simpan(kunci, Uint8Array.from([1, 2, 3]));
    expect(await p.baca(kunci)).toEqual(Uint8Array.from([1, 2, 3]));
    expect(await readdir(join(await folder, "2026", "03"))).toEqual(["0b8a6a52-6a3a-4c51-9a55-2f1f3a2b9c10"]);
    await expect(p.simpan(kunci, Uint8Array.from([9]))).rejects.toThrow();
    await p.hapus(kunci);
    await expect(p.baca(kunci)).rejects.toThrow();
  });

  it("menolak kunci yang bisa keluar dari folder penyimpanan", async () => {
    const p = new PenyimpananDiskLokal(await folder);
    for (const kunci of ["../rahasia", "2026/03/../../x", "/etc/passwd", "2026/03/logo.png"]) {
      await expect(p.simpan(kunci, Uint8Array.from([1]))).rejects.toThrow("Kunci simpan berkas tidak sah");
    }
  });
});

describe("alasan unggahan ditutup", () => {
  const batas = { ukuranMaksimalByte: 1000, jumlahMaksimal: 3, tipeDiizinkan: ["image/png" as const] };
  it("pesanan selesai atau batal, atau jumlah berkas penuh, menutup unggahan", () => {
    expect(alasanUnggahDitutup("PROSES_DESAIN", 2, batas)).toBeNull();
    expect(alasanUnggahDitutup("PROSES_DESAIN", 3, batas)).toContain("3 file");
    expect(alasanUnggahDitutup("SELESAI", 0, batas)).toContain("selesai");
    expect(alasanUnggahDitutup("DIBATALKAN", 0, batas)).toContain("dibatalkan");
  });
});
