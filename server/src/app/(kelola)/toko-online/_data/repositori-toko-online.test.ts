import { beforeEach, describe, expect, it } from "vitest";
import permintaanVerifikasi from "@/kontrak/toko-staf/contoh/verifikasi-permintaan.json";
import { skemaPermintaanVerifikasi } from "@/kontrak/toko-staf/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriTokoOnlineContoh, type RepositoriTokoOnline } from "./repositori-toko-online";

/**
 * Repositori palsu panel toko online (tahap frontend TASK-132). Ia meniru aturan yang nanti wajib dipenuhi
 * server: hak akses per peran dan kiriman ulang dengan kunci idempotensi yang sama tidak mengubah data dua kali.
 */

const owner: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const manager: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const admin: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const desainer: Pelaku = { id: "usr-desainer", nama: "Desainer", peran: "DESAINER" };
const isiVerifikasi = skemaPermintaanVerifikasi.parse(permintaanVerifikasi);

let repo: RepositoriTokoOnline;
beforeEach(() => {
  repo = buatRepositoriTokoOnlineContoh(() => new Date("2026-12-11T03:00:00Z"));
});

describe("hak akses", () => {
  it("peran di luar Owner, Manager, dan Admin ditolak", async () => {
    expect((await repo.daftar(desainer)).ok).toBe(false);
    expect((await repo.detail(desainer, "DEMO-TK-0101")).ok).toBe(false);
  });

  it("Admin melihat dan mencatat, tetapi tidak memverifikasi atau membuka rekonsiliasi", async () => {
    expect((await repo.daftar(admin)).ok).toBe(true);
    const v = await repo.verifikasi(admin, "DEMO-TK-0101", isiVerifikasi);
    expect(v.ok ? null : v.galat.kode).toBe("AKSES_DITOLAK");
    const r = await repo.rekonsiliasi(admin, "2026-12-10");
    expect(r.ok ? null : r.galat.kode).toBe("AKSES_DITOLAK");
    expect((await repo.checklist(admin)).ok).toBe(false);
  });

  it("Owner dan Manager membuka rekonsiliasi dan checklist", async () => {
    for (const p of [owner, manager]) {
      expect((await repo.rekonsiliasi(p, "2026-12-10")).ok).toBe(true);
      expect((await repo.checklist(p)).ok).toBe(true);
    }
  });

  it("tanggal rekonsiliasi yang tidak sah ditolak", async () => {
    const r = await repo.rekonsiliasi(owner, "10-12-2026");
    expect(r.ok ? null : r.galat.kode).toBe("VALIDASI_GAGAL");
  });
});

describe("idempotensi", () => {
  it("kiriman ulang verifikasi dengan kunci sama tidak menambah dana dua kali", async () => {
    const pertama = await repo.verifikasi(manager, "DEMO-TK-0101", isiVerifikasi);
    const kedua = await repo.verifikasi(manager, "DEMO-TK-0101", isiVerifikasi);
    expect(pertama.ok && kedua.ok).toBe(true);
    if (!pertama.ok || !kedua.ok) return;
    expect(kedua.data).toEqual(pertama.data);
    expect(kedua.data.pesanan.tagihan.terverifikasiRp).toBe(240000);
    expect(kedua.data.pembayaran.at(0)?.riwayatVerifikasi).toHaveLength(1);
  });

  it("kunci baru untuk pembayaran yang sudah diputuskan ditolak", async () => {
    await repo.verifikasi(manager, "DEMO-TK-0101", isiVerifikasi);
    const ulang = await repo.verifikasi(owner, "DEMO-TK-0101", { ...isiVerifikasi, kunciIdempotensi: crypto.randomUUID() });
    expect(ulang.ok ? null : ulang.galat.kode).toBe("PEMBAYARAN_SUDAH_DIVERIFIKASI");
  });

  it("perubahan tidak bocor ke data asal: repositori baru mulai segar", async () => {
    await repo.verifikasi(manager, "DEMO-TK-0101", isiVerifikasi);
    const segar = await buatRepositoriTokoOnlineContoh().detail(owner, "DEMO-TK-0101");
    expect(segar.ok && segar.data.pesanan.tagihan.terverifikasiRp).toBe(0);
  });
});

describe("rekonsiliasi", () => {
  it("dana yang baru diverifikasi masuk rekonsiliasi hari itu (WIB)", async () => {
    await repo.verifikasi(manager, "DEMO-TK-0101", isiVerifikasi);
    const r = await repo.rekonsiliasi(owner, "2026-12-11");
    expect(r.ok && r.data.baris.map((b) => b.nomorPesanan)).toContain("DEMO-TK-0101");
  });
});
