import Image from "next/image";
import { Bukti } from "@/app/BuktiProyek";
import { sosial } from "@/app/sosial";
import { PilihanUsaha } from "./_komponen/PilihanUsaha";
import {
  Package,
  ShoppingBag,
  Shirt,
  Contact,
  Receipt,
  Printer,
  Sticker,
  ScrollText,
  PenTool,
  Store,
  Hammer,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { galeri } from "@/app/layanan/galeri";
import { situs } from "@/app/layanan/data";
import { whatsapp, peta, nomor, penawaran, tokoPublik } from "@/modul/toko/publik";
import Link from "next/link";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { bacaKatalogToko, profilEtalase } from "./_data/repositori-toko";
import { GridProduk } from "./_komponen/KartuProduk";
import { BelumDiatur } from "./_komponen/Umum";
import gaya from "./toko.module.css";

const ikonLayanan: Partial<Record<string, LucideIcon>> = {
  KEMASAN: Package,
  TAS_APPAREL: ShoppingBag,
  APPAREL: Shirt,
  IDENTITAS_ADMINISTRASI: Contact,
  ADMINISTRASI: Receipt,
  MEDIA_PROMOSI: Printer,
  LABEL_STICKER: Sticker,
  MEDIA_CETAK: ScrollText,
  DESAIN: PenTool,
  PRODUK_FABRIKASI: Store,
  JASA_KONSTRUKSI_INTERIOR: Hammer,
};
export const metadata = {
  title: "Toko Percetakan & Workshop di Tebing Tinggi",
  description:
    "Pilih kemasan, stiker, gerobak dan kebutuhan gerai. Bandingkan varian dan konsultasikan pesanan dengan Desain Aja Dulu di Tebing Tinggi.",
  alternates: { canonical: situs + "toko" },
};

function tautanWhatsApp(nomor: string): string {
  return `https://wa.me/${nomor.replace(/^0/, "62")}`;
}

/** Beranda toko (TASK-130): identitas, pencarian, layanan, produk, cara order, kontak dari pengaturan. */
export default function BerandaToko(): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={5} label="Memuat toko" />}>
      <IsiHalaman />
    </Suspense>
  );
}

