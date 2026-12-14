import { describe, expect, it } from "vitest";
import type { HasilApi } from "@/contoh/jenis";
import { jadikanJanji } from "@/contoh/repositori";
import type { PeranInternal } from "../../_umum/menu-peran";
import { PENGGUNA_CONTOH, type Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPembayaranContoh, type RepositoriPembayaran } from "./repositori-pembayaran";

const pelaku = (peran: PeranInternal): Pelaku => ({ ...PENGGUNA_CONTOH[peran], peran });
const OWNER = pelaku("OWNER");
const MANAGER = pelaku("MANAGER");
const ADMIN = pelaku("ADMIN");
const DESAINER = pelaku("DESAINER");

let urut = 0;
const kunci = (): string => `00000000-0000-4000-8000-${String(++urut).padStart(12, "0")}`;

function data<T>(hasil: HasilApi<T>): T {
  if (!hasil.ok) throw new Error(`Diharapkan berhasil: ${hasil.galat.kode} ${hasil.galat.pesan}`);
  return hasil.data;
}

function kodeGalat<T>(hasil: HasilApi<T>): string {
  if (hasil.ok) throw new Error("Diharapkan galat");
  return hasil.galat.kode;
}

const repo = (): RepositoriPembayaran =>
  jadikanJanji<RepositoriPembayaran>(buatRepositoriPembayaranContoh(() => "2026-12-14T10:00:00+07:00"));

describe("daftar pembayaran (antrean verifikasi)", () => {
  it("bawaan menunggu verifikasi, terlama lebih dulu, dengan ringkasan seluruh hasil", async () => {
    const d = data(await repo().daftar(OWNER, {}));
    expect(d.pembayaran.every((p) => p.status === "MENUNGGU_VERIFIKASI")).toBe(true);
    const waktu = d.pembayaran.map((p) => Date.parse(p.dicatatPada));
    expect(waktu).toEqual(waktu.toSorted((a, b) => a - b));
    expect(d.ringkasan).toEqual({ jumlah: d.pembayaran.length, totalRp: d.pembayaran.reduce((t, p) => t + p.nominalRp, 0) });
    expect(d.pembayaran.every((p) => p.demo)).toBe(true);
  });

  it("menyaring metode dan mencari nomor pesanan atau nama pelanggan tanpa beda huruf besar", async () => {
    const r = repo();
    const qris = data(await r.daftar(OWNER, { metode: "QRIS" }));
    expect(qris.pembayaran.length).toBeGreaterThan(0);
    expect(qris.pembayaran.every((p) => p.metode === "QRIS")).toBe(true);
    const cari = data(await r.daftar(OWNER, { cari: "psn-demo-0006" }));
    expect(cari.pembayaran.map((p) => p.pesanan.nomor)).toEqual(["PSN-DEMO-0006"]);
    const nama = cari.pembayaran[0]?.pesanan.pelanggan.nama ?? "";
    expect(data(await r.daftar(OWNER, { cari: nama.toUpperCase() })).pembayaran.length).toBeGreaterThan(0);
  });

  it("menampilkan riwayat per status", async () => {
    const d = data(await repo().daftar(OWNER, { status: "TERVERIFIKASI" }));
    expect(d.pembayaran.length).toBeGreaterThan(0);
    expect(d.pembayaran.every((p) => p.status === "TERVERIFIKASI")).toBe(true);
  });

  it("Admin melihat antrean tetapi tidak boleh memverifikasi, dengan alasan", async () => {
    const d = data(await repo().daftar(ADMIN, {}));
    expect(d.pembayaran.length).toBeGreaterThan(0);
    expect(d.pembayaran.every((p) => !p.bolehVerifikasi && p.alasanTidakBolehVerifikasi !== null)).toBe(true);
  });

  it("Manager tidak boleh memverifikasi pembayaran yang ia catat sendiri (R07)", async () => {
    const d = data(await repo().daftar(MANAGER, {}));
    const milikSendiri = d.pembayaran.find((p) => p.id === "byr-demo-0006-1");
    expect(milikSendiri?.bolehVerifikasi).toBe(false);
    expect(milikSendiri?.alasanTidakBolehVerifikasi).toMatch(/Anda yang mencatat/);
    expect(d.pembayaran.find((p) => p.id === "byr-demo-0003-2")?.bolehVerifikasi).toBe(true);
  });

  it("peran tanpa hak pembayaran ditolak", async () => {
    expect(kodeGalat(await repo().daftar(DESAINER, {}))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(await repo().detail(DESAINER, "byr-demo-0003-2"))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(await repo().keuangan(DESAINER, "psn-demo-0003"))).toBe("AKSES_DITOLAK");
  });
});

