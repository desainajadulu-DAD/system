import { describe, expect, it } from "vitest";
import contohPesanan from "@/kontrak/toko/contoh/pesanan-menunggu-pembayaran.json";
import contohDp from "@/kontrak/toko/contoh/pesanan-dp-terverifikasi.json";
import { skemaPesananToko } from "@/kontrak/toko/kontrak";
import {
  nominalYangDibayar,
  pesanBuktiBayar,
  pesanBuktiPesanan,
  pesanTanyaPesanan,
} from "./whatsapp";

const pesanan = skemaPesananToko.parse(contohPesanan.pesanan);
const pesananDp = skemaPesananToko.parse(contohDp.pesanan);
const TAUTAN = "https://desainajadulu.com/toko/pesanan/DEMO-TK-0001";

describe("pesan kirim bukti pembayaran", () => {
  const teks = pesanBuktiBayar(pesanan, { tautanStatus: TAUTAN });

  it("memuat nomor pesanan, nama pemesan, rincian barang, total, nominal, dan metode", () => {
    expect(teks).toContain("No. pesanan: DEMO-TK-0001");
    expect(teks).toContain("Nama pemesan: Pelanggan DEMO");
    expect(teks).toContain("1. [DEMO] Kartu Nama × 2 (2 sisi, Doff): Rp 150.000");
    expect(teks).toContain("2. [DEMO] Stiker Vinyl A3 × 3 (Potong kontur): Rp 90.000");
    expect(teks).toContain("Total pesanan: Rp 240.000");
    expect(teks).toContain("Yang saya bayar: Rp 240.000 (pembayaran penuh)");
    expect(teks).toContain("Metode: Transfer bank");
    expect(teks).toContain(TAUTAN);
  });

  it("memberi tempat isian waktu bayar dan nama pengirim, serta pengingat melampirkan bukti", () => {
    expect(teks).toContain("Waktu bayar: ");
    expect(teks).toContain("Nama pengirim: ");
    expect(teks).toMatch(/lampirkan foto atau tangkapan layar bukti/i);
  });

  it("tidak memuat nomor WhatsApp pelanggan (privasi)", () => {
    expect(teks).not.toContain("0812****0099");
  });

  it("pesanan DEMO diberi tanda uji coba di baris pertama agar tim tidak memprosesnya", () => {
    expect(teks.split("\n")[0]).toBe("[UJI COBA DEMO, mohon diabaikan]");
    const asli = pesanBuktiBayar({ ...pesanan, demo: false }, { tautanStatus: TAUTAN });
    expect(asli).not.toContain("UJI COBA");
    expect(asli.split("\n")[0]).toBe("Halo Desain Aja Dulu, saya ingin mengirim bukti pembayaran.");
  });

  it("setelah DP terverifikasi, nominal yang dibayar adalah sisa pelunasan", () => {
    expect(nominalYangDibayar(pesananDp)).toEqual({ nominalRp: pesananDp.tagihan.sisaRp, keterangan: "pelunasan" });
    expect(pesanBuktiBayar(pesananDp, { tautanStatus: TAUTAN })).toContain("(pelunasan)");
  });
});

describe("pesan tanya pesanan", () => {
  it("menyebut nomor pesanan dan tautan status", () => {
    const teks = pesanTanyaPesanan({ nomor: "DAD-2612-0007", demo: false, tautanStatus: "https://desainajadulu.com/s/abc" });
    expect(teks).toContain("DAD-2612-0007");
    expect(teks).toContain("https://desainajadulu.com/s/abc");
    expect(teks.startsWith("Halo Desain Aja Dulu")).toBe(true);
  });
});

describe("pesan bukti untuk semua pesanan dari tautan status", () => {
  it("memuat nomor, judul, sisa tagihan, isian, dan tautan status", () => {
    const teks = pesanBuktiPesanan({
      nomor: "DAD-PR-0003",
      judul: "Neon box",
      sisaRp: 3500000,
      demo: false,
      tautanStatus: "https://desainajadulu.com/s/abc",
    });
    expect(teks).toContain("No. pesanan: DAD-PR-0003");
    expect(teks).toContain("Pesanan: Neon box");
    expect(teks).toContain("Sisa tagihan: Rp 3.500.000");
    expect(teks).toContain("Waktu bayar: (isi tanggal dan jam)");
    expect(teks).toContain("https://desainajadulu.com/s/abc");
    expect(teks).not.toContain("UJI COBA");
  });
});
