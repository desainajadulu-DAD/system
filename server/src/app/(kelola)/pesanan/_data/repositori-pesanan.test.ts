import { describe, expect, it } from "vitest";
import { skemaDetailPesanan, skemaResponsDaftarPesanan } from "@/kontrak/pesanan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { repositoriPesanan } from "./repositori-pesanan";

const orang = (peran: Pelaku["peran"]): Pelaku => ({ id: `usr-${peran.toLowerCase()}`, nama: peran, peran });
const OWNER = orang("OWNER");
const ADMIN = orang("ADMIN");
const DESAINER = orang("DESAINER");

describe("repositori pesanan contoh (TASK-042a)", () => {
  it("daftar sesuai kontrak, tanpa pesanan selesai, dan uang disembunyikan untuk Desainer", async () => {
    const r = repositoriPesanan();
    const owner = await r.daftar(OWNER, {});
    expect(owner.ok).toBe(true);
    if (!owner.ok) return;
    expect(skemaResponsDaftarPesanan.parse(owner.data).pesanan.length).toBeGreaterThan(0);
    expect(owner.data.pesanan.every((p) => p.status !== "SELESAI" && p.status !== "DIBATALKAN")).toBe(true);
    const desainer = await r.daftar(DESAINER, {});
    expect(desainer.ok && desainer.data.pesanan.every((p) => p.pembayaran === null)).toBe(true);
    expect((await r.daftar(orang("PERIKLANAN"), {})).ok).toBe(false);
  });

  it("saringan jalur mencakup pesanan gabungan, terlambat, dan cari", async () => {
    const r = repositoriPesanan();
    const cetak = await r.daftar(OWNER, { jalur: "CETAK" });
    expect(cetak.ok && cetak.data.pesanan.every((p) => p.pekerjaan.some((k) => k.jalur === "CETAK"))).toBe(true);
    const telat = await r.daftar(OWNER, { terlambat: "ya" });
    expect(telat.ok && telat.data.pesanan.length > 0 && telat.data.pesanan.every((p) => p.terlambat)).toBe(true);
    const cari = await r.daftar(OWNER, { cari: "psn-demo-0003" });
    expect(cari.ok && cari.data.pesanan.map((p) => p.nomor)).toEqual(["PSN-DEMO-0003"]);
  });

  it("detail lolos skema kontrak untuk semua pesanan contoh dan setiap peran", async () => {
    const r = repositoriPesanan();
    const daftar = await r.daftar(OWNER, {});
    if (!daftar.ok) throw new Error("daftar gagal");
    for (const p of daftar.data.pesanan) {
      for (const pelaku of [OWNER, ADMIN, DESAINER, orang("KEPALA_PRODUKSI"), orang("MANAGER")]) {
        const d = await r.detail(pelaku, p.id);
        expect(d.ok).toBe(true);
        if (d.ok) expect(() => skemaDetailPesanan.parse(d.data)).not.toThrow();
      }
    }
    const tidakAda = await r.detail(OWNER, "psn-tidak-ada");
    expect(!tidakAda.ok && tidakAda.galat.kode).toBe("TIDAK_DITEMUKAN");
  });

  it("tindakan memindahkan status, idempoten per kunci, dan menolak versi lama", async () => {
    const r = repositoriPesanan();
    // Pesanan contoh pertama yang punya tindakan aktif tanpa alasan (tombol QC ditahan sejak TASK-053, N72).
    let awal: Awaited<ReturnType<typeof r.detail>> | undefined;
    let t: Extract<Awaited<ReturnType<typeof r.detail>>, { ok: true }>["data"]["tindakan"][number] | undefined;
    for (let i = 1; i <= 30 && t === undefined; i++) {
      awal = await r.detail(OWNER, `psn-demo-${String(i).padStart(4, "0")}`);
      t = awal.ok ? awal.data.tindakan.find((x) => x.boleh && !x.butuhAlasan) : undefined;
    }
    if (awal === undefined || !awal.ok || t === undefined) throw new Error("tidak ada tindakan contoh");
    const isi = { kunciIdempotensi: crypto.randomUUID(), versiData: awal.data.versiData, kode: t.kode, pekerjaanId: t.pekerjaanId, alasan: null };
    const pertama = await r.tindakan(OWNER, awal.data.id, isi);
    const kedua = await r.tindakan(OWNER, awal.data.id, isi);
    expect(pertama.ok).toBe(true);
    expect(kedua).toEqual(pertama);
    if (!pertama.ok) return;
    expect(pertama.data.versiData).toBe(awal.data.versiData + 1);
    expect(pertama.data.riwayat.length).toBe(awal.data.riwayat.length + 1);
    expect(() => skemaDetailPesanan.parse(pertama.data)).not.toThrow();
    const basi = await r.tindakan(OWNER, awal.data.id, { ...isi, kunciIdempotensi: crypto.randomUUID() });
    expect(!basi.ok && basi.galat.kode).toBe("PESANAN_SUDAH_DIUBAH");
  });

  it("Desainer tidak bisa mengubah catatan; Owner bisa", async () => {
    const r = repositoriPesanan();
    const d = await r.detail(OWNER, "psn-demo-0005");
    if (!d.ok) throw new Error("detail gagal");
    const isi = { kunciIdempotensi: crypto.randomUUID(), versiData: d.data.versiData, catatan: "Pelanggan minta dikabari (DEMO)." };
    const ditolak = await r.ubahCatatan(DESAINER, d.data.id, isi);
    expect(!ditolak.ok && ditolak.galat.kode).toBe("AKSES_DITOLAK");
    const ok = await r.ubahCatatan(OWNER, d.data.id, isi);
    expect(ok.ok && ok.data.catatan).toBe("Pelanggan minta dikabari (DEMO).");
  });
});
