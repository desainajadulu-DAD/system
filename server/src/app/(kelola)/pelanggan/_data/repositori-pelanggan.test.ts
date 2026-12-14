import { beforeEach, describe, expect, it } from "vitest";
import type { PermintaanBuatPelanggan } from "@/kontrak/pelanggan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPelangganContoh, type RepositoriPelanggan } from "./repositori-pelanggan";

/**
 * Repositori palsu pelanggan (tahap frontend TASK-025a). Ia meniru aturan yang nanti wajib dipenuhi server
 * TASK-024 (PLG-01 sampai PLG-04, PLG-06), sehingga layar bisa menampilkan setiap keadaan sebelum backend ada.
 */

const owner: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const admin: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const manager: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const produksi: Pelaku = { id: "usr-contoh-produksi", nama: "Anggota Workshop Contoh", peran: "PRODUKSI" };

const SEKARANG = new Date("2026-12-13T03:00:00Z");
let urutanKunci = 0;
function kunciBaru(): string {
  urutanKunci += 1;
  return `00000000-0000-4000-8000-${String(urutanKunci).padStart(12, "0")}`;
}

function isianBaru(ubah: Partial<PermintaanBuatPelanggan> = {}): PermintaanBuatPelanggan {
  return {
    kunciIdempotensi: kunciBaru(),
    nama: "Rina Contoh",
    namaUsaha: null,
    whatsapp: "081299990001",
    jenis: "PERORANGAN",
    sumber: "IG",
    alamat: [],
    izin: { promosiWhatsapp: false, portofolio: false },
    ...ubah,
  };
}

let repo: RepositoriPelanggan;
beforeEach(() => {
  repo = buatRepositoriPelangganContoh(() => SEKARANG);
});

describe("hak akses (matriks migrasi 0005, PLG-06)", () => {
  it("Owner, Admin, dan Manager melihat daftar", async () => {
    for (const pelaku of [owner, admin, manager]) {
      const hasil = await repo.daftar(pelaku, {});
      expect(hasil.ok && hasil.data.length).toBeGreaterThan(0);
    }
  });

  it("peran lain tidak menerima nomor HP dan alamat pelanggan", async () => {
    const daftar = await repo.daftar(produksi, {});
    expect(daftar.ok ? null : daftar.galat.kode).toBe("AKSES_DITOLAK");
    const detail = await repo.detail(produksi, "plg-contoh-01");
    expect(detail.ok ? null : detail.galat.kode).toBe("AKSES_DITOLAK");
    const cek = await repo.cekWhatsapp(produksi, "081200001001");
    expect(cek.ok ? null : cek.galat.kode).toBe("AKSES_DITOLAK");
  });

  it("Manager hanya melihat: tidak boleh menambah atau mengubah", async () => {
    const buat = await repo.buat(manager, isianBaru());
    expect(buat.ok ? null : buat.galat.kode).toBe("AKSES_DITOLAK");
    const detail = await repo.detail(owner, "plg-contoh-02");
    if (!detail.ok) throw new Error(detail.galat.pesan);
    const ubah = await repo.ubah(manager, "plg-contoh-02", { ...isianBaru(), nama: "Ganti" });
    expect(ubah.ok ? null : ubah.galat.kode).toBe("AKSES_DITOLAK");
  });
});

describe("daftar dan pencarian", () => {
  it.each([
    ["nama, tanpa membedakan huruf besar", "sari", ["plg-contoh-01"]],
    ["nama usaha", "bengkel", ["plg-contoh-04"]],
    ["nomor berawalan 08", "0812 0000 1003", ["plg-contoh-03"]],
    ["nomor berawalan 62", "6281200001005", ["plg-contoh-05"]],
    ["potongan nomor", "1002", ["plg-contoh-02"]],
    ["tidak ada yang cocok", "zzz", []],
  ])("mencari %s", async (_, cari, id) => {
    const hasil = await repo.daftar(admin, { cari });
    expect(hasil.ok && hasil.data.map((p) => p.id)).toEqual(id);
  });

  it("menyaring jenis pelanggan", async () => {
    const hasil = await repo.daftar(admin, { jenis: "KORPORAT" });
    expect(hasil.ok && hasil.data.map((p) => p.id)).toEqual(["plg-contoh-03"]);
  });

  it("diurutkan menurut nama", async () => {
    const hasil = await repo.daftar(admin, {});
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    const nama = hasil.data.map((p) => p.nama);
    expect(nama).toEqual([...nama].sort((a, b) => a.localeCompare(b, "id")));
  });
});

describe("cek nomor WhatsApp (PLG-02)", () => {
  it("nomor yang sudah ada memberi pemiliknya, apa pun cara menulisnya", async () => {
    for (const nomor of ["081200001001", "6281200001001"]) {
      const hasil = await repo.cekWhatsapp(admin, nomor);
      expect(hasil.ok && hasil.data.terdaftar).toEqual({ id: "plg-contoh-01", nama: "Sari Wulandari" });
    }
  });

  it("nomor baru memberi null", async () => {
    const hasil = await repo.cekWhatsapp(admin, "081299990001");
    expect(hasil.ok && hasil.data.terdaftar).toBeNull();
  });

  it("nomor tidak sah ditolak validasi", async () => {
    const hasil = await repo.cekWhatsapp(admin, "12345");
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });
});

