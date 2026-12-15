import { Paket } from "./Paket";
import { Galeri } from "./Galeri";
import { Bukti } from "./BuktiProyek";
import { Kepala, Kaki } from "./NavigasiPublik";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, MessageCircle, Truck, PenLine, Printer, MapPin, Clock, Monitor } from "lucide-react";
import { Pratinjau } from "./Pratinjau";
import s from "./landing.module.css";

import { jasa, situs as url } from "./layanan/data";
import { Pengukuran } from "./Pengukuran";
const title = "Percetakan & Workshop Tebing Tinggi | Desain Aja Dulu";
const description =
  "Gerobak custom, neon box, kemasan, aplikasi kasir dan toko online di Tebing Tinggi. Lihat contoh desain dan konsultasikan kebutuhan usaha Anda.";
export const metadata: Metadata = {
  title,
  twitter: { card: "summary_large_image", title, description, images: [url + "landing/gerobak.webp"] },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  description,
  alternates: { canonical: url },
  icons: { icon: "/landing/dad.webp" },
  openGraph: {
    title,
    description,
    url,
    locale: "id_ID",
    type: "website",
    siteName: "Desain Aja Dulu",
    images: [{
      url: url + "landing/gerobak.webp",
      width: 1536, height: 1024, type: "image/webp",
      alt: "Konsep gerobak kopi dan kemasan Desain Aja Dulu",
    }],
  },
};
import { sosial } from "./sosial";
import { nomor, peta } from "@/modul/toko/publik";
const profil = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": url + "#bisnis",
  name: "Desain Aja Dulu",
  image: url + "landing/gerobak.webp",
  areaServed: { "@type": "City", name: "Tebing Tinggi" },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Layanan Desain Aja Dulu",
    itemListElement: jasa.map((j) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name: j.nama, url: url + "layanan/" + j.slug },
    })),
  },
  url,
  email: "disainajadulu@gmail.com",
  telephone: "+" + nomor,
  hasMap: peta,
  sameAs: sosial.map((item) => item[1]),
  openingHours: "Mo-Sa 09:00-18:00",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Tebing Tinggi",
    addressRegion: "Sumatera Utara",
    addressCountry: "ID",
  },
};
const wa = (topik: string) =>
  "https://wa.me/" +
  nomor +
  "?text=" +
  encodeURIComponent("Halo Desain Aja Dulu, saya ingin konsultasi tentang " + topik + ".");
