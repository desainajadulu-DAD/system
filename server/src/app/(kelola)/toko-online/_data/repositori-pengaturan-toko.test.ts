import { describe, expect, it } from "vitest";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPengaturanTokoContoh } from "./repositori-pengaturan-toko";

const OWNER: Pelaku = { id: "usr-o", nama: "Uji Owner", peran: "OWNER" };
const MANAGER: Pelaku = { id: "usr-m", nama: "Uji Manager", peran: "MANAGER" };
const ADMIN: Pelaku = { id: "usr-a", nama: "Uji Admin", peran: "ADMIN" };
const sekarang = () => new Date("2026-12-13T03:00:00.000Z");

describe("repositori pengaturan toko contoh", () => {
  it("Admin ditolak; Owner dan Manager membaca pengaturan dengan nilai belum diatur", async () => {
    const repo = buatRepositoriPengaturanTokoContoh(sekarang);
    expect((await repo.pengaturan(ADMIN)).ok).toBe(false);
    const hasil = await repo.pengaturan(MANAGER);
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.pengaturan.pembayaran.transfer).toBeNull();
    expect(hasil.data.riwayat).toEqual([]);
  });

  it("menutup checkout mencatat riwayat, idempoten, dan memperbarui alasan produk", async () => {
    const repo = buatRepositoriPengaturanTokoContoh(sekarang);
    const isi = {
      kunciIdempotensi: "0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d",
      perubahan: {
        bagian: "CHECKOUT" as const,
        nilai: { mode: "DEMO" as const, dibuka: false },
      },
      alasan: "Uji tutup checkout.",
    };
    expect((await repo.ubahPengaturan(MANAGER, isi)).ok).toBe(false);
    const hasil = await repo.ubahPengaturan(OWNER, isi);
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.riwayat).toHaveLength(1);
    expect(hasil.data.riwayat[0]).toMatchObject({
      id: "RPT-1",
      bagian: "CHECKOUT",
      pada: "2026-12-13T10:00:00+07:00",
    });
    const ulang = await repo.ubahPengaturan(OWNER, isi);
    if (!ulang.ok) throw new Error(ulang.galat.pesan);
    expect(ulang.data.riwayat).toHaveLength(1);
    const produk = await repo.detailProduk(OWNER, "P01");
    if (!produk.ok) throw new Error(produk.galat.pesan);
    expect(produk.data.alasanTidakBisaDibeli).toContain("Checkout toko sedang tertutup.");
  });

  it("produk tidak dikenal dan isi tidak sah ditolak", async () => {
    const repo = buatRepositoriPengaturanTokoContoh(sekarang);
    expect(await repo.detailProduk(OWNER, "P99")).toMatchObject({
      ok: false,
      galat: { kode: "TIDAK_DITEMUKAN" },
    });
    expect(await repo.ubahProduk(OWNER, "P01", {} as never)).toMatchObject({
      ok: false,
      galat: { kode: "VALIDASI_GAGAL" },
    });
  });
});
