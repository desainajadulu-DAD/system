import { describe, expect, it } from "vitest";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohPesananDp from "@/kontrak/toko/contoh/pesanan-dp-terverifikasi.json";
import contohPesanan from "@/kontrak/toko/contoh/pesanan-menunggu-pembayaran.json";
import contohProfilBelum from "@/kontrak/toko/contoh/profil-belum-diatur.json";
import contohProfilDemo from "@/kontrak/toko/contoh/profil-demo.json";
import {
  skemaPermintaanCheckout,
  skemaPesananToko,
  skemaProdukToko,
  skemaProfilToko,
  type PesananToko,
} from "@/kontrak/toko/kontrak";
import { BATAS_TEKNIS_BYTE, periksaBerkas } from "./berkas";
import { hargaSatuan, hitungKeranjang, metodeTersedia, syaratCheckout, type BarisKeranjang } from "./keranjang";
import type { GalatToko } from "./pesanan";
import { buatPesanan } from "./pesanan";
import { bolehMasukAntrean, bolehUnggahBukti, samarkanWhatsApp, terapkanBukti } from "./pembayaran";

const katalog = contohKatalog.produk.map((p) => skemaProdukToko.parse(p));
const profilDemo = skemaProfilToko.parse(contohProfilDemo.profil);
const profilBelum = skemaProfilToko.parse(contohProfilBelum.profil);
const pesananAwal = skemaPesananToko.parse(contohPesanan.pesanan);
const pesananDp = skemaPesananToko.parse(contohPesananDp.pesanan);
const produk = (kode: string) => {
  const p = katalog.find((x) => x.kode === kode);
  if (!p) throw new Error(kode);
  return p;
};

function baris(kodeProduk: string, jumlah: number, opsi: Record<string, string> = {}): BarisKeranjang {
  return { id: `${kodeProduk}-${String(jumlah)}`, kodeProduk, jumlah, opsi, catatan: null };
}

describe("harga satuan", () => {
  it("menjumlahkan harga dasar dan tambahan opsi yang dipilih", () => {
    expect(hargaSatuan(produk("DEMO-KN"), { SISI: "DUA", LAMINASI: "DOFF" })).toEqual({ hargaRp: 75_000, masalah: [] });
  });

  it("opsi tidak wajib boleh kosong", () => {
    expect(hargaSatuan(produk("DEMO-KN"), { SISI: "SATU" })).toEqual({ hargaRp: 50_000, masalah: [] });
  });

  it("opsi wajib kosong membuat harga tidak bisa dihitung", () => {
    expect(hargaSatuan(produk("DEMO-KN"), {})).toEqual({ hargaRp: null, masalah: ["OPSI_WAJIB_KOSONG"] });
  });

  it("pilihan yang tidak dikenal ditolak", () => {
    expect(hargaSatuan(produk("DEMO-KN"), { SISI: "TIGA" }).masalah).toContain("OPSI_TIDAK_DIKENAL");
  });

  it("produk tanpa harga tidak pernah diberi harga karangan", () => {
    expect(hargaSatuan(produk("DEMO-SPD"), {}).hargaRp).toBeNull();
  });
});

describe("keranjang", () => {
  it("memisahkan produk siap beli dari permintaan penawaran", () => {
    const hasil = hitungKeranjang(
      [baris("DEMO-KN", 2, { SISI: "DUA", LAMINASI: "DOFF" }), baris("W02", 1), baris("DEMO-XB", 1)],
      katalog,
    );
    expect(hasil.siapBeli.map((b) => b.baris.kodeProduk)).toEqual(["DEMO-KN"]);
    expect(hasil.penawaran.map((b) => b.baris.kodeProduk)).toEqual(["W02", "DEMO-XB"]);
    expect(hasil.subtotalRp).toBe(150_000);
  });

  it("subtotal hanya dari baris yang harganya lengkap, dalam rupiah bulat", () => {
    const hasil = hitungKeranjang([baris("DEMO-KN", 3, {}), baris("DEMO-STK", 3, { POTONG: "KONTUR" })], katalog);
    expect(hasil.subtotalRp).toBe(90_000);
    expect(Number.isInteger(hasil.subtotalRp)).toBe(true);
    expect(hasil.siapBeli[0]?.masalah).toEqual(["OPSI_WAJIB_KOSONG"]);
  });

  it("produk yang hilang dari katalog ditandai, bukan dihitung", () => {
    const hasil = hitungKeranjang([baris("TIDAK-ADA", 1)], katalog);
    expect(hasil.siapBeli).toEqual([]);
    expect(hasil.hilang.map((b) => b.baris.kodeProduk)).toEqual(["TIDAK-ADA"]);
  });

  it("jumlah bukan bilangan bulat positif ditandai", () => {
    const hasil = hitungKeranjang([baris("DEMO-STK", 0, { POTONG: "TANPA" })], katalog);
    expect(hasil.siapBeli[0]?.masalah).toContain("JUMLAH_TIDAK_VALID");
  });
});

