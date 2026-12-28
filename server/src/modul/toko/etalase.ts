import { situs } from "@/app/layanan/data";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { JUMLAH_MAKSIMAL, type BarisTerhitung } from "./keranjang";

type Varian = NonNullable<ProdukToko["varian"]>[number];

export function hitungPilihan(
  p: ProdukToko,
  v: Varian | undefined,
  opsi: Record<string, string>,
  jumlah: number,
): { masalah: string | null; total: number | null; satuan: number | null } {
  const gagal = (masalah: string) => ({ masalah, total: null, satuan: null });
  if (!Number.isSafeInteger(jumlah) || jumlah < 1 || jumlah > JUMLAH_MAKSIMAL) return gagal("Periksa jumlah pesanan.");
  if (p.varian?.length && !v) return gagal("Pilih varian dahulu.");
  if (v?.moq && jumlah < v.moq) return gagal("Minimal " + String(v.moq) + " " + (p.satuan ?? "unit") + ".");
  if (v?.kelipatan && jumlah % v.kelipatan !== 0) return gagal("Pilih kelipatan " + String(v.kelipatan) + ".");
  const tingkat = v?.tingkat.find((t) => t.jumlahMin <= jumlah && (t.jumlahMaks === null || jumlah <= t.jumlahMaks));
  let satuan = v ? (tingkat?.hargaRp ?? null) : p.hargaRp;
  for (const o of p.opsi) {
    const pilihan = o.pilihan.find((x) => x.kode === opsi[o.kode]);
    if (!pilihan) {
      if (o.wajib) return gagal("Pilih " + o.nama + " dahulu.");
      continue;
    }
    satuan = satuan === null || pilihan.tambahanRp === null ? null : satuan + pilihan.tambahanRp;
  }
  const total = satuan === null ? null : satuan * jumlah;
  return { masalah: null, satuan, total: Number.isSafeInteger(total) ? total : null };
}

export function rangkaiPesan(p: ProdukToko, jumlah: number, rincian: string, catatan: string): string {
  return [
    "mohon penawaran untuk " + p.nama + " (" + p.kode + ").",
    "Jumlah: " + String(jumlah) + " " + (p.satuan ?? "unit"),
    rincian,
    catatan.trim(),
    "Mohon konfirmasi harga, bahan dan jadwal pengerjaan.",
    situs + "toko/produk/" + encodeURIComponent(p.kode),
  ]
    .filter(Boolean)
    .join("\n");
}
const kebutuhan = [
  {
    nama: "Kedai kopi",
    kata: "kafe cafe kopi minuman kedai booth barista",
    kode: ["P03", "W02", "P09", "P01", "W05", "W04"],
  },
  {
    nama: "Usaha kuliner",
    kata: "makanan kuliner katering restoran roti kue",
    kode: ["P08", "P10", "P09", "W03", "P01"],
  },
  { nama: "Toko ritel", kata: "ritel retail butik toko fashion", kode: ["P01", "P02", "P10", "W05", "W06"] },
  { nama: "Acara & komunitas", kata: "acara event seminar panitia komunitas", kode: ["P05", "P12", "P04", "P02"] },
];
export function paketTersedia(produk: ProdukToko[]): { nama: string; isi: ProdukToko[] }[] {
  return kebutuhan
    .map((k) => ({ nama: k.nama, isi: k.kode.flatMap((kode) => produk.filter((p) => p.kode === kode)).slice(0, 4) }))
    .filter((k) => k.isi.length > 1);
}

function token(teks: string) {
  return new Set(
    teks
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(
        (w) =>
          w.length > 1 &&
          ![
            "dan",
            "untuk",
            "yang",
            "saya",
            "ingin",
            "butuh",
            "di",
            "buka",
            "dengan",
            "atau",
            "ada",
            "dari",
            "bisa",
            "cari",
            "mau",
          ].includes(w),
      ),
  );
}
/** Pencocokan dokumen TF-IDF biner dengan kemiripan kosinus, lokal tanpa mengirim kueri. */
export function rekomendasi(produk: ProdukToko[], teks: string): ProdukToko[] {
  const kueri = token(teks);
  const dok = produk.map((p) =>
    token(
      [
        p.nama,
        p.ringkasan,
        p.deskripsi,
        ...(p.varian?.map((v) => v.nama) ?? []),
        ...kebutuhan.filter((k) => k.kode.includes(p.kode)).map((k) => k.kata),
      ].join(" "),
    ),
  );
  const frekuensi = new Map<string, number>();
  for (const d of dok) for (const w of d) frekuensi.set(w, (frekuensi.get(w) ?? 0) + 1);
  const bobot = (w: string) => (1 + Math.log((1 + dok.length) / (1 + (frekuensi.get(w) ?? 0)))) ** 2;
  const norma = (d: Set<string>) => Math.sqrt([...d].reduce((s, w) => s + bobot(w), 0));
  const panjang = norma(kueri);
  return produk
    .map((p, i) => {
      const sama = [...kueri].filter((w) => dok[i].has(w)).reduce((s, w) => s + bobot(w), 0);
      return { p, nilai: sama / (panjang * norma(dok[i]) || 1) };
    })
    .filter((x) => x.nilai > 0)
    .sort((a, b) => b.nilai - a.nilai)
    .slice(0, 4)
    .map((x) => x.p);
}

export function pilihanKeranjang(b: BarisTerhitung): { masalah: string | null; rincian: string; total: number | null } {
  const p = b.produk;
  if (!p) return { masalah: "Produk tidak tersedia.", rincian: "", total: null };
  const v =
    p.varian?.find((x) => x.id === b.baris.idVarian) ??
    (!b.baris.idVarian && p.varian?.length === 1 ? p.varian[0] : undefined);
  const rincian = [v?.nama, ...b.labelOpsi.map((o) => o.nama + ": " + o.pilihan), b.baris.catatan]
    .filter(Boolean)
    .join(" · ");
  const pilihan = hitungPilihan(p, v, b.baris.opsi, b.baris.jumlah);
  const opsiHilang = b.labelOpsi.length !== Object.keys(b.baris.opsi).length;
  return {
    rincian,
    total: pilihan.total,
    masalah:
      opsiHilang || (b.baris.idVarian && !v)
        ? "Pilihan telah berubah. Pilih ulang di halaman produk."
        : pilihan.masalah,
  };
}
