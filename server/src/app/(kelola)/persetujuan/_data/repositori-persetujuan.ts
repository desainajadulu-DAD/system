import type { HasilApi } from "@/contoh/jenis";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { berhasil, gagal, jadikanJanji, periksaIsi, simpanGlobal, waktuWib, type Sinkron } from "@/contoh/repositori";
import contohDaftar from "@/kontrak/persetujuan/contoh/daftar-berhasil.json";
import {
  skemaPermintaanKeputusan,
  skemaPermintaanPersetujuan,
  type LangkahPersetujuan,
  type PermintaanKeputusan,
  type PermintaanPersetujuan,
} from "@/kontrak/persetujuan/kontrak";
import type { Pelaku } from "../../_umum/peran-contoh";
import { buatRepositoriPersetujuanServer } from "./repositori-persetujuan-server";

/**
 * Repositori antrean persetujuan untuk tahap frontend TASK-018 (F-016; APV-01, APV-02).
 * Data awal dari contoh kontrak; setiap jawaban diperiksa skema kontrak. Di tahap backend (TASK-016)
 * antarmuka ini dipenuhi layanan server yang sama dengan API `/api/v1/persetujuan` (sumber `api`).
 */
export interface RepositoriPersetujuan {
  daftar(pelaku: Pelaku): Promise<HasilApi<PermintaanPersetujuan[]>>;
  detail(pelaku: Pelaku, id: string): Promise<HasilApi<PermintaanPersetujuan>>;
  putuskan(pelaku: Pelaku, id: string, isi: PermintaanKeputusan): Promise<HasilApi<PermintaanPersetujuan>>;
}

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
  };
  return jadikanJanji(sinkron);
}

/** Repositori yang dipakai layar: satu per proses server, data contoh bertahan selama server hidup. */
export function repositoriPersetujuan(): RepositoriPersetujuan {
  if (konfigurasiDariEnv().sumber === "api") return buatRepositoriPersetujuanServer();
  return simpanGlobal("dad:repositori-persetujuan", () => buatRepositoriPersetujuanContoh());
}
