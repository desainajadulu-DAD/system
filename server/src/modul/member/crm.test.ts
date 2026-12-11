import { describe, expect, it } from "vitest";
import contohBuatBerhasil from "@/kontrak/member-crm/contoh/buat-kampanye-berhasil.json";
import contohBuat from "@/kontrak/member-crm/contoh/buat-kampanye-permintaan.json";
import contohKampanye from "@/kontrak/member-crm/contoh/kampanye-berhasil.json";
import contohPelanggan from "@/kontrak/member-crm/contoh/pelanggan-berhasil.json";
import contohPersetujuan from "@/kontrak/member-crm/contoh/persetujuan-berhasil.json";
import contohProgram from "@/kontrak/member-crm/contoh/program-belum-diatur.json";
import contohSegmen from "@/kontrak/member-crm/contoh/segmen-berhasil.json";
import contohSetujuiBerhasil from "@/kontrak/member-crm/contoh/setujui-kampanye-berhasil.json";
import contohSimpanBerhasil from "@/kontrak/member-crm/contoh/simpan-program-berhasil.json";
import contohSimpan from "@/kontrak/member-crm/contoh/simpan-program-permintaan.json";
import {
  skemaEntriPersetujuan,
  skemaKampanye,
  skemaPelangganCrm,
  skemaPermintaanBuatKampanye,
  skemaPermintaanSimpanProgram,
  skemaProgramStaf,
  type PelangganCrm,
  type PermintaanSimpanProgram,
  type StafCrm,
} from "@/kontrak/member-crm/kontrak";
import {
  buatDrafKampanye,
  hitungSegmen,
  kelengkapanProgram,
  penerimaKampanye,
  pusatPersetujuan,
  saranKampanye,
  setujuiKampanye,
  simpanProgram,
} from "./crm";

const WAKTU = "2026-12-11T03:00:00Z";
const owner: StafCrm = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const manager: StafCrm = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const admin: StafCrm = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };

const pelanggan = contohPelanggan.pelanggan.map((p) => skemaPelangganCrm.parse(p));
const program = skemaProgramStaf.parse(contohProgram.program);
const permintaanSimpan = skemaPermintaanSimpanProgram.parse(contohSimpan);
const kampanye = contohKampanye.kampanye.map((k) => skemaKampanye.parse(k));
const kmp = (id: string) => {
  const k = kampanye.find((x) => x.id === id);
  if (k === undefined) throw new Error(id);
  return k;
};

const ATURAN_LENGKAP: PermintaanSimpanProgram["aturan"] = {
  setiapBelanjaRp: 10_000,
  poinPerKelipatan: 1,
  nilaiTukarPoinRp: 100,
  minimumTransaksiRp: 0,
  plafonPemakaianBp: 5000,
  masaBerlakuPoinBulan: 12,
  syaratTerbit: "Setelah lunas dan diserahkan.",
  kategoriDikecualikan: [],
  bolehGabungVoucher: false,
};

function kodeGalat(f: () => unknown): string | null {
  try {
    f();
    return null;
  } catch (e) {
    return (e as { kode?: string }).kode ?? "BUKAN_GALAT_TOKO";
  }
}

describe("program member", () => {
  it("menyimpan draf menghasilkan contoh kontrak persis", () => {
    expect(simpanProgram(program, permintaanSimpan, owner, WAKTU)).toEqual(contohSimpanBerhasil.program);
  });

  it("hanya Owner yang boleh menyimpan aturan program; Manager dan Admin ditolak", () => {
    expect(kodeGalat(() => simpanProgram(program, permintaanSimpan, manager, WAKTU))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(() => simpanProgram(program, permintaanSimpan, admin, WAKTU))).toBe("AKSES_DITOLAK");
  });

  it("program tidak bisa diaktifkan sebelum semua kolom wajib dan tanggal berlaku terisi", () => {
    const belumTanggal = { ...permintaanSimpan, aturan: ATURAN_LENGKAP, berlakuMulai: null, aktifkan: true };
    expect(kodeGalat(() => simpanProgram(program, belumTanggal, owner, WAKTU))).toBe("VALIDASI_GAGAL");
    const satuKosong = { ...belumTanggal, berlakuMulai: "2027-01-01", aturan: { ...ATURAN_LENGKAP, nilaiTukarPoinRp: null } };
    expect(kodeGalat(() => simpanProgram(program, satuKosong, owner, WAKTU))).toBe("VALIDASI_GAGAL");
    expect(skemaPermintaanSimpanProgram.safeParse(satuKosong).success).toBe(false);
  });

  it("program lengkap bisa diaktifkan; minimum transaksi nol tetap dianggap terisi", () => {
    const hasil = simpanProgram(
      program,
      { ...permintaanSimpan, aturan: ATURAN_LENGKAP, berlakuMulai: "2027-01-01", aktifkan: true },
      owner,
      WAKTU,
    );
    expect(hasil.aktif).toBe(true);
    expect(kelengkapanProgram(hasil.aturan, hasil.berlakuMulai).every((b) => b.terisi)).toBe(true);
  });

  it("kelengkapan menandai kolom kosong pada program belum diatur", () => {
    const k = kelengkapanProgram(program.aturan, program.berlakuMulai);
    expect(k.filter((b) => b.terisi)).toHaveLength(0);
    expect(k.map((b) => b.kolom)).toContain("berlakuMulai");
  });
});

