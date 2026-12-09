import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, periksaIsi, simpanGlobal, waktuWib } from "@/contoh/repositori";
import type { Varian } from "@/kontrak/katalog/kontrak";
import contohDaftar from "@/kontrak/master-produk/contoh/daftar-berhasil.json";
import {
  BUTIR_CHECKLIST,
  skemaIsianVarian,
  skemaPermintaanBuatProduk,
  skemaPermintaanHapusProduk,
  skemaPermintaanTandaiChecklist,
  skemaPermintaanUbahHarga,
  skemaPermintaanUbahProduk,
  skemaPermintaanUbahStatusProduk,
  skemaProdukKelola,
  skemaResponsDaftarProdukKelola,
  skemaRiwayatHarga,
  type IsianVarian,
  type PermintaanBuatProduk,
  type PermintaanHapusProduk,
  type PermintaanTandaiChecklist,
  type PermintaanUbahHarga,
  type PermintaanUbahProduk,
  type PermintaanUbahStatusProduk,
  type ProdukKelola,
  type ResponsAjukanHarga,
  type ResponsRiwayatHarga,
  type RiwayatHarga,
} from "@/kontrak/master-produk/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { repositoriPersetujuan, type RepositoriPersetujuan } from "../../persetujuan/_data/repositori-persetujuan";
import {
  adalahKunciManual,
  bolehPindahStatus,
  checklistLengkap,
  hargaSama,
  KUNCI_MANUAL,
  PERAN_AJUKAN_HARGA,
  PERAN_KELOLA_PRODUK,
  PERAN_LIHAT_KATALOG,
  PERAN_RIWAYAT_HARGA,
  periksaRentangHarga,
  susunChecklist,
  type CentangManual,
} from "./aturan-produk";
import { teksHarga } from "./format-harga";
import { LABEL_STATUS_PRODUK } from "./label-produk";

/**
 * Repositori master produk untuk tahap frontend TASK-023 (F-018, F-019; MST-02, MST-03, MST-05, MST-09).
 * Data awal dari contoh kontrak `master-produk`; setiap jawaban diperiksa skema kontrak. Di tahap backend
 * (TASK-020, TASK-021) antarmuka ini dipenuhi pemanggil API `/api/v1/master/produk`.
 *
 * Perubahan harga dari Manager dan Admin diajukan ke antrean persetujuan contoh. Harga varian baru diganti saat
 * permintaannya DISETUJUI; status permintaan diselaraskan setiap kali data dibaca, sama seperti backend nanti
 * memeriksa persetujuan sebelum memakai harga (MST-05).
 */
export interface RepositoriMasterProduk {
  daftar(pelaku: Pelaku): Promise<HasilApi<ProdukKelola[]>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<ProdukKelola>>;
  buat(pelaku: Pelaku, isi: PermintaanBuatProduk): Promise<HasilApi<ProdukKelola>>;
  ubah(pelaku: Pelaku, id: string, isi: PermintaanUbahProduk): Promise<HasilApi<ProdukKelola>>;
  buatVarian(pelaku: Pelaku, id: string, isi: IsianVarian): Promise<HasilApi<ProdukKelola>>;
  ubahVarian(pelaku: Pelaku, id: string, varianId: string, isi: IsianVarian): Promise<HasilApi<ProdukKelola>>;
  tandaiChecklist(pelaku: Pelaku, id: string, kunci: string, isi: PermintaanTandaiChecklist): Promise<HasilApi<ProdukKelola>>;
  ubahStatus(pelaku: Pelaku, id: string, isi: PermintaanUbahStatusProduk): Promise<HasilApi<ProdukKelola>>;
  hapus(pelaku: Pelaku, id: string, isi: PermintaanHapusProduk): Promise<HasilApi<{ id: string }>>;
  ajukanHarga(pelaku: Pelaku, id: string, varianId: string, isi: PermintaanUbahHarga): Promise<HasilApi<ResponsAjukanHarga>>;
  riwayatHarga(pelaku: Pelaku, id: string): Promise<HasilApi<ResponsRiwayatHarga>>;
}