const layanan = [
  ["Workshop", "studio-0", "/layanan/workshop"],
  ["Printshop", "studio-1", "/layanan/printshop"],
  ["Aplikasi Custom", "pos", "/layanan/aplikasi-custom"],
];
const kebutuhan = [
  [
    "Saya ingin membuka usaha",
    "Gerobak, booth dan papan nama",
    "workshop",
    "workshop",
    "Kirim ukuran lokasi dan peralatan yang ingin Anda tempatkan di sana.",
  ],
  [
    "Saya ingin memperkuat merek",
    "Logo, kemasan dan merchandise",
    "printshop",
    "printshop",
    "Ceritakan jenis produk dan siapa pembelinya. Sertakan logo bila sudah ada.",
  ],
  [
    "Saya ingin mencetak produk",
    "Stiker, kartu dan cetak kemasan",
    "printshop",
    "paperbag",
    "Siapkan ukuran jadi, jumlah cetak dan tanggal yang Anda butuhkan.",
  ],
  [
    "Saya ingin mendigitalisasi usaha",
    "Aplikasi kasir, website dan sistem pesanan",
    "aplikasi-custom",
    "aplikasi-custom",
    "Pilih satu pekerjaan yang paling banyak memakan waktu. Tunjukkan bagaimana tim Anda melakukannya hari ini.",
  ],
] as const;
const langkah = [
  [MessageCircle, "Konsultasi", "Ceritakan kebutuhan dan target waktu Anda."],
  [PenLine, "Persetujuan desain", "Sepakati spesifikasi, desain dan biaya."],
  [Printer, "Produksi", "Tim mengerjakan pesanan sesuai kesepakatan."],
  [Truck, "Pengiriman", "Atur pengiriman atau ambil di workshop."],
] as const;
const tanya = [
  [
    "Bisa pesan satuan?",
    "Tanyakan opsi satuan untuk stempel atau ID card instan. Untuk cetak kemasan dan sablon, jumlah minimum tergantung bahan dan teknik cetak.",
  ],
  [
    "Apakah bisa dikirim ke luar Tebing Tinggi?",
    "Produk cetak dapat dikirim melalui ekspedisi. Untuk gerobak dan booth, kirim lokasi serta foto akses masuk agar tim bisa memeriksa pilihan pengangkutan dan pemasangan.",
  ],
  [
    "Bagaimana cara pembayaran?",
    "Minta penawaran tertulis yang merinci spesifikasi, biaya, jadwal dan ketentuan uang muka. Konfirmasikan rekening resmi dengan tim DAD sebelum transfer.",
  ],
  [
    "Bagaimana jika hasilnya bermasalah?",
    "Simpan bukti pesanan dan foto bagian yang bermasalah. Hubungi tim untuk memeriksa cakupan garansi atau cetak ulang sesuai penawaran yang disepakati.",
  ],
  [
    "Bisa pesan desain custom?",
    "Bisa. Kirim referensi, ukuran dan jumlah yang dibutuhkan lewat WhatsApp. Tim kami akan membahas pilihan bahan dan desain bersama Anda.",
  ],
  [
    "Berapa lama proses produksinya?",
    "Waktu pengerjaan bergantung pada bahan, jumlah dan antrean produksi. Sampaikan tanggal yang Anda butuhkan saat konsultasi.",
  ],
  [
    "Bagaimana cara memesan aplikasi?",
    "Ceritakan pekerjaan yang ingin dipermudah, siapa penggunanya dan perangkat yang dipakai. Kami akan membahas kebutuhan, biaya dan waktu pengembangan bersama Anda.",
  ],
];
function Konsultasi() {
  return (
    <a className={s.cta} href={wa("kebutuhan usaha saya")}>
      <MessageCircle size={21} /> Konsultasi WhatsApp
    </a>
  );
}
export default function Akar(): ReactNode {
  return (
    <div className={s.root} id="awal">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profil) }} />
      <div id="top" />
      <Kepala />
      <main>
        <section className={s.hero} id="utama">
          <Image
            src="/landing/gerobak.webp"
            alt="Konsep gerobak kopi dengan kemasan senada"
            width={1536}
            height={1024}
            sizes="(max-width: 920px) 100vw, (max-width: 1740px) 68vw, 1183px"
            preload
          />
          <div className={s.wrap}>
            <div className={s.tag}>Workshop &amp; Printshop · Tebing Tinggi</div>
            <h1>
              Desain.
              <br />
              Produksi.
              <br />
              <span>Teknologi.</span>
              <span className="sr-only"> Percetakan dan workshop di Tebing Tinggi</span>
            </h1>
            <p>Dari gerobak custom dan kemasan hingga aplikasi kasir untuk usaha Anda.</p>
            <div className={s.actions}>
              <Konsultasi />
              <a href="#portofolio">
                Lihat Portofolio <ArrowUpRight size={19} />
              </a>
            </div>
          </div>
        </section>
        <section className={s.wrap} id="layanan">
          <div className={s.tag}>Layanan kami</div>
          <h2>Apa yang ingin Anda buat?</h2>
          <div className={s.grid}>
            {layanan.map(([nama, foto, href]) => (
              <a key={nama} href={href}>
                <div>
                  <Image
                    src={"/landing/" + foto + ".webp"}
                    width={768}
                    height={512}
                    sizes="(max-width: 600px) 90vw, 420px"
                    alt=""
                  />
                </div>
                {nama}
                <ArrowUpRight />
              </a>
            ))}
          </div>
        </section>
        <section className={s.about} id="kebutuhan">
          <div className={s.split}>
            <div>
              <Image
                src="/landing/studio-2.webp"
                width={768}
                height={512}
                sizes="(max-width: 920px) 90vw, 620px"
                alt="Ilustrasi proses cetak format besar"
              />
              <h2>Kenali Desain Aja Dulu</h2>
              <p>
                Di Tebing Tinggi, kami membantu pelaku usaha merancang tempat jualan, mencetak kemasan, dan
                membuat aplikasi sesuai cara kerja tim mereka.
              </p>
              <a href="#lokasi">
                Kunjungi Workshop <ArrowUpRight />
              </a>
            </div>
            <div>
              <div className={s.tag}>Panduan layanan</div>
              <h2>Mulai dari kebutuhan Anda</h2>
              {kebutuhan.map(([judul, produk, slug, contoh, bantuan]) => (
                <details name="tujuan" key={judul}>
                  <summary>{judul}</summary>
                  <p>
                    <strong>{produk}.</strong> {bantuan}
                  </p>
                  <div className={s.actions}>
                    <a href={"/layanan/" + slug}>Lihat layanan</a>
                    <a href={contoh === "aplikasi-custom" ? "#aplikasi-custom" : "#portofolio"}>
                      Lihat contoh
                    </a>
                    <a data-layanan={slug} href={wa(produk)}>
                      WhatsApp <ArrowUpRight size={16} />
                    </a>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
        <Paket />
        <section className={s.wrap} id="portofolio">
          <div className={s.tag}>Portofolio</div>
          <div className={s.row}>
            <h2>Inspirasi untuk usaha Anda</h2>
            <Link href="/toko/katalog">
              Lihat katalog <ArrowUpRight />
            </Link>
          </div>
          <p>
            Referensi produk DAD dan demo aplikasi. Pilih contoh untuk membahas kebutuhan Anda di WhatsApp.
          </p>
          <Galeri />
        </section>
        <Bukti />
        <section id="aplikasi-custom" className={s.dark}>
          <div className={s.split}>
            <div>
              <div className={s.tag}>Teknologi DAD</div>
              <h2>Aplikasi untuk cara kerja Anda.</h2>
              <p>
                Masih menyalin pesanan dari chat ke buku kas? Kami merancang aplikasi kasir, toko online dan
                sistem pesanan sesuai kebutuhan usaha Anda.
              </p>
              <a className={s.cta} href={wa("pembuatan aplikasi custom untuk usaha saya")}>
                <Monitor size={20} />
                Konsultasi Aplikasi
              </a>
              <p>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Navigasi dokumen mencegah dua canonical saat berpindah ke halaman layanan. */}
                <a href="/layanan/aplikasi-custom">
                  Pelajari pembuatan aplikasi <ArrowUpRight size={18} />
                </a>
              </p>
              <details>
                <summary>Studi kasus internal DAD</summary>
                <p>
                  Satu pesanan stempel perlu menjawab tiga pertanyaan. Varian apa yang dipilih pelanggan?
                  Berapa totalnya di kasir? Sudah sampai mana pengerjaannya?
                </p>
                <p>
                  Di demo Toko Online, lihat cara pembeli memilih produk. Buka POS untuk memeriksa
                  varian dan total. Di Office, tim bisa mencari pesanan dan melihat statusnya.
                  Setiap gambar memakai data demo yang terpisah.
                </p>
              </details>
              <details>
                <summary>Teknologi yang kami gunakan</summary>
                <p>Web · Next.js, React, TypeScript, CSS Modules</p>
                <p>
                  Android · Kotlin, Jetpack Compose, Material 3, Hilt, Coroutines, Room, DataStore dan
                  WorkManager
                </p>
                <p>Server dan data · Node.js, PostgreSQL, Kysely, Zod, Retrofit dan OkHttp</p>
                <p>Desain dan asisten · Google Stitch, OpenAI API dan OpenUI</p>
                <p>Pengujian · Playwright, Vitest, JUnit, Robolectric, Docker Compose dan GitHub Actions</p>
              </details>
            </div>
            <Pratinjau konsultasi />
          </div>
        </section>
        <section className={s.wrap}>
          <div className={s.tag}>Dari ide sampai jadi</div>
          <h2>Cara memesan</h2>
          <div className={s.steps}>
            {langkah.map(([Icon, nama, isi], i) => (
              <div key={nama}>
                <Icon size={42} strokeWidth={1.6} />
                <h3>
                  <span>0{i + 1}</span> {nama}
                </h3>
                <p>{isi}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="panduan" className={s.wrap}>
          <div className={s.tag}>Panduan praktis</div>
          <h2>Sebelum mulai produksi</h2>
          <div className={s.grid}>
            <article>
              <h3 id="panduan-gerobak">Gerobak atau booth?</h3>
              <p>
                Gerobak cocok untuk berpindah tempat. Booth memberi ruang untuk membagi area kasir, persiapan
                dan pengambilan pesanan.
              </p>
              <details>
                <summary>Cara mengukur lokasi</summary>
                <p>
                  Ukur lebar akses tersempit, termasuk pintu dan belokan. Tandai letak stopkontak dan sumber
                  air. Buat garis ukuran meja di lantai dengan selotip, lalu coba alur kerja dua orang saat
                  jam ramai.
                </p>
              </details>
            </article>
            <article>
              <h3 id="panduan-kemasan">Memilih bahan kemasan</h3>
              <p>
                Catat berat isi, suhu dan lama perjalanan. Kotak untuk roti kering dan wadah minuman dingin
                menghadapi kondisi yang berbeda.
              </p>
              <details>
                <summary>Uji sebelum cetak banyak</summary>
                <p>
                  Coba sampel dengan produk sebenarnya. Periksa kekuatan pegangan, ketahanan terhadap embun
                  dan keterbacaan logo setelah dilipat. Minta konfirmasi kesesuaian bahan untuk kontak
                  langsung dengan makanan.
                </p>
              </details>
            </article>
            <article>
              <h3 id="panduan-kasir">Menyiapkan aplikasi kasir</h3>
              <p>
                Ambil satu transaksi yang paling sering terjadi. Catat pilihan produk, perubahan jumlah,
                pembayaran dan informasi yang harus muncul di struk.
              </p>
              <details>
                <summary>Contoh alur untuk demo</summary>
                <p>
                  Untuk kedai kopi, coba satu pesanan dengan dua ukuran gelas dan tambahan topping. Tentukan
                  kapan perubahan pesanan harus diterima barista dan siapa yang boleh mengoreksi transaksi.
                  Gunakan data contoh saat demo.
                </p>
              </details>
            </article>
          </div>
        </section>
        <section id="lokasi" className={s.about}>
          <div className={s.split}>
            <div>
              <h2 id="faq">Pertanyaan umum</h2>
              {tanya.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
            <div>
              <h2 id="kontak">Kunjungi workshop</h2>
              <p>
                <MapPin /> Tebing Tinggi, Sumatera Utara
              </p>
              <p>
                <Clock /> Senin–Sabtu, 09.00–18.00 WIB
              </p>
              <a href={wa("produk dan pesanan")}>
                <MessageCircle /> Tanya via WhatsApp
              </a>
              <br />
              <a href={wa("status pesanan saya. Nomor pesanan: …")}>
                Cek pesanan via WhatsApp <ArrowUpRight size={18} />
              </a>
              <br />
              <a href={"mailto:" + profil.email}>Kirim berkas lewat email <ArrowUpRight size={18} /></a>
              <br />
              <a href={peta}>
                Lihat lokasi dan ulasan di Google Maps <ArrowUpRight />
              </a>
            </div>
          </div>
        </section>
        <section className={s.end} id="konsultasi">
          <div className={s.row}>
            <h2>Sudah punya ide?</h2>
            <Konsultasi />
          </div>
        </section>
      </main>
      <Kaki />
      <Pengukuran layanan="beranda" />
    </div>
  );
}
