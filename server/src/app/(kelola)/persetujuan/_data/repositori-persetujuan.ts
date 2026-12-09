import { z } from "zod";
import type { HasilApi } from "@/contoh/jenis";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/persetujuan/contoh/daftar-berhasil.json";
import {
  skemaJenisPersetujuan,
  skemaPermintaanKeputusan,
  skemaPermintaanPersetujuan,
  type LangkahPersetujuan,
  type PermintaanKeputusan,
  type PermintaanPersetujuan,
} from "@/kontrak/persetujuan/kontrak";
import { susunLangkah } from "@/modul/persetujuan/aturan";
import type { Pelaku } from "../../_umum/peran-contoh";

/**
 * Repositori antrean persetujuan untuk tahap frontend TASK-018 (F-016; APV-01, APV-02).
 * Data awal dari contoh kontrak; setiap jawaban diperiksa skema kontrak. Di tahap backend (TASK-016)
 * antarmuka ini dipenuhi pemanggil API `/api/v1/persetujuan`.
 */
export interface RepositoriPersetujuan {
  daftar(pelaku: Pelaku): Promise<HasilApi<PermintaanPersetujuan[]>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<PermintaanPersetujuan>>;
  putuskan(pelaku: Pelaku, id: string, isi: PermintaanKeputusan): Promise<HasilApi<PermintaanPersetujuan>>;
  /**
   * Ajukan permintaan dari modul lain, meniru `ajukanPersetujuan` di server (TASK-016): Owner tidak masuk
   * antrean (N29e), satu objek hanya boleh punya satu permintaan menunggu per jenis (N29g).
   */
  ajukan(pelaku: Pelaku, isi: IsiPengajuanContoh): Promise<HasilApi<HasilPengajuanContoh>>;
  /** Status permintaan untuk modul pemanggil (misalnya master produk), tanpa saringan peran penampil. */
  bacaUntukModul(id: string): Promise<PermintaanPersetujuan | null>;
}

/** Isi pengajuan dari modul pemanggil; `rujukan.id` dipakai memeriksa permintaan ganda, tidak ditampilkan. */
export const skemaIsiPengajuanContoh = z
  .object({
    jenis: skemaJenisPersetujuan,
    ringkasan: z.string().trim().min(1).max(200),
    nominalRp: z.int().min(0).nullable(),
    rujukan: z
      .object({ jenis: z.string().min(1), id: z.string().min(1), nomor: z.string().trim().min(1).max(100) })
      .strict()
      .nullable(),
    rincian: z.array(z.object({ label: z.string().trim().min(1), nilai: z.string().trim().min(1) }).strict()).max(30),
    lampiran: z.array(z.object({ nama: z.string().min(1), url: z.string().min(1) }).strict()).max(20),
  })
  .strict();

export type IsiPengajuanContoh = z.infer<typeof skemaIsiPengajuanContoh>;

export type HasilPengajuanContoh =
  | { perluPersetujuan: false; sebab: "PEMOHON_OWNER" }
  | { perluPersetujuan: true; id: string; nomor: string; status: "MENUNGGU" };

/** Peran yang boleh membuka antrean (keputusan N16). */
const PERAN_ANTREAN = new Set<Pelaku["peran"]>(["OWNER", "MANAGER", "ADMIN"]);

/** Admin hanya melihat permintaan yang ia ajukan; Owner dan Manager melihat semua. */
function terlihat(pelaku: Pelaku, p: PermintaanPersetujuan): boolean {
  return pelaku.peran !== "ADMIN" || p.pemohon.id === pelaku.id;
}

/**
 * Apakah `pelaku` boleh memutuskan `langkah` yang sedang menunggu.
 * Pemeriksaan "pemohon bukan pemutus" dan status permintaan sudah dilakukan sebelum fungsi ini dipanggil.
 */
export function bolehMemutuskan(pelaku: Pelaku, langkah: LangkahPersetujuan): boolean {
  // Keputusan N17: Owner boleh memutuskan langkah mana pun (misalnya saat Manager berhalangan);
  // peran lain hanya langkah yang ditujukan ke perannya.
  return pelaku.peran === "OWNER" || pelaku.peran === langkah.peranPenyetuju;
}

function dataAwal(): Map<string, PermintaanPersetujuan> {
  return new Map(contohDaftar.permintaan.map((p) => [p.id, skemaPermintaanPersetujuan.parse(p)]));
}

