import { beforeEach, describe, expect, it } from "vitest";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPengaturanContoh, type RepositoriPengaturan } from "./repositori-pengaturan";

/** Repositori palsu pengaturan (F-015; PGT-01, PGT-02, PGT-03). Hari ini pada tes: 8 Desember 2026 WIB. */

const owner: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const manager: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };

let waktu = new Date("2026-12-08T03:00:00Z");
let repo: RepositoriPengaturan;
beforeEach(() => {
  waktu = new Date("2026-12-08T03:00:00Z");
  repo = buatRepositoriPengaturanContoh(() => waktu);
});

async function ambil(kunci: string) {
  const hasil = await repo.daftar(owner);
  if (!hasil.ok) throw new Error(hasil.galat.pesan);
  const item = hasil.data.find((p) => p.kunci === kunci);
  if (item === undefined) throw new Error(`tidak ada ${kunci}`);
  return item;
}

describe("hak akses (keputusan N16)", () => {
  it("hanya Owner yang membuka dan mengubah pengaturan", async () => {
    const daftar = await repo.daftar(manager);
    expect(daftar.ok ? null : daftar.galat.kode).toBe("AKSES_DITOLAK");
    const riwayat = await repo.riwayat(manager);
    expect(riwayat.ok ? null : riwayat.galat.kode).toBe("AKSES_DITOLAK");
    const ubah = await repo.ubah(manager, "dp_persen", { nilai: 4000, berlakuMulai: "2026-12-08", alasan: "uji" });
    expect(ubah.ok ? null : ubah.galat.kode).toBe("AKSES_DITOLAK");
  });
});

describe("daftar", () => {
  it("nilai yang belum diisi Owner tetap null, tidak diisi angka karangan (PGT-03)", async () => {
    expect((await ambil("rekening_resmi")).nilai).toBeNull();
    expect((await ambil("radius_absensi")).nilai).toBeNull();
  });
});

describe("ubah nilai (PGT-02)", () => {
  it("berlaku hari ini langsung mengganti nilai dan tercatat di riwayat", async () => {
    const hasil = await repo.ubah(owner, "revisi_gratis_printshop", {
      nilai: 4,
      berlakuMulai: "2026-12-08",
      alasan: "Keputusan rapat",
    });
    expect(hasil.ok && hasil.data).toMatchObject({ nilai: 4, berlakuSejak: "2026-12-08", terjadwal: null });
    const riwayat = await repo.riwayat(owner);
    expect(riwayat.ok && riwayat.data[0]).toMatchObject({
      kunci: "revisi_gratis_printshop",
      nilaiLama: 3,
      nilaiBaru: 4,
      pengubah: { id: "usr-surya" },
      alasan: "Keputusan rapat",
    });
  });

  it("tanggal mendatang disimpan sebagai terjadwal; nilai lama tetap berlaku sampai tanggalnya", async () => {
    const hasil = await repo.ubah(owner, "batas_persetujuan_owner", {
      nilai: 35000,
      berlakuMulai: "2026-12-15",
      alasan: "Naik bulan depan",
    });
    expect(hasil.ok && hasil.data).toMatchObject({ nilai: 30000, terjadwal: { nilai: 35000, berlakuMulai: "2026-12-15" } });

    waktu = new Date("2026-12-15T00:30:00Z"); // 07.30 WIB tanggal 15
    expect(await ambil("batas_persetujuan_owner")).toMatchObject({
      nilai: 35000,
      berlakuSejak: "2026-12-15",
      terjadwal: null,
    });
  });

  it("tanggal lampau ditolak", async () => {
    const hasil = await repo.ubah(owner, "dp_persen", { nilai: 4000, berlakuMulai: "2026-12-07", alasan: "uji" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });

  it.each([
    ["dp_persen", 10_001],
    ["dp_persen", 50.5],
    ["batas_persetujuan_owner", -1],
    ["radius_absensi", 0],
    ["rekening_resmi", 123],
    ["revisi_gratis_printshop", "tiga"],
  ])("nilai yang tidak sesuai jenis ditolak (%s = %j)", async (kunci, nilai) => {
    const hasil = await repo.ubah(owner, kunci, { nilai, berlakuMulai: "2026-12-08", alasan: "uji" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });

  it("alasan wajib", async () => {
    const hasil = await repo.ubah(owner, "dp_persen", { nilai: 4000, berlakuMulai: "2026-12-08", alasan: "  " });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });

  it("kunci yang tidak dikenal memberi TIDAK_DITEMUKAN", async () => {
    const hasil = await repo.ubah(owner, "diskon_bebas", { nilai: 1, berlakuMulai: "2026-12-08", alasan: "uji" });
    expect(hasil.ok ? null : hasil.galat.kode).toBe("TIDAK_DITEMUKAN");
  });
});