/** Produk tersimpan: data kelola tanpa bagian yang dihitung (checklist, adaHarga, harga menunggu). */
interface ProdukSimpan {
  data: Omit<ProdukKelola, "checklist" | "adaHarga" | "varian"> & { varian: Varian[] };
  manual: CentangManual;
}

interface EntriRiwayat {
  produkId: string;
  riwayat: RiwayatHarga;
}

/** Riwayat awal data contoh: setiap harga rekaan (N31) dicatat sebagai harga awal yang ditetapkan Owner. */
export const WAKTU_HARGA_AWAL = "2026-12-01T09:00:00+07:00";
const ALASAN_HARGA_AWAL = "Harga awal data contoh (keputusan N31).";

const PESAN_PRODUK_TIDAK_ADA = "Produk tidak ditemukan.";
const PESAN_VARIAN_TIDAK_ADA = "Varian tidak ditemukan.";

function seragam(teks: string): string {
  return teks.trim().toLocaleLowerCase("id");
}

function potonganId(teks: string): string {
  const hasil = teks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return hasil === "" ? "varian" : hasil;
}

/** Salinan objek tanpa kunci tertentu (bagian yang dihitung ulang, bukan disimpan). */
function tanpa<T extends object, K extends keyof T & string>(objek: T, ...kunci: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(objek).filter(([k]) => !(kunci as string[]).includes(k))) as Omit<T, K>;
}

function dataAwal(): { produk: Map<string, ProdukSimpan>; riwayat: EntriRiwayat[] } {
  const produk = new Map<string, ProdukSimpan>();
  const riwayat: EntriRiwayat[] = [];
  for (const p of skemaResponsDaftarProdukKelola.parse(contohDaftar).produk) {
    const { checklist, varian } = p;
    const sisa = tanpa(p, "checklist", "adaHarga", "varian");
    const manual = Object.fromEntries(
      checklist.filter((c) => adalahKunciManual(c.kunci)).map((c) => [c.kunci, { terpenuhi: c.terpenuhi, catatan: c.catatan }]),
    ) as CentangManual;
    produk.set(p.id, { data: { ...sisa, varian: varian.map((v) => tanpa(v, "hargaMenunggu")) }, manual });
    for (const v of varian) {
      if (v.harga === null) continue;
      riwayat.push({
        produkId: p.id,
        riwayat: {
          id: `rwh-awal-${v.id}`,
          varianId: v.id,
          varianNama: v.nama,
          hargaLama: null,
          hargaBaru: v.harga,
          status: "BERLAKU",
          alasan: ALASAN_HARGA_AWAL,
          pemohon: { id: "usr-surya", nama: "Surya", peran: "OWNER" },
          diajukan: WAKTU_HARGA_AWAL,
          persetujuan: null,
          diputuskan: null,
          berlakuSejak: WAKTU_HARGA_AWAL,
        },
      });
    }
  }
  return { produk, riwayat };
}

function manualKosong(): CentangManual {
  return Object.fromEntries(KUNCI_MANUAL.map((k) => [k, { terpenuhi: false, catatan: null }])) as CentangManual;
}

