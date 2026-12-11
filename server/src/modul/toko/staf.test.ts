import { describe, expect, it } from "vitest";
import contohBantuan from "@/kontrak/toko/contoh/bantuan-berhasil.json";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import { skemaProdukToko, skemaProfilToko, skemaTopikBantuan } from "@/kontrak/toko/kontrak";
import contohBuktiWaBerhasil from "@/kontrak/toko-staf/contoh/bukti-whatsapp-berhasil.json";
import contohBuktiWa from "@/kontrak/toko-staf/contoh/bukti-whatsapp-permintaan.json";
import contohCatatanBerhasil from "@/kontrak/toko-staf/contoh/catatan-berhasil.json";
import contohCatatan from "@/kontrak/toko-staf/contoh/catatan-permintaan.json";
import contohChecklist from "@/kontrak/toko-staf/contoh/checklist-berhasil.json";
import contohDaftar from "@/kontrak/toko-staf/contoh/daftar-berhasil.json";
import contohKasusBerhasil from "@/kontrak/toko-staf/contoh/kasus-berhasil.json";
import contohKasus from "@/kontrak/toko-staf/contoh/kasus-permintaan.json";
import contohRekonsiliasi from "@/kontrak/toko-staf/contoh/rekonsiliasi-berhasil.json";
import contohSelesaiBerhasil from "@/kontrak/toko-staf/contoh/selesai-kasus-berhasil.json";
import contohSelesai from "@/kontrak/toko-staf/contoh/selesai-kasus-permintaan.json";
import contohTidakCocokBerhasil from "@/kontrak/toko-staf/contoh/verifikasi-tidak-cocok-berhasil.json";
import contohTidakCocok from "@/kontrak/toko-staf/contoh/verifikasi-tidak-cocok-permintaan.json";
import contohVerifikasiBerhasil from "@/kontrak/toko-staf/contoh/verifikasi-berhasil.json";
import contohVerifikasi from "@/kontrak/toko-staf/contoh/verifikasi-permintaan.json";
import {
  skemaPermintaanBuktiWhatsapp,
  skemaPermintaanKasus,
  skemaPermintaanVerifikasi,
  skemaPesananStaf,
  type PermintaanVerifikasi,
  type PesananStaf,
  type StafPelaku,
} from "@/kontrak/toko-staf/kontrak";
import { GalatToko } from "./galat";
import {
  bukaKasus,
  buatChecklist,
  catatBuktiWhatsapp,
  buatRekonsiliasi,
  csvRekonsiliasi,
  selesaikanKasus,
  tambahCatatan,
  verifikasiPembayaran,
} from "./staf";

const WAKTU = new Date("2026-12-11T03:00:00.000Z");
const ANANDA: StafPelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const AYURA: StafPelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const SURYA: StafPelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };

const daftar = contohDaftar.pesanan.map((p) => skemaPesananStaf.parse(p));
function cari(nomor: string): PesananStaf {
  const s = daftar.find((x) => x.pesanan.nomor === nomor);
  if (!s) throw new Error(nomor);
  return structuredClone(s);
}
const verifikasi = skemaPermintaanVerifikasi.parse(contohVerifikasi);
const tidakCocok = skemaPermintaanVerifikasi.parse(contohTidakCocok);

function kodeGalat(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    if (e instanceof GalatToko) return e.kode;
    throw e;
  }
  return undefined;
}

function minta(isi: Partial<PermintaanVerifikasi>): PermintaanVerifikasi {
  return { ...verifikasi, ...isi };
}

