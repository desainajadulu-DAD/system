import { describe, expect, it } from "vitest";
import { skemaPermintaanPersetujuan } from "@/kontrak/persetujuan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPersetujuanContoh } from "./repositori-persetujuan";

const OWNER: Pelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const MANAGER: Pelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const ADMIN: Pelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const DESAINER: Pelaku = { id: "usr-bima", nama: "Bima", peran: "DESAINER" };

const SEKARANG = new Date("2026-12-08T03:00:00Z"); // 10.00 WIB

function repo() {
  return buatRepositoriPersetujuanContoh(() => SEKARANG);
}

describe("daftar persetujuan (keputusan N16)", () => {
  it("Owner dan Manager melihat semua permintaan, terbaru di atas", async () => {
    for (const pelaku of [OWNER, MANAGER]) {
      const hasil = await repo().daftar(pelaku);
      expect(hasil.ok && hasil.data.map((p) => p.id)).toEqual([
        "apv-0007",
        "apv-0006",
        "apv-0005",
        "apv-0004",
        "apv-0003",
        "apv-0002",
      ]);
    }
  });

  it("Admin hanya melihat permintaan yang ia ajukan", async () => {
    const hasil = await repo().daftar(ADMIN);
    expect(hasil.ok && hasil.data.every((p) => p.pemohon.id === ADMIN.id)).toBe(true);
    expect(hasil.ok && hasil.data.length).toBe(4);
  });

  it("peran lain ditolak", async () => {
    const hasil = await repo().daftar(DESAINER);
    expect(hasil).toMatchObject({ ok: false, status: 403, galat: { kode: "AKSES_DITOLAK" } });
  });
});

describe("detail persetujuan", () => {
  it("mengembalikan permintaan sesuai kontrak", async () => {
    const hasil = await repo().detail(OWNER, "apv-0007");
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(() => skemaPermintaanPersetujuan.parse(hasil.data)).not.toThrow();
  });

  it("id tidak dikenal menghasilkan TIDAK_DITEMUKAN", async () => {
    expect(await repo().detail(OWNER, "apv-9999")).toMatchObject({ ok: false, galat: { kode: "TIDAK_DITEMUKAN" } });
  });

  it("Admin tidak bisa membuka permintaan orang lain (seolah tidak ada)", async () => {
    expect(await repo().detail(ADMIN, "apv-0002")).toMatchObject({ ok: false, galat: { kode: "TIDAK_DITEMUKAN" } });
  });

  it("peran lain ditolak", async () => {
    expect(await repo().detail(DESAINER, "apv-0007")).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });
});