describe("buat pelanggan", () => {
  it("menyimpan nomor dalam bentuk 62…, titik dari tautan Maps, dan muncul di daftar", async () => {
    const hasil = await repo.buat(
      admin,
      isianBaru({
        alamat: [
          { label: "PASANG", alamat: "Jl. Uji No. 1", tautanMaps: "https://www.google.com/maps/@3.3285,99.1625,17z" },
          { label: "KIRIM", alamat: "Jl. Uji No. 2", tautanMaps: "https://maps.app.goo.gl/Pendek1" },
        ],
      }),
    );
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.status).toBe(201);
    expect(hasil.data.whatsapp).toBe("6281299990001");
    expect(hasil.data.alamat.map((a) => a.titik)).toEqual([{ lintang: 3.3285, bujur: 99.1625 }, null]);
    const daftar = await repo.daftar(admin, { cari: "rina" });
    expect(daftar.ok && daftar.data.map((p) => p.id)).toEqual([hasil.data.id]);
  });

  it("nomor ganda ditolak walau ditulis berbeda", async () => {
    const hasil = await repo.buat(admin, isianBaru({ whatsapp: "6281200001001" }));
    expect(hasil.ok ? null : hasil.galat.kode).toBe("NOMOR_WA_SUDAH_TERDAFTAR");
  });

  it("kunci idempotensi yang sama tidak membuat pelanggan ganda", async () => {
    const isi = isianBaru();
    const pertama = await repo.buat(admin, isi);
    const kedua = await repo.buat(admin, isi);
    expect(pertama.ok && kedua.ok && pertama.data.id === kedua.data.id).toBe(true);
    const daftar = await repo.daftar(admin, { cari: "rina" });
    expect(daftar.ok && daftar.data.length).toBe(1);
  });

  it("izin yang disetujui tercatat waktu dan sumber STAF; yang tidak, tetap belum pernah diubah (PLG-03)", async () => {
    const hasil = await repo.buat(admin, isianBaru({ izin: { promosiWhatsapp: true, portofolio: false } }));
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.izin.promosiWhatsapp).toEqual({ aktif: true, diubahPada: "2026-12-13T10:00:00+07:00", sumber: "STAF" });
    expect(hasil.data.izin.portofolio).toEqual({ aktif: false, diubahPada: null, sumber: null });
  });

  it("isi yang tidak sesuai kontrak ditolak", async () => {
    const hasil = await repo.buat(admin, isianBaru({ nama: " ", whatsapp: "123" }));
    expect(hasil.ok ? null : hasil.galat.kode).toBe("VALIDASI_GAGAL");
  });
});

describe("ubah pelanggan", () => {
  function isianUbah(ubah: Partial<PermintaanBuatPelanggan> = {}) {
    const isi: Partial<PermintaanBuatPelanggan> = {
      ...isianBaru({ nama: "Budi Santoso", whatsapp: "081200001002", sumber: "DATANG_LANGSUNG" }),
      ...ubah,
    };
    delete isi.kunciIdempotensi;
    return isi as Omit<PermintaanBuatPelanggan, "kunciIdempotensi">;
  }

  it("menyimpan perubahan dan mencatat izin yang berubah saja", async () => {
    const hasil = await repo.ubah(admin, "plg-contoh-02", isianUbah({ izin: { promosiWhatsapp: false, portofolio: true } }));
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.izin.portofolio).toMatchObject({ aktif: true, sumber: "STAF" });
    expect(hasil.data.izin.promosiWhatsapp).toEqual({ aktif: false, diubahPada: null, sumber: null });
    expect(hasil.data.diubah).toBe("2026-12-13T10:00:00+07:00");
  });

  it("mencabut izin juga tercatat waktunya", async () => {
    const hasil = await repo.ubah(
      admin,
      "plg-contoh-01",
      isianUbah({ nama: "Sari Wulandari", whatsapp: "081200001001", izin: { promosiWhatsapp: false, portofolio: false } }),
    );
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.izin.promosiWhatsapp).toEqual({ aktif: false, diubahPada: "2026-12-13T10:00:00+07:00", sumber: "STAF" });
  });

  it("riwayat dan saldo tidak ikut berubah lewat formulir (PLG-04)", async () => {
    const sebelum = await repo.detail(admin, "plg-contoh-01");
    const hasil = await repo.ubah(admin, "plg-contoh-01", isianUbah({ nama: "Sari W.", whatsapp: "081200001001" }));
    if (!sebelum.ok || !hasil.ok) throw new Error("gagal");
    expect(hasil.data.riwayat).toEqual(sebelum.data.riwayat);
    expect(hasil.data.saldoRp).toBe(sebelum.data.saldoRp);
  });

  it("nomor milik pelanggan lain ditolak; nomor sendiri boleh", async () => {
    const ganda = await repo.ubah(admin, "plg-contoh-02", isianUbah({ whatsapp: "081200001001" }));
    expect(ganda.ok ? null : ganda.galat.kode).toBe("NOMOR_WA_SUDAH_TERDAFTAR");
    const sendiri = await repo.ubah(admin, "plg-contoh-02", isianUbah({ whatsapp: "6281200001002" }));
    expect(sendiri.ok).toBe(true);
  });

  it("pelanggan yang tidak ada memberi TIDAK_DITEMUKAN", async () => {
    const hasil = await repo.ubah(admin, "plg-tidak-ada", isianUbah());
    expect(hasil.ok ? null : hasil.galat.kode).toBe("TIDAK_DITEMUKAN");
  });
});
