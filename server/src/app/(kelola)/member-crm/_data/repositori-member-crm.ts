import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, jadikanJanji, simpanGlobal, type Sinkron } from "@/contoh/repositori";
import contohKampanye from "@/kontrak/member-crm/contoh/kampanye-berhasil.json";
import contohDetail from "@/kontrak/member-crm/contoh/detail-pelanggan-berhasil.json";
import contohFunnel from "@/kontrak/member-crm/contoh/funnel-berhasil.json";
import contohPelanggan from "@/kontrak/member-crm/contoh/pelanggan-berhasil.json";
import contohPersetujuan from "@/kontrak/member-crm/contoh/persetujuan-berhasil.json";
import contohProgram from "@/kontrak/member-crm/contoh/program-belum-diatur.json";
import {
  skemaEntriPersetujuan,
  skemaFunnel,
  skemaKampanye,
  skemaPelangganCrm,
  skemaPermintaanBuatKampanye,
  skemaPermintaanSaran,
  skemaPermintaanSetujuiKampanye,
  skemaPermintaanSimpanProgram,
  skemaProgramStaf,
  type DetailPelangganCrm,
  type Funnel,
  type Kampanye,
  type PelangganCrm,
  type PermintaanBuatKampanye,
  type PermintaanSaran,
  type PermintaanSimpanProgram,
  type ProgramStaf,
  type PusatPersetujuan,
  type SaranKampanye,
  type Segmen,
} from "@/kontrak/member-crm/kontrak";
import {
  bolehCrm,
  buatDrafKampanye,
  hitungSegmen,
  pusatPersetujuan,
  saranKampanye,
  segarkanPenerima,
  segmenPelanggan,
  setujuiKampanye,
  simpanProgram,
} from "@/modul/member/crm";
import { GalatToko } from "@/modul/toko/galat";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Repositori panel member dan CRM. Sekarang data contoh di memori (tahap frontend TASK-133); nanti diganti
 * pemanggil `/api/v1/staf/member/*` (TASK-136 sampai TASK-138) tanpa mengubah layar.
 */
export interface RepositoriMemberCrm {
  program(pelaku: Pelaku): Promise<HasilApi<ProgramStaf>>;
  simpanProgram(pelaku: Pelaku, isi: PermintaanSimpanProgram): Promise<HasilApi<ProgramStaf>>;
  pelanggan(pelaku: Pelaku): Promise<HasilApi<PelangganCrm[]>>;
  detailPelanggan(pelaku: Pelaku, id: string): Promise<HasilApi<DetailPelangganCrm>>;
  segmen(pelaku: Pelaku): Promise<HasilApi<Segmen[]>>;
  persetujuan(pelaku: Pelaku): Promise<HasilApi<PusatPersetujuan>>;
  kampanye(pelaku: Pelaku): Promise<HasilApi<Kampanye[]>>;
  buatKampanye(pelaku: Pelaku, isi: PermintaanBuatKampanye): Promise<HasilApi<Kampanye>>;
  setujuiKampanye(pelaku: Pelaku, id: string, kunciIdempotensi: string): Promise<HasilApi<Kampanye>>;
  saran(pelaku: Pelaku, isi: PermintaanSaran): Promise<HasilApi<SaranKampanye>>;
  funnel(pelaku: Pelaku, periode: string): Promise<HasilApi<Funnel>>;
}

