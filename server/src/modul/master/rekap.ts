import { sql, type Kysely } from "kysely";
import { unparse } from "papaparse";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { tanggalWib } from "@/umum/waktu";
import { bacaRiwayatHarga } from "./baca-harga";
import { hitungBiaya, skemaBiaya, type Biaya } from "./biaya";
import { saldoBahan, type Saldo } from "./inventori";
import { hargaBerlaku, nilaiChecklist } from "./katalog";
import { bacaProduk } from "./produk";

export type StokMaster = Saldo;

/** Cek satu kali produksi, tanpa reservasi. BOM lama bisa hanya mencantumkan nama. */
export function cekBahan(baris: Biaya["baris"], stok: Saldo[]): string[] {
  const pesan = new Set<string>();
  const kebutuhan = new Map<Saldo, bigint>();
  const bahan = baris.filter((b) => b.jenis === "Bahan");
  if (!bahan.length) return ["Tanpa komponen bahan"];
  for (const b of bahan) {
    const calon = stok.filter((x) => x.kode + " · " + x.nama === b.nama || x.nama === b.nama);
    const x = calon[0];
    if (calon.length !== 1) {
      pesan.add(b.nama + " belum terhubung");
      continue;
    }
    if (x.satuan !== b.satuan) {
      pesan.add(x.kode + " satuan berbeda");
      continue;
    }
    if (x.harga !== null && x.harga !== b.tarifRp) pesan.add(x.kode + " tarif berbeda dari pembelian terakhir");
    kebutuhan.set(x, (kebutuhan.get(x) ?? BigInt(0)) + BigInt(b.jumlahMili));
  }
  for (const [x, jumlah] of kebutuhan) {
    if (!x.tercatat) pesan.add(x.kode + " belum tercatat");
    else if (jumlah > BigInt(x.stok)) {
      const kurang = jumlah - BigInt(x.stok);
      const pecahan = String(kurang % BigInt(1000)).padStart(3, "0").replace(/0+$/, "");
      pesan.add(x.kode + " kurang " + String(kurang / BigInt(1000)) + (pecahan ? "," + pecahan : "") + " " + x.satuan);
    }
  }
  return [...pesan];
}

/** Hanya untuk Owner. Satu snapshot agar harga dan saldo tidak berubah di tengah rekap. */
function bacaRekap(db: Kysely<Basisdata>, waktu: Date) {
  const tanggal = tanggalWib(waktu);
  return denganTransaksi(db, async (trx) => {
    const daftar = await bacaProduk(trx);
    const riwayat = await bacaRiwayatHarga(trx);
    const stok = await saldoBahan(trx);
    const bom = await sql<{ kode: string; versi: number; isi: unknown; resmi: boolean }>`
      SELECT DISTINCT ON (v.kode, (b.disetujui_pada IS NOT NULL))
        v.kode, b.nomor_versi versi, b.isi, b.disetujui_pada IS NOT NULL resmi
      FROM versi_bom b JOIN varian_produk v ON v.produk_id=b.produk_id AND v.kode=b.isi->>'varian'
      WHERE v.aktif ORDER BY v.kode, (b.disetujui_pada IS NOT NULL), b.nomor_versi DESC`.execute(trx);
    const resmi = new Map(bom.rows.filter((r) => r.resmi).map((r) => [r.kode, r]));
    const draf = new Map(bom.rows.filter((r) => !r.resmi).map((r) => [r.kode, r.versi]));
    const produk = daftar.map(({ id, produk: p }) => {
      const berlaku = hargaBerlaku(riwayat.get(id) ?? [], tanggal);
      const kurang = nilaiChecklist(p, berlaku).filter((x) => !x.terpenuhi).map((x) => x.label);
      const varian = p.varian.filter((v) => v.aktif).map((v) => {
        const versi = resmi.get(v.id);
        const biaya = versi ? skemaBiaya.parse(versi.isi) : null;
        const hpp = biaya ? hitungBiaya(biaya).hppRp : null;
        const tingkat = berlaku?.tingkat.filter((t) => t.idVarian === v.id) ?? [];
        const bahan = biaya ? cekBahan(biaya.baris, stok) : [];
        const catatan = [
          ...(!tingkat.length ? ["Belum ada harga berlaku"] : []),
          ...(hpp === null ? ["Belum ada HPP disetujui"] : []),
          ...((draf.get(v.id) ?? 0) > (versi?.versi ?? 0) ? ["Ada draf HPP baru"] : []),
          ...(hpp === 0 ? ["Periksa HPP nol"] : []),
          ...(hpp !== null && tingkat.some((t) => t.hargaRp < hpp) ? ["Ada harga di bawah HPP"] : []),
          ...bahan,
        ];
        return { ...v, tingkat, hpp, versi: versi?.versi ?? null, catatan };
      });
      return { p, kurang, varian, tanggalHarga: berlaku?.berlakuMulai ?? null };
    });
    return { produk, stok, tanggal };
  }, { isolasi: "repeatable read" });
}

export type RekapMaster = Awaited<ReturnType<typeof bacaRekap>>;
export function rekapMaster(db: Kysely<Basisdata>, waktu: Date): Promise<RekapMaster> {
  return bacaRekap(db, waktu);
}
type Sel = string | number | null;

export function csv(baris: Sel[][]): string {
  return "\ufeff" + unparse(baris.map((r) => r.map((x) =>
    typeof x === "string" && /^\s*[=+@-]|^[\t\r\n]/.test(x) ? "'" + x : x,
  )));
}

export function csvMaster(data: RekapMaster, bahan: boolean): string {
  if (bahan) return csv([
    ["Tanggal WIB", "Kode bahan", "Nama", "Satuan", "Saldo tercatat", "Harga beli terakhir (Rp)", "Status"],
    ...data.stok.map((x) => [data.tanggal, x.kode, x.nama, x.satuan, x.tercatat ? x.stok / 1000 : null, x.harga,
      !x.tercatat ? "Belum tercatat" : x.stok === 0 ? "Habis" : "Tercatat"]),
  ]);
  const baris: Sel[][] = [[
    "Tanggal WIB", "Divisi", "Kode", "Produk", "Status produk", "Kategori", "Satuan jual", "Kode varian",
    "Varian", "MOQ", "Kelipatan", "Minimum", "Maksimum", "Berlaku mulai", "Harga jual (Rp)", "Versi BOM",
    "HPP disetujui (Rp)", "Selisih per unit (Rp)", "Periksa varian dan bahan", "Checklist produk tersisa",
  ]];
  for (const { p, varian, tanggalHarga, kurang } of data.produk) {
    for (const v of varian.length ? varian : [null]) {
      for (const t of v?.tingkat.length ? v.tingkat : [null]) {
        baris.push([
          data.tanggal, p.jalur === "CETAK" ? "Printshop" : "Workshop", p.kode, p.nama, p.status, p.kategori,
          p.satuanJual, v?.id ?? null, v?.nama ?? null, v?.moq ?? null, v?.kelipatan ?? null, t?.jumlahMin ?? null,
          t?.jumlahMaks ?? null, t ? tanggalHarga : null, t?.hargaRp ?? null, v?.versi ?? null, v?.hpp ?? null,
          t && v && v.hpp !== null ? t.hargaRp - v.hpp : null, v?.catatan.join(" · ") ?? "Tidak ada varian aktif",
          kurang.join(" · "),
        ]);
      }
    }
  }
  return csv(baris);
}
