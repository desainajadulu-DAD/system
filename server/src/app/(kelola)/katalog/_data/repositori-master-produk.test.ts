import { describe, expect, it } from "vitest";
import contohKatalog from "@/kontrak/katalog/contoh/daftar-berhasil.json";
import contohDaftar from "@/kontrak/master-produk/contoh/daftar-berhasil.json";
import contohRiwayat from "@/kontrak/master-produk/contoh/riwayat-berhasil.json";
import {
  skemaResponsAjukanHarga,
  skemaResponsDaftarProdukKelola,
  skemaResponsProdukKelola,
  skemaResponsRiwayatHarga,
  type PermintaanBuatProduk,
  type PermintaanUbahHarga,
  type ProdukKelola,
} from "@/kontrak/master-produk/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPersetujuanContoh } from "../../persetujuan/_data/repositori-persetujuan";
import { susunChecklist, type CentangManual } from "./aturan-produk";
import { buatRepositoriMasterProdukContoh } from "./repositori-master-produk";

const OWNER: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const MANAGER: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const ADMIN: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const PERIKLANAN: Pelaku = { id: "usr-bunga", nama: "Bunga", peran: "PERIKLANAN" };
const DESAINER: Pelaku = { id: "usr-bima", nama: "Bima", peran: "DESAINER" };

const SEKARANG = new Date("2026-12-09T03:00:00Z"); // 10.00 WIB

function siapkan() {
  const persetujuan = buatRepositoriPersetujuanContoh(() => SEKARANG);
  const master = buatRepositoriMasterProdukContoh({ persetujuan, sekarang: () => SEKARANG });
  return { persetujuan, master };
}

async function produk(master: ReturnType<typeof siapkan>["master"], id: string): Promise<ProdukKelola> {
  const hasil = await master.detail(OWNER, id);
  if (!hasil.ok) throw new Error(hasil.galat.pesan);
  return hasil.data;
}

async function produkUntuk(master: ReturnType<typeof siapkan>["master"], pelaku: Pelaku, id: string): Promise<ProdukKelola> {
  const hasil = await master.detail(pelaku, id);
  if (!hasil.ok) throw new Error(hasil.galat.pesan);
  return hasil.data;
}

function varian(p: ProdukKelola, id: string) {
  const v = p.varian.find((x) => x.id === id);
  if (v === undefined) throw new Error(`Varian ${id} tidak ada.`);
  return v;
}

const HARGA_DTF_LAMA = contohKatalog.produk[3].varian[0].harga;

const USUL_DTF: PermintaanUbahHarga = {
  harga: {
    metode: "PER_SATUAN",
    tingkat: [
      { jumlahMin: 2, jumlahMaks: 11, hargaRp: 90_000 },
      { jumlahMin: 12, jumlahMaks: null, hargaRp: 80_000 },
    ],
  },
  alasan: "Harga tinta DTF naik dari pemasok",
};

const PRODUK_BARU: PermintaanBuatProduk = {
  kode: "P13",
  nama: "Kalender Meja",
  kategori: "Media Cetak",
  subkategori: null,
  satuanJual: "PCS",
  satuanProduksi: null,
  bolehKasir: false,
  estimasi: null,
  varianAwal: { nama: "Standar", moq: null, kelipatan: null, catatan: null },
};

