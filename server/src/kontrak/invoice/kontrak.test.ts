import { describe, expect, it } from "vitest";
import { skemaInvoice, skemaPermintaanVoidInvoice } from "@/kontrak/invoice/kontrak";
import contohDetail from "./contoh/detail-berhasil.json";
import contohBuat from "./contoh/buat-berhasil.json";
import contohMenunggu from "./contoh/void-menunggu.json";
import contohVoid from "./contoh/void-berhasil.json";

/** Aturan khusus kontrak invoice (TASK-035, N58) di luar tes data contoh umum. */

const terbit = contohDetail.invoice;
const draf = contohBuat.invoice;
const sah = (data: unknown) => skemaInvoice.safeParse(data).success;

describe("kontrak invoice", () => {
  it("contoh dasar sah", () => {
    expect([terbit, draf, contohMenunggu.invoice, contohVoid.invoice].every(sah)).toBe(true);
  });

  it("draf belum bernomor dan belum membawa rekening; invoice terbit wajib keduanya", () => {
    expect(sah({ ...draf, nomor: "INV-2026-0001" })).toBe(false);
    expect(sah({ ...draf, rekeningResmi: "Rekening" })).toBe(false);
    expect(sah({ ...terbit, nomor: null })).toBe(false);
    expect(sah({ ...terbit, rekeningResmi: null })).toBe(false);
  });

  it("void invoice terbit tetap menyimpan nomornya; void draf tanpa nomor", () => {
    expect(sah({ ...contohVoid.invoice, nomor: null })).toBe(false);
    const drafBatal = {
      ...draf,
      status: "VOID",
      bolehTerbit: false,
      bolehVoid: false,
      void: { alasan: "Termin salah dipilih.", pada: "2026-12-20T10:00:00+07:00", oleh: null, dasar: "DRAF", persetujuan: null },
    };
    expect(sah(drafBatal)).toBe(true);
    expect(sah({ ...drafBatal, nomor: "INV-2026-0002" })).toBe(false);
  });

  it("void lewat persetujuan wajib merujuk persetujuan yang disetujui", () => {
    const v = contohVoid.invoice;
    expect(sah({ ...v, void: { ...v.void, persetujuan: { ...v.void.persetujuan, status: "MENUNGGU" } } })).toBe(false);
    expect(sah({ ...v, void: { ...v.void, persetujuan: null } })).toBe(false);
  });

  it("nominal sama dengan jumlah rincian dan sisa tagihan konsisten", () => {
    expect(sah({ ...terbit, nominalRp: terbit.nominalRp + 1 })).toBe(false);
    expect(sah({ ...terbit, ringkasan: { ...terbit.ringkasan, sisaSetelahIniRp: 0 } })).toBe(false);
  });

  it("invoice DP adalah termin pertama dan hanya DP membawa ketentuan pembatalan", () => {
    expect(sah({ ...terbit, termin: { ...terbit.termin, urutan: 2 } })).toBe(false);
    expect(sah({ ...draf, ketentuanPembatalan: "Ketentuan" })).toBe(false);
  });

  it("hanya draf tanpa kendala yang boleh terbit", () => {
    expect(sah({ ...terbit, bolehTerbit: true })).toBe(false);
    expect(sah({ ...draf, alasanTidakBisaTerbit: "Rekening resmi belum diatur." })).toBe(false);
    expect(sah({ ...draf, alasanTidakBisaTerbit: "Rekening resmi belum diatur.", bolehTerbit: false })).toBe(true);
  });

  it("alasan void wajib bermakna", () => {
    expect(skemaPermintaanVoidInvoice.safeParse({ kunciIdempotensi: "8a7b6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d", versiData: 1, alasan: " ok " }).success).toBe(false);
  });
});