async function IsiHalaman(): Promise<ReactNode> {
  const [profil, { kategori, produk }] = await Promise.all([profilEtalase(), bacaKatalogToko()]);
  if (!profil) return null;
  const panduan = ["P01", "W02"].flatMap((k) => {
    const p = produk.find((x) => x.kode === k);
    const g = galeri(k);
    return p && g ? [{ ...p, panduan: g.panduan }] : [];
  });
  const siapBeli = produk.filter((p) => p.bisaDibeli).slice(0, 4);
  const proyek = produk.filter((p) => p.jalur === "PROYEK").slice(0, 4);
  const kontak = tokoPublik
    ? {
        whatsapp: profil.kontak.whatsapp ?? nomor,
        email: profil.kontak.email ?? "disainajadulu@gmail.com",
        alamat: profil.kontak.alamat ?? "Tebing Tinggi, Sumatera Utara",
        jamOperasional: profil.kontak.jamOperasional ?? "Senin–Sabtu, 09.00–18.00 WIB",
        tautanPeta: profil.kontak.tautanPeta ?? peta,
      }
    : profil.kontak;
  return (
    <>
      <section className={gaya.pahlawan} aria-labelledby="judul-beranda">
        <div className={gaya.intro}>
          <small>Printshop &amp; Workshop</small>
          <h1 id="judul-beranda">
            Cetak kemasan,
            <br />
            <span>bangun gerai.</span>
          </h1>
          <p>
            Dari paper bag berlogo hingga gerobak kopi, siapkan kebutuhan usaha Anda bersama tim DAD di Tebing Tinggi.
          </p>
          <div className={gaya.aksiPahlawan}>
            <Link href="/toko/katalog" className={gaya.tautanUtama}>
              Lihat katalog
            </Link>
            <Link href={penawaran()} className={gaya.chip}>
              Konsultasi
            </Link>
          </div>
        </div>
        <Image
          src="/toko/studio/utama.webp"
          width={1280}
          height={698}
          unoptimized
          preload
          alt="Ilustrasi konsep tas belanja cetak DAD"
        />
      </section>

      <form action="/toko/katalog" role="search" className={gaya.cari}>
        <Ikon nama="cari" ukuran={20} />
        <label htmlFor="cari-beranda" className="sr-only">
          Cari produk atau layanan
        </label>
        <input id="cari-beranda" name="q" type="search" placeholder="Cari kemasan, gerobak, atau layanan cetak…" />
        <button type="submit" aria-label="Cari">
          <Ikon nama="kanan" ukuran={20} />
        </button>
      </form>

      {tokoPublik && <PilihanUsaha produk={produk} />}
      {tokoPublik && panduan.length > 0 && (
        <section>
          <h2 className={gaya.judulBagian}>Panduan memilih material</h2>
          <div className={gaya.banding}>
            {panduan.map((p) => (
              <article key={p.kode} className={gaya.panduan}>
                <h3>{p.nama}</h3>
                <p>{p.panduan}</p>
                <Link href={"/toko/produk/" + p.kode}>
                  Lihat pilihan <Ikon nama="kanan" ukuran={16} />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
      <h2 className={gaya.judulBagian}>Layanan</h2>
      {kategori.length === 0 ? (
        <LayarKosong judul="Butuh produk khusus?" penjelasan="Pilih Konsultasi untuk membahas kebutuhan Anda." />
      ) : (
        <nav aria-label="Kategori layanan" className={gaya.gridLayanan}>
          {kategori.map((k) => {
            const Simbol = ikonLayanan[k.kode] ?? Layers;
            return (
              <Link
                key={k.kode}
                href={`/toko/katalog?kategori=${encodeURIComponent(k.kode)}`}
                className={gaya.ubinLayanan}
              >
                <span>
                  <Simbol size={22} aria-hidden />
                </span>
                <strong>{k.nama}</strong>
              </Link>
            );
          })}
        </nav>
      )}

      {(!tokoPublik || siapBeli.length > 0) && (
        <>
          {" "}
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
        </>
      )}
      {(!tokoPublik || proyek.length > 0) && (
        <>
          {" "}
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
        </>
      )}
      <Bukti />
      <h2 className={gaya.judulBagian}>Cara memesan</h2>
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
            {kontak.whatsapp !== null ? (
              <a href={tautanWhatsApp(kontak.whatsapp)}>{kontak.whatsapp}</a>
            ) : (
              <BelumDiatur />
            )}
          </dd>
          <dt>Email</dt>
          <dd>{kontak.email !== null ? <a href={`mailto:${kontak.email}`}>{kontak.email}</a> : <BelumDiatur />}</dd>
          <dt>Alamat</dt>
          <dd>{kontak.alamat ?? <BelumDiatur />}</dd>
          <dt>Jam buka</dt>
          <dd>{kontak.jamOperasional ?? <BelumDiatur />}</dd>
          <dt>Peta</dt>
          <dd>{kontak.tautanPeta !== null ? <a href={kontak.tautanPeta}>Buka di Google Maps</a> : <BelumDiatur />}</dd>
          {tokoPublik && (
            <>
              <dt>Portofolio</dt>
              <dd className={gaya.pilihan}>
                <Link href="/#portofolio">Lihat karya</Link>
                {sosial.map(([nama, url]) => (
                  <a key={url} href={url}>
                    {nama}
                  </a>
                ))}
              </dd>
              <dt>Pelanggan</dt>
              <dd className={gaya.pilihan}>
                <Link href="/toko/pesanan/lacak">Lacak pesanan</Link>
                <a
                  href={whatsapp(
                    "saya ingin mengajukan keanggotaan DAD. Mohon jelaskan syarat dan cara pendaftaran sebelum saya menyetujui programnya.",
                  )}
                >
                  Ajukan keanggotaan
                </a>
              </dd>
            </>
          )}
        </dl>
      </div>
    </>
  );
}
