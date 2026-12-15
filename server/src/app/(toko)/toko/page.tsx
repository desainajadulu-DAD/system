import { situs } from "@/app/layanan/data";
import { penawaran, tokoPublik } from "@/modul/toko/publik";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { bacaKatalogToko, profilEtalase } from "./_data/repositori-toko";
import { GridProduk } from "./_komponen/KartuProduk";
import { BelumDiatur, ikonKategori } from "./_komponen/Umum";
import gaya from "./toko.module.css";

export const metadata = {
  title: "Toko",
  alternates: { canonical: situs + "toko" },
};

function tautanWhatsApp(nomor: string): string {
  return `https://wa.me/${nomor.replace(/^0/, "62")}`;
}

/** Beranda toko (TASK-130): identitas, pencarian, layanan, produk, cara order, kontak dari pengaturan. */
export default async function BerandaToko(): Promise<ReactNode> {
  const [profil, { kategori, produk }] = await Promise.all([profilEtalase(), bacaKatalogToko()]);
  if (!profil) return null;
  const siapBeli = produk.filter((p) => p.bisaDibeli).slice(0, 4);
  const proyek = produk.filter((p) => p.jalur === "PROYEK").slice(0, 4);
  const { kontak } = profil;
  return (
    <>
      <section className={gaya.pahlawan} aria-labelledby="judul-beranda">
        <h1 id="judul-beranda">Wujudkan usaha Anda, mulai dari desain.</h1>
        <p>
          Percetakan, desain grafis, signage, booth, gerobak custom, sampai interior 3D. Pilih produk siap beli atau kirim
          kebutuhan Anda untuk penawaran.
        </p>
        <div className={gaya.aksiPahlawan}>
          <Link href="/toko/katalog" className={gaya.tombolTerang}>
            Lihat katalog
          </Link>
          <Link href={penawaran()} className={gaya.tombolGaris}>
            Minta penawaran
          </Link>
        </div>
      </section>

      <form action="/toko/katalog" role="search" className={gaya.cari}>
        <Ikon nama="cari" ukuran={20} />
        <label htmlFor="cari-beranda" className="sr-only">
          Cari produk atau layanan
        </label>
        <input id="cari-beranda" name="q" type="search" placeholder="Cari kartu nama, neon box, gerobak…" />
        <button type="submit" aria-label="Cari">
          <Ikon nama="kanan" ukuran={20} />
        </button>
      </form>

      <h2 className={gaya.judulBagian}>Layanan</h2>
      {kategori.length === 0 ? (
        <LayarKosong judul="Butuh produk khusus?" penjelasan="Kirim kebutuhan Anda lewat tombol Minta penawaran." />
      ) : (
        <nav aria-label="Kategori layanan" className={gaya.gridLayanan}>
          {kategori.map((k) => (
            <Link key={k.kode} href={`/toko/katalog?kategori=${encodeURIComponent(k.kode)}`} className={gaya.ubinLayanan}>
              <span>
                <Ikon nama={ikonKategori(k.kode)} ukuran={22} />
              </span>
              <strong>{k.nama}</strong>
            </Link>
          ))}
        </nav>
      )}

      <h2 className={gaya.judulBagian}>
        Siap dibeli
        <Link href="/toko/katalog?jenis=SIAP_BELI">Lihat semua</Link>
      </h2>
      {siapBeli.length === 0 ? (
        <LayarKosong
          judul="Belum ada produk siap beli"
          penjelasan="Harga dan opsi belum diatur. Semua produk bisa diminta penawaran."
          ikon="katalog"
        />
      ) : (
        <GridProduk produk={siapBeli} label="Produk siap beli" />
      )}

      <h2 className={gaya.judulBagian}>
        Proyek custom
        <Link href="/toko/katalog?jenis=PENAWARAN">Lihat semua</Link>
      </h2>
      {proyek.length === 0 ? (
        <LayarKosong
          judul="Daftar layanan proyek belum ditampilkan"
          penjelasan="Anda tetap bisa menceritakan kebutuhan proyek lewat Minta penawaran."
          ikon="katalog"
        />
      ) : (
        <GridProduk produk={proyek} label="Layanan proyek custom" />
      )}

      <h2 className={gaya.judulBagian}>Cara order</h2>
      <ol className={gaya.langkah}>
        <li>
          <div>
            <strong>Pilih atau ceritakan</strong>
            <span className={gaya.keterangan}>
              Beli produk siap beli, atau kirim brief dan referensi untuk pekerjaan custom.
            </span>
          </div>
        </li>
        <li>
          <div>
            <strong>Setujui harga</strong>
            <span className={gaya.keterangan}>
              Pekerjaan custom mendapat penawaran rinci dari tim DAD untuk Anda setujui.
            </span>
          </div>
        </li>
        <li>
          <div>
            <strong>Konfirmasi pembayaran</strong>
            <span className={gaya.keterangan}>
              {tokoPublik
                ? "Tim DAD akan mengonfirmasi total dan cara pembayaran melalui WhatsApp."
                : "Transfer ke rekening resmi atau QRIS resmi DAD, lalu unggah bukti."}
            </span>
          </div>
        </li>
        <li>
          <div>
            <strong>Diverifikasi, lalu dikerjakan</strong>
            <span className={gaya.keterangan}>
              Staf mencocokkan dana masuk. Pesanan dikerjakan setelah pembayaran terverifikasi.
            </span>
          </div>
        </li>
      </ol>

      <h2 className={gaya.judulBagian}>Lokasi dan kontak</h2>
      <div className={gaya.kartuKontak}>
        <dl>
          <dt>WhatsApp</dt>
          <dd>
            {kontak.whatsapp !== null ? <a href={tautanWhatsApp(kontak.whatsapp)}>{kontak.whatsapp}</a> : <BelumDiatur />}
          </dd>
          <dt>Email</dt>
          <dd>{kontak.email !== null ? <a href={`mailto:${kontak.email}`}>{kontak.email}</a> : <BelumDiatur />}</dd>
          <dt>Alamat</dt>
          <dd>{kontak.alamat ?? <BelumDiatur />}</dd>
          <dt>Jam buka</dt>
          <dd>{kontak.jamOperasional ?? <BelumDiatur />}</dd>
          <dt>Peta</dt>
          <dd>{kontak.tautanPeta !== null ? <a href={kontak.tautanPeta}>Buka di Google Maps</a> : <BelumDiatur />}</dd>
        </dl>
      </div>
    </>
  );
}
