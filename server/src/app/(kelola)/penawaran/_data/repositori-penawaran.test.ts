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
