import { beforeEach, describe, expect, it } from "vitest";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPenggunaContoh, type RepositoriPengguna } from "./repositori-pengguna";

/**
 * Repositori palsu pengguna (tahap frontend TASK-018). Ia meniru aturan yang nanti wajib dipenuhi server
 * (AKS-01, AKS-04, AKS-05, AKS-07), sehingga layar bisa menampilkan setiap keadaan galat sebelum backend ada.
 */

const owner: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const admin: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };

let repo: RepositoriPengguna;
beforeEach(() => {
  repo = buatRepositoriPenggunaContoh();
});

describe("hak akses (AKS-05, keputusan N16)", () => {
  it("Owner melihat semua akun dari data contoh kontrak", async () => {
    const hasil = await repo.daftar(owner);
    expect(hasil.ok && hasil.data.map((p) => p.id)).toContain("usr-contoh-nonaktif");
  });

  it("peran lain ditolak", async () => {
    const hasil = await repo.daftar(admin);
    expect(hasil.ok ? null : hasil.galat.kode).toBe("AKSES_DITOLAK");
    const detail = await repo.detail(admin, "usr-bima");
    expect(detail.ok ? null : detail.galat.kode).toBe("AKSES_DITOLAK");
  });
});

describe("detail", () => {
  it("memuat sesi perangkat yang sama jumlahnya dengan ringkasan", async () => {
    const hasil = await repo.detail(owner, "usr-ayura");
    expect(hasil.ok && hasil.data.sesi.length).toBe(2);
  });

  it("akun yang tidak ada memberi TIDAK_DITEMUKAN", async () => {
    const hasil = await repo.detail(owner, "usr-tidak-ada");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("TIDAK_DITEMUKAN");
  });
});

describe("buat akun (AKS-01)", () => {
  it("akun baru aktif tanpa sesi dan punya kata sandi sementara", async () => {
    const hasil = await repo.buat(owner, { nama: "Rina", nomorHp: "081299990001", peran: "PRODUKSI" });
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.pengguna).toMatchObject({ status: "AKTIF", sesiAktif: 0, peran: "PRODUKSI" });
    expect(hasil.data.kataSandiSementara.length).toBeGreaterThanOrEqual(12);
    const daftar = await repo.daftar(owner);
    expect(daftar.ok && daftar.data.some((p) => p.id === hasil.data.pengguna.id)).toBe(true);
  });

  it("satu nomor HP untuk satu akun, apa pun cara menulisnya", async () => {
    const hasil = await repo.buat(owner, { nama: "Ganda", nomorHp: "+6281200000003", peran: "ADMIN" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("NOMOR_HP_SUDAH_DIPAKAI");
  });

  it("isi yang tidak sesuai kontrak ditolak", async () => {
    const hasil = await repo.buat(owner, { nama: "", nomorHp: "123", peran: "PRODUKSI" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });
});

describe("blokir dan buka blokir (AKS-04)", () => {
  it("blokir mencabut semua sesi dan menyimpan alasan", async () => {
    const hasil = await repo.blokir(owner, "usr-ayura", "HP hilang");
    expect(hasil.ok && hasil.data).toMatchObject({ status: "DIBLOKIR", sesiAktif: 0, sesi: [], alasanStatus: "HP hilang" });
  });

  it("Owner tidak bisa memblokir akunnya sendiri", async () => {
    const hasil = await repo.blokir(owner, owner.id, "uji");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("TIDAK_BOLEH_AKUN_SENDIRI");
  });

  it("akun yang sudah diblokir tidak bisa diblokir lagi", async () => {
    const hasil = await repo.blokir(owner, "usr-contoh-diblokir", "uji");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("STATUS_AKUN_TIDAK_SESUAI");
  });

  it("buka blokir hanya untuk akun yang diblokir", async () => {
    const aktif = await repo.bukaBlokir(owner, "usr-bima", "uji");
    expect(aktif.ok ? null : aktif.galat.kode).toBe("STATUS_AKUN_TIDAK_SESUAI");
    const dibuka = await repo.bukaBlokir(owner, "usr-contoh-diblokir", "HP pengganti sudah ada");
    expect(dibuka.ok && dibuka.data).toMatchObject({ status: "AKTIF", alasanStatus: null });
  });

  it("alasan kosong ditolak", async () => {
    const hasil = await repo.blokir(owner, "usr-bima", "   ");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });
});

describe("nonaktifkan (AKS-07)", () => {
  it("akun nonaktif tetap ada di daftar, tidak dihapus", async () => {
    const hasil = await repo.nonaktifkan(owner, "usr-bima", "Keluar akhir bulan");
    expect(hasil.ok && hasil.data.status).toBe("NONAKTIF");
    const daftar = await repo.daftar(owner);
    expect(daftar.ok && daftar.data.find((p) => p.id === "usr-bima")?.status).toBe("NONAKTIF");
  });

  it("akun nonaktif tidak bisa dibuka blokirnya atau diblokir", async () => {
    const hasil = await repo.blokir(owner, "usr-contoh-nonaktif", "uji");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("STATUS_AKUN_TIDAK_SESUAI");
  });
});

describe("ubah dan cabut sesi", () => {
  it("Owner tidak bisa mengubah perannya sendiri", async () => {
    const hasil = await repo.ubah(owner, owner.id, { peran: "ADMIN" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("TIDAK_BOLEH_AKUN_SENDIRI");
  });

  it("mengubah peran orang lain tersimpan", async () => {
    const hasil = await repo.ubah(owner, "usr-bima", { peran: "PERIKLANAN" });
    expect(hasil.ok && hasil.data.peran).toBe("PERIKLANAN");
  });

  it("cabut sesi mengeluarkan semua perangkat tanpa memblokir", async () => {
    const hasil = await repo.cabutSesi(owner, "usr-ayura");
    expect(hasil.ok && hasil.data).toMatchObject({ status: "AKTIF", sesiAktif: 0, sesi: [] });
  });
});
