import { mediaProduk } from "./media";
import Image from "next/image";
import type { ReactNode } from "react";
import type { KategoriToko, ProdukToko } from "@/kontrak/toko/kontrak";
import { Ikon, type NamaIkon } from "@/komponen/ikon";
import { teksRupiah } from "@/komponen/format-rupiah";
import gaya from "../toko.module.css";

/** Nilai pengaturan yang masih kosong ditampilkan jujur, bukan diisi contoh. */
export function BelumDiatur({ teks = "Belum diatur" }: { teks?: string }): ReactNode {
  return <em className={gaya.belumDiatur}>{teks}</em>;
}

export function LencanaDemo(): ReactNode {
  return <span className={gaya.lencanaDemo}>DEMO</span>;
}

const IKON_KATEGORI: Record<string, NamaIkon> = {
  CETAK: "katalog",
  DESAIN: "desain",
  W01: "desain",
  W02: "toko",
  W03: "toko",
  W04: "stok",
  W05: "kanal",
  W06: "produksi",
};

export function ikonKategori(kode: string): NamaIkon {
  return IKON_KATEGORI[kode] ?? "katalog";
}

const ILUSTRASI_DEMO: Partial<Record<string, { url: string; alt: string }>> = {
  "DEMO-KN": { url: "/toko/ilustrasi-demo-kartu-nama.webp", alt: "Ilustrasi contoh kartu nama" },
  "DEMO-STK": { url: "/toko/ilustrasi-demo-stiker.webp", alt: "Ilustrasi contoh lembar stiker" },
};

/** Foto produk diprioritaskan. Ilustrasi demo selalu diberi label. */
export function Ilustrasi({ produk, besar = false }: { produk: ProdukToko; besar?: boolean }): ReactNode {
  const foto = mediaProduk(produk).at(0);
  if (foto !== undefined) {
    return (
      <div className={besar ? gaya.ilustrasiBesar : gaya.ilustrasi} data-jalur={produk.jalur}>
        {/* eslint-disable-next-line @next/next/no-img-element -- foto katalog bisa berasal dari penyimpanan eksternal */}
        <img src={foto.url} alt={foto.alt} className={gaya.fotoKatalog} loading={besar ? "eager" : "lazy"} />
        {foto.alt.startsWith("Konsep ") && <span className={gaya.catatanFoto}>Konsep</span>}
      </div>
    );
  }
  const ilustrasi = produk.demo ? ILUSTRASI_DEMO[produk.kode] : undefined;
  if (ilustrasi) {
    return (
      <div className={besar ? gaya.ilustrasiBesar : gaya.ilustrasi} data-jalur={produk.jalur}>
        <Image src={ilustrasi.url} alt={ilustrasi.alt} fill unoptimized />
        <span className={gaya.catatanFoto}>Ilustrasi demo</span>
      </div>
    );
  }
  return (
    <div className={besar ? gaya.ilustrasiBesar : gaya.ilustrasi} data-jalur={produk.jalur}>
      <Ikon nama={ikonKategori(produk.kategoriKode)} ukuran={besar ? 96 : 48} />
      <span className={gaya.catatanFoto}>Foto belum tersedia</span>
    </div>
  );
}

export function HargaProduk({ produk }: { produk: ProdukToko }): ReactNode {
  if (produk.bisaDibeli && produk.hargaRp !== null) {
    return (
      <span className={gaya.harga}>
        {produk.opsi.some((o) => o.pilihan.some((p) => (p.tambahanRp ?? 0) > 0)) ? <small>mulai </small> : null}
        {teksRupiah(produk.hargaRp)}
        {produk.satuan !== null ? <small> / {produk.satuan}</small> : null}
      </span>
    );
  }
  return <span className={gaya.labelPenawaran}>Harga lewat penawaran</span>;
}

export function namaKategori(daftar: readonly KategoriToko[], kode: string): string {
  return daftar.find((k) => k.kode === kode)?.nama ?? kode;
}