describe("syarat checkout", () => {
  const siap = hitungKeranjang([baris("DEMO-STK", 1, { POTONG: "TANPA" })], katalog);

  it("terbuka di mode DEMO bila keranjang siap beli lengkap", () => {
    expect(syaratCheckout(profilDemo, siap)).toEqual([]);
  });

  it("tertutup bila rekening, QRIS, atau kebijakan belum diatur di produksi", () => {
    expect(syaratCheckout(profilBelum, siap)).toEqual(profilBelum.alasanCheckoutTertutup);
  });

  it("tertutup bila tidak ada produk siap beli", () => {
    expect(syaratCheckout(profilDemo, hitungKeranjang([baris("W01", 1)], katalog))).toContain(
      "Keranjang belum berisi produk siap beli.",
    );
  });

  it("tertutup bila ada baris yang belum lengkap", () => {
    const kurang = hitungKeranjang([baris("DEMO-KN", 1, {})], katalog);
    expect(syaratCheckout(profilDemo, kurang)).toContain("Lengkapi pilihan wajib di keranjang.");
  });

  it("hanya transfer dan QRIS; di produksi hanya yang sudah diatur", () => {
    expect(metodeTersedia(profilDemo)).toEqual(["TRANSFER", "QRIS"]);
    expect(metodeTersedia(profilBelum)).toEqual([]);
  });
});

describe("pembuatan pesanan (aturan yang sama dengan server)", () => {
  const permintaan = skemaPermintaanCheckout.parse({
    kunciIdempotensi: "5b0c3a52-6f0e-4a8e-9a43-1c7d3a4e9b21",
    pelanggan: { nama: "Pelanggan DEMO", whatsapp: "081200000099", email: null },
    caraAmbil: "AMBIL_DI_TEMPAT",
    alamat: null,
    metodeBayar: "TRANSFER",
    baris: [
      { kodeProduk: "DEMO-KN", jumlah: 2, opsi: [{ kodeOpsi: "SISI", kodePilihan: "DUA" }, { kodeOpsi: "LAMINASI", kodePilihan: "DOFF" }], catatan: null },
      { kodeProduk: "DEMO-STK", jumlah: 3, opsi: [{ kodeOpsi: "POTONG", kodePilihan: "KONTUR" }], catatan: "Logo di tengah." },
    ],
    setujuSyarat: true,
    setujuPromosi: false,
  });
  const waktu = new Date("2026-12-10T03:15:00.000Z");

  it("menghasilkan pesanan menunggu pembayaran dengan salinan harga, sama dengan contoh kontrak", () => {
    const hasil = buatPesanan(permintaan, { katalog, profil: profilDemo, nomor: "DEMO-TK-0001", waktu });
    expect(skemaPesananToko.parse(hasil)).toEqual(pesananAwal);
  });

  it("menolak produk yang belum bisa dibeli", () => {
    const salah = { ...permintaan, baris: [{ kodeProduk: "DEMO-XB", jumlah: 1, opsi: [], catatan: null }] };
    expect(() => buatPesanan(salah, { katalog, profil: profilDemo, nomor: "DEMO-TK-0002", waktu })).toThrow(
      expect.objectContaining({ kode: "PRODUK_TIDAK_BISA_DIBELI" }) as GalatToko,
    );
  });

  it("menolak checkout yang ditutup server", () => {
    expect(() => buatPesanan(permintaan, { katalog, profil: profilBelum, nomor: "X-1", waktu })).toThrow(
      expect.objectContaining({ kode: "CHECKOUT_TERTUTUP" }) as GalatToko,
    );
  });

  it("menolak metode bayar yang belum diatur di produksi", () => {
    const profil = { ...profilBelum, transfer: null, qris: null, checkoutTerbuka: true, alasanCheckoutTertutup: [] };
    expect(() => buatPesanan(permintaan, { katalog, profil, nomor: "X-2", waktu })).toThrow(
      expect.objectContaining({ kode: "CHECKOUT_TERTUTUP" }) as GalatToko,
    );
  });
});

