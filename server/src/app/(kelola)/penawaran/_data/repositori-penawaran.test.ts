import { describe, expect, it } from "vitest";
import { skemaPenawaran, skemaResponsDaftarPenawaran } from "@/kontrak/penawaran/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { repositoriPenawaran } from "./repositori-penawaran";

const orang = (peran: Pelaku["peran"]): Pelaku => ({ id: `usr-${peran.toLowerCase()}`, nama: peran, peran });
const OWNER = orang("OWNER");
const ADMIN = orang("ADMIN");
const MANAGER = orang("MANAGER");
const kunci = (): { kunciIdempotensi: string } => ({ kunciIdempotensi: crypto.randomUUID() });

describe("repositori penawaran contoh (TASK-042a)", () => {
  it("daftar sesuai kontrak dengan saringan, dan hak lihat mengikuti matriks PNW", async () => {
    const r = repositoriPenawaran();
    const semua = await r.daftar(ADMIN, {});
    expect(semua.ok).toBe(true);
    if (!semua.ok) return;
    expect(skemaResponsDaftarPenawaran.parse({ penawaran: semua.data.penawaran, kursorBerikutnya: null }).penawaran.length).toBeGreaterThan(5);
    const proyek = await r.daftar(ADMIN, { jalur: "PROYEK" });
    expect(proyek.ok && proyek.data.penawaran.every((p) => p.jalur.includes("PROYEK"))).toBe(true);
    const cari = await r.daftar(ADMIN, { cari: "kedai kopi" });
    expect(cari.ok && cari.data.penawaran.map((p) => p.nomor)).toEqual(["PNW-2026-0012"]);
    expect((await r.daftar(MANAGER, {})).ok).toBe(true);
    expect((await r.daftar(orang("DESAINER"), {})).ok).toBe(false);
  });

  it("rincian dirakit sesuai skema untuk setiap baris contoh", async () => {
    const r = repositoriPenawaran();
    const daftar = await r.daftar(OWNER, {});
    if (!daftar.ok) throw new Error("daftar gagal");
    for (const p of daftar.data.penawaran) {
      const d = await r.detail(OWNER, p.id);
      expect(d.ok, p.id).toBe(true);
      if (d.ok) expect(skemaPenawaran.parse(d.data.penawaran).totalRp).toBe(p.totalRp);
    }
    const manager = await r.detail(MANAGER, "pnw-contoh-12");
    expect(manager.ok && manager.data.hak).toEqual({ kelola: false, buatPesanan: true });
  });

  it("kirim, versi baru, dan tautan baru mengikuti aturan server; kunci yang sama tidak diproses dua kali", async () => {
    const r = repositoriPenawaran();
    const tertahan = await r.kirim(ADMIN, "pnw-contoh-12", kunci());
    expect(tertahan.ok ? null : tertahan.galat.pesan).toBe("Diskon menunggu persetujuan Owner (APV-2026-0007).");
    expect((await r.kirim(MANAGER, "pnw-contoh-09", kunci())).ok).toBe(false);

    const k = kunci();
    const terkirim = await r.kirim(ADMIN, "pnw-contoh-09", k);
    expect(terkirim.ok && terkirim.data.status).toBe("TERKIRIM");
    expect(await r.kirim(ADMIN, "pnw-contoh-09", k)).toEqual(terkirim);

    const tautan = await r.tautanBaru(ADMIN, "pnw-contoh-09", { ...kunci(), alasan: "Tautan lama tersebar ke grup lain" });
    expect(tautan.ok && terkirim.ok && tautan.data.tautan?.url !== terkirim.data.tautan?.url).toBe(true);

    const v2 = await r.versiBaru(ADMIN, "pnw-contoh-09", kunci());
    expect(v2.ok && [v2.data.versi, v2.data.status]).toEqual([2, "DRAF"]);
    if (!v2.ok) return;
    expect((await r.versiBaru(ADMIN, "pnw-contoh-09", kunci())).ok).toBe(false);
    const daftar = await r.daftar(ADMIN, { cari: "PNW-2026-0009" });
    expect(daftar.ok && daftar.data.penawaran.map((p) => [p.id, p.versi])).toEqual([[v2.data.id, 2]]);
    const detail = await r.detail(ADMIN, v2.data.id);
    expect(detail.ok && detail.data.konteks.versi.map((v) => v.versi)).toEqual([2, 1]);
  });

  it("buat pesanan hanya dari penawaran disetujui dan hanya sekali", async () => {
    const r = repositoriPenawaran();
    const isi = { judul: "Cetak brosur butik (DEMO)", tenggat: null, penanggungJawabId: null, catatan: null };
    const belum = await r.buatPesanan(ADMIN, "pnw-PNW-2026-0011", { ...kunci(), ...isi });
    expect(belum.ok ? null : belum.galat.kode).toBe("PENAWARAN_BELUM_DISETUJUI");
    const jadi = await r.buatPesanan(MANAGER, "pnw-PNW-2026-0006", { ...kunci(), ...isi });
    expect(jadi.ok).toBe(true);
    const ulang = await r.buatPesanan(ADMIN, "pnw-PNW-2026-0006", { ...kunci(), ...isi });
    expect(ulang.ok ? null : ulang.galat.kode).toBe("PESANAN_SUDAH_ADA");
    const d = await r.detail(ADMIN, "pnw-contoh-06");
    expect(d.ok && jadi.ok && d.data.konteks.pesanan).toEqual(jadi.ok ? jadi.data : null);
  });
});