describe("segmen dan persetujuan", () => {
  it("segmen dihitung dari data pelanggan dan sama dengan contoh kontrak", () => {
    expect(hitungSegmen(pelanggan)).toEqual(contohSegmen.segmen);
  });

  it("pusat persetujuan menghitung hanya persetujuan yang aktif dan sama dengan contoh", () => {
    const riwayat = contohPersetujuan.persetujuan.riwayat.map((r) => skemaEntriPersetujuan.parse(r));
    expect(pusatPersetujuan(pelanggan, riwayat)).toEqual(contohPersetujuan.persetujuan);
  });

  it("penerima hanya pelanggan yang setuju di kanal itu; email wajib ada untuk kanal email", () => {
    const wa = penerimaKampanye("WHATSAPP", "BERULANG", pelanggan).map((p) => p.id);
    expect(wa).toEqual(["DEMO-PLG-002"]);
    const tanpaEmail: PelangganCrm = {
      ...pelanggan[0],
      id: "X",
      email: null,
      persetujuan: { ...pelanggan[0].persetujuan, promosiEmail: { aktif: false, diubahPada: null, sumber: null } },
    };
    expect(penerimaKampanye("EMAIL", "SEKALI_BELANJA", [tanpaEmail])).toHaveLength(0);
  });

  it("pelanggan yang mematikan promosi tidak menjadi penerima", () => {
    expect(penerimaKampanye("WHATSAPP", "PENAWARAN_DITOLAK", pelanggan)).toHaveLength(0);
  });
});

describe("kampanye", () => {
  it("draf baru menghasilkan contoh kontrak persis dan selalu berstatus draf", () => {
    const draf = buatDrafKampanye(skemaPermintaanBuatKampanye.parse(contohBuat), manager, WAKTU, "DEMO-KMP-003", pelanggan, true);
    expect(draf).toEqual(contohBuatBerhasil.kampanye);
    expect(draf.status).toBe("DRAF");
  });

  it("Admin tidak boleh menyusun draf", () => {
    const isi = skemaPermintaanBuatKampanye.parse(contohBuat);
    expect(kodeGalat(() => buatDrafKampanye(isi, admin, WAKTU, "X", pelanggan, true))).toBe("AKSES_DITOLAK");
  });

  it("Owner menyetujui draf saran AI; hasil sama dengan contoh kontrak", () => {
    expect(setujuiKampanye(kmp("DEMO-KMP-001"), owner, WAKTU, pelanggan)).toEqual(contohSetujuiBerhasil.kampanye);
  });

  it("Manager tidak bisa menyetujui kampanye", () => {
    expect(kodeGalat(() => setujuiKampanye(kmp("DEMO-KMP-001"), manager, WAKTU, pelanggan))).toBe("AKSES_DITOLAK");
  });

  it("kampanye yang sudah disetujui tidak bisa disetujui lagi", () => {
    const sudah = setujuiKampanye(kmp("DEMO-KMP-001"), owner, WAKTU, pelanggan);
    expect(kodeGalat(() => setujuiKampanye(sudah, owner, WAKTU, pelanggan))).toBe("PERSETUJUAN_SUDAH_DIPUTUSKAN");
  });

  it("kampanye tanpa penerima yang setuju promosi ditolak", () => {
    expect(kodeGalat(() => setujuiKampanye(kmp("DEMO-KMP-002"), owner, WAKTU, pelanggan))).toBe("VALIDASI_GAGAL");
  });

  it("saran AI tidak memuat angka harga atau diskon dan selalu membawa peringatan", () => {
    const s = saranKampanye({ segmen: "BERULANG", kanal: "WHATSAPP" }, manager);
    expect(s.isi).not.toMatch(/Rp|\d+\s?%|diskon|gratis/i);
    expect(s.peringatan).toMatch(/Periksa/);
    expect(kodeGalat(() => saranKampanye({ segmen: "BERULANG", kanal: "WHATSAPP" }, admin))).toBe("AKSES_DITOLAK");
  });
});