/** Ubah galat aturan menjadi hasil API; galat lain tetap dilempar agar tidak tertelan diam-diam. */
function jalankan<T>(kerja: () => T): HasilApi<T> {
  try {
    return berhasil(kerja());
  } catch (e) {
    if (e instanceof GalatToko) return gagal(e.kode, e.message);
    throw e;
  }
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriMemberCrm}. */
export function buatRepositoriMemberCrmContoh(sekarang: () => Date = () => new Date()): RepositoriMemberCrm {
  let program = skemaProgramStaf.parse(contohProgram.program);
  const pelanggan = contohPelanggan.pelanggan.map((p) => skemaPelangganCrm.parse(p));
  const riwayat = contohPersetujuan.persetujuan.riwayat.map((r) => skemaEntriPersetujuan.parse(r));
  const kampanye = contohKampanye.kampanye.map((k) => skemaKampanye.parse(k));
  /** Kunci idempotensi → hasil; kiriman ulang mengembalikan hasil pertama tanpa mengubah apa pun. */
  const kunciTerpakai = new Map<string, unknown>();
  let urutKampanye = kampanye.length;

  function sekali<T>(kunci: string, kerja: () => HasilApi<T>): HasilApi<T> {
    if (kunciTerpakai.has(kunci)) return berhasil(structuredClone(kunciTerpakai.get(kunci) as T));
    const hasil = kerja();
    if (hasil.ok) kunciTerpakai.set(kunci, structuredClone(hasil.data));
    return hasil;
  }

  function hanyaCrm<T>(pelaku: Pelaku, kerja: () => HasilApi<T>): HasilApi<T> {
    return bolehCrm(pelaku) ? kerja() : gagal("AKSES_DITOLAK");
  }

  const sinkron: Sinkron<RepositoriMemberCrm> = {
    program: (pelaku) => hanyaCrm(pelaku, () => berhasil(structuredClone(program))),

    simpanProgram(pelaku, isi) {
      const cek = skemaPermintaanSimpanProgram.safeParse(isi);
      if (!cek.success) return gagal("VALIDASI_GAGAL", cek.error.issues.at(0)?.message);
      return hanyaCrm(pelaku, () =>
        sekali(cek.data.kunciIdempotensi, () =>
          jalankan(() => {
            program = simpanProgram(program, cek.data, pelaku, sekarang().toISOString());
            return structuredClone(program);
          }),
        ),
      );
    },

    pelanggan: (pelaku) => hanyaCrm(pelaku, () => berhasil(structuredClone(pelanggan))),

    detailPelanggan(pelaku, id) {
      return hanyaCrm(pelaku, () => {
        const p = pelanggan.find((x) => x.id === id);
        if (p === undefined) return gagal("TIDAK_DITEMUKAN", "Pelanggan tidak ditemukan.");
        // Pesanan contoh hanya ada untuk pelanggan DEMO B; lainnya kosong sampai sambungan server.
        return berhasil({
          pelanggan: structuredClone(p),
          segmen: segmenPelanggan(p),
          riwayatPersetujuan: riwayat.filter((r) => r.idPelanggan === id),
          pesanan: id === contohDetail.pelanggan.id ? (structuredClone(contohDetail.pesanan) as DetailPelangganCrm["pesanan"]) : [],
        });
      });
    },

    segmen: (pelaku) => hanyaCrm(pelaku, () => berhasil(hitungSegmen(pelanggan))),

    persetujuan: (pelaku) => hanyaCrm(pelaku, () => berhasil(pusatPersetujuan(pelanggan, riwayat))),

    kampanye: (pelaku) =>
      hanyaCrm(pelaku, () =>
        berhasil(
          [...kampanye]
            .sort((a, b) => b.disusun.pada.localeCompare(a.disusun.pada))
            .map((k) => segarkanPenerima(structuredClone(k), pelanggan)),
        ),
      ),

    buatKampanye(pelaku, isi) {
      const cek = skemaPermintaanBuatKampanye.safeParse(isi);
      if (!cek.success) return gagal("VALIDASI_GAGAL", cek.error.issues.at(0)?.message);
      return hanyaCrm(pelaku, () =>
        sekali(cek.data.kunciIdempotensi, () =>
          jalankan(() => {
            urutKampanye += 1;
            const id = `DEMO-KMP-${String(urutKampanye).padStart(3, "0")}`;
            const baru = buatDrafKampanye(cek.data, pelaku, sekarang().toISOString(), id, pelanggan, true);
            kampanye.push(baru);
            return structuredClone(baru);
          }),
        ),
      );
    },

    setujuiKampanye(pelaku, id, kunciIdempotensi) {
      const cek = skemaPermintaanSetujuiKampanye.safeParse({ kunciIdempotensi });
      if (!cek.success) return gagal("VALIDASI_GAGAL");
      return hanyaCrm(pelaku, () =>
        sekali(kunciIdempotensi, () => {
          const i = kampanye.findIndex((k) => k.id === id);
          if (i < 0) return gagal("TIDAK_DITEMUKAN", "Kampanye tidak ditemukan.");
          return jalankan(() => {
            const baru = setujuiKampanye(kampanye[i], pelaku, sekarang().toISOString(), pelanggan);
            kampanye[i] = baru;
            return structuredClone(baru);
          });
        }),
      );
    },

    saran(pelaku, isi) {
      const cek = skemaPermintaanSaran.safeParse(isi);
      if (!cek.success) return gagal("VALIDASI_GAGAL");
      return hanyaCrm(pelaku, () => jalankan(() => saranKampanye(cek.data, pelaku)));
    },

    funnel(pelaku, periode) {
      return hanyaCrm(pelaku, () => {
        if (!/^\d{4}-\d{2}$/.test(periode)) return gagal("VALIDASI_GAGAL", "Periode tidak valid.");
        const contoh = skemaFunnel.parse(contohFunnel.funnel);
        // Data contoh hanya untuk satu periode; periode lain tampil sebagai belum diukur, bukan angka tebakan.
        if (periode === contoh.periode) return berhasil(contoh);
        return berhasil({
          periode,
          demo: true,
          tahap: contoh.tahap.map((t) => ({ ...t, jenis: "BELUM_DIUKUR" as const, nilai: null, sumber: "Belum ada data contoh untuk periode ini." })),
        });
      });
    },
  };
  return jadikanJanji<RepositoriMemberCrm>(sinkron);
}

export function repositoriMemberCrm(): RepositoriMemberCrm {
  return simpanGlobal("dad:repositori-member-crm", () => buatRepositoriMemberCrmContoh());
}