describe("verifikasi, tolak, dan balik", () => {
  it("verifikasi dari mutasi menjadikan terverifikasi dan menurunkan sisa tagihan", async () => {
    const r = repo();
    const awal = data(await r.keuangan(OWNER, "psn-demo-0003"));
    const lama = data(await r.detail(MANAGER, "byr-demo-0003-2"));
    expect(lama.tindakan.map((t) => [t.kode, t.boleh])).toEqual([["VERIFIKASI", true], ["TOLAK", true]]);
    const hasil = data(
      await r.verifikasi(MANAGER, lama.id, { kunciIdempotensi: kunci(), versiData: lama.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null }),
    );
    expect(hasil.status).toBe("TERVERIFIKASI");
    expect(hasil.verifikasi?.sumber).toBe("MUTASI_REKENING");
    expect(hasil.verifikasi?.oleh.nama).toBe("Ananda Syafira");
    expect(hasil.tindakan.map((t) => t.kode)).toEqual(["BALIK"]);
    const akhir = data(await r.keuangan(OWNER, "psn-demo-0003"));
    expect(akhir.sisaRp).toBe(awal.sisaRp - lama.nominalRp);
    expect(akhir.menungguVerifikasiRp).toBe(awal.menungguVerifikasiRp - lama.nominalRp);
  });

  it("kunci idempotensi yang sama tidak memproses dua kali", async () => {
    const r = repo();
    const lama = data(await r.detail(OWNER, "byr-demo-0003-2"));
    const isi = { kunciIdempotensi: kunci(), versiData: lama.versiData, hasil: "TERVERIFIKASI" as const, sumber: "MUTASI_REKENING" as const, alasan: null };
    const pertama = data(await r.verifikasi(OWNER, lama.id, isi));
    const kedua = data(await r.verifikasi(OWNER, lama.id, isi));
    expect(kedua).toEqual(pertama);
    expect(kedua.versiData).toBe(lama.versiData + 1);
  });

  it("menolak verifikasi oleh Admin, pencatat sendiri, versi lama, dan yang sudah diputuskan", async () => {
    const r = repo();
    const lama = data(await r.detail(OWNER, "byr-demo-0003-2"));
    const isi = (versiData: number) => ({ kunciIdempotensi: kunci(), versiData, hasil: "TERVERIFIKASI" as const, sumber: "MUTASI_REKENING" as const, alasan: null });
    expect(kodeGalat(await r.verifikasi(ADMIN, lama.id, isi(lama.versiData)))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(await r.verifikasi(MANAGER, "byr-demo-0006-1", isi(1)))).toBe("PENCATAT_TIDAK_BOLEH_VERIFIKASI");
    expect(kodeGalat(await r.verifikasi(OWNER, lama.id, isi(lama.versiData + 5)))).toBe("PEMBAYARAN_SUDAH_DIUBAH");
    data(await r.verifikasi(OWNER, lama.id, isi(lama.versiData)));
    expect(kodeGalat(await r.verifikasi(MANAGER, lama.id, isi(lama.versiData + 1)))).toBe("PEMBAYARAN_SUDAH_DIPUTUSKAN");
  });

  it("tolak wajib beralasan dan tidak menambah dana", async () => {
    const r = repo();
    const awal = data(await r.keuangan(OWNER, "psn-demo-0003"));
    const lama = data(await r.detail(OWNER, "byr-demo-0003-2"));
    const tanpaAlasan = { kunciIdempotensi: kunci(), versiData: lama.versiData, hasil: "DITOLAK" as const, sumber: null, alasan: "ok" };
    expect(kodeGalat(await r.verifikasi(OWNER, lama.id, tanpaAlasan))).toBe("VALIDASI_GAGAL");
    const hasil = data(await r.verifikasi(OWNER, lama.id, { ...tanpaAlasan, kunciIdempotensi: kunci(), alasan: "Dana tidak ada di mutasi." }));
    expect(hasil.status).toBe("DITOLAK");
    expect(hasil.verifikasi?.alasanTolak).toBe("Dana tidak ada di mutasi.");
    const akhir = data(await r.keuangan(OWNER, "psn-demo-0003"));
    expect(akhir.terverifikasiRp).toBe(awal.terverifikasiRp);
    expect(akhir.sisaRp).toBe(awal.sisaRp);
  });

  it("balik hanya untuk terverifikasi, sekali, beralasan, dan mengembalikan sisa tagihan", async () => {
    const r = repo();
    const awal = data(await r.keuangan(OWNER, "psn-demo-0003"));
    const lama = data(await r.detail(OWNER, "byr-demo-0003-1"));
    expect(lama.status).toBe("TERVERIFIKASI");
    expect(kodeGalat(await r.balik(ADMIN, lama.id, { kunciIdempotensi: kunci(), versiData: lama.versiData, alasan: "Salah catat nominal." }))).toBe("AKSES_DITOLAK");
    const hasil = data(await r.balik(OWNER, lama.id, { kunciIdempotensi: kunci(), versiData: lama.versiData, alasan: "Salah catat nominal." }));
    expect(hasil.pembalik?.alasan).toBe("Salah catat nominal.");
    expect(hasil.tindakan).toEqual([]);
    expect(kodeGalat(await r.balik(OWNER, lama.id, { kunciIdempotensi: kunci(), versiData: hasil.versiData, alasan: "Salah catat lagi." }))).toBe("TRANSISI_TIDAK_SAH");
    const akhir = data(await r.keuangan(OWNER, "psn-demo-0003"));
    expect(akhir.terverifikasiRp).toBe(awal.terverifikasiRp - lama.nominalRp);
    expect(akhir.sisaRp).toBe(awal.sisaRp + lama.nominalRp);
    expect(akhir.pembayaran.find((p) => p.id === lama.id)?.dibalik).toBe(true);
  });
});

