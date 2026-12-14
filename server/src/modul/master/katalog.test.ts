import { describe, expect, it } from "vitest";
import type {
  PelakuMaster,
  PermintaanUbahProduk,
  PermintaanUsulanHarga,
  Produk,
  UsulanHarga,
} from "@/kontrak/master/kontrak";
import { skemaProduk } from "@/kontrak/master/kontrak";
import { GalatToko } from "@/modul/toko/galat";
import { buatProdukAwal } from "./data-awal";
import {
  ajukanHarga,
  hargaBerlaku,
  keadaanHarga,
  konfirmasiButir,
  nilaiChecklist,
  periksaTingkat,
  putuskanHarga,
  ubahProduk,
  ubahStatus,
} from "./katalog";

const TANGGAL = "2026-12-11";
const WAKTU = "2026-12-11T09:00:00.000+07:00";
const SURYA: PelakuMaster = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const ANANDA: PelakuMaster = {
  id: "usr-ananda",
  nama: "Ananda Syafira",
  peran: "MANAGER",
};
const AYURA: PelakuMaster = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const KUNCI = "6c1f0a52-3d7e-4b8a-9f21-0a1b2c3d4e51";

function kodeGalat(kerja: () => unknown): string {
  try {
    kerja();
  } catch (e) {
    if (e instanceof GalatToko) return e.kode;
    throw e;
  }
  return "TIDAK_ADA_GALAT";
}

function produk(kode: string): Produk {
  const p = buatProdukAwal().find((x) => x.kode === kode);
  if (p === undefined) throw new Error(kode);
  return p;
}

function isiUbah(p: Produk, ubah: Partial<PermintaanUbahProduk> = {}): PermintaanUbahProduk {
  return {
    kunciIdempotensi: KUNCI,
    nama: p.nama,
    kategori: p.kategori,
    subkategori: p.subkategori,
    satuanJual: p.satuanJual,
    satuanProduksi: p.satuanProduksi,
    satuanPembelian: p.satuanPembelian,
    estimasi: p.estimasi,
    bolehKasir: p.bolehKasir,
    wajibCatatanKasir: p.wajibCatatanKasir,
    perluDikerjakanKasir: p.perluDikerjakanKasir,
    varian: p.varian.map((v) => ({ ...v })),
    ...ubah,
  };
}

function hargaP10(ubah: Partial<PermintaanUsulanHarga> = {}): PermintaanUsulanHarga {
  return {
    kunciIdempotensi: KUNCI,
    tingkat: [
      { idVarian: "P10-V1", jumlahMin: 1, jumlahMaks: 9, hargaRp: 2000 },
      { idVarian: "P10-V1", jumlahMin: 10, jumlahMaks: null, hargaRp: 1500 },
    ],
    berlakuMulai: TANGGAL,
    alasan: "Uji",
    ...ubah,
  };
}

/** P10 yang semua butirnya terpenuhi kecuali harga, untuk menguji aktivasi. */
function p10Lengkap(): Produk {
  let p = produk("P10");
  p = ubahProduk(
    p,
    isiUbah(p, {
      subkategori: "Uji subkategori",
      satuanProduksi: "LBR",
      satuanPembelian: "ROLL",
      estimasi: { min: 1, maks: 2, satuan: "HARI_KERJA" },
      varian: [{ ...p.varian[0], kelipatan: 1 }],
    }),
    [],
    SURYA,
    WAKTU,
    TANGGAL,
  );
  for (const butir of ["KONVERSI", "BOM", "HPP", "UJI_DOKUMEN"] as const) {
    p = konfirmasiButir(p, { kunciIdempotensi: KUNCI, butir, terpenuhi: true }, SURYA, WAKTU);
  }
  return p;
}