/** Repositori baru dengan data awal segar; dipakai tes. Layar memakai {@link repositoriPersetujuan}. */
export function buatRepositoriPersetujuanContoh(sekarang: () => Date = () => new Date()): RepositoriPersetujuan {
  const data = dataAwal();
  /** Id objek rujukan per permintaan (kontrak hanya menampilkan jenis dan nomornya). */
  const idRujukan = new Map<string, string>();

  function nomorBerikutnya(): number {
    const angka = [...data.values()].map((p) => Number(/(\d+)$/.exec(p.nomor)?.[1] ?? 0));
    return Math.max(0, ...angka) + 1;
  }

  /** Pintu bersama: peran boleh membuka antrean, dan permintaan ada serta terlihat oleh pelaku. */
  function cari(pelaku: Pelaku, id: string) {
    if (!PERAN_ANTREAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
    const p = data.get(id);
    // Permintaan orang lain bagi Admin diperlakukan seolah tidak ada, agar keberadaannya tidak bocor.
    if (!p || !terlihat(pelaku, p)) return gagal("TIDAK_DITEMUKAN");
    return { ok: true as const, permintaan: p };
  }

  const sinkron: Sinkron<RepositoriPersetujuan> = {
    daftar(pelaku) {
      if (!PERAN_ANTREAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      const hasil = [...data.values()]
        .filter((p) => terlihat(pelaku, p))
        .sort((a, b) => b.diajukan.localeCompare(a.diajukan));
      return berhasil(structuredClone(hasil));
    },

    detail(pelaku, id) {
      const siap = cari(pelaku, id);
      if (!siap.ok) return siap;
      return berhasil(structuredClone(siap.permintaan));
    },

    putuskan(pelaku, id, isi) {
      const cek = periksaIsi(skemaPermintaanKeputusan, isi);
      if (!cek.ok) return cek;
      const siap = cari(pelaku, id);
      if (!siap.ok) return siap;
      // Admin hanya memantau permintaannya; memutuskan hanya Owner dan Manager (keputusan N16).
      if (pelaku.peran === "ADMIN") return gagal("AKSES_DITOLAK");
      const p = siap.permintaan;
      if (p.status !== "MENUNGGU") return gagal("PERSETUJUAN_SUDAH_DIPUTUSKAN");
      if (p.pemohon.id === pelaku.id) return gagal("TIDAK_BOLEH_MENYETUJUI_SENDIRI");

      const aktif = p.langkah.find((l) => l.status === "MENUNGGU");
      if (aktif === undefined) return gagal("PERSETUJUAN_SUDAH_DIPUTUSKAN");
      if (!bolehMemutuskan(pelaku, aktif)) return gagal("AKSES_DITOLAK");
      const indeks = p.langkah.indexOf(aktif);

      const tolak = cek.data.keputusan === "TOLAK";
      const langkah = p.langkah.map((l, i): LangkahPersetujuan => {
        if (i === indeks) {
          return {
            ...l,
            status: cek.data.keputusan,
            oleh: { id: pelaku.id, nama: pelaku.nama },
            waktu: waktuWib(sekarang()),
            alasan: cek.data.alasan,
          };
        }
        // Menolak di langkah mana pun mengakhiri permintaan; langkah sesudahnya dilewati.
        if (i > indeks && tolak) return { ...l, status: "DILEWATI" };
        return l;
      });
      const terakhir = indeks === p.langkah.length - 1;
      const status = tolak ? "DITOLAK" : terakhir ? "DISETUJUI" : "MENUNGGU";

      const baru = skemaPermintaanPersetujuan.parse({ ...p, langkah, status });
      data.set(baru.id, baru);
      return berhasil(structuredClone(baru));
    },

    ajukan(pelaku, isi) {
      const cek = periksaIsi(skemaIsiPengajuanContoh, isi);
      if (!cek.ok) return cek;
      if (!PERAN_ANTREAN.has(pelaku.peran)) return gagal("AKSES_DITOLAK");
      if (pelaku.peran === "OWNER") return berhasil({ perluPersetujuan: false as const, sebab: "PEMOHON_OWNER" as const });

      const { rujukan } = cek.data;
      if (rujukan !== null) {
        const menunggu = [...data.values()].find(
          (p) =>
            p.status === "MENUNGGU" &&
            p.jenis === cek.data.jenis &&
            p.rujukan?.jenis === rujukan.jenis &&
            idRujukan.get(p.id) === rujukan.id,
        );
        if (menunggu !== undefined) {
          return gagal("PERSETUJUAN_SUDAH_DIAJUKAN", `Permintaan ${menunggu.nomor} untuk data ini masih menunggu keputusan.`);
        }
      }

      const urut = nomorBerikutnya();
      const id = `apv-${String(urut).padStart(4, "0")}`;
      const nomor = `APV-${String(urut).padStart(4, "0")}`;
      const langkah = susunLangkah(cek.data.jenis, pelaku.peran, cek.data.nominalRp).map((l, i): LangkahPersetujuan => ({
        ...l,
        urutan: i + 1,
        status: "MENUNGGU",
        oleh: null,
        waktu: null,
        alasan: null,
      }));
      const baru = skemaPermintaanPersetujuan.parse({
        id,
        nomor,
        jenis: cek.data.jenis,
        ringkasan: cek.data.ringkasan,
        nominalRp: cek.data.nominalRp,
        rujukan: rujukan === null ? null : { jenis: rujukan.jenis, nomor: rujukan.nomor },
        pemohon: { id: pelaku.id, nama: pelaku.nama, peran: pelaku.peran },
        diajukan: waktuWib(sekarang()),
        status: "MENUNGGU",
        langkah,
        rincian: cek.data.rincian,
        lampiran: cek.data.lampiran,
      });
      data.set(id, baru);
      if (rujukan !== null) idRujukan.set(id, rujukan.id);
      return berhasil({ perluPersetujuan: true as const, id, nomor, status: "MENUNGGU" as const }, 201);
    },

    bacaUntukModul(id) {
      const p = data.get(id);
      return p === undefined ? null : structuredClone(p);
    },
  };
  return jadikanJanji(sinkron);
}

/** Repositori yang dipakai layar: satu per proses server, data contoh bertahan selama server hidup. */
export function repositoriPersetujuan(): RepositoriPersetujuan {
  return simpanGlobal("dad:repositori-persetujuan", () => buatRepositoriPersetujuanContoh());
}