describe("keuangan pesanan dan catat pembayaran", () => {
  it("metode yang belum diatur menghalangi pencatatan dengan alasan", async () => {
    const k = data(await repo().keuangan(ADMIN, "psn-demo-0005"));
    expect(k.bolehCatat).toBe(false);
    expect(k.alasanTidakBolehCatat).not.toBeNull();
  });

  it("pesanan contoh lain punya ringkasan dana yang dirakit dari data pesanan", async () => {
    const k = data(await repo().keuangan(OWNER, "psn-demo-0001"));
    expect(k.demo).toBe(true);
    expect(k.totalRp).toBe(6_500_000);
    expect(k.sisaRp).toBe(3_250_000);
    expect(kodeGalat(await repo().keuangan(OWNER, "psn-tidak-ada"))).toBe("TIDAK_DITEMUKAN");
  });

  it("pembayaran baru selalu menunggu verifikasi, bukan lunas, dan dicatat atas nama pencatat", async () => {
    const r = repo();
    const k = data(await r.keuangan(ADMIN, "psn-demo-0003"));
    const rekening = k.rekeningTujuan[0]?.id ?? null;
    const baru = data(
      await r.catat(ADMIN, "psn-demo-0003", {
        kunciIdempotensi: kunci(),
        metode: "TRANSFER",
        nominalRp: k.sisaRp,
        tanggalBayar: "2026-12-14",
        rekeningTujuanId: rekening,
        namaPengirim: null,
        catatan: null,
        jumlahBuktiDirencanakan: 1,
      }),
    );
    expect(baru.status).toBe("MENUNGGU_VERIFIKASI");
    expect(baru.jenis).toBe("PELUNASAN");
    expect(baru.dicatatOleh.nama).toBe("Ayura");
    const akhir = data(await r.keuangan(ADMIN, "psn-demo-0003"));
    expect(akhir.sisaRp).toBe(k.sisaRp);
    expect(akhir.menungguVerifikasiRp).toBe(k.menungguVerifikasiRp + k.sisaRp);
    // Admin yang mencatat tidak bisa memverifikasinya; Manager bisa.
    expect(data(await r.detail(ADMIN, baru.id)).tindakan).toEqual([]);
    expect(data(await r.detail(MANAGER, baru.id)).tindakan.find((t) => t.kode === "VERIFIKASI")?.boleh).toBe(true);
  });

  it("tunai lewat kasir dan rekening tujuan wajib untuk transfer", async () => {
    const r = repo();
    const dasar = { kunciIdempotensi: kunci(), nominalRp: 100_000, tanggalBayar: "2026-12-14", namaPengirim: null, catatan: null, jumlahBuktiDirencanakan: 0 };
    expect(kodeGalat(await r.catat(ADMIN, "psn-demo-0003", { ...dasar, metode: "TUNAI", rekeningTujuanId: null }))).toBe("METODE_TIDAK_TERSEDIA");
    expect(kodeGalat(await r.catat(ADMIN, "psn-demo-0003", { ...dasar, kunciIdempotensi: kunci(), metode: "TRANSFER", rekeningTujuanId: null }))).toBe("VALIDASI_GAGAL");
    expect(kodeGalat(await r.catat(ADMIN, "psn-demo-0003", { ...dasar, kunciIdempotensi: kunci(), metode: "TRANSFER", rekeningTujuanId: "rek-asing" }))).toBe("VALIDASI_GAGAL");
    expect(kodeGalat(await r.catat(ADMIN, "psn-demo-0003", { ...dasar, kunciIdempotensi: kunci(), metode: "QRIS", rekeningTujuanId: "qris-demo-1", tanggalBayar: "2026-12-15" }))).toBe("VALIDASI_GAGAL");
  });

  it("foto bukti menambah daftar bukti tanpa mengubah status", async () => {
    const r = repo();
    const sebelum = data(await r.detail(OWNER, "byr-demo-0003-2"));
    const sesudah = data(await r.unggahBukti(ADMIN, "PEMBAYARAN", sebelum.id, { tipe: "image/png", ukuranByte: 120_000 }));
    expect(sesudah.jumlahBukti).toBe(sebelum.bukti.length + 1);
    expect(data(await r.detail(OWNER, sebelum.id)).status).toBe("MENUNGGU_VERIFIKASI");
    expect(kodeGalat(await r.unggahBukti(ADMIN, "PEMBAYARAN", sebelum.id, { tipe: "application/pdf", ukuranByte: 1 }))).toBe("BERKAS_TIDAK_DIDUKUNG");
  });
});

