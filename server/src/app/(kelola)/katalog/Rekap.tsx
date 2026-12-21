import type { ReactNode } from "react";
import Link from "next/link";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { RekapMaster } from "@/modul/master/rekap";
import s from "./master.module.css";
import gaya from "./katalog.module.css";

/** Hanya dirender di server untuk Owner. Tautan ekspor memeriksa ulang sesi dan peran. */
export function RingkasanMaster({ data }: { data: RekapMaster }): ReactNode {
  const semua = data.produk.flatMap((p) => p.varian);
  const harga = semua.filter((v) => v.tingkat.length > 0).length;
  const biaya = semua.filter((v) => v.hpp !== null).length;
  const stok = data.stok.filter((b) => b.tercatat).length;
  return (
    <section className={s.box + " " + gaya.rekap} aria-label="Pemeriksaan master">
      <div className={s.row}>
        <strong>Harga, HPP &amp; stok · {data.tanggal} WIB</strong>
        <a download href="/api/v1/master/rekap">Harga &amp; HPP (CSV)</a>
        <a download href="/api/v1/master/rekap?jenis=bahan">Stok bahan (CSV)</a>
      </div>
      <p>
        Dari {semua.length} varian aktif, {harga} memiliki harga berlaku dan {biaya} memiliki HPP disetujui.
        {" "}{data.stok.length ? `Saldo tercatat untuk ${String(stok)} dari ${String(data.stok.length)} bahan.` : "Belum ada bahan aktif."}
        {" "}<Link href="/katalog?panel=inventori">Periksa persediaan</Link>
      </p>
      <small>Termasuk produk draf. Periksa bahan untuk satu kali produksi di kolom Harga. CSV mencakup semua divisi dan hanya untuk internal.</small>
    </section>
  );
}

export function RincianVarian({ item }: { item: RekapMaster["produk"][number] }): ReactNode {
  const periksa = item.varian.filter((v) => v.catatan.length > 0).length;
  if (!item.varian.length) return <span className={gaya.baris2}>Tidak ada varian aktif</span>;
  return (
    // Atribut open milik peramban dapat berubah saat Owner mengetuk sebelum hidrasi selesai.
    <details className={gaya.baris2} suppressHydrationWarning>
      <summary>{periksa ? `Periksa ${String(periksa)} varian` : "Harga & HPP"}</summary>
      {item.varian.map((v) => (
        <div key={v.id} className={gaya.baris2}>
          <strong>{v.nama}</strong>
          {v.tingkat.map((t) => (
            <div key={t.jumlahMin}>
              {t.jumlahMin}{t.jumlahMaks === null ? "+" : "–" + String(t.jumlahMaks)} {item.p.satuanJual} · {teksRupiah(t.hargaRp)}
            </div>
          ))}
          {v.hpp !== null && <div>HPP v{v.versi} · {teksRupiah(v.hpp)}</div>}
          {v.catatan.length > 0 && <div>{v.catatan.join(" · ")}</div>}
        </div>
      ))}
      <Link href={`/katalog/${item.p.kode}#harga`}>Buka harga produk</Link>
    </details>
  );
}
