import { describe, expect, it } from "vitest";
import contohAkun from "@/kontrak/toko/contoh/akun-demo.json";
import contohAkunBelum from "@/kontrak/toko/contoh/akun-program-belum-diatur.json";
import contohKedaluwarsa from "@/kontrak/toko/contoh/penawaran-kedaluwarsa.json";
import contohMenunggu from "@/kontrak/toko/contoh/penawaran-menunggu-persetujuan.json";
import contohPersetujuanBerhasil from "@/kontrak/toko/contoh/persetujuan-berhasil.json";
import contohPersetujuanPermintaan from "@/kontrak/toko/contoh/persetujuan-permintaan.json";
import contohSetuju from "@/kontrak/toko/contoh/keputusan-setuju-berhasil.json";
import contohSetujuPermintaan from "@/kontrak/toko/contoh/keputusan-setuju-permintaan.json";
import contohTolak from "@/kontrak/toko/contoh/keputusan-tolak-berhasil.json";
import contohTolakPermintaan from "@/kontrak/toko/contoh/keputusan-tolak-permintaan.json";
import contohProfilBelum from "@/kontrak/toko/contoh/profil-belum-diatur.json";
import contohProfilDemo from "@/kontrak/toko/contoh/profil-demo.json";
import {
  skemaAkunToko,
  skemaPenawaranToko,
  skemaPermintaanKeputusanPenawaran,
  skemaPermintaanUbahPersetujuan,
  skemaProfilToko,
} from "@/kontrak/toko/kontrak";
import { GalatToko } from "./galat";
import { progresTier, ubahPersetujuan } from "./member";
import { putuskanPenawaran, statusEfektifPenawaran } from "./penawaran";

const penawaran = skemaPenawaranToko.parse(contohMenunggu.penawaran);
const kedaluwarsa = skemaPenawaranToko.parse(contohKedaluwarsa.penawaran);
const setuju = skemaPermintaanKeputusanPenawaran.parse(contohSetujuPermintaan);
const tolak = skemaPermintaanKeputusanPenawaran.parse(contohTolakPermintaan);
const profilDemo = skemaProfilToko.parse(contohProfilDemo.profil);
const profilBelum = skemaProfilToko.parse(contohProfilBelum.profil);
const waktu = new Date("2026-12-10T07:00:00.000Z");
const konteks = { profil: profilDemo, nomorPesanan: "DEMO-PR-0002", waktu };

function kodeGalat(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    if (e instanceof GalatToko) return e.kode;
    throw e;
  }
  return undefined;
}

describe("statusEfektifPenawaran", () => {
  it("penawaran menunggu yang lewat masa berlaku menjadi kedaluwarsa", () => {
    expect(statusEfektifPenawaran(penawaran, waktu)).toBe("MENUNGGU_PERSETUJUAN");
    expect(statusEfektifPenawaran(penawaran, new Date("2027-02-01T00:00:00.000Z"))).toBe("KEDALUWARSA");
  });

  it("masa berlaku kosong (belum diatur) tidak pernah kedaluwarsa otomatis", () => {
    expect(statusEfektifPenawaran({ ...penawaran, berlakuSampai: null }, new Date("2030-01-01"))).toBe(
      "MENUNGGU_PERSETUJUAN",
    );
  });

  it("penawaran yang sudah diputuskan tidak berubah karena waktu", () => {
    const disetujui = skemaPenawaranToko.parse(contohSetuju.penawaran);
    expect(statusEfektifPenawaran(disetujui, new Date("2030-01-01"))).toBe("DISETUJUI");
  });
});

