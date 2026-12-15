"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  CodeXml,
  Hammer,
  House,
  Layers,
  MapPin,
  MessageCircle,
  Minus,
  Printer,
  ShoppingBag,
  X,
} from "lucide-react";
import { whatsapp, peta } from "@/modul/toko/publik";
import c from "./hub.module.css";

export const pilihan = [
  ["Workshop", "workshop", Hammer],
  ["Printshop", "printshop", Printer],
  ["Aplikasi Custom", "aplikasi-custom", CodeXml],
] as const;

function Dadi(): ReactNode {
  return (
    <svg className={c.robot} viewBox="0 0 100 102" aria-hidden="true">
      <defs>
        <linearGradient id="dadi-ungu" x2=".8" y2="1">
          <stop stopColor="#cb4cff" />
          <stop offset=".54" stopColor="#6721ef" />
          <stop offset="1" stopColor="#270976" />
        </linearGradient>
        <linearGradient id="dadi-putih" x2=".3" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".55" stopColor="#f6fdff" />
          <stop offset="1" stopColor="#baa8ff" />
        </linearGradient>
      </defs>
      <g stroke="#4b20a2" strokeWidth="2.4" fill="url(#dadi-putih)">
        <path d="M46 25L52 9" strokeWidth="4" />
        <circle cx="52" cy="8" r="5" fill="#ffcb23" />
        <rect x="8" y="33" width="79" height="21" rx="9" fill="url(#dadi-ungu)" />
        <ellipse cx="46" cy="76" rx="21" ry="20" />
        <ellipse cx="20" cy="77" rx="6" ry="11" transform="rotate(24 20 77)" />
        <g className={c.main}>
          <rect x="68" y="57" width="14" height="23" rx="7" transform="rotate(38 75 68)" />
        </g>
        <rect x="13" y="17" width="68" height="47" rx="21" />
        <rect x="20" y="25" width="54" height="33" rx="15" fill="#171334" />
      </g>
      <path className={c.eyes} d="M34 37v7m26-7v7" stroke="#36f6ff" strokeLinecap="round" strokeWidth="6" />
      <path d="M42 47q5 5 10 0" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
      <image href="/landing/dad.webp" x="34" y="65" width="24" height="24" />
    </svg>
  );
}
function pantau(ubah: () => void): () => void {
  window.addEventListener("storage", ubah);
  document.addEventListener("visibilitychange", ubah);
  return () => {
    window.removeEventListener("storage", ubah);
    document.removeEventListener("visibilitychange", ubah);
  };
}
function bacaMini(): boolean {
  try {
    return localStorage.getItem("dad-mini") === "1";
  } catch {
    return false;
  }
}
export function Hub({ toko = false }: { toko?: boolean }): ReactNode {
  const path = usePathname();
  const konteks = pilihan.find(([, slug]) => path === "/layanan/" + slug);
  const urutan = konteks ? [konteks, ...pilihan.filter((item) => item !== konteks)] : pilihan;
  const dialog = useRef<HTMLDialogElement>(null);
  const tersimpan = useSyncExternalStore(pantau, bacaMini, () => false);
  const [pilihanMini, setPilihanMini] = useState<boolean>();
  const mini = pilihanMini ?? tersimpan;
  // Saat menyusun paket, gunakan tombol konsultasi yang membawa isi pilihan.
  const [sedangMenyusun, aturPaket] = useState(false);
  useEffect(() => {
    const paket = document.querySelector("#paket aside");
    if (!paket || typeof IntersectionObserver === "undefined") return;
    const pantauPaket = new IntersectionObserver(
      ([bagian]) => {
        aturPaket(bagian.isIntersecting);
      },
      { rootMargin: "-94px 0px 0px" },
    );
    pantauPaket.observe(paket);
    return () => {
      pantauPaket.disconnect();
    };
  }, [path]);
  const jeda = useSyncExternalStore(
    pantau,
    () => document.hidden,
    () => false,
  );
  function kecilkan(): void {
    setPilihanMini(!mini);
    try {
      localStorage.setItem("dad-mini", mini ? "0" : "1");
    } catch {
      /* Berlaku di halaman ini saja */
    }
  }
  function buka(): void {
    dialog.current?.showModal();
  }
  if (toko && path !== "/toko" && path !== "/toko/katalog") return null;
  return (
    <div className={c.hub}>
      {!toko && (
        <div className={c.dock} role="navigation" aria-label="Menu cepat">
          <Link href="/">
            <House />
            Beranda
          </Link>
          <Link href="/#layanan">
            <Layers />
            Layanan
          </Link>
          <Link href="/toko">
            <ShoppingBag />
            Toko
          </Link>
          <button onClick={buka}>
            <MessageCircle />
            Kontak
          </button>
        </div>
      )}
      <div className={c.float} hidden={path === "/" && sedangMenyusun} data-mini={mini} data-jeda={jeda}>
        {!mini && (
          <button aria-label="Kecilkan DADI" className={c.min} onClick={kecilkan}>
            <Minus size={15} />
          </button>
        )}
        <button className={c.cta} aria-haspopup="dialog" aria-label="Hubungi Kami" onClick={buka}>
          {!mini && <Dadi />}
          <MessageCircle size={21} />
          <span>Hubungi Kami</span>
        </button>
      </div>
      <dialog
        ref={dialog}
        className={c.sheet}
        aria-labelledby="hub-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <button
            aria-label="Tutup kontak"
            className={c.close}
            onClick={() => {
              dialog.current?.close();
            }}
          >
            <X />
          </button>
          <h2 id="hub-title">Hubungi Kami</h2>
          <p>
            {toko
              ? "Perlu bantuan memilih produk?"
              : konteks
                ? "Sedang melihat " + konteks[0] + "?"
                : "Pilih layanan yang Anda butuhkan."}{" "}
            Pesan WhatsApp bisa Anda edit sebelum dikirim.
          </p>
          {urutan.map(([nama, slug, Icon]) => (
            <a
              key={slug}
              data-layanan={slug}
              href={whatsapp("saya ingin berkonsultasi tentang " + nama + ".")}
            >
              <Icon />
              {nama}
              <ArrowUpRight />
            </a>
          ))}
          <a
            href={whatsapp(
              toko ? "saya ingin bertanya tentang katalog toko." : "saya ingin bertanya tentang pesanan.",
            )}
          >
            <MessageCircle />
            {toko ? "Tanya katalog" : "Pertanyaan umum"}
            <ArrowUpRight />
          </a>
          <a href={peta}>
            <MapPin />
            Buka Google Maps
            <ArrowUpRight />
          </a>
          <button className={c.toggle} onClick={kecilkan}>
            {mini ? "Tampilkan" : "Sembunyikan"} DADI
          </button>
        </div>
      </dialog>
    </div>
  );
}