describe("formulir inquiry dan penawaran contoh (TASK-042c)", () => {
  const brief = {
    kanal: "WA" as const,
    jalur: ["CETAK" as const],
    kebutuhan: "Spanduk pembukaan toko dua buah (DEMO).",
    survei: null,
    tenggat: null,
    item: [{ jalur: "CETAK" as const, kodeProduk: null, idVarian: null, deskripsi: "Spanduk flexi (DEMO)", ukuran: { lebarCm: 300, tinggiCm: 100 }, jumlah: 2, satuan: "lembar", catatan: null }],
  };
  const isiPenawaran = (itemInquiryId: string, berlakuSampai: string | null) => ({
    baris: [{ itemInquiryId, jalur: "CETAK" as const, kodeProduk: null, idVarian: null, deskripsi: "Spanduk flexi (DEMO)", spesifikasi: null, ukuran: null, jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000, sumberHarga: "MANUAL" as const }],
    biayaTambahan: [{ deskripsi: "Pasang (DEMO)", nominalRp: 50_000 }],
    diskon: null,
    termin: [
      { nama: "DP", persenBp: 5000, syarat: null, wajibFotoBukti: false },
      { nama: "Pelunasan", persenBp: 5000, syarat: null, wajibFotoBukti: false },
    ],
    berlakuSampai,
    ketentuan: { estimasiPengerjaan: null, jatahRevisi: null, pengecualian: null, garansi: null, ketentuanPembatalan: null },
    catatan: null,
  });

  it("inquiry → ubah → susun penawaran → ubah draf → kirim, dengan kunci idempotensi dan penguncian optimis", async () => {
    const r = repositoriPenawaran();
    const kunciInquiry = kunci();
    const buat = await r.buatInquiry(ADMIN, { ...kunciInquiry, pelangganId: "plg-contoh-01", ...brief });
    if (!buat.ok) throw new Error(buat.galat.pesan);
    expect(buat.status).toBe(201);
    expect(buat.data.pelanggan.id).toBe("plg-contoh-01");
    const ulang = await r.buatInquiry(ADMIN, { ...kunciInquiry, pelangganId: "plg-contoh-01", ...brief });
    expect(ulang.ok && ulang.data.id).toBe(buat.data.id);

    const lama = await r.ubahInquiry(ADMIN, buat.data.id, { versiData: buat.data.versi + 1, ...brief });
    expect(!lama.ok && lama.galat.kode).toBe("INQUIRY_SUDAH_DIUBAH");
    const ubah = await r.ubahInquiry(ADMIN, buat.data.id, { versiData: buat.data.versi, ...brief, tenggat: "2027-01-31" });
    if (!ubah.ok) throw new Error(ubah.galat.pesan);
    expect(ubah.data.tenggat).toBe("2027-01-31");

    const itemId = ubah.data.item[0].id;
    const susun = await r.buat(ADMIN, { ...kunci(), inquiryId: buat.data.id, isi: isiPenawaran(itemId, null) });
    if (!susun.ok) throw new Error(susun.galat.pesan);
    expect(skemaPenawaran.parse(susun.data)).toMatchObject({ status: "DRAF", totalRp: 350_000, bolehDikirim: false });
    const inq = await r.detailInquiry(ADMIN, buat.data.id);
    expect(inq.ok && inq.data.inquiry).toMatchObject({ status: "DITAWARKAN", penawaranId: susun.data.id });
    const lagi = await r.buat(ADMIN, { ...kunci(), inquiryId: buat.data.id, isi: isiPenawaran(itemId, null) });
    expect(lagi.ok).toBe(false);

    const ubahDraf = await r.ubah(ADMIN, susun.data.id, { versiData: susun.data.versiData, isi: isiPenawaran(itemId, "2099-12-31") });
    if (!ubahDraf.ok) throw new Error(ubahDraf.galat.pesan);
    expect(ubahDraf.data.bolehDikirim).toBe(true);
    const basi = await r.ubah(ADMIN, susun.data.id, { versiData: susun.data.versiData, isi: isiPenawaran(itemId, "2099-12-31") });
    expect(!basi.ok && basi.galat.kode).toBe("PENAWARAN_SUDAH_DIUBAH");

    const kirim = await r.kirim(ADMIN, susun.data.id, kunci());
    expect(kirim.ok && kirim.data.status).toBe("TERKIRIM");
    const terkunci = await r.ubah(ADMIN, susun.data.id, { versiData: kirim.ok ? kirim.data.versiData : 0, isi: isiPenawaran(itemId, "2099-12-31") });
    expect(!terkunci.ok && terkunci.galat.kode).toBe("PENAWARAN_TERKUNCI");
    const daftar = await r.daftar(ADMIN, { cari: susun.data.nomor });
    expect(daftar.ok && daftar.data.penawaran.map((p) => p.status)).toEqual(["TERKIRIM"]);
  });

  it("hak: Manager hanya melihat; pelanggan tak dikenal ditolak; inquiry penawaran contoh dirakit dari barisnya", async () => {
    const r = repositoriPenawaran();
    expect((await r.buatInquiry(MANAGER, { ...kunci(), pelangganId: "plg-contoh-01", ...brief })).ok).toBe(false);
    const asing = await r.buatInquiry(ADMIN, { ...kunci(), pelangganId: "plg-tidak-ada", ...brief });
    expect(!asing.ok && asing.galat.pesan).toBe("Pelanggan tidak ditemukan.");
    const lihat = await r.detailInquiry(MANAGER, "inq-contoh-30");
    expect(lihat.ok && lihat.data).toMatchObject({ hak: { kelola: false }, inquiry: { status: "DITAWARKAN", nomor: "INQ-2026-0030" } });
    const awal = await r.detailInquiry(OWNER, "inq-contoh-32");
    expect(awal.ok && awal.data.inquiry.status).toBe("INQUIRY");
    expect((await r.detailInquiry(OWNER, "tidak-ada")).ok).toBe(false);
  });
});
