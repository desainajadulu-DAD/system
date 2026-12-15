import { describe, expect, it } from "vitest";
import { skemaResponsPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { periksaPembatalan } from "../[id]/pembatalan/FormPembatalan";
import { repositoriPesanan } from "./repositori-pesanan";

const orang = (peran: Pelaku["peran"]): Pelaku => ({ id: `usr-${peran.toLowerCase()}`, nama: peran, peran });
const OWNER = orang("OWNER");
const ADMIN = orang("ADMIN");

/** Pesanan contoh lain yang masih bisa diajukan pembatalannya (data contoh dipakai bersama antartes). */
async function pesananBisaDiajukan(kecuali: string): Promise<string> {
  const r = repositoriPesanan();
  const daftar = await r.daftar(OWNER, {});
  if (!daftar.ok) throw new Error("daftar gagal");
  for (const p of daftar.data.pesanan) {
    const pr = await r.pratinjauPembatalan(OWNER, p.id);
    if (p.id !== kecuali && pr.ok && pr.data.langkah === "AJUKAN") return p.id;
  }
  throw new Error("tidak ada pesanan contoh yang bisa dibatalkan");
}

describe("pembatalan pesanan contoh (TASK-043a)", () => {
  it("pratinjau lolos kontrak; DP tidak dikembalikan dihitung dari dana terverifikasi", async () => {
    const r = repositoriPesanan();
    const daftar = await r.daftar(OWNER, {});
    if (!daftar.ok) throw new Error("daftar gagal");
    for (const p of daftar.data.pesanan) {
      const hasil = await r.pratinjauPembatalan(OWNER, p.id);
      if (!hasil.ok) throw new Error(hasil.galat.pesan);
      const data = skemaResponsPembatalan.parse(hasil.data);
      expect(data.ringkasan.dpTidakDikembalikanRp).toBe(Math.min(data.ringkasan.terverifikasiRp, data.ringkasan.dpSyaratRp));
    }
  });

  it("Admin mengajukan lalu menunggu Owner; kunci sama mengembalikan jawaban sama", async () => {
    const r = repositoriPesanan();
    const awal = await r.pratinjauPembatalan(ADMIN, "psn-demo-0001");
    if (!awal.ok || awal.data.langkah !== "AJUKAN") throw new Error("pratinjau tidak bisa diajukan");
    const isi = { kunciIdempotensi: crypto.randomUUID(), versiData: awal.data.pesanan.versiData, alasan: "Pelanggan membatalkan proyek", biayaKeluarRp: null, catatanBiaya: null };
    const satu = await r.ajukanPembatalan(ADMIN, "psn-demo-0001", isi);
    const dua = await r.ajukanPembatalan(ADMIN, "psn-demo-0001", isi);
    expect(satu.ok && satu.data.langkah).toBe("MENUNGGU_PERSETUJUAN");
    expect(dua).toEqual(satu);
    const ulang = await r.ajukanPembatalan(ADMIN, "psn-demo-0001", { ...isi, kunciIdempotensi: crypto.randomUUID() });
    expect(ulang.ok).toBe(false);
  });

  it("Owner membatalkan langsung; status pesanan dan pekerjaan menjadi Dibatalkan", async () => {
    const r = repositoriPesanan();
    const id = await pesananBisaDiajukan("psn-demo-0001");
    const awal = await r.pratinjauPembatalan(OWNER, id);
    if (!awal.ok) throw new Error("pratinjau gagal");
    const hasil = await r.ajukanPembatalan(OWNER, id, {
      kunciIdempotensi: crypto.randomUUID(),
      versiData: awal.data.pesanan.versiData,
      alasan: "Owner membatalkan pesanan",
      biayaKeluarRp: 150000,
      catatanBiaya: "Bahan sudah dipotong",
    });
    if (!hasil.ok) throw new Error(hasil.galat.pesan);
    expect(hasil.data.langkah).toBe("SUDAH_DIBATALKAN");
    expect(hasil.data.terakhir?.dasar).toBe("OWNER");
    const detail = await r.detail(OWNER, id);
    expect(detail.ok && detail.data.pekerjaan.every((k) => k.status === "DIBATALKAN")).toBe(true);
  });

  it("menjalankan tanpa persetujuan ditolak dan peran tanpa hak kelola ditolak", async () => {
    const r = repositoriPesanan();
    const awal = await r.pratinjauPembatalan(ADMIN, "psn-demo-0001");
    if (!awal.ok) throw new Error("pratinjau gagal");
    const jalan = await r.jalankanPembatalan(ADMIN, "psn-demo-0001", { kunciIdempotensi: crypto.randomUUID(), versiData: awal.data.pesanan.versiData });
    expect(jalan.ok).toBe(false);
    const desainer = await r.ajukanPembatalan(orang("DESAINER"), "psn-demo-0001", {
      kunciIdempotensi: crypto.randomUUID(),
      versiData: awal.data.pesanan.versiData,
      alasan: "Coba batalkan",
      biayaKeluarRp: null,
      catatanBiaya: null,
    });
    expect(desainer.ok).toBe(false);
  });

  it("periksa formulir: alasan minimal 5 huruf, catatan paling banyak 500", () => {
    expect(periksaPembatalan("  ab ", "")?.kolom).toBe("alasan");
    expect(periksaPembatalan("Batal karena ganti desain", "x".repeat(501))?.kolom).toBe("catatan");
    expect(periksaPembatalan("Batal karena ganti desain", "")).toBeNull();
  });
});
