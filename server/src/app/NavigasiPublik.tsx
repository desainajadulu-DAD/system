"use client";
import { useRef, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  ChevronDown,
  Menu,
  ShoppingBag,
  X,
  MapPin,
  Images,
  House,
  LogIn,
} from "lucide-react";
import { pilihan, Hub } from "./Hub";
import { peta, nomor } from "@/modul/toko/publik";
import s from "./landing.module.css";
import c from "./hub.module.css";

import { sosial } from "./sosial";
function Merek(): ReactNode {
  return (
    <Link href="/" className={s.merek}>
      <Image
        src="/landing/dad.webp"
        width={50}
        height={50}
        unoptimized
        alt=""
      />
      Desain Aja Dulu
    </Link>
  );
}
export function Kepala({ aktif }: { aktif?: string }): ReactNode {
  const drawer = useRef<HTMLDialogElement>(null);
  const drop = useRef<HTMLDetailsElement>(null);
  const layanan = pilihan.map(([nama, slug, Icon]) => (
    <Link
      key={slug}
      href={"/layanan/" + slug}
      aria-current={aktif === slug ? "page" : undefined}
    >
      <Icon size={19} />
      {nama}
    </Link>
  ));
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
                if (!e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false;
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
                onClick={() => {
                  if (drop.current) drop.current.open = false;
                }}
              >
                {layanan}
                <Link href="/#layanan">
                  Semua layanan <ArrowUpRight size={17} />
                </Link>
              </div>
            </details>
            <Link href="/#portofolio">Portofolio</Link>
            <Link href="/#aplikasi-custom">Aplikasi Custom</Link>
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
          if (
            e.target === e.currentTarget ||
            (e.target instanceof Element && e.target.closest("a"))
          )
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
          <details open>
            <summary>
              Layanan <ChevronDown size={18} />
            </summary>
            {layanan}
          </details>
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
              <Link key={slug} href={"/layanan/" + slug}>
                {nama}
              </Link>
            ))}
          </div>
          <div>
            <strong>Akses</strong>
            <Link href="/toko">Toko Online</Link>
            <Link href="/masuk">Masuk Office</Link>
            <Link href="/#faq">Pertanyaan umum</Link>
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
