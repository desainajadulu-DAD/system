import { describe, expect, it } from "vitest";
import contohInquiry from "@/kontrak/penawaran/contoh/detail-inquiry-berhasil.json";
import contohPenawaran from "@/kontrak/penawaran/contoh/detail-berhasil.json";
import { skemaInquiry, skemaPenawaran } from "@/kontrak/penawaran/kontrak";
import {
  isianInquiryAwal,
  isianPenawaranDari,
  isianPenawaranDariInquiry,
  jadwalKeWaktu,
  periksaInquiry,
  periksaPenawaran,
  persenKeBp,
  pratinjauHitung,
  totalPersenBp,
  waktuKeJadwal,
} from "./formulir-penawaran";

const inquiry = skemaInquiry.parse(contohInquiry.inquiry);
const penawaran = skemaPenawaran.parse(contohPenawaran.penawaran);

describe("isian formulir inquiry (TASK-042c)", () => {
  it("isian dari inquiry contoh lolos pemeriksaan dan kembali ke isi yang sama", () => {
    const hasil = periksaInquiry(isianInquiryAwal(inquiry));
    expect(hasil.galat).toBeNull();
    expect(hasil.isi?.item.map((i) => i.deskripsi)).toEqual(inquiry.item.map((i) => i.deskripsi));
    expect(hasil.isi?.survei?.jadwal).toBe("2026-12-16T10:00:00+07:00");
  });

  it("isian kosong memberi pesan berbahasa Indonesia per kolom", () => {
    const hasil = periksaInquiry(isianInquiryAwal(null));
    expect(hasil.isi).toBeNull();
    expect(hasil.galat).toMatchObject({
      pelanggan: "Pilih pelanggan dulu.",
      kanal: "Pilih kanal masuk.",
      kebutuhan: "Tulis kebutuhan pelanggan minimal 10 huruf.",
      "item.0.deskripsi": "Tulis deskripsi minimal 2 huruf.",
      "item.0.satuan": "Isi satuan.",
    });
  });

  it("survei dibuang bila jalur proyek tidak dipilih; item di luar jalur ditolak", () => {
    const isian = { ...isianInquiryAwal(inquiry), jalur: ["CETAK" as const] };
    const hasil = periksaInquiry(isian);
    expect(hasil.galat?.item).toBe("Jalur item harus termasuk jalur inquiry.");
  });

  it("ukuran setengah isi ditolak", () => {
    const awal = isianInquiryAwal(inquiry);
    const hasil = periksaInquiry({ ...awal, item: [{ ...awal.item[0], tinggi: "" }] });
    expect(hasil.galat?.["item.0.ukuran.tinggiCm"]).toBe("Tinggi bilangan bulat cm.");
  });

  it("jadwal kolom browser dianggap WIB dan bisa dibaca balik", () => {
    expect(jadwalKeWaktu("2026-12-16T10:00")).toBe("2026-12-16T10:00:00+07:00");
    expect(waktuKeJadwal("2026-12-16T10:00:00+07:00")).toBe("2026-12-16T10:00");
  });
});

describe("isian formulir penawaran (TASK-042c)", () => {
  it("dari inquiry: satu baris per item, harga kosong wajib diisi, termin DP dan pelunasan 100%", () => {
    const isian = isianPenawaranDariInquiry(inquiry);
    expect(isian.baris.map((b) => b.itemInquiryId)).toEqual(inquiry.item.map((i) => i.id));
    expect(totalPersenBp(isian.termin)).toBe(10_000);
    const hasil = periksaPenawaran(isian);
    expect(hasil.galat?.["baris.0.hargaSatuanRp"]).toBe("Isi harga satuan.");
  });

  it("harga terisi lolos; harga yang diubah menjadi MANUAL, harga lama tetap sumber aslinya", () => {
    const isian = isianPenawaranDari(penawaran);
    const lolos = periksaPenawaran(isian);
    expect(lolos.galat).toBeNull();
    expect(lolos.isi?.baris.map((b) => b.sumberHarga)).toEqual(penawaran.baris.map((b) => b.sumberHarga));
    const ubah = periksaPenawaran({ ...isian, baris: isian.baris.map((b) => ({ ...b, harga: (b.harga ?? 0) + 1000 })) });
    expect(ubah.isi?.baris.every((b) => b.sumberHarga === "MANUAL")).toBe(true);
  });

  it("total termin selain 100% dan diskon tanpa alasan ditolak", () => {
    const isian = isianPenawaranDari(penawaran);
    const termin = periksaPenawaran({ ...isian, termin: isian.termin.map((t) => ({ ...t, persen: "40" })) });
    expect(termin.galat?.termin).toBe("Total termin harus 100%.");
    const diskon = periksaPenawaran({ ...isian, diskon: { jenis: "PERSEN", persen: "10", nominal: null, alasan: "" } });
    expect(diskon.galat?.["diskon.alasan"]).toBe("Tulis alasan diskon.");
  });

  it("persen dengan koma menjadi basis poin; pratinjau sama dengan rumus server", () => {
    expect(persenKeBp("12,5")).toBe(1250);
    expect(Number.isNaN(persenKeBp("1,234"))).toBe(true);
    const isian = isianPenawaranDari(penawaran);
    const p = pratinjauHitung(isian);
    expect(p.totalRp).toBe(penawaran.totalRp);
    expect(p.terminRp).toEqual(penawaran.termin.map((t) => t.nominalRp));
  });
});
