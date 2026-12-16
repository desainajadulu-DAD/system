import { link, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

/**
 * Penyimpanan isi berkas (TASK-050; keputusan N69). Basis data hanya menyimpan metadata dan `kunci_simpan`; isi
 * berkas ada di sini. Implementasi sekarang disk lokal di VPS; penyimpanan S3-compatible cukup memenuhi antarmuka yang
 * sama tanpa mengubah pemanggil.
 */
export interface PenyimpananBerkas {
  simpan(kunci: string, isi: Uint8Array): Promise<void>;
  baca(kunci: string): Promise<Uint8Array>;
  hapus(kunci: string): Promise<void>;
}

/** Kunci buatan server: `tahun/bulan/uuid`. Nama berkas pelanggan tidak pernah menjadi bagian jalur disk. */
export const POLA_KUNCI_SIMPAN = /^[0-9]{4}\/[0-9]{2}\/[0-9a-f-]{36}$/;

export function buatKunciSimpan(id: string, sekarang: Date): string {
  const bulan = String(sekarang.getUTCMonth() + 1).padStart(2, "0");
  return `${String(sekarang.getUTCFullYear())}/${bulan}/${id}`;
}

export class PenyimpananDiskLokal implements PenyimpananBerkas {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = resolve(folder);
  }

  private jalur(kunci: string): string {
    if (!POLA_KUNCI_SIMPAN.test(kunci)) throw new Error(`Kunci simpan berkas tidak sah: ${kunci}`);
    return join(this.folder, kunci);
  }

  async simpan(kunci: string, isi: Uint8Array): Promise<void> {
    const tujuan = this.jalur(kunci);
    await mkdir(dirname(tujuan), { recursive: true, mode: 0o750 });
    // Tulis ke berkas sementara lalu tautkan ke nama akhir: berkas setengah jadi tidak pernah terbaca, dan berkas yang
    // sudah ada tidak pernah tertimpa (`link` gagal bila nama akhir sudah dipakai).
    const sementara = `${tujuan}.sementara`;
    await writeFile(sementara, isi, { flag: "wx", mode: 0o640 });
    try {
      await link(sementara, tujuan);
    } finally {
      await rm(sementara, { force: true });
    }
  }

  async baca(kunci: string): Promise<Uint8Array> {
    return new Uint8Array(await readFile(this.jalur(kunci)));
  }

  async hapus(kunci: string): Promise<void> {
    await rm(this.jalur(kunci), { force: true });
  }
}

const WADAH = "dad:penyimpanan-berkas";

/** Penyimpanan bawaan per proses: folder dari `FOLDER_BERKAS`, atau `data/berkas` di folder kerja server. */
export function penyimpananBerkas(): PenyimpananBerkas {
  const wadah = globalThis as unknown as Record<typeof WADAH, PenyimpananBerkas | undefined>;
  wadah[WADAH] ??= new PenyimpananDiskLokal(process.env.FOLDER_BERKAS?.trim() || join(process.cwd(), "data", "berkas"));
  return wadah[WADAH];
}

/** Untuk tes: ganti penyimpanan bawaan. */
export function aturPenyimpananBerkas(p: PenyimpananBerkas | undefined): void {
  (globalThis as unknown as Record<typeof WADAH, PenyimpananBerkas | undefined>)[WADAH] = p;
}