describe("putuskan persetujuan", () => {
  it("Manager memeriksa langkah pertama; permintaan tetap menunggu Owner", async () => {
    const hasil = await repo().putuskan(MANAGER, "apv-0007", { keputusan: "SETUJU", alasan: null });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.status).toBe("MENUNGGU");
    expect(hasil.data.langkah[0]).toMatchObject({
      status: "SETUJU",
      oleh: { id: MANAGER.id },
      waktu: "2026-12-08T10:00:00+07:00",
    });
    expect(hasil.data.langkah[1]?.status).toBe("MENUNGGU");
  });

  it("Owner menyetujui langkah terakhir; permintaan menjadi DISETUJUI", async () => {
    const hasil = await repo().putuskan(OWNER, "apv-0006", { keputusan: "SETUJU", alasan: null });
    expect(hasil.ok && hasil.data.status).toBe("DISETUJUI");
    expect(hasil.ok && hasil.data.langkah[1]?.oleh?.id).toBe(OWNER.id);
  });

  it("menolak mengakhiri permintaan dan melewati langkah berikutnya", async () => {
    const hasil = await repo().putuskan(MANAGER, "apv-0007", { keputusan: "TOLAK", alasan: "Diskon melebihi kebijakan." });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.status).toBe("DITOLAK");
    expect(hasil.data.langkah.map((l) => l.status)).toEqual(["TOLAK", "DILEWATI"]);
    expect(hasil.data.langkah[0]?.alasan).toBe("Diskon melebihi kebijakan.");
  });

  it("menolak tanpa alasan ditolak validasi", async () => {
    const hasil = await repo().putuskan(MANAGER, "apv-0007", { keputusan: "TOLAK", alasan: null });
    expect(hasil).toMatchObject({ ok: false, status: 400, galat: { kode: "VALIDASI_GAGAL" } });
  });

  it("keputusan tersimpan dan terlihat di detail berikutnya", async () => {
    const r = repo();
    await r.putuskan(MANAGER, "apv-0007", { keputusan: "SETUJU", alasan: null });
    const detail = await r.detail(OWNER, "apv-0007");
    expect(detail.ok && detail.data.langkah[0]?.status).toBe("SETUJU");
  });

  it("Owner boleh memutuskan langkah Manager (keputusan N17); permintaan lanjut ke langkah Owner", async () => {
    const hasil = await repo().putuskan(OWNER, "apv-0007", { keputusan: "SETUJU", alasan: null });
    expect(hasil.ok && hasil.data.status).toBe("MENUNGGU");
    expect(hasil.ok && hasil.data.langkah.map((l) => l.status)).toEqual(["SETUJU", "MENUNGGU"]);
  });

  it("Manager tidak boleh memutuskan langkah milik Owner", async () => {
    const hasil = await repo().putuskan(MANAGER, "apv-0006", { keputusan: "SETUJU", alasan: null });
    expect(hasil).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("Admin tidak memutuskan, termasuk permintaannya sendiri", async () => {
    const hasil = await repo().putuskan(ADMIN, "apv-0007", { keputusan: "SETUJU", alasan: null });
    expect(hasil).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("pemohon tidak boleh memutuskan permintaannya sendiri (APV-02)", async () => {
    // APV-0005 diajukan Manager; Manager sebagai pemohon tidak boleh memutuskannya.
    const hasil = await repo().putuskan(
      { ...MANAGER, peran: "OWNER" }, // walau perannya cukup, orangnya sama dengan pemohon
      "apv-0005",
      { keputusan: "SETUJU", alasan: null },
    );
    expect(hasil).toMatchObject({ ok: false, status: 403, galat: { kode: "TIDAK_BOLEH_MENYETUJUI_SENDIRI" } });
  });

  it("permintaan yang sudah diputuskan tidak bisa diputuskan lagi", async () => {
    for (const id of ["apv-0004", "apv-0003"]) {
      const hasil = await repo().putuskan(OWNER, id, { keputusan: "SETUJU", alasan: null });
      expect(hasil).toMatchObject({ ok: false, status: 409, galat: { kode: "PERSETUJUAN_SUDAH_DIPUTUSKAN" } });
    }
  });

  it("id tidak dikenal menghasilkan TIDAK_DITEMUKAN", async () => {
    const hasil = await repo().putuskan(OWNER, "apv-9999", { keputusan: "SETUJU", alasan: null });
    expect(hasil).toMatchObject({ ok: false, galat: { kode: "TIDAK_DITEMUKAN" } });
  });

  it("alasan dirapikan (spasi di ujung dibuang)", async () => {
    const hasil = await repo().putuskan(MANAGER, "apv-0007", { keputusan: "SETUJU", alasan: "  sesuai kebijakan  " });
    expect(hasil.ok && hasil.data.langkah[0]?.alasan).toBe("sesuai kebijakan");
  });
});

describe("ajukan persetujuan dari modul lain (dipakai master produk, TASK-023)", () => {
  const ISI = {
    jenis: "PERUBAHAN_HARGA" as const,
    ringkasan: "Perubahan harga P04 Kaos & Hoodie · DTF",
    nominalRp: null,
    rujukan: { jenis: "VARIAN_PRODUK", id: "var-p04-dtf", nomor: "P04 · DTF" },
    rincian: [{ label: "Alasan pemohon", nilai: "Harga tinta naik" }],
    lampiran: [],
  };

  it("Manager: permintaan baru bernomor berikutnya, langsung ke Owner, tampil di antrean", async () => {
    const r = repo();
    const hasil = await r.ajukan(MANAGER, ISI);
    expect(hasil).toMatchObject({ ok: true, status: 201, data: { perluPersetujuan: true, id: "apv-0008", nomor: "APV-0008" } });
    const detail = await r.detail(OWNER, "apv-0008");
    expect(detail.ok).toBe(true);
    if (!detail.ok) return;
    expect(detail.data).toMatchObject({
      jenis: "PERUBAHAN_HARGA",
      status: "MENUNGGU",
      pemohon: { id: MANAGER.id, peran: "MANAGER" },
      rujukan: { jenis: "VARIAN_PRODUK", nomor: "P04 · DTF" },
      diajukan: "2026-12-08T10:00:00+07:00",
    });
    expect(detail.data.langkah.map((l) => `${l.peranPenyetuju}:${l.tindakan}`)).toEqual(["OWNER:SETUJUI"]);
  });

  it("Admin: Manager memeriksa dulu lalu Owner menyetujui (workflow-tim 6)", async () => {
    const r = repo();
    await r.ajukan(ADMIN, ISI);
    const detail = await r.detail(ADMIN, "apv-0008");
    expect(detail.ok && detail.data.langkah.map((l) => `${l.peranPenyetuju}:${l.tindakan}`)).toEqual([
      "MANAGER:PERIKSA",
      "OWNER:SETUJUI",
    ]);
  });

  it("Owner tidak masuk antrean (N29e)", async () => {
    const r = repo();
    expect(await r.ajukan(OWNER, ISI)).toMatchObject({ ok: true, data: { perluPersetujuan: false, sebab: "PEMOHON_OWNER" } });
    const daftar = await r.daftar(OWNER);
    expect(daftar.ok && daftar.data.length).toBe(6);
  });

  it("objek yang sama tidak bisa diajukan lagi selama masih menunggu", async () => {
    const r = repo();
    await r.ajukan(MANAGER, ISI);
    const kedua = await r.ajukan(ADMIN, ISI);
    expect(kedua).toMatchObject({ ok: false, status: 409, galat: { kode: "PERSETUJUAN_SUDAH_DIAJUKAN" } });
    expect(!kedua.ok && kedua.galat.pesan).toContain("APV-0008");
  });

  it("setelah diputuskan, objek yang sama boleh diajukan lagi", async () => {
    const r = repo();
    await r.ajukan(MANAGER, ISI);
    await r.putuskan(OWNER, "apv-0008", { keputusan: "TOLAK", alasan: "Belum waktunya" });
    expect(await r.ajukan(MANAGER, ISI)).toMatchObject({ ok: true, data: { nomor: "APV-0009" } });
  });

  it("peran di luar antrean ditolak", async () => {
    expect(await repo().ajukan(DESAINER, ISI)).toMatchObject({ ok: false, galat: { kode: "AKSES_DITOLAK" } });
  });

  it("bacaUntukModul membaca status tanpa saringan peran, dan null bila tidak ada", async () => {
    const r = repo();
    expect((await r.bacaUntukModul("apv-0004"))?.status).toBe("DISETUJUI");
    expect(await r.bacaUntukModul("apv-9999")).toBeNull();
  });
});