describe("verifikasiPembayaran: empat hasil (T10)", () => {
  it("Terverifikasi melunasi, menaikkan status, dan memasukkan antrean kasir sesuai contoh", () => {
    const hasil = verifikasiPembayaran(cari("DEMO-TK-0101"), verifikasi, ANANDA, WAKTU);
    expect(hasil).toEqual(contohVerifikasiBerhasil.pesanan);
    expect(hasil.pesanan.pembayaran.statusBayar).toBe("LUNAS");
    expect(hasil.antreanKasir).toMatchObject({ status: "MASUK", kunciKiriman: "DEMO-TK-0101:PB-0101-1" });
    expect(skemaPesananStaf.safeParse(hasil).success).toBe(true);
  });

  it("Nominal Tidak Cocok tidak menambah dana dan membuka kasus kurang bayar sesuai contoh", () => {
    const hasil = verifikasiPembayaran(cari("DEMO-TK-0101"), tidakCocok, ANANDA, WAKTU);
    expect(hasil).toEqual(contohTidakCocokBerhasil.pesanan);
    expect(hasil.pesanan.tagihan.terverifikasiRp).toBe(0);
    expect(hasil.antreanKasir.status).toBe("BELUM");
    expect(hasil.kasus.at(0)).toMatchObject({ jenis: "KURANG_BAYAR", nominalRp: 40_000, status: "TERBUKA" });
  });

  it("dana lebih dari tagihan membuka kasus lebih bayar", () => {
    const hasil = verifikasiPembayaran(cari("DEMO-TK-0101"), { ...tidakCocok, nominalMasukRp: 250_000 }, ANANDA, WAKTU);
    expect(hasil.kasus.at(0)).toMatchObject({ jenis: "LEBIH_BAYAR", nominalRp: 10_000 });
  });

  it("Belum Masuk menolak pembayaran dan pelanggan boleh mengunggah ulang", () => {
    const hasil = verifikasiPembayaran(
      cari("DEMO-TK-0101"),
      minta({ hasil: "BELUM_MASUK", nominalMasukRp: null, referensi: null }),
      ANANDA,
      WAKTU,
    );
    expect(hasil.pesanan.pembayaran).toMatchObject({ statusBayar: "DITOLAK", alasanDitolak: "BELUM_MASUK" });
    expect(hasil.pembayaran.at(0)?.status).toBe("DITOLAK");
    expect(hasil.antreanKasir.status).toBe("BELUM");
  });

  it("Perlu Pemeriksaan tetap menunggu verifikasi dengan tanda, lalu bisa diverifikasi", () => {
    const diperiksa = verifikasiPembayaran(
      cari("DEMO-TK-0101"),
      minta({ hasil: "PERLU_PEMERIKSAAN", nominalMasukRp: null, referensi: null, catatan: "Cek nama pengirim." }),
      ANANDA,
      WAKTU,
    );
    expect(diperiksa.pembayaran.at(0)).toMatchObject({ status: "MENUNGGU_VERIFIKASI", perluPemeriksaan: true });
    expect(diperiksa.pesanan.pembayaran.statusBayar).toBe("MENUNGGU_VERIFIKASI");
    const lanjut = verifikasiPembayaran(diperiksa, verifikasi, SURYA, WAKTU);
    expect(lanjut.pembayaran.at(0)).toMatchObject({ status: "TERVERIFIKASI", perluPemeriksaan: false });
  });

  it("hasil yang salah pilih ditolak dengan arahan", () => {
    expect(kodeGalat(() => verifikasiPembayaran(cari("DEMO-TK-0101"), minta({ nominalMasukRp: 200_000 }), ANANDA, WAKTU))).toBe(
      "VALIDASI_GAGAL",
    );
    expect(
      kodeGalat(() => verifikasiPembayaran(cari("DEMO-TK-0101"), { ...tidakCocok, nominalMasukRp: 240_000 }, ANANDA, WAKTU)),
    ).toBe("VALIDASI_GAGAL");
  });

  it("Admin tidak memverifikasi, pencatat tidak memverifikasi catatannya, yang sudah diverifikasi ditolak", () => {
    expect(kodeGalat(() => verifikasiPembayaran(cari("DEMO-TK-0101"), verifikasi, AYURA, WAKTU))).toBe("AKSES_DITOLAK");
    const tk0105 = minta({ idPembayaran: "PB-0105-1", nominalMasukRp: 50_000 });
    expect(kodeGalat(() => verifikasiPembayaran(cari("DEMO-TK-0105"), tk0105, ANANDA, WAKTU))).toBe(
      "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
    );
    expect(verifikasiPembayaran(cari("DEMO-TK-0105"), tk0105, SURYA, WAKTU).pesanan.pembayaran.statusBayar).toBe("LUNAS");
    const tk0103 = minta({ idPembayaran: "PB-0103-1", nominalMasukRp: 50_000 });
    expect(kodeGalat(() => verifikasiPembayaran(cari("DEMO-TK-0103"), tk0103, ANANDA, WAKTU))).toBe(
      "PEMBAYARAN_SUDAH_DIVERIFIKASI",
    );
  });

  it("pesanan lunas tidak bisa menerima verifikasi kedua; dana ganda dicatat sebagai kasus", () => {
    const lunas = cari("DEMO-TK-0103");
    const kedua = structuredClone(lunas.pembayaran[0]);
    const s: PesananStaf = {
      ...lunas,
      pembayaran: [...lunas.pembayaran, { ...kedua, id: "PB-0103-2", status: "MENUNGGU_VERIFIKASI", riwayatVerifikasi: [] }],
    };
    const p = minta({ idPembayaran: "PB-0103-2", nominalMasukRp: 50_000 });
    expect(kodeGalat(() => verifikasiPembayaran(s, p, ANANDA, WAKTU))).toBe("VALIDASI_GAGAL");
    const belum = verifikasiPembayaran(s, { ...p, hasil: "BELUM_MASUK", nominalMasukRp: null, referensi: null }, ANANDA, WAKTU);
    expect(belum.pesanan.pembayaran.statusBayar).toBe("LUNAS");
    expect(skemaPesananStaf.safeParse(belum).success).toBe(true);
  });

  it("pelunasan setelah DP memakai sisa tagihan", () => {
    const dp = cari("DEMO-PR-0001");
    const kedua = structuredClone(dp.pembayaran[0]);
    const s: PesananStaf = {
      ...dp,
      pembayaran: [...dp.pembayaran, { ...kedua, id: "PB-PR0001-2", status: "MENUNGGU_VERIFIKASI", riwayatVerifikasi: [] }],
    };
    const hasil = verifikasiPembayaran(s, minta({ idPembayaran: "PB-PR0001-2", nominalMasukRp: 5_000_000 }), ANANDA, WAKTU);
    expect(hasil.pesanan.tagihan).toMatchObject({ terverifikasiRp: 10_000_000, sisaRp: 0 });
    expect(hasil.pesanan.pembayaran.statusBayar).toBe("LUNAS");
    // Antrean kasir tidak dikirim dua kali.
    expect(hasil.antreanKasir.kunciKiriman).toBe("DEMO-PR-0001:PB-PR0001-1");
  });

  it("referensi yang memuat PIN, OTP, atau kata sandi ditolak skema", () => {
    for (const referensi of ["Mutasi baris 3, PIN 123456", "kode OTP 1234", "kata sandi bank"]) {
      expect(skemaPermintaanVerifikasi.safeParse({ ...verifikasi, referensi }).success).toBe(false);
    }
  });
});