describe("bukti bayar tidak pernah menjadi lunas (kriteria 1–3)", () => {
  const bukti = { metode: "TRANSFER" as const, nominalDibayarRp: 240_000, waktu: new Date("2026-12-10T04:02:00.000Z") };

  it("unggah bukti hanya mengubah status bayar menjadi menunggu verifikasi", () => {
    const hasil = terapkanBukti(pesananAwal, bukti);
    expect(hasil.pembayaran.statusBayar).toBe("MENUNGGU_VERIFIKASI");
    expect(hasil.tagihan.terverifikasiRp).toBe(0);
    expect(hasil.tagihan.sisaRp).toBe(240_000);
    expect(hasil.status).toBe(pesananAwal.status);
    expect(bolehMasukAntrean(hasil)).toBe(false);
    expect(skemaPesananToko.safeParse(hasil).success).toBe(true);
  });

  it("unggah ulang setelah ditolak kembali ke menunggu verifikasi dan menghapus alasan lama", () => {
    const ditolak: PesananToko = {
      ...pesananAwal,
      pembayaran: { ...pesananAwal.pembayaran, statusBayar: "DITOLAK", alasanDitolak: "BELUM_MASUK" },
    };
    const hasil = terapkanBukti(ditolak, bukti);
    expect(hasil.pembayaran).toMatchObject({ statusBayar: "MENUNGGU_VERIFIKASI", alasanDitolak: null });
  });

  it("bukti bernominal berapa pun, termasuk lebih besar dari tagihan, tetap tidak melunasi", () => {
    const hasil = terapkanBukti(pesananAwal, { ...bukti, nominalDibayarRp: 999_999_999 });
    expect(hasil.pembayaran.statusBayar).toBe("MENUNGGU_VERIFIKASI");
    expect(hasil.tagihan.terverifikasiRp).toBe(0);
  });

  it("pembayaran yang sudah diverifikasi staf tidak menerima bukti baru", () => {
    const lunas: PesananToko = {
      ...pesananAwal,
      tagihan: { ...pesananAwal.tagihan, terverifikasiRp: 240_000, sisaRp: 0 },
      pembayaran: { ...pesananAwal.pembayaran, statusBayar: "LUNAS", buktiDiunggahPada: "2026-12-10T04:02:00.000Z" },
    };
    expect(bolehUnggahBukti(lunas)).toBe(false);
    expect(() => terapkanBukti(lunas, bukti)).toThrow(
      expect.objectContaining({ kode: "PEMBAYARAN_SUDAH_DIVERIFIKASI" }) as GalatToko,
    );
  });

  it("hanya DP terverifikasi atau lunas yang boleh masuk antrean kerja", () => {
    expect(bolehMasukAntrean(pesananAwal)).toBe(false);
    expect(bolehMasukAntrean(pesananDp)).toBe(true);
  });

  it("menyamarkan nomor WhatsApp di tampilan pesanan", () => {
    expect(samarkanWhatsApp("081200000099")).toBe("0812****0099");
  });
});

describe("validasi berkas unggahan", () => {
  const batas = profilDemo.batasUnggah;

  it("menerima gambar dan PDF dalam batas", () => {
    expect(periksaBerkas([{ nama: "ref.jpg", tipe: "image/jpeg", ukuranByte: 1_000 }], batas)).toEqual([]);
  });

  it("menolak tipe yang tidak diizinkan dan ekstensi yang tidak cocok", () => {
    const hasil = periksaBerkas(
      [
        { nama: "skrip.exe", tipe: "application/octet-stream", ukuranByte: 10 },
        { nama: "palsu.pdf.exe", tipe: "application/pdf", ukuranByte: 10 },
      ],
      batas,
    );
    expect(hasil).toHaveLength(2);
  });

  it("menolak berkas melebihi batas pengaturan", () => {
    const besar = (batas.ukuranMaksimalByte ?? 0) + 1;
    expect(periksaBerkas([{ nama: "a.png", tipe: "image/png", ukuranByte: besar }], batas)[0]?.pesan).toMatch(/terlalu besar/);
  });

  it("memakai batas teknis bila batas pengaturan belum diatur", () => {
    const tanpaBatas = { ...batas, ukuranMaksimalByte: null };
    expect(periksaBerkas([{ nama: "a.png", tipe: "image/png", ukuranByte: BATAS_TEKNIS_BYTE + 1 }], tanpaBatas)).toHaveLength(1);
  });

  it("menolak jumlah berkas melebihi batas dan berkas kosong", () => {
    const banyak = Array.from({ length: batas.jumlahMaksimal + 1 }, (_, i) => ({
      nama: `${String(i)}.png`,
      tipe: "image/png",
      ukuranByte: 10,
    }));
    expect(periksaBerkas(banyak, batas)[0]?.pesan).toMatch(/Maksimal/);
    expect(periksaBerkas([{ nama: "a.png", tipe: "image/png", ukuranByte: 0 }], batas)).toHaveLength(1);
  });
});
