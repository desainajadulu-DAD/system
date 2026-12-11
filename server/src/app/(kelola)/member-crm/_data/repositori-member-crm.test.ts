import { beforeEach, describe, expect, it } from "vitest";
import contohBuat from "@/kontrak/member-crm/contoh/buat-kampanye-permintaan.json";
import contohSimpan from "@/kontrak/member-crm/contoh/simpan-program-permintaan.json";
import { skemaPermintaanBuatKampanye, skemaPermintaanSimpanProgram } from "@/kontrak/member-crm/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriMemberCrmContoh, type RepositoriMemberCrm } from "./repositori-member-crm";

/**
 * Repositori palsu panel member dan CRM (tahap frontend TASK-133). Ia meniru aturan yang nanti wajib dipenuhi
 * server: akses Owner dan Manager (T9), aturan program dan persetujuan kampanye hanya Owner, dan idempotensi.
 */

const owner: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const manager: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const admin: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const buat = skemaPermintaanBuatKampanye.parse(contohBuat);
const simpan = skemaPermintaanSimpanProgram.parse(contohSimpan);

let repo: RepositoriMemberCrm;
beforeEach(() => {
  repo = buatRepositoriMemberCrmContoh(() => new Date("2026-12-11T03:00:00Z"));
});

const kode = (h: { ok: boolean; galat?: { kode: string } }): string | null => (h.ok ? null : (h.galat?.kode ?? null));

describe("hak akses (keputusan T9)", () => {
  it("Admin dan peran lain tidak bisa membuka data CRM", async () => {
    expect(kode(await repo.pelanggan(admin))).toBe("AKSES_DITOLAK");
    expect(kode(await repo.persetujuan(admin))).toBe("AKSES_DITOLAK");
    expect(kode(await repo.kampanye(admin))).toBe("AKSES_DITOLAK");
    expect(kode(await repo.funnel(admin, "2026-12"))).toBe("AKSES_DITOLAK");
  });

  it("Manager membuka data dan menyusun draf, tetapi tidak menyimpan program atau menyetujui kampanye", async () => {
    expect((await repo.pelanggan(manager)).ok).toBe(true);
    expect((await repo.buatKampanye(manager, buat)).ok).toBe(true);
    expect(kode(await repo.simpanProgram(manager, simpan))).toBe("AKSES_DITOLAK");
    expect(kode(await repo.setujuiKampanye(manager, "DEMO-KMP-001", crypto.randomUUID()))).toBe("AKSES_DITOLAK");
  });
});

describe("idempotensi dan data", () => {
  it("kiriman ulang draf dengan kunci sama tidak membuat draf kedua", async () => {
    const a = await repo.buatKampanye(manager, buat);
    const b = await repo.buatKampanye(manager, buat);
    expect(a.ok && b.ok && a.data.id === b.data.id).toBe(true);
    const daftar = await repo.kampanye(owner);
    expect(daftar.ok && daftar.data.filter((k) => k.judul === buat.judul)).toHaveLength(1);
  });

  it("Owner menyetujui draf; persetujuan kedua dengan kunci baru ditolak", async () => {
    expect((await repo.setujuiKampanye(owner, "DEMO-KMP-001", crypto.randomUUID())).ok).toBe(true);
    expect(kode(await repo.setujuiKampanye(owner, "DEMO-KMP-001", crypto.randomUUID()))).toBe("PERSETUJUAN_SUDAH_DIPUTUSKAN");
  });

  it("draf tanpa penerima tidak bisa disetujui", async () => {
    expect(kode(await repo.setujuiKampanye(owner, "DEMO-KMP-002", crypto.randomUUID()))).toBe("VALIDASI_GAGAL");
  });

  it("pelanggan yang tidak ada menghasilkan TIDAK_DITEMUKAN", async () => {
    expect(kode(await repo.detailPelanggan(owner, "TIDAK-ADA"))).toBe("TIDAK_DITEMUKAN");
  });

  it("periode funnel tanpa data tampil belum diukur, bukan angka tebakan", async () => {
    const f = await repo.funnel(owner, "2026-11");
    expect(f.ok && f.data.tahap.every((t) => t.jenis === "BELUM_DIUKUR" && t.nilai === null)).toBe(true);
    expect(kode(await repo.funnel(owner, "2026-1"))).toBe("VALIDASI_GAGAL");
  });

  it("Owner menyimpan draf aturan; program tetap nonaktif", async () => {
    const h = await repo.simpanProgram(owner, simpan);
    expect(h.ok && h.data.aktif).toBe(false);
    expect(h.ok && h.data.aturan.syaratTerbit).toBe(simpan.aturan.syaratTerbit);
  });
});