describe("catatBuktiWhatsapp: bukti dari WhatsApp dicatat staf (TASK-142)", () => {
  const bukti = skemaPermintaanBuktiWhatsapp.parse(contohBuktiWa);

  it("membuat pembayaran baru Menunggu Verifikasi, saluran WhatsApp, dicatat oleh staf; tidak lunas", () => {
    const hasil = catatBuktiWhatsapp(cari("DEMO-TK-0102"), bukti, AYURA, WAKTU);
    const bayar = hasil.pembayaran.at(-1);
    expect(bayar).toMatchObject({
      id: "PB-0102-1",
      saluran: "WHATSAPP",
      dicatatOleh: AYURA,
      status: "MENUNGGU_VERIFIKASI",
      nominalDiklaimRp: 150000,
      riwayatVerifikasi: [],
    });
    expect(hasil.pesanan.pembayaran.statusBayar).toBe("MENUNGGU_VERIFIKASI");
    expect(hasil.pesanan.tagihan.terverifikasiRp).toBe(0);
    expect(hasil.antreanKasir.status).toBe("BELUM");
    expect(hasil.riwayat.at(-1)?.peristiwa).toBe("Bukti dari WhatsApp dicatat (PB-0102-1), menunggu verifikasi");
    expect(skemaPesananStaf.parse(hasil)).toEqual(hasil);
  });

  it("contoh kontrak `bukti-whatsapp-berhasil` sama dengan hasil logika", () => {
    expect(contohBuktiWaBerhasil).toEqual({ pesanan: catatBuktiWhatsapp(cari("DEMO-TK-0102"), bukti, AYURA, WAKTU) });
  });

  it("pencatat tidak bisa memverifikasi bukti yang ia catat sendiri", () => {
    const hasil = catatBuktiWhatsapp(cari("DEMO-TK-0102"), bukti, ANANDA, WAKTU);
    const minta: PermintaanVerifikasi = { ...verifikasi, idPembayaran: "PB-0102-1", nominalMasukRp: 150000 };
    expect(kodeGalat(() => verifikasiPembayaran(hasil, minta, ANANDA, WAKTU))).toBe("TIDAK_BOLEH_MENYETUJUI_SENDIRI");
  });

  it("nomor pembayaran berurutan per pesanan", () => {
    const hasil = catatBuktiWhatsapp(cari("DEMO-TK-0101"), bukti, AYURA, WAKTU);
    expect(hasil.pembayaran.map((b) => b.id)).toEqual(["PB-0101-1", "PB-0101-2"]);
  });

  it("ditolak bila pesanan sudah lunas, waktu bayar di masa depan, atau peran tidak berhak", () => {
    expect(kodeGalat(() => catatBuktiWhatsapp(cari("DEMO-TK-0103"), bukti, AYURA, WAKTU))).toBe("PEMBAYARAN_SUDAH_DIVERIFIKASI");
    const masaDepan = { ...bukti, waktuBayarDiklaim: "2026-12-11T04:00:00.000Z" };
    expect(kodeGalat(() => catatBuktiWhatsapp(cari("DEMO-TK-0102"), masaDepan, AYURA, WAKTU))).toBe("VALIDASI_GAGAL");
    const produksi: StafPelaku = { id: "usr-produksi", nama: "Tim Produksi", peran: "PRODUKSI" };
    expect(kodeGalat(() => catatBuktiWhatsapp(cari("DEMO-TK-0102"), bukti, produksi, WAKTU))).toBe("AKSES_DITOLAK");
  });
});