describe("putuskanPenawaran", () => {
  it("setuju membentuk pesanan menunggu DP sama dengan contoh kontrak", () => {
    expect(putuskanPenawaran(penawaran, setuju, konteks)).toEqual(contohSetuju);
  });

  it("tolak tidak membentuk pesanan dan menyimpan alasan, sama dengan contoh kontrak", () => {
    expect(putuskanPenawaran(penawaran, tolak, konteks)).toEqual(contohTolak);
  });

  it("pesanan dari penawaran meminta DP yang ditulis staf, tidak lunas, belum ada dana terverifikasi", () => {
    const { pesanan } = putuskanPenawaran(penawaran, setuju, konteks);
    expect(pesanan?.tagihan).toEqual({
      aturan: penawaran.aturanBayar,
      nominalDimintaRp: penawaran.dpRp,
      terverifikasiRp: 0,
      sisaRp: penawaran.totalRp,
    });
    expect(pesanan?.pembayaran.statusBayar).toBe("MENUNGGU_PEMBAYARAN");
  });

  it("menolak keputusan ganda, penawaran kedaluwarsa, dan versi lama", () => {
    const disetujui = skemaPenawaranToko.parse(contohSetuju.penawaran);
    expect(kodeGalat(() => putuskanPenawaran(disetujui, setuju, konteks))).toBe("PENAWARAN_SUDAH_DIPUTUSKAN");
    expect(kodeGalat(() => putuskanPenawaran(kedaluwarsa, { ...setuju, versi: 2 }, konteks))).toBe(
      "PENAWARAN_KEDALUWARSA",
    );
    const lewat = { ...konteks, waktu: new Date("2027-02-01T00:00:00.000Z") };
    expect(kodeGalat(() => putuskanPenawaran(penawaran, setuju, lewat))).toBe("PENAWARAN_KEDALUWARSA");
    expect(kodeGalat(() => putuskanPenawaran({ ...penawaran, versi: 2 }, setuju, konteks))).toBe("PENAWARAN_BERUBAH");
  });

  it("metode bayar yang belum dikonfigurasi di mode produksi ditolak", () => {
    expect(kodeGalat(() => putuskanPenawaran(penawaran, setuju, { ...konteks, profil: profilBelum }))).toBe(
      "CHECKOUT_TERTUTUP",
    );
  });

  it("menyetujui tanpa ketentuan atau metode bayar ditolak skema", () => {
    expect(skemaPermintaanKeputusanPenawaran.safeParse({ ...setuju, setujuKetentuan: false }).success).toBe(false);
    expect(skemaPermintaanKeputusanPenawaran.safeParse({ ...setuju, metodeBayar: null }).success).toBe(false);
    expect(skemaPermintaanKeputusanPenawaran.safeParse({ ...tolak, metodeBayar: "QRIS" }).success).toBe(false);
  });
});

describe("skema penawaran", () => {
  it("DP ditambah sisa wajib sama dengan total", () => {
    expect(skemaPenawaranToko.safeParse({ ...penawaran, dpRp: 4_000_000 }).success).toBe(false);
  });

  it("aturan penuh tidak boleh menyisakan sisa", () => {
    const penuh = { ...penawaran, aturanBayar: { jenis: "PENUH" } };
    expect(skemaPenawaranToko.safeParse(penuh).success).toBe(false);
    expect(skemaPenawaranToko.safeParse({ ...penuh, dpRp: 10_000_000, sisaSetelahDpRp: 0 }).success).toBe(true);
  });
});

describe("member", () => {
  const akun = skemaAkunToko.parse(contohAkun.akun);
  const permintaan = skemaPermintaanUbahPersetujuan.parse(contohPersetujuanPermintaan);

  it("hanya kanal yang berubah yang dicatat waktu dan sumbernya, sama dengan contoh kontrak", () => {
    expect(ubahPersetujuan(akun, permintaan, waktu)).toEqual(contohPersetujuanBerhasil.persetujuan);
  });

  it("promosi email tidak bisa diaktifkan tanpa alamat email", () => {
    expect(kodeGalat(() => ubahPersetujuan(akun, { ...permintaan, promosiEmail: true }, waktu))).toBe(
      "VALIDASI_GAGAL",
    );
  });

  it("progres tier menghitung kekurangan menuju tier berikutnya", () => {
    expect(progresTier(akun.program)).toEqual({ berikut: akun.program.tier.at(1), kurangRp: 4_760_000 });
  });

  it("program belum diatur tidak punya progres tier", () => {
    expect(progresTier(skemaAkunToko.parse(contohAkunBelum.akun).program)).toEqual({ berikut: null, kurangRp: null });
  });

  it("skema menolak program tidak aktif yang punya poin", () => {
    const belum = skemaAkunToko.parse(contohAkunBelum.akun);
    expect(skemaAkunToko.safeParse({ ...belum, program: { ...belum.program, saldoPoin: 5 } }).success).toBe(false);
  });
});