describe("data awal katalog", () => {
  it("18 produk DRAF tanpa harga, sesuai skema, kode unik", () => {
    const semua = buatProdukAwal();
    expect(semua).toHaveLength(18);
    expect(new Set(semua.map((p) => p.kode)).size).toBe(18);
    for (const p of semua) {
      expect(skemaProduk.parse(p)).toEqual(p);
      expect(p.status).toBe("DRAF");
    }
  });

  it("MOQ dan durasi sesuai keputusan B1–B8 dan A4", () => {
    const moq = (kode: string): (number | null)[] => produk(kode).varian.map((v) => v.moq);
    expect(moq("P01")).toEqual([100]);
    expect(moq("P02")).toEqual([100]);
    expect(moq("P04")).toEqual([2, 12]);
    expect(moq("P07")).toEqual([40]);
    expect(produk("P07").satuanJual).toBe("BLOK");
    expect(moq("P11")).toEqual([100]);
    expect(produk("W01").estimasi).toEqual({
      min: 3,
      maks: 7,
      satuan: "HARI_KERJA",
    });
    expect(produk("W03").estimasi).toEqual({
      min: 2,
      maks: 3,
      satuan: "MINGGU",
    });
    expect(produk("W06").estimasi).toEqual({
      min: 3,
      maks: 4,
      satuan: "MINGGU",
    });
    // Yang belum ada di dokumen tetap kosong, tidak dikarang.
    expect(produk("P01").estimasi).toBeNull();
    expect(produk("P03").varian[0]?.moq).toBeNull();
    expect(buatProdukAwal().every((p) => p.varian.every((v) => v.kelipatan === null))).toBe(true);
  });
});

describe("checklist dan status", () => {
  it("produk tanpa satuan jual atau MOQ tidak bisa diaktifkan (MST-03)", () => {
    expect(
      kodeGalat(() =>
        ubahStatus(
          produk("P05"),
          { kunciIdempotensi: KUNCI, status: "AKTIF", alasan: "Uji" },
          [],
          SURYA,
          WAKTU,
          TANGGAL,
        ),
      ),
    ).toBe("PRODUK_BELUM_LENGKAP");
  });

  it("lengkap kecuali harga tetap ditolak; setelah harga disetujui bisa aktif", () => {
    const p = p10Lengkap();
    const kurang = nilaiChecklist(p, null)
      .filter((b) => !b.terpenuhi)
      .map((b) => b.butir);
    expect(kurang).toEqual(["HARGA"]);
    const minta = {
      kunciIdempotensi: KUNCI,
      status: "AKTIF" as const,
      alasan: "Siap jual",
    };
    expect(kodeGalat(() => ubahStatus(p, minta, [], SURYA, WAKTU, TANGGAL))).toBe("PRODUK_BELUM_LENGKAP");
    const usulan = ajukanHarga(p, [], hargaP10(), SURYA, WAKTU, TANGGAL);
    expect(ubahStatus(p, minta, [usulan], SURYA, WAKTU, TANGGAL).status).toBe("AKTIF");
  });

  it("hanya Owner yang mengubah status dan mengonfirmasi checklist", () => {
    const minta = {
      kunciIdempotensi: KUNCI,
      status: "PERLU_VERIFIKASI" as const,
      alasan: "Uji",
    };
    expect(kodeGalat(() => ubahStatus(produk("P10"), minta, [], ANANDA, WAKTU, TANGGAL))).toBe("AKSES_DITOLAK");
    expect(
      kodeGalat(() =>
        konfirmasiButir(produk("P10"), { kunciIdempotensi: KUNCI, butir: "BOM", terpenuhi: true }, ANANDA, WAKTU),
      ),
    ).toBe("AKSES_DITOLAK");
  });

  it("perpindahan status yang tidak sah ditolak", () => {
    const minta = {
      kunciIdempotensi: KUNCI,
      status: "NONAKTIF" as const,
      alasan: "Uji",
    };
    expect(kodeGalat(() => ubahStatus(produk("P10"), minta, [], SURYA, WAKTU, TANGGAL))).toBe("VALIDASI_GAGAL");
  });
});

