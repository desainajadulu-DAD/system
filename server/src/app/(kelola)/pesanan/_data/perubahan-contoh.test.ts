import { describe, expect, it } from "vitest";
import { teksRupiah } from "@/komponen/format-rupiah";
import { skemaResponsPerubahanOrder, type ResponsPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import type { HasilApi } from "@/contoh/jenis";
import type { Pelaku } from "../../_umum/peran-contoh";
import { penjelasanUang, tahapanPerubahan, teksSelisih } from "./label-perubahan";
import { repositoriPesanan } from "./repositori-pesanan";

const orang = (peran: Pelaku["peran"]): Pelaku => ({ id: `usr-${peran.toLowerCase()}`, nama: peran, peran });
const OWNER = orang("OWNER");
const ADMIN = orang("ADMIN");
const DESAINER = orang("DESAINER");
const KP = orang("KEPALA_PRODUKSI");

function data(h: HasilApi<ResponsPerubahanOrder>): ResponsPerubahanOrder {
  if (!h.ok) throw new Error(`${h.galat.kode}: ${h.galat.pesan}`);
  return skemaResponsPerubahanOrder.parse(h.data);
}

describe("perubahan order contoh (TASK-043b-2)", () => {
  it("psn-demo-0001 punya permintaan disetujui pelanggan; Admin mengajukan ke Owner, Terapkan tertahan", async () => {
    const r = data(await repositoriPesanan().bacaPerubahan(ADMIN, "psn-demo-0001"));
    expect(r.demo).toBe(true);
    expect(r.aktif?.status).toBe("DISETUJUI_PELANGGAN");
    expect(r.aktif?.tindakan).toEqual(["AJUKAN_OWNER", "BATALKAN"]);
    expect(r.aktif?.tindakanTertahan.map((t) => t.tindakan)).toEqual(["TERAPKAN"]);
    expect(r.bolehDicatat).toBe(false);
  });

  it("Kepala Produksi tidak melihat uang dan tidak punya tindakan kelola", async () => {
    const r = data(await repositoriPesanan().bacaPerubahan(KP, "psn-demo-0001"));
    expect(r.aktif?.revisi?.uang).toBeNull();
    expect(r.aktif?.tindakan).toEqual([]);
    expect(r.alasanTidakBoleh).toMatch(/Owner, Manager, atau Admin/);
  });

  it("alur contoh: catat, Desainer menilai (jalur cetak), Admin membuat revisi draf, lalu membatalkan beralasan", async () => {
    const repo = repositoriPesanan();
    const awal = data(await repo.bacaPerubahan(ADMIN, "psn-demo-0004"));
    expect(awal.bolehDicatat).toBe(true);
    const isiCatat = { kunciIdempotensi: crypto.randomUUID(), versiData: awal.pesanan.versiData, permintaan: "Ganti warna sampul jadi biru" };
    const dicatat = data(await repo.catatPerubahan(ADMIN, "psn-demo-0004", isiCatat));
    // Kunci sama mengembalikan jawaban sama, tidak mencatat dua kali.
    expect(data(await repo.catatPerubahan(ADMIN, "psn-demo-0004", isiCatat)).aktif?.id).toBe(dicatat.aktif?.id);
    const o = dicatat.aktif;
    if (o === null) throw new Error("tidak ada permintaan aktif");
    expect(o.status).toBe("DICATAT");

    const lihatDesainer = data(await repo.bacaPerubahan(DESAINER, "psn-demo-0004"));
    expect(lihatDesainer.aktif?.tindakan).toEqual(["NILAI_DAMPAK"]);
    const dinilai = data(
      await repo.tindakanPerubahan(DESAINER, "psn-demo-0004", {
        kunciIdempotensi: crypto.randomUUID(),
        perubahanId: o.id,
        versiData: o.versiData,
        tindakan: "NILAI_DAMPAK",
        penilaian: { bahan: "Tinta sama", jadwal: "Tidak berubah", pekerjaanBerjalan: "Desain diulang sebagian" },
      }),
    );
    expect(dinilai.aktif?.status).toBe("DINILAI");

    const versiLama = await repo.tindakanPerubahan(ADMIN, "psn-demo-0004", {
      kunciIdempotensi: crypto.randomUUID(),
      perubahanId: o.id,
      versiData: o.versiData,
      tindakan: "BUAT_REVISI",
    });
    expect(versiLama.ok ? null : versiLama.galat.kode).toBe("PERUBAHAN_SUDAH_DIUBAH");

    const revisi = data(
      await repo.tindakanPerubahan(ADMIN, "psn-demo-0004", {
        kunciIdempotensi: crypto.randomUUID(),
        perubahanId: o.id,
        versiData: dinilai.aktif?.versiData ?? 0,
        tindakan: "BUAT_REVISI",
      }),
    );
    expect(revisi.aktif?.status).toBe("MENYIAPKAN_REVISI");
    expect(revisi.aktif?.revisi?.uang?.selisihRp).toBe(0);

    const batal = data(
      await repo.tindakanPerubahan(ADMIN, "psn-demo-0004", {
        kunciIdempotensi: crypto.randomUUID(),
        perubahanId: o.id,
        versiData: revisi.aktif?.versiData ?? 0,
        tindakan: "BATALKAN",
        alasan: "Pelanggan tidak jadi ganti warna",
      }),
    );
    expect(batal.aktif).toBeNull();
    expect(batal.riwayat[0]?.status).toBe("DIBATALKAN");
    expect(batal.bolehDicatat).toBe(true);
  });

  it("Owner menerapkan langsung; Admin ditolak menerapkan sebelum ada keputusan Owner", async () => {
    const repo = repositoriPesanan();
    const r = data(await repo.bacaPerubahan(ADMIN, "psn-demo-0001"));
    const o = r.aktif;
    if (o === null) throw new Error("tidak ada permintaan aktif");
    const tolak = await repo.tindakanPerubahan(ADMIN, "psn-demo-0001", {
      kunciIdempotensi: crypto.randomUUID(),
      perubahanId: o.id,
      versiData: o.versiData,
      tindakan: "TERAPKAN",
    });
    expect(tolak.ok ? null : tolak.galat.kode).toBe("PERSETUJUAN_BELUM_DISETUJUI");

    const owner = data(await repo.bacaPerubahan(OWNER, "psn-demo-0001"));
    expect(owner.aktif?.tindakan).toContain("TERAPKAN");
    const terapkan = data(
      await repo.tindakanPerubahan(OWNER, "psn-demo-0001", {
        kunciIdempotensi: crypto.randomUUID(),
        perubahanId: o.id,
        versiData: o.versiData,
        tindakan: "TERAPKAN",
      }),
    );
    expect(terapkan.aktif).toBeNull();
    expect(terapkan.riwayat[0]?.status).toBe("DITERAPKAN");
    expect(terapkan.pesanan.versiData).toBe(r.pesanan.versiData + 1);
  });

  it("pesanan yang sudah lewat produksi tidak bisa dicatat perubahannya", async () => {
    const r = data(await repositoriPesanan().bacaPerubahan(OWNER, "psn-demo-0003"));
    expect(r.bolehDicatat).toBe(false);
    expect(r.alasanTidakBoleh).toMatch(/hanya sampai tahap produksi/);
  });
});

describe("label dan tahapan perubahan", () => {
  it("tahapan mengikuti status; keputusan Owner tidak disebut disetujui sebelum waktunya", () => {
    const keadaan = (status: Parameters<typeof tahapanPerubahan>[0]["status"], persetujuan: Parameters<typeof tahapanPerubahan>[0]["persetujuan"] = null) =>
      tahapanPerubahan({ status, persetujuan }).map((t) => `${t.judul}:${t.keadaan}`);
    expect(keadaan("DICATAT")).toEqual(["Dicatat:selesai", "Dampak dinilai:sekarang", "Revisi ke pelanggan:nanti", "Keputusan Owner:nanti", "Diterapkan:nanti"]);
    expect(keadaan("MENUNGGU_OWNER", { id: "a", nomor: "APV", status: "MENUNGGU", alasanDitolak: null })[3]).toBe("Keputusan Owner:sekarang");
    expect(keadaan("DITOLAK_OWNER", { id: "a", nomor: "APV", status: "DITOLAK", alasanDitolak: "x" })[3]).toBe("Ditolak Owner:gagal");
    expect(keadaan("SIAP_DITERAPKAN", { id: "a", nomor: "APV", status: "DISETUJUI", alasanDitolak: null }).slice(3)).toEqual([
      "Disetujui Owner:selesai",
      "Diterapkan:sekarang",
    ]);
    expect(keadaan("DITERAPKAN")).toEqual(["Dicatat:selesai", "Dampak dinilai:selesai", "Revisi ke pelanggan:selesai", "Diputuskan Owner:selesai", "Diterapkan:selesai"]);
    expect(keadaan("KEDALUWARSA")[2]).toBe("Revisi ke pelanggan:gagal");
    expect(keadaan("DIBATALKAN").filter((t) => t.endsWith(":sekarang"))).toEqual([]);
  });

  it("selisih bertanda dan penjelasan uang", () => {
    expect(teksSelisih(600000, teksRupiah)).toBe(`+${teksRupiah(600000)}`);
    expect(teksSelisih(-150000, teksRupiah)).toBe(`−${teksRupiah(150000)}`);
    expect(teksSelisih(0, teksRupiah)).toBe(teksRupiah(0));
    expect(penjelasanUang(1)).toMatch(/invoice selisih/);
    expect(penjelasanUang(-1)).toMatch(/refund dan nota kredit/);
  });
});