describe("daftar dan detail master produk", () => {
  it("data awal sama dengan contoh kontrak dan lolos skema", async () => {
    const hasil = await siapkan().master.daftar(OWNER);
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(skemaResponsDaftarProdukKelola.parse({ produk: hasil.data })).toEqual(contohDaftar);
  });

  it("kode, status, MOQ, kelipatan, dan harga sama dengan contoh katalog TASK-022 (N31, N32)", () => {
    const daftar = skemaResponsDaftarProdukKelola.parse(contohDaftar).produk;
    expect(daftar.map((p) => [p.id, p.kode, p.nama, p.jalur, p.status, p.adaHarga, p.estimasi])).toEqual(
      contohKatalog.produk.map((p) => [p.id, p.kode, p.nama, p.jalur, p.status, p.adaHarga, p.estimasi]),
    );
    const tanpaMenunggu = (v: ProdukKelola["varian"][number]) => ({
      id: v.id,
      nama: v.nama,
      moq: v.moq,
      kelipatan: v.kelipatan,
      catatan: v.catatan,
      harga: v.harga,
    });
    expect(daftar.map((p) => p.varian.map(tanpaMenunggu))).toEqual(
      contohKatalog.produk.map((p) => p.varian),
    );
  });

  it("checklist contoh sama dengan hasil hitung aturan checklist", () => {
    for (const p of skemaResponsDaftarProdukKelola.parse(contohDaftar).produk) {
      const manual = Object.fromEntries(
        p.checklist.filter((c) => c.sumber === "MANUAL").map((c) => [c.kunci, { terpenuhi: c.terpenuhi, catatan: c.catatan }]),
      ) as CentangManual;
      const data = { ...p, varian: p.varian.map((v) => ({ ...v, menunggu: v.hargaMenunggu !== null })) };
      expect(susunChecklist(data, manual), p.kode).toEqual(p.checklist);
    }
  });

  it.each([OWNER, MANAGER, ADMIN, PERIKLANAN])("$peran boleh melihat (izin MST LIHAT)", async (pelaku) => {
    expect((await siapkan().master.daftar(pelaku)).ok).toBe(true);
    expect((await siapkan().master.detail(pelaku, "prd-p04")).ok).toBe(true);
  });

  it("peran tanpa izin katalog ditolak", async () => {
    expect(await siapkan().master.daftar(DESAINER)).toMatchObject({ ok: false, status: 403, galat: { kode: "AKSES_DITOLAK" } });
    expect(await siapkan().master.detail(DESAINER, "prd-p04")).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("id tidak dikenal menghasilkan TIDAK_DITEMUKAN", async () => {
    expect(await siapkan().master.detail(OWNER, "prd-x99")).toMatchObject({ ok: false, status: 404, galat: { kode: "TIDAK_DITEMUKAN" } });
  });
});

describe("buat dan ubah produk (hanya Owner, keputusan N18a)", () => {
  it("Owner membuat produk baru: DRAF, tanpa harga, jalur dari awalan kode", async () => {
    const { master } = siapkan();
    const hasil = await master.buat(OWNER, PRODUK_BARU);
    expect(hasil).toMatchObject({ ok: true, status: 201 });
    if (!hasil.ok) return;
    expect(() => skemaResponsProdukKelola.parse({ produk: hasil.data })).not.toThrow();
    expect(hasil.data).toMatchObject({
      id: "prd-p13",
      kode: "P13",
      jalur: "CETAK",
      status: "DRAF",
      adaHarga: false,
      dipakaiTransaksi: false,
      varian: [{ id: "var-p13-standar", nama: "Standar", harga: null, hargaMenunggu: null }],
    });
    const w = await master.buat(OWNER, { ...PRODUK_BARU, kode: "W07", nama: "Kanopi", satuanJual: "UNIT" });
    expect(w.ok && w.data.jalur).toBe("PROYEK");
  });

  it("kode yang sudah dipakai ditolak", async () => {
    const hasil = await siapkan().master.buat(OWNER, { ...PRODUK_BARU, kode: "P04" });
    expect(hasil).toMatchObject({ ok: false, status: 409, galat: { kode: "KODE_PRODUK_SUDAH_DIPAKAI" } });
    expect(!hasil.ok && hasil.galat.pesan).toContain("Kaos & Hoodie");
  });

  it("satuan di luar Master Satuan dan kode tanpa awalan P atau W ditolak", async () => {
    const { master } = siapkan();
    expect(await master.buat(OWNER, { ...PRODUK_BARU, satuanJual: "RIM" })).toMatchObject({ galat: { kode: "VALIDASI_GAGAL" } });
    expect(await master.buat(OWNER, { ...PRODUK_BARU, kode: "X13" })).toMatchObject({ galat: { kode: "VALIDASI_GAGAL" } });
  });

  it.each([MANAGER, ADMIN, PERIKLANAN])("$peran tidak boleh membuat atau mengubah produk", async (pelaku) => {
    const { master } = siapkan();
    expect(await master.buat(pelaku, PRODUK_BARU)).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
    const isi = {
      nama: PRODUK_BARU.nama,
      kategori: PRODUK_BARU.kategori,
      subkategori: null,
      satuanJual: "PCS",
      satuanProduksi: null,
      bolehKasir: false,
      estimasi: null,
    };
    expect(await master.ubah(pelaku, "prd-p01", isi)).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("Owner mengubah data produk; kode dan jalur tetap, checklist ikut dihitung ulang", async () => {
    const { master } = siapkan();
    const awal = await produk(master, "prd-p01");
    expect(awal.checklist.find((c) => c.kunci === "ESTIMASI")?.terpenuhi).toBe(false);
    const hasil = await master.ubah(OWNER, "prd-p01", {
      nama: "Paperbag Custom Premium",
      kategori: awal.kategori,
      subkategori: "Tas kertas",
      satuanJual: "PCS",
      satuanProduksi: "PCS",
      bolehKasir: false,
      estimasi: { min: 5, maks: 7, satuan: "HARI_KERJA" },
    });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data).toMatchObject({ kode: "P01", jalur: "CETAK", nama: "Paperbag Custom Premium", subkategori: "Tas kertas" });
    expect(hasil.data.checklist.find((c) => c.kunci === "ESTIMASI")?.terpenuhi).toBe(true);
    expect(hasil.data.checklist.find((c) => c.kunci === "SATUAN_PRODUKSI")?.terpenuhi).toBe(true);
  });

  it("satuan jual tidak bisa diganti selama ada varian berharga, agar arti harga dan riwayatnya tidak berubah diam-diam", async () => {
    const { master } = siapkan();
    const awal = await produk(master, "prd-p07");
    const isi = {
      nama: awal.nama,
      kategori: awal.kategori,
      subkategori: awal.subkategori,
      satuanJual: "LBR",
      satuanProduksi: awal.satuanProduksi,
      bolehKasir: awal.bolehKasir,
      estimasi: awal.estimasi,
    };
    const ditolak = await master.ubah(OWNER, "prd-p07", isi);
    expect(ditolak.ok).toBe(false);
    if (!ditolak.ok) {
      expect(ditolak.galat.kode).toBe("SATUAN_JUAL_SUDAH_BERHARGA");
      expect(ditolak.galat.pesan).toContain("Nota NCR");
    }
    expect((await produk(master, "prd-p07")).satuanJual).toBe("BLOK");
    // Data lain tetap bisa diubah selama satuan jual tidak berganti.
    const namaBaru = await master.ubah(OWNER, "prd-p07", { ...isi, satuanJual: "BLOK", nama: "Nota NCR 2 ply" });
    expect(namaBaru.ok && namaBaru.data.nama).toBe("Nota NCR 2 ply");
    // Produk tanpa harga bebas mengganti satuan jual.
    const p01 = await produk(master, "prd-p01");
    const bebas = await master.ubah(OWNER, "prd-p01", { ...isi, nama: p01.nama, kategori: p01.kategori, satuanJual: "SET" });
    expect(bebas.ok && bebas.data.satuanJual).toBe("SET");
  });
});

describe("varian", () => {
  it("Owner menambah varian tanpa harga; nama ganda ditolak", async () => {
    const { master } = siapkan();
    const hasil = await master.buatVarian(OWNER, "prd-p04", { nama: "Bordir", moq: 12, kelipatan: 6, catatan: null });
    expect(hasil).toMatchObject({ ok: true, status: 201 });
    expect(hasil.ok && varian(hasil.data, "var-p04-bordir")).toMatchObject({ moq: 12, kelipatan: 6, harga: null });
    expect(hasil.ok && hasil.data.adaHarga).toBe(true);
    expect(await master.buatVarian(OWNER, "prd-p04", { nama: " dtf ", moq: 2, kelipatan: null, catatan: null })).toMatchObject({
      ok: false,
      galat: { kode: "VARIAN_SUDAH_ADA" },
    });
  });

  it("Owner mengubah MOQ dan kelipatan varian; harga tidak tersentuh", async () => {
    const { master } = siapkan();
    const hasil = await master.ubahVarian(OWNER, "prd-p04", "var-p04-dtf", { nama: "DTF", moq: 4, kelipatan: 2, catatan: null });
    expect(hasil.ok && varian(hasil.data, "var-p04-dtf")).toMatchObject({ moq: 4, kelipatan: 2, harga: HARGA_DTF_LAMA });
  });

  it("MOQ baru di bawah rentang harga pertama ditolak agar jumlah kecil tidak kehilangan harga", async () => {
    const hasil = await siapkan().master.ubahVarian(OWNER, "prd-p04", "var-p04-dtf", { nama: "DTF", moq: 1, kelipatan: null, catatan: null });
    expect(hasil).toMatchObject({ ok: false, galat: { kode: "VALIDASI_GAGAL" } });
  });

  it("Manager tidak boleh mengubah varian; varian tak dikenal TIDAK_DITEMUKAN", async () => {
    const { master } = siapkan();
    const isi = { nama: "DTF", moq: 2, kelipatan: null, catatan: null };
    expect(await master.ubahVarian(MANAGER, "prd-p04", "var-p04-dtf", isi)).toMatchObject({ galat: { kode: "AKSES_DITOLAK" } });
    expect(await master.ubahVarian(OWNER, "prd-p04", "var-x", isi)).toMatchObject({ galat: { kode: "TIDAK_DITEMUKAN" } });
  });
});

describe("checklist aktivasi (MST-03)", () => {
  it("Owner mencentang butir manual dengan catatan", async () => {
    const hasil = await siapkan().master.tandaiChecklist(OWNER, "prd-p01", "BOM", { terpenuhi: true, catatan: "BOM kertas dan tali" });
    expect(hasil.ok && hasil.data.checklist.find((c) => c.kunci === "BOM")).toMatchObject({ terpenuhi: true, catatan: "BOM kertas dan tali" });
  });

  it("butir otomatis tidak bisa dicentang manual; butir tak dikenal TIDAK_DITEMUKAN", async () => {
    const { master } = siapkan();
    expect(await master.tandaiChecklist(OWNER, "prd-p01", "HARGA", { terpenuhi: true, catatan: null })).toMatchObject({
      galat: { kode: "CHECKLIST_OTOMATIS" },
    });
    expect(await master.tandaiChecklist(OWNER, "prd-p01", "ASAL", { terpenuhi: true, catatan: null })).toMatchObject({
      galat: { kode: "TIDAK_DITEMUKAN" },
    });
  });

  it("Manager tidak boleh mencentang", async () => {
    expect(await siapkan().master.tandaiChecklist(MANAGER, "prd-p01", "BOM", { terpenuhi: true, catatan: null })).toMatchObject({
      galat: { kode: "AKSES_DITOLAK" },
    });
  });
});

describe("status produk (MST-02, MST-03)", () => {
  /** Lengkapi P06 Stempel: data produk, harga, dan semua butir manual. */
  async function lengkapiP06(master: ReturnType<typeof siapkan>["master"]): Promise<void> {
    const p = await produk(master, "prd-p06");
    await master.ubah(OWNER, "prd-p06", {
      nama: p.nama,
      kategori: p.kategori,
      subkategori: "Stempel warna",
      satuanJual: p.satuanJual,
      satuanProduksi: "PCS",
      bolehKasir: true,
      estimasi: { min: 1, maks: 2, satuan: "HARI_KERJA" },
    });
    await master.ajukanHarga(OWNER, "prd-p06", "var-p06-standar", {
      harga: { metode: "PER_SATUAN", tingkat: [{ jumlahMin: 1, jumlahMaks: null, hargaRp: 50_000 }] },
      alasan: "Harga awal",
    });
    for (const c of p.checklist.filter((x) => x.sumber === "MANUAL")) {
      await master.tandaiChecklist(OWNER, "prd-p06", c.kunci, { terpenuhi: true, catatan: null });
    }
  }

  it("DRAF tidak bisa langsung AKTIF", async () => {
    expect(await siapkan().master.ubahStatus(OWNER, "prd-p06", { status: "AKTIF", alasan: null })).toMatchObject({
      galat: { kode: "STATUS_PRODUK_TIDAK_SESUAI" },
    });
  });

  it("checklist belum lengkap: tetap PERLU_VERIFIKASI dan pesan menyebut butir yang kurang", async () => {
    const { master } = siapkan();
    expect((await master.ubahStatus(OWNER, "prd-p06", { status: "PERLU_VERIFIKASI", alasan: null })).ok).toBe(true);
    const hasil = await master.ubahStatus(OWNER, "prd-p06", { status: "AKTIF", alasan: null });
    expect(hasil).toMatchObject({ ok: false, galat: { kode: "CHECKLIST_BELUM_LENGKAP" } });
    expect(!hasil.ok && hasil.galat.pesan).toContain("HPP sudah dihitung");
    expect((await produk(master, "prd-p06")).status).toBe("PERLU_VERIFIKASI");
  });

  it("checklist lengkap: Owner mengaktifkan, lalu menonaktifkan dengan alasan wajib", async () => {
    const { master } = siapkan();
    await lengkapiP06(master);
    await master.ubahStatus(OWNER, "prd-p06", { status: "PERLU_VERIFIKASI", alasan: null });
    expect(await master.ubahStatus(OWNER, "prd-p06", { status: "AKTIF", alasan: null })).toMatchObject({ ok: true, data: { status: "AKTIF" } });
    expect(await master.ubahStatus(OWNER, "prd-p06", { status: "NONAKTIF", alasan: null })).toMatchObject({
      galat: { kode: "VALIDASI_GAGAL" },
    });
    expect(await master.ubahStatus(OWNER, "prd-p06", { status: "NONAKTIF", alasan: "Mesin stempel rusak" })).toMatchObject({
      ok: true,
      data: { status: "NONAKTIF", alasanNonaktif: "Mesin stempel rusak" },
    });
    expect(await master.ubahStatus(OWNER, "prd-p06", { status: "AKTIF", alasan: null })).toMatchObject({
      ok: true,
      data: { status: "AKTIF", alasanNonaktif: null },
    });
  });

  it("Manager tidak boleh mengubah status", async () => {
    expect(await siapkan().master.ubahStatus(MANAGER, "prd-p06", { status: "PERLU_VERIFIKASI", alasan: null })).toMatchObject({
      galat: { kode: "AKSES_DITOLAK" },
    });
  });
});

describe("hapus produk (MST-09)", () => {
  it("produk draf yang belum dipakai bisa dihapus", async () => {
    const { master } = siapkan();
    expect(await master.hapus(OWNER, "prd-p03", { alasan: "Tidak dijual lagi" })).toMatchObject({ ok: true, data: { id: "prd-p03" } });
    expect(await master.detail(OWNER, "prd-p03")).toMatchObject({ galat: { kode: "TIDAK_DITEMUKAN" } });
  });

  it("produk yang sudah dipakai transaksi tidak bisa dihapus", async () => {
    expect(await siapkan().master.hapus(OWNER, "prd-p04", { alasan: "Coba" })).toMatchObject({
      ok: false,
      galat: { kode: "PRODUK_SUDAH_DIPAKAI" },
    });
  });

  it("produk di luar status draf tidak bisa dihapus", async () => {
    const { master } = siapkan();
    await master.ubahStatus(OWNER, "prd-p03", { status: "PERLU_VERIFIKASI", alasan: null });
    expect(await master.hapus(OWNER, "prd-p03", { alasan: "Coba" })).toMatchObject({ galat: { kode: "STATUS_PRODUK_TIDAK_SESUAI" } });
  });

  it("produk dengan usulan harga yang masih menunggu tidak bisa dihapus", async () => {
    const { master } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p03", "var-p03-standar", {
      harga: { metode: "PER_SATUAN", tingkat: [{ jumlahMin: 1, jumlahMaks: null, hargaRp: 1_500 }] },
      alasan: "Harga awal",
    });
    expect(await master.hapus(OWNER, "prd-p03", { alasan: "Coba" })).toMatchObject({ galat: { kode: "PERSETUJUAN_SUDAH_DIAJUKAN" } });
  });

  it("Manager tidak boleh menghapus", async () => {
    expect(await siapkan().master.hapus(MANAGER, "prd-p03", { alasan: "Coba" })).toMatchObject({ galat: { kode: "AKSES_DITOLAK" } });
  });
});

describe("perubahan harga menunggu persetujuan Owner (MST-05)", () => {
  it("usulan Manager: harga lama tetap berlaku dan permintaan masuk antrean Owner", async () => {
    const { master, persetujuan } = siapkan();
    const hasil = await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(() => skemaResponsAjukanHarga.parse(hasil.data)).not.toThrow();
    expect(hasil.data.pengajuan).toEqual({ perluPersetujuan: true, persetujuan: { id: "apv-0008", nomor: "APV-0008" } });

    const p = await produk(master, "prd-p04");
    expect(varian(p, "var-p04-dtf").harga).toEqual(HARGA_DTF_LAMA);
    expect(varian(p, "var-p04-dtf").hargaMenunggu).toMatchObject({ harga: USUL_DTF.harga, persetujuan: { nomor: "APV-0008" } });
    expect(p.checklist.find((c) => c.kunci === "HARGA")).toMatchObject({ terpenuhi: false });

    const apv = await persetujuan.detail(OWNER, "apv-0008");
    expect(apv.ok && apv.data).toMatchObject({
      jenis: "PERUBAHAN_HARGA",
      status: "MENUNGGU",
      rujukan: { jenis: "VARIAN_PRODUK", nomor: "P04 · DTF" },
      langkah: [{ peranPenyetuju: "OWNER", status: "MENUNGGU" }],
    });
    expect(apv.ok && apv.data.rincian.map((r) => r.label)).toEqual(["Produk", "Harga lama", "Harga baru", "Alasan pemohon"]);

    const riwayat = await master.riwayatHarga(OWNER, "prd-p04");
    expect(riwayat.ok && riwayat.data.riwayat[0]).toMatchObject({ status: "MENUNGGU", hargaLama: HARGA_DTF_LAMA, berlakuSejak: null });
  });

  it("usulan yang menunggu hanya terlihat oleh peran alur harga; Periklanan hanya melihat harga berlaku (N34d)", async () => {
    const { master } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    for (const pelaku of [OWNER, MANAGER, ADMIN]) {
      expect(varian(await produkUntuk(master, pelaku, "prd-p04"), "var-p04-dtf").hargaMenunggu).not.toBeNull();
    }
    const iklan = await produkUntuk(master, PERIKLANAN, "prd-p04");
    expect(varian(iklan, "var-p04-dtf").hargaMenunggu).toBeNull();
    expect(varian(iklan, "var-p04-dtf").harga).toEqual(HARGA_DTF_LAMA);
    const daftar = await master.daftar(PERIKLANAN);
    expect(daftar.ok && daftar.data.flatMap((p) => p.varian).every((v) => v.hargaMenunggu === null)).toBe(true);
  });

  it("setelah Owner menyetujui: harga baru berlaku dan harga lama tersimpan di riwayat", async () => {
    const { master, persetujuan } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    await persetujuan.putuskan(OWNER, "apv-0008", { keputusan: "SETUJU", alasan: null });

    const v = varian(await produk(master, "prd-p04"), "var-p04-dtf");
    expect(v.harga).toEqual(USUL_DTF.harga);
    expect(v.hargaMenunggu).toBeNull();
    const riwayat = await master.riwayatHarga(OWNER, "prd-p04");
    expect(riwayat.ok).toBe(true);
    if (!riwayat.ok) return;
    expect(() => skemaResponsRiwayatHarga.parse(riwayat.data)).not.toThrow();
    expect(riwayat.data.riwayat[0]).toMatchObject({
      status: "BERLAKU",
      hargaLama: HARGA_DTF_LAMA,
      hargaBaru: USUL_DTF.harga,
      persetujuan: { nomor: "APV-0008" },
      diputuskan: { oleh: { id: OWNER.id }, alasan: null },
      berlakuSejak: "2026-12-09T10:00:00+07:00",
    });
  });

  it("setelah Owner menolak: harga lama tetap dan alasan penolakan tercatat", async () => {
    const { master, persetujuan } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    await persetujuan.putuskan(OWNER, "apv-0008", { keputusan: "TOLAK", alasan: "Tunggu harga pesaing" });

    const v = varian(await produk(master, "prd-p04"), "var-p04-dtf");
    expect(v.harga).toEqual(HARGA_DTF_LAMA);
    expect(v.hargaMenunggu).toBeNull();
    const riwayat = await master.riwayatHarga(OWNER, "prd-p04");
    expect(riwayat.ok && riwayat.data.riwayat[0]).toMatchObject({
      status: "DITOLAK",
      berlakuSejak: null,
      diputuskan: { oleh: { id: OWNER.id }, alasan: "Tunggu harga pesaing" },
    });
  });

  it("usulan Admin: diperiksa Manager dulu, harga belum berubah sampai Owner menyetujui", async () => {
    const { master, persetujuan } = siapkan();
    await master.ajukanHarga(ADMIN, "prd-p04", "var-p04-dtf", USUL_DTF);
    await persetujuan.putuskan(MANAGER, "apv-0008", { keputusan: "SETUJU", alasan: null });
    expect(varian(await produk(master, "prd-p04"), "var-p04-dtf").harga).toEqual(HARGA_DTF_LAMA);
    await persetujuan.putuskan(OWNER, "apv-0008", { keputusan: "SETUJU", alasan: null });
    expect(varian(await produk(master, "prd-p04"), "var-p04-dtf").harga).toEqual(USUL_DTF.harga);
  });

  it("Owner mengubah harga: langsung berlaku tanpa antrean (N29e) dan tercatat di riwayat", async () => {
    const { master, persetujuan } = siapkan();
    const hasil = await master.ajukanHarga(OWNER, "prd-p04", "var-p04-dtf", USUL_DTF);
    expect(hasil.ok && hasil.data.pengajuan).toEqual({ perluPersetujuan: false, berlakuSejak: "2026-12-09T10:00:00+07:00" });
    expect(varian(await produk(master, "prd-p04"), "var-p04-dtf").harga).toEqual(USUL_DTF.harga);
    const antrean = await persetujuan.daftar(OWNER);
    expect(antrean.ok && antrean.data.length).toBe(6);
    const riwayat = await master.riwayatHarga(OWNER, "prd-p04");
    expect(riwayat.ok && riwayat.data.riwayat[0]).toMatchObject({ status: "BERLAKU", persetujuan: null, pemohon: { peran: "OWNER" } });
  });

  it("selama masih menunggu, usulan kedua dan perubahan langsung Owner ditolak", async () => {
    const { master } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    for (const pelaku of [ADMIN, OWNER]) {
      const hasil = await master.ajukanHarga(pelaku, "prd-p04", "var-p04-dtf", USUL_DTF);
      expect(hasil).toMatchObject({ ok: false, status: 409, galat: { kode: "PERSETUJUAN_SUDAH_DIAJUKAN" } });
      expect(!hasil.ok && hasil.galat.pesan).toContain("APV-0008");
    }
  });

  it("varian lain di produk yang sama tetap bisa diajukan", async () => {
    const { master } = siapkan();
    await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF);
    const sablon = await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-sablon", {
      harga: { metode: "PER_SATUAN", tingkat: [{ jumlahMin: 12, jumlahMaks: null, hargaRp: 72_000 }] },
      alasan: "Penyesuaian",
    });
    expect(sablon.ok && sablon.data.pengajuan).toMatchObject({ perluPersetujuan: true, persetujuan: { nomor: "APV-0009" } });
  });

  it.each([PERIKLANAN, DESAINER])("$peran tidak boleh mengajukan harga", async (pelaku) => {
    expect(await siapkan().master.ajukanHarga(pelaku, "prd-p04", "var-p04-dtf", USUL_DTF)).toMatchObject({
      galat: { kode: "AKSES_DITOLAK" },
    });
  });

  it("rentang bercelah, harga sama dengan yang berlaku, dan produk nonaktif ditolak", async () => {
    const { master } = siapkan();
    const bercelah: PermintaanUbahHarga = {
      ...USUL_DTF,
      harga: {
        metode: "PER_SATUAN",
        tingkat: [
          { jumlahMin: 2, jumlahMaks: 10, hargaRp: 90_000 },
          { jumlahMin: 12, jumlahMaks: null, hargaRp: 80_000 },
        ],
      },
    };
    expect(await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", bercelah)).toMatchObject({ galat: { kode: "VALIDASI_GAGAL" } });
    const sama = await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", {
      harga: HARGA_DTF_LAMA as PermintaanUbahHarga["harga"],
      alasan: "Sama",
    });
    expect(sama).toMatchObject({ galat: { kode: "VALIDASI_GAGAL" } });

    await master.ubahStatus(OWNER, "prd-p04", { status: "NONAKTIF", alasan: "Musim sepi" });
    expect(await master.ajukanHarga(MANAGER, "prd-p04", "var-p04-dtf", USUL_DTF)).toMatchObject({
      galat: { kode: "STATUS_PRODUK_TIDAK_SESUAI" },
    });
  });
});

describe("riwayat harga", () => {
  it("riwayat awal P04 sama dengan contoh kontrak", async () => {
    const hasil = await siapkan().master.riwayatHarga(OWNER, "prd-p04");
    expect(hasil.ok && skemaResponsRiwayatHarga.parse(hasil.data)).toEqual(contohRiwayat);
  });

  it("Periklanan dan Desainer tidak membuka riwayat harga (keputusan N34)", async () => {
    for (const pelaku of [PERIKLANAN, DESAINER]) {
      expect(await siapkan().master.riwayatHarga(pelaku, "prd-p04")).toMatchObject({ galat: { kode: "AKSES_DITOLAK" } });
    }
  });
});