describe("ubah produk", () => {
  it("Manager boleh mengubah produk draf; Admin tidak", () => {
    const p = produk("P10");
    expect(ubahProduk(p, isiUbah(p, { subkategori: "Vinyl" }), [], ANANDA, WAKTU, TANGGAL).subkategori).toBe("Vinyl");
    expect(kodeGalat(() => ubahProduk(p, isiUbah(p), [], AYURA, WAKTU, TANGGAL))).toBe("AKSES_DITOLAK");
  });

  it("varian tidak bisa dihapus; varian baru diberi id berikutnya", () => {
    const p = produk("P04");
    expect(
      kodeGalat(() => ubahProduk(p, isiUbah(p, { varian: [{ ...p.varian[0] }] }), [], SURYA, WAKTU, TANGGAL)),
    ).toBe("VALIDASI_GAGAL");
    const baru = ubahProduk(
      p,
      isiUbah(p, {
        varian: [
          ...p.varian.map((v) => ({ ...v })),
          {
            id: null,
            nama: "Hoodie DTF",
            spesifikasi: null,
            moq: null,
            kelipatan: null,
            aktif: true,
          },
        ],
      }),
      [],
      SURYA,
      WAKTU,
      TANGGAL,
    );
    expect(baru.varian.map((v) => v.id)).toEqual(["P04-V1", "P04-V2", "P04-V3"]);
  });

  it("mengganti satuan membatalkan konfirmasi konversi", () => {
    const p = konfirmasiButir(
      produk("P10"),
      { kunciIdempotensi: KUNCI, butir: "KONVERSI", terpenuhi: true },
      SURYA,
      WAKTU,
    );
    const baru = ubahProduk(p, isiUbah(p, { satuanProduksi: "M2" }), [], SURYA, WAKTU, TANGGAL);
    expect(baru.konfirmasi.map((k) => k.butir)).not.toContain("KONVERSI");
  });

  it("produk aktif hanya diubah Owner dan harus tetap lengkap", () => {
    const awal = p10Lengkap();
    const usulan = ajukanHarga(awal, [], hargaP10(), SURYA, WAKTU, TANGGAL);
    const aktif = ubahStatus(
      awal,
      { kunciIdempotensi: KUNCI, status: "AKTIF", alasan: "Siap" },
      [usulan],
      SURYA,
      WAKTU,
      TANGGAL,
    );
    expect(kodeGalat(() => ubahProduk(aktif, isiUbah(aktif), [usulan], ANANDA, WAKTU, TANGGAL))).toBe("AKSES_DITOLAK");
    expect(
      kodeGalat(() => ubahProduk(aktif, isiUbah(aktif, { estimasi: null }), [usulan], SURYA, WAKTU, TANGGAL)),
    ).toBe("PRODUK_BELUM_LENGKAP");
  });
});

