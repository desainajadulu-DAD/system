"use client";
import { daftar } from "./layanan/pilihan";
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronDown, Menu, ShoppingBag, X, MapPin, Images, House, LogIn } from "lucide-react";
import { pilihan, Hub } from "./Hub";
import { peta, nomor } from "@/modul/toko/publik";
import s from "./landing.module.css";
import c from "./hub.module.css";

import { sosial } from "./sosial";
function Merek(): ReactNode {
  return (
    <Link href="/" className={s.merek}>
      <Image src="/landing/dad.webp" width={50} height={50} unoptimized alt="" />
      Desain Aja Dulu
    </Link>
  );
}
export function Kepala({ aktif }: { aktif?: string }): ReactNode {
  // Konten layanan dapat tiba setelah browser mencoba menggulir ke fragmen URL.
  useEffect(() => {
    if (!aktif) return;
    function arahkan(): void {
      const id = window.location.hash.slice(1);
      const artikel = document.getElementById(id);
      if (artikel?.tagName !== "ARTICLE") return;
      artikel.focus({ preventScroll: true });
      artikel.scrollIntoView({ block: "start" });
    }
    const frame = requestAnimationFrame(arahkan);
    window.addEventListener("hashchange", arahkan);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", arahkan);
    };
  }, [aktif]);
  const drawer = useRef<HTMLDialogElement>(null);
  const drop = useRef<HTMLDetailsElement>(null);
  const layanan = pilihan.map(([nama, slug, Icon]) => {
    const label = slug === "aplikasi-custom" ? "Digital Technology" : nama;
    const isi = (
      <>
        {daftar[slug].map((item) => (
          <a key={item.id} href={"/layanan/" + slug + "#" + item.id}>
            {item.nama}
          </a>
        ))}
      </>
    );
    return { slug, label, Icon, isi };
  });
  return (
    <>
      <header className={c.header}>
        <div className={s.row}>
          <Merek />
          <nav aria-label="Navigasi utama">
            <details
              ref={drop}
              className={c.drop}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.currentTarget.open = false;
                  e.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary>
                Layanan <ChevronDown size={16} />
              </summary>
              <div
                className={c.mega}
                onClick={(e) => {
                  if (e.target instanceof Element && e.target.closest("a") && drop.current)
                    drop.current.open = false;
                }}
              >
                {layanan.map(({ slug, label, Icon, isi }) => (
                  <section key={slug} data-grup={slug}>
                    <a
                      className={c.kelompok}
                      href={"/layanan/" + slug}
                      aria-current={aktif === slug ? "page" : undefined}
                    >
                      <Icon size={20} />
                      {label}
                    </a>
                    <article>{isi}</article>
                  </section>
                ))}
                <aside>
                  <Link href="/#kebutuhan">Panduan layanan</Link>
                  <Link href="/#paket">
                    Paket Bangun Usaha <ArrowUpRight size={17} />
                  </Link>
                </aside>
              </div>
            </details>
            <Link href="/#portofolio">Portofolio</Link>
            <Link href="/#paket">Paket Usaha</Link>
            <Link href="/#lokasi">Lokasi</Link>
          </nav>
          <Link href="/toko" className={s.shop} aria-label="Toko Online">
            <ShoppingBag size={19} /> Toko Online
          </Link>
          <Link href="/masuk" className={s.office}>
            Masuk Office <ArrowUpRight size={17} />
          </Link>
          <button
            className={c.menu}
            aria-label="Menu"
            aria-haspopup="dialog"
            onClick={() => {
              drawer.current?.showModal();
            }}
          >
            <Menu />
          </button>
        </div>
      </header>
      <dialog
        id="menu-ponsel"
        ref={drawer}
        aria-label="Menu utama"
        className={c.drawer}
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target instanceof Element && e.target.closest("a")))
            drawer.current?.close();
        }}
      >
        <div>
          <button
            aria-label="Tutup menu"
            className={c.close}
            onClick={() => {
              drawer.current?.close();
            }}
          >
            <X />
          </button>
          <Merek />
          <Link href="/">
            <House />
            Beranda
          </Link>
          {layanan.map(({ slug, label, Icon, isi }) => (
            <details key={slug} name="layanan-ponsel">
              <summary>
                <Icon size={19} />
                {label}
                <ChevronDown size={18} />
              </summary>
              <a href={"/layanan/" + slug}>Semua layanan {label}</a>
              {isi}
            </details>
          ))}
          <Link href="/#paket">
            <ShoppingBag />
            Paket Bangun Usaha
          </Link>
          <Link href="/#kebutuhan">
            <ArrowUpRight />
            Panduan layanan
          </Link>
          <Link href="/#portofolio">
            <Images />
            Portofolio
          </Link>
          <Link href="/#lokasi">
            <MapPin />
            Lokasi
          </Link>
          <Link href="/toko">
            <ShoppingBag />
            Toko Online
          </Link>
          <Link href="/masuk">
            <LogIn />
            Masuk Office
          </Link>
        </div>
      </dialog>
    </>
  );
}
export function Kaki(): ReactNode {
  return (
    <>
      <footer id="navigasi" className={c.footer}>
        <div className={s.row}>
          <div>
            <Merek />
            <p>
              Tebing Tinggi, Sumatera Utara
              <br />
              Senin–Sabtu, 09.00–18.00 WIB
            </p>
          </div>
          <div>
            <strong>Layanan</strong>
            {pilihan.map(([nama, slug]) => (
              <a key={slug} href={"/layanan/" + slug}>
                {nama}
              </a>
            ))}
          </div>
          <div>
            <strong>Akses</strong>
            <Link href="/toko">Toko Online</Link>
            <Link href="/masuk">Masuk Office</Link>
            <Link href="/#faq">Pertanyaan umum</Link>
            <a href="/profil-dad.pdf" download>
              Unduh profil DAD (PDF)
            </a>
          </div>
          <div>
            <strong>Kontak</strong>
            <a href={"https://wa.me/" + nomor}>0812-3491-5936</a>
            <a href={peta}>
              Google Maps <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className={s.row}>
          {sosial.map(([nama, href]) => (
            <a key={nama} href={href}>
              {nama}
            </a>
          ))}
          <small>© Desain Aja Dulu</small>
        </div>
      </footer>
      <Hub />
    </>
  );
}