export interface OpsiRepositoriMasterProduk {
  persetujuan: RepositoriPersetujuan;
  sekarang?: () => Date;
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriMasterProduk}. */
export function buatRepositoriMasterProdukContoh({
  persetujuan,
  sekarang = () => new Date(),
}: OpsiRepositoriMasterProduk): RepositoriMasterProduk {
  const { produk, riwayat } = dataAwal();
  let nomorRiwayat = 0;

  function menungguUntuk(varianId: string): EntriRiwayat | undefined {
    return riwayat.find((e) => e.riwayat.varianId === varianId && e.riwayat.status === "MENUNGGU");
  }

  /** Bentuk kontrak: checklist, adaHarga, dan harga menunggu dihitung dari data tersimpan dan riwayat. */
  /**
   * `lihatUsulan`: usulan harga yang menunggu (harga, nomor, pemohon) hanya untuk peran alur harga; peran lain
   * seperti Periklanan hanya melihat harga yang berlaku (keputusan N34d).
   */
  function susun(s: ProdukSimpan, lihatUsulan = true): ProdukKelola {
    const varian = s.data.varian.map((v) => {
      const m = menungguUntuk(v.id)?.riwayat;
      const hargaMenunggu =
        m === undefined || m.persetujuan === null
          ? null
          : { harga: m.hargaBaru, persetujuan: m.persetujuan, pemohon: m.pemohon, diajukan: m.diajukan };
      return { ...v, hargaMenunggu };
    });
    const checklist = susunChecklist(
      { ...s.data, varian: varian.map((v) => ({ ...v, menunggu: v.hargaMenunggu !== null })) },
      s.manual,
    );
    const tampil = lihatUsulan ? varian : varian.map((v) => ({ ...v, hargaMenunggu: null }));
    return skemaProdukKelola.parse(
      structuredClone({ ...s.data, adaHarga: varian.some((v) => v.harga !== null), checklist, varian: tampil }),
    );
  }

  /**
   * Terapkan keputusan antrean persetujuan pada usulan harga yang masih menunggu. Disetujui: harga baru berlaku
   * sejak waktu keputusan akhir. Ditolak: harga lama tetap, alasan penolakan disalin ke riwayat.
   */
  async function selaraskan(): Promise<void> {
    for (const entri of riwayat.filter((e) => e.riwayat.status === "MENUNGGU")) {
      const r = entri.riwayat;
      if (r.persetujuan === null) continue;
      const p = await persetujuan.bacaUntukModul(r.persetujuan.id);
      if (p === null || p.status === "MENUNGGU" || r.status !== "MENUNGGU") continue;
      const penentu = [...p.langkah].reverse().find((l) => l.status === "SETUJU" || l.status === "TOLAK");
      if (penentu === undefined || penentu.oleh === null || penentu.waktu === null) continue;
      if (p.status === "DISETUJUI") {
        const v = produk.get(entri.produkId)?.data.varian.find((x) => x.id === r.varianId);
        if (v !== undefined) v.harga = structuredClone(r.hargaBaru);
        entri.riwayat = skemaRiwayatHarga.parse({
          ...r,
          status: "BERLAKU",
          diputuskan: { oleh: penentu.oleh, waktu: penentu.waktu, alasan: null },
          berlakuSejak: penentu.waktu,
        });
      } else {
        entri.riwayat = skemaRiwayatHarga.parse({
          ...r,
          status: "DITOLAK",
          diputuskan: { oleh: penentu.oleh, waktu: penentu.waktu, alasan: penentu.alasan },
        });
      }
    }
  }

  function cariProduk(id: string) {
    const s = produk.get(id);
    return s === undefined ? gagal("TIDAK_DITEMUKAN", PESAN_PRODUK_TIDAK_ADA) : { ok: true as const, simpan: s };
  }

  /** Pintu bersama tindakan kelola: hanya Owner (N18a), lalu produk harus ada. */
  async function siapKelola(pelaku: Pelaku, id: string) {
    if (!PERAN_KELOLA_PRODUK.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
    await selaraskan();
    return cariProduk(id);
  }

  function namaVarianDipakai(s: ProdukSimpan, nama: string, kecuali?: string): boolean {
    return s.data.varian.some((v) => v.id !== kecuali && seragam(v.nama) === seragam(nama));
  }

  function idVarianBaru(kode: string, nama: string): string {
    const dasar = `var-${kode.toLowerCase()}-${potonganId(nama)}`;
    const terpakai = new Set([...produk.values()].flatMap((s) => s.data.varian.map((v) => v.id)));
    let id = dasar;
    for (let n = 2; terpakai.has(id); n += 1) id = `${dasar}-${String(n)}`;
    return id;
  }

  function catatRiwayat(produkId: string, r: Omit<RiwayatHarga, "id">): RiwayatHarga {
    nomorRiwayat += 1;
    const baru = skemaRiwayatHarga.parse({ id: `rwh-${String(nomorRiwayat).padStart(4, "0")}`, ...r });
    riwayat.push({ produkId, riwayat: baru });
    return baru;
  }

  return {
    async daftar(pelaku) {
      if (!PERAN_LIHAT_KATALOG.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      await selaraskan();
      const lihatUsulan = PERAN_RIWAYAT_HARGA.has(pelaku.peran);
      return berhasil([...produk.values()].map((p) => susun(p, lihatUsulan)).sort((a, b) => a.kode.localeCompare(b.kode)));
    },

    async detail(pelaku, id) {
      if (!PERAN_LIHAT_KATALOG.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      await selaraskan();
      const siap = cariProduk(id);
      return siap.ok ? berhasil(susun(siap.simpan, PERAN_RIWAYAT_HARGA.has(pelaku.peran))) : siap;
    },

    async buat(pelaku, isi) {
      if (!PERAN_KELOLA_PRODUK.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      await selaraskan();
      const cek = periksaIsi(skemaPermintaanBuatProduk, isi);
      if (!cek.ok) return cek;
      const { kode, varianAwal, ...data } = cek.data;
      const pemilik = [...produk.values()].find((s) => s.data.kode === kode);
      if (pemilik !== undefined) {
        return gagal("KODE_PRODUK_SUDAH_DIPAKAI", `Kode ${kode} sudah dipakai ${pemilik.data.nama}.`);
      }
      const id = `prd-${kode.toLowerCase()}`;
      const simpan: ProdukSimpan = {
        data: {
          id,
          kode,
          jalur: kode.startsWith("P") ? "CETAK" : "PROYEK",
          status: "DRAF",
          dipakaiTransaksi: false,
          alasanNonaktif: null,
          ...data,
          varian: [{ id: idVarianBaru(kode, varianAwal.nama), ...varianAwal, harga: null }],
        },
        manual: manualKosong(),
      };
      const hasil = susun(simpan);
      produk.set(id, simpan);
      return berhasil(hasil, 201);
    },

    async ubah(pelaku, id, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      const cek = periksaIsi(skemaPermintaanUbahProduk, isi);
      if (!cek.ok) return cek;
      const data = siap.simpan.data;
      if (cek.data.satuanJual !== data.satuanJual) {
        // Harga dan riwayat harga dibaca per satuan jual; mengganti satuan diam-diam mengubah arti harga (MST-05).
        const berharga = data.varian.filter((v) => v.harga !== null || menungguUntuk(v.id) !== undefined);
        if (berharga.length > 0) {
          return gagal(
            "SATUAN_JUAL_SUDAH_BERHARGA",
            `Satuan jual ${data.satuanJual} tidak bisa diganti karena varian ${berharga.map((v) => v.nama).join(", ")} sudah punya harga atau usulan harga.`,
          );
        }
      }
      Object.assign(data, cek.data);
      return berhasil(susun(siap.simpan));
    },

    async buatVarian(pelaku, id, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      const cek = periksaIsi(skemaIsianVarian, isi);
      if (!cek.ok) return cek;
      if (namaVarianDipakai(siap.simpan, cek.data.nama)) return gagal("VARIAN_SUDAH_ADA", `Varian ${cek.data.nama} sudah ada.`);
      siap.simpan.data.varian.push({ id: idVarianBaru(siap.simpan.data.kode, cek.data.nama), ...cek.data, harga: null });
      return berhasil(susun(siap.simpan), 201);
    },

    async ubahVarian(pelaku, id, varianId, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      const v = siap.simpan.data.varian.find((x) => x.id === varianId);
      if (v === undefined) return gagal("TIDAK_DITEMUKAN", PESAN_VARIAN_TIDAK_ADA);
      const cek = periksaIsi(skemaIsianVarian, isi);
      if (!cek.ok) return cek;
      if (namaVarianDipakai(siap.simpan, cek.data.nama, varianId)) {
        return gagal("VARIAN_SUDAH_ADA", `Varian ${cek.data.nama} sudah ada.`);
      }
      // MOQ baru tidak boleh membuat jumlah kecil yang sah kehilangan harga (harga berlaku maupun yang menunggu).
      for (const harga of [v.harga, menungguUntuk(varianId)?.riwayat.hargaBaru ?? null]) {
        const salah = harga === null ? null : periksaRentangHarga(harga, cek.data.moq);
        if (salah !== null) return gagal("VALIDASI_GAGAL", `MOQ baru tidak cocok dengan daftar harga: ${salah} Ubah harganya dulu.`);
      }
      Object.assign(v, cek.data);
      return berhasil(susun(siap.simpan));
    },

    async tandaiChecklist(pelaku, id, kunci, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      if (!BUTIR_CHECKLIST.some((b) => b.kunci === kunci)) return gagal("TIDAK_DITEMUKAN", "Butir checklist tidak dikenal.");
      if (!adalahKunciManual(kunci)) return gagal("CHECKLIST_OTOMATIS");
      const cek = periksaIsi(skemaPermintaanTandaiChecklist, isi);
      if (!cek.ok) return cek;
      siap.simpan.manual[kunci] = { terpenuhi: cek.data.terpenuhi, catatan: cek.data.catatan };
      return berhasil(susun(siap.simpan));
    },

    async ubahStatus(pelaku, id, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      const cek = periksaIsi(skemaPermintaanUbahStatusProduk, isi);
      if (!cek.ok) return cek;
      const { data } = siap.simpan;
      const ke = cek.data.status;
      if (!bolehPindahStatus(data.status, ke)) {
        return gagal(
          "STATUS_PRODUK_TIDAK_SESUAI",
          `Produk berstatus ${LABEL_STATUS_PRODUK[data.status]} tidak bisa diubah menjadi ${LABEL_STATUS_PRODUK[ke]}.`,
        );
      }
      if (ke === "AKTIF") {
        const checklist = susun(siap.simpan).checklist;
        if (!checklistLengkap(checklist)) {
          const kurang = checklist.filter((c) => !c.terpenuhi);
          return gagal("CHECKLIST_BELUM_LENGKAP", `Checklist aktivasi belum lengkap: ${kurang.map((c) => c.label).join("; ")}.`);
        }
      }
      data.status = ke;
      data.alasanNonaktif = ke === "NONAKTIF" ? cek.data.alasan : null;
      return berhasil(susun(siap.simpan));
    },

    async hapus(pelaku, id, isi) {
      const siap = await siapKelola(pelaku, id);
      if (!siap.ok) return siap;
      const cek = periksaIsi(skemaPermintaanHapusProduk, isi);
      if (!cek.ok) return cek;
      const { data } = siap.simpan;
      if (data.dipakaiTransaksi) return gagal("PRODUK_SUDAH_DIPAKAI");
      if (data.status !== "DRAF") {
        return gagal(
          "STATUS_PRODUK_TIDAK_SESUAI",
          `Hanya produk berstatus Draf yang bisa dihapus. Produk ${LABEL_STATUS_PRODUK[data.status].toLowerCase()} dinonaktifkan saja.`,
        );
      }
      const menunggu = riwayat.find((e) => e.produkId === id && e.riwayat.status === "MENUNGGU")?.riwayat.persetujuan ?? null;
      if (menunggu !== null) {
        return gagal("PERSETUJUAN_SUDAH_DIAJUKAN", `Usulan harga ${menunggu.nomor} untuk produk ini masih menunggu keputusan.`);
      }
      produk.delete(id);
      for (let i = riwayat.length - 1; i >= 0; i -= 1) if (riwayat[i].produkId === id) riwayat.splice(i, 1);
      return berhasil({ id });
    },

    async ajukanHarga(pelaku, id, varianId, isi) {
      if (!PERAN_AJUKAN_HARGA.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      await selaraskan();
      const siap = cariProduk(id);
      if (!siap.ok) return siap;
      const { data } = siap.simpan;
      const v = data.varian.find((x) => x.id === varianId);
      if (v === undefined) return gagal("TIDAK_DITEMUKAN", PESAN_VARIAN_TIDAK_ADA);
      const cek = periksaIsi(skemaPermintaanUbahHarga, isi);
      if (!cek.ok) return cek;
      if (data.status === "NONAKTIF") {
        return gagal("STATUS_PRODUK_TIDAK_SESUAI", "Produk nonaktif tidak bisa diubah harganya. Aktifkan dulu produknya.");
      }
      const salah = periksaRentangHarga(cek.data.harga, v.moq);
      if (salah !== null) return gagal("VALIDASI_GAGAL", salah);
      const menunggu = menungguUntuk(varianId)?.riwayat.persetujuan ?? null;
      if (menunggu !== null) {
        return gagal("PERSETUJUAN_SUDAH_DIAJUKAN", `Usulan harga ${menunggu.nomor} untuk varian ini masih menunggu keputusan.`);
      }
      if (hargaSama(cek.data.harga, v.harga)) return gagal("VALIDASI_GAGAL", "Harga baru sama dengan harga yang berlaku.");

      const waktu = waktuWib(sekarang());
      const hargaLama = structuredClone(v.harga);
      const pemohon = { id: pelaku.id, nama: pelaku.nama, peran: pelaku.peran };
      const label = `${data.kode} ${data.nama} · ${v.nama}`;
      const pengajuan = await persetujuan.ajukan(pelaku, {
        jenis: "PERUBAHAN_HARGA",
        ringkasan: `Perubahan harga ${label}`,
        nominalRp: null,
        rujukan: { jenis: "VARIAN_PRODUK", id: varianId, nomor: `${data.kode} · ${v.nama}` },
        rincian: [
          { label: "Produk", nilai: label },
          { label: "Harga lama", nilai: teksHarga(hargaLama, data.satuanJual) },
          { label: "Harga baru", nilai: teksHarga(cek.data.harga, data.satuanJual) },
          { label: "Alasan pemohon", nilai: cek.data.alasan },
        ],
        lampiran: [],
      });
      if (!pengajuan.ok) return pengajuan;

      const dasar = { varianId, varianNama: v.nama, hargaLama, hargaBaru: cek.data.harga, alasan: cek.data.alasan, pemohon, diajukan: waktu };
      if (!pengajuan.data.perluPersetujuan) {
        // Owner sebagai pemohon (N29e): langsung berlaku, tetap tercatat di riwayat.
        v.harga = structuredClone(cek.data.harga);
        catatRiwayat(id, { ...dasar, status: "BERLAKU", persetujuan: null, diputuskan: null, berlakuSejak: waktu });
        return berhasil({ produk: susun(siap.simpan), pengajuan: { perluPersetujuan: false, berlakuSejak: waktu } });
      }
      const rujukan = { id: pengajuan.data.id, nomor: pengajuan.data.nomor };
      catatRiwayat(id, { ...dasar, status: "MENUNGGU", persetujuan: rujukan, diputuskan: null, berlakuSejak: null });
      return berhasil({ produk: susun(siap.simpan), pengajuan: { perluPersetujuan: true, persetujuan: rujukan } });
    },

    async riwayatHarga(pelaku, id) {
      if (!PERAN_RIWAYAT_HARGA.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      await selaraskan();
      const siap = cariProduk(id);
      if (!siap.ok) return siap;
      const { data } = siap.simpan;
      const isi = riwayat
        .filter((e) => e.produkId === id)
        .map((e) => e.riwayat)
        .sort((a, b) => b.diajukan.localeCompare(a.diajukan) || b.id.localeCompare(a.id));
      return berhasil(structuredClone({ produk: { id: data.id, kode: data.kode, nama: data.nama }, riwayat: isi }));
    },
  };
}

/** Repositori yang dipakai layar: satu per proses server, berbagi antrean dengan layar Persetujuan. */
export function repositoriMasterProduk(): RepositoriMasterProduk {
  return simpanGlobal("dad:repositori-master-produk", () => buatRepositoriMasterProdukContoh({ persetujuan: repositoriPersetujuan() }));
}
