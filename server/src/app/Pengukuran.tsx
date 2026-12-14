"use client";
import { useEffect, useState, type ReactNode } from "react";
import Script from "next/script";
import s from "./landing.module.css";

const id = process.env.NEXT_PUBLIC_GA4_ID;
const key = "dad-izin-analitik";
type AnalyticsWindow = Window & { dataLayer?: unknown[] };
function kirim(...args: unknown[]) {
  const w = window as AnalyticsWindow;
  w.dataLayer ??= [];
  if (args.length > 0) {
    // eslint-disable-next-line prefer-rest-params -- Format perintah gtag.js
    w.dataLayer.push(arguments);
  }
}
export function Pengukuran({ layanan }: { layanan: string }): ReactNode {
  const [izin, ubah] = useState(false);
  useEffect(() => {
    if (!id || !izin) return;
    kirim("js", new Date());
    kirim("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    kirim("event", "page_view", {
      page_location: location.origin + location.pathname,
    });
    function ukur(e: MouseEvent) {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a) return;
      const event =
        a.hostname === "wa.me"
          ? "klik_whatsapp"
          : a.hostname === "goo.gl"
            ? "klik_peta"
            : a.pathname.startsWith("/toko")
              ? "buka_toko"
              : a.hash === "#portofolio"
                ? "lihat_portofolio"
                : null;
      if (event)
        kirim("event", event, {
          layanan:
            a.closest("section")?.id === "aplikasi-custom"
              ? "aplikasi-custom"
              : layanan,
          posisi:
            a.closest("section")?.id ||
            a.closest("header,footer")?.tagName ||
            "konten",
        });
    }
    document.addEventListener("click", ukur);
    return () => { document.removeEventListener("click", ukur); };
  }, [izin, layanan]);
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return null;
  return (
    <div className={s.izin}>
      <label>
        <input
          type="checkbox"
          name={key}
          checked={izin}
          onChange={(e) => {
            if (izin) {
              window.location.reload();
            } else {
              ubah(e.target.checked);
            }
          }}
        />{" "}
        Izinkan Google Analytics untuk kunjungan halaman ini
      </label>
      {izin && (
        <Script src={"https://www.googletagmanager.com/gtag/js?id=" + id} />
      )}
    </div>
  );
}