describe("refund", () => {
  it("diajukan sampai batas dana bersih dan menunggu persetujuan Owner", async () => {
    const r = repo();
    const k = data(await r.keuangan(ADMIN, "psn-demo-0003"));
    expect(kodeGalat(await r.ajukanRefund(ADMIN, "psn-demo-0003", { kunciIdempotensi: kunci(), nominalUsulanRp: k.batasRefundRp + 1, alasan: "Pesanan dibatalkan." }))).toBe("REFUND_MELEBIHI_DANA");
    const baru = data(await r.ajukanRefund(ADMIN, "psn-demo-0003", { kunciIdempotensi: kunci(), nominalUsulanRp: 50_000, alasan: "Sebagian dibatalkan." }));
    expect(baru.refund.status).toBe("MENUNGGU_PERSETUJUAN");
    expect(baru.tindakan).toEqual([]);
    const akhir = data(await r.keuangan(ADMIN, "psn-demo-0003"));
    expect(akhir.batasRefundRp).toBe(k.batasRefundRp - 50_000);
  });

  it("transfer dicatat Owner atau Manager untuk refund yang disetujui, dengan minimal satu foto", async () => {
    const r = repo();
    const lama = data(await r.detailRefund(OWNER, "rfd-demo-0003-1"));
    expect(lama.refund.status).toBe("DISETUJUI");
    expect(data(await r.detailRefund(ADMIN, lama.refund.id)).tindakan).toEqual([]);
    const isi = { kunciIdempotensi: kunci(), versiData: lama.versiData, tanggalTransfer: "2026-12-14", catatan: null, jumlahBuktiDirencanakan: 1 };
    expect(kodeGalat(await r.catatTransferRefund(ADMIN, lama.refund.id, isi))).toBe("AKSES_DITOLAK");
    expect(kodeGalat(await r.catatTransferRefund(OWNER, lama.refund.id, { ...isi, kunciIdempotensi: kunci(), jumlahBuktiDirencanakan: 0 }))).toBe("VALIDASI_GAGAL");
    const hasil = data(await r.catatTransferRefund(OWNER, lama.refund.id, { ...isi, kunciIdempotensi: kunci() }));
    expect(hasil.refund.status).toBe("DITRANSFER");
    expect(hasil.transfer?.oleh.nama).toBe("Surya (DEMO)");
    const k = data(await r.keuangan(OWNER, "psn-demo-0003"));
    expect(k.direfundRp).toBe(hasil.refund.nominalDisetujuiRp);
    expect(kodeGalat(await r.catatTransferRefund(OWNER, lama.refund.id, { ...isi, kunciIdempotensi: kunci(), versiData: hasil.versiData }))).toBe("REFUND_BELUM_DISETUJUI");
  });
});