describe("harga", () => {
  it("usulan Manager tidak berlaku sebelum disetujui Owner (MST-05)", () => {
    const p = produk("P10");
    const usulan = ajukanHarga(p, [], hargaP10(), ANANDA, WAKTU, TANGGAL);
    expect(usulan.status).toBe("MENUNGGU_PERSETUJUAN");
    expect(hargaBerlaku([usulan], TANGGAL)).toBeNull();
    expect(keadaanHarga([usulan], TANGGAL)).toBe("MENUNGGU");
    const disetujui = putuskanHarga(
      p,
      usulan,
      { kunciIdempotensi: KUNCI, keputusan: "SETUJUI", catatan: null },
      SURYA,
      WAKTU,
    );
    expect(hargaBerlaku([disetujui], TANGGAL)?.id).toBe(usulan.id);
  });

  it("usulan kedua ditolak selama masih ada yang menunggu", () => {
    const p = produk("P10");
    const usulan = ajukanHarga(p, [], hargaP10(), ANANDA, WAKTU, TANGGAL);
    expect(kodeGalat(() => ajukanHarga(p, [usulan], hargaP10(), ANANDA, WAKTU, TANGGAL))).toBe(
      "USULAN_HARGA_MASIH_MENUNGGU",
    );
  });

  it("hanya Owner memutuskan, pemohon tidak memutuskan sendiri, keputusan tidak diulang", () => {
    const p = produk("P10");
    const usulan = ajukanHarga(p, [], hargaP10(), ANANDA, WAKTU, TANGGAL);
    const setuju = {
      kunciIdempotensi: KUNCI,
      keputusan: "SETUJUI" as const,
      catatan: null,
    };
    expect(kodeGalat(() => putuskanHarga(p, usulan, setuju, ANANDA, WAKTU))).toBe("AKSES_DITOLAK");
    const dariOwner: UsulanHarga = {
      ...usulan,
      diajukan: { ...usulan.diajukan, oleh: SURYA },
    };
    expect(kodeGalat(() => putuskanHarga(p, dariOwner, setuju, SURYA, WAKTU))).toBe("TIDAK_BOLEH_MENYETUJUI_SENDIRI");
    const sudah = putuskanHarga(p, usulan, setuju, SURYA, WAKTU);
    expect(kodeGalat(() => putuskanHarga(p, sudah, setuju, SURYA, WAKTU))).toBe("PERSETUJUAN_SUDAH_DIPUTUSKAN");
  });

  it("harga dari Owner langsung tercatat disetujui; Admin tidak boleh mengajukan", () => {
    const p = produk("P10");
    expect(ajukanHarga(p, [], hargaP10(), SURYA, WAKTU, TANGGAL).status).toBe("DISETUJUI");
    expect(kodeGalat(() => ajukanHarga(p, [], hargaP10(), AYURA, WAKTU, TANGGAL))).toBe("AKSES_DITOLAK");
  });

  it("harga terjadwal baru berlaku pada tanggalnya; harga lama tetap di riwayat", () => {
    const p = produk("P10");
    const lama = ajukanHarga(p, [], hargaP10(), SURYA, WAKTU, TANGGAL);
    const baru = ajukanHarga(p, [lama], hargaP10({ berlakuMulai: "2026-12-20" }), SURYA, WAKTU, TANGGAL);
    expect(hargaBerlaku([lama, baru], TANGGAL)?.id).toBe(lama.id);
    expect(hargaBerlaku([lama, baru], "2026-12-20")?.id).toBe(baru.id);
  });

  it("tanggal berlaku sebelum hari ini ditolak", () => {
    expect(
      kodeGalat(() => ajukanHarga(produk("P10"), [], hargaP10({ berlakuMulai: "2026-12-10" }), SURYA, WAKTU, TANGGAL)),
    ).toBe("VALIDASI_GAGAL");
  });

  it("rentang wajib mulai dari MOQ, bersambung, dan mencakup semua varian aktif", () => {
    const p04 = produk("P04");
    const tolakan = (tingkat: PermintaanUsulanHarga["tingkat"]): string =>
      kodeGalat(() => {
        periksaTingkat(p04, tingkat);
      });
    // Varian DTF MOQ 2, sablon standar MOQ 12.
    const sah = [
      { idVarian: "P04-V1", jumlahMin: 2, jumlahMaks: null, hargaRp: 1 },
      { idVarian: "P04-V2", jumlahMin: 12, jumlahMaks: null, hargaRp: 1 },
    ];
    expect(tolakan(sah)).toBe("TIDAK_ADA_GALAT");
    expect(tolakan([sah[0]])).toBe("VALIDASI_GAGAL");
    expect(tolakan([{ ...sah[0], jumlahMin: 1 }, sah[1]])).toBe("VALIDASI_GAGAL");
    expect(
      tolakan([
        { idVarian: "P04-V1", jumlahMin: 2, jumlahMaks: 10, hargaRp: 1 },
        { idVarian: "P04-V1", jumlahMin: 12, jumlahMaks: null, hargaRp: 1 },
        sah[1],
      ]),
    ).toBe("VALIDASI_GAGAL");
    expect(
      tolakan([
        { idVarian: "P04-V1", jumlahMin: 2, jumlahMaks: null, hargaRp: 1 },
        { idVarian: "P04-V1", jumlahMin: 20, jumlahMaks: null, hargaRp: 1 },
        sah[1],
      ]),
    ).toBe("VALIDASI_GAGAL");
  });
});