describe("catatan dan kasus", () => {
  it("catatan internal sesuai contoh", () => {
    expect(tambahCatatan(cari("DEMO-TK-0101"), contohCatatan.isi, AYURA, WAKTU)).toEqual(contohCatatanBerhasil.pesanan);
  });

  it("refund menunggu persetujuan Owner sesuai contoh", () => {
    const hasil = bukaKasus(cari("DEMO-PR-0001"), skemaPermintaanKasus.parse(contohKasus), AYURA, WAKTU);
    expect(hasil).toEqual(contohKasusBerhasil.pesanan);
    expect(hasil.kasus.at(0)?.status).toBe("MENUNGGU_PERSETUJUAN_OWNER");
  });

  it("aturan menutup kasus: Admin tidak, pembuka tidak, refund hanya Owner, tidak dua kali", () => {
    const refund = bukaKasus(cari("DEMO-PR-0001"), skemaPermintaanKasus.parse(contohKasus), AYURA, WAKTU);
    const id = "DEMO-PR-0001-K1";
    expect(kodeGalat(() => selesaikanKasus(refund, id, "Ditutup admin.", AYURA, WAKTU))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(() => selesaikanKasus(refund, id, "Ditutup manager.", ANANDA, WAKTU))).toBe("AKSES_DITOLAK");
    const selesai = selesaikanKasus(refund, id, "Refund disetujui Owner.", SURYA, WAKTU);
    expect(selesai.kasus.at(0)?.status).toBe("SELESAI");
    expect(kodeGalat(() => selesaikanKasus(selesai, id, "Lagi.", SURYA, WAKTU))).toBe("PERSETUJUAN_SUDAH_DIPUTUSKAN");

    const kurang = verifikasiPembayaran(cari("DEMO-TK-0101"), tidakCocok, ANANDA, WAKTU);
    expect(kodeGalat(() => selesaikanKasus(kurang, "DEMO-TK-0101-K1", "Ditutup sendiri.", ANANDA, WAKTU))).toBe(
      "TIDAK_BOLEH_MENYETUJUI_SENDIRI",
    );
    expect(selesaikanKasus(kurang, "DEMO-TK-0101-K1", contohSelesai.penyelesaian, SURYA, WAKTU)).toEqual(
      contohSelesaiBerhasil.pesanan,
    );
  });
});

describe("rekonsiliasi dan checklist", () => {
  it("rekonsiliasi harian sesuai contoh dan hanya menghitung dana terverifikasi", () => {
    const r = buatRekonsiliasi(daftar, "2026-12-10");
    expect(r).toEqual(contohRekonsiliasi.rekonsiliasi);
    expect(r.totalPerMetode).toEqual({ TRANSFER: 50_000, QRIS: 5_000_000 });
    expect(buatRekonsiliasi(daftar, "2026-12-09").baris).toEqual([]);
  });

  it("CSV aman dari rumus spreadsheet dan tanda kutip", () => {
    const r = buatRekonsiliasi(daftar, "2026-12-10");
    const baris = r.baris.at(0);
    if (!baris) throw new Error("kosong");
    const csv = csvRekonsiliasi({ ...r, baris: [{ ...baris, referensi: '=HYPERLINK("x")' }] });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Total QRIS"');
  });

  it("toko DEMO belum siap produksi; semua butir wajib terpenuhi berarti siap", () => {
    const profil = skemaProfilToko.parse(contohProfil.profil);
    const katalog = contohKatalog.produk.map((p) => skemaProdukToko.parse(p));
    const bantuan = contohBantuan.topik.map((t) => skemaTopikBantuan.parse(t));
    expect(buatChecklist(profil, katalog, bantuan)).toEqual(contohChecklist.checklist);
    const siap = buatChecklist(
      {
        ...profil,
        mode: "PRODUKSI",
        transfer: { bank: "Bank Contoh", nomorRekening: "1234567890", atasNama: "Usaha Contoh" },
        kontak: { ...profil.kontak, whatsapp: "081200000000", alamat: "Alamat contoh" },
        batasWaktuBayarJam: 24,
      },
      katalog.filter((p) => !p.demo),
      bantuan.map((t) => ({ ...t, isi: t.isi ?? "Teks.", diperbaruiPada: t.diperbaruiPada ?? "2026-12-10T00:00:00.000Z" })),
      { hostingSiap: true, kanalNotifikasi: false, posEksternal: false, persetujuanOwner: true },
    );
    expect(siap.siapProduksi).toBe(true);
    expect(siap.butir.find((b) => b.kode === "POS_EKSTERNAL")?.terpenuhi).toBe(false);
  });
});
