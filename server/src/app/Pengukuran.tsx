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
    if (!id || !/^G-[A-Z0-9]+$/.test(id) || !izin) return;
    kirim("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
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
      if (!(e.target instanceof Element)) return;
      if (e.target.closest("[data-konsultasi]")) {
        kirim("event", "klik_whatsapp", { layanan: "paket", posisi: "paket", detail_diisi: true });
        return;
      }
      if (e.target.closest("#paket [data-contoh] button")) {
        kirim("event", "pilih_paket", { layanan: "paket" });
        return;
      }
      const demo = e.target.closest<HTMLButtonElement>("button[data-demo]");
      if (demo) {
        kirim("event", "pilih_demo", { layanan: "aplikasi-custom", modul: demo.dataset.demo });
        return;
      }
      const tujuan = e.target.closest("#kebutuhan summary");
      if (tujuan && !tujuan.closest("details")?.open) {
        kirim("event", "pilih_kebutuhan", {
          layanan: tujuan.closest("details")?.querySelector<HTMLElement>("[data-layanan]")?.dataset.layanan,
        });
        return;
      }
      const a = e.target.closest("a");
      if (!a) return;
      const event =
        a.pathname === "/profil-dad.pdf" ? "unduh_profil" :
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
            a.dataset.layanan ??
            (a.closest("section")?.id === "aplikasi-custom" ? "aplikasi-custom" : layanan),
          posisi: a.closest("section")?.id || a.closest("header,footer,dialog")?.tagName || "konten",
        });
    }
    document.addEventListener("click", ukur);
    return () => {
      document.removeEventListener("click", ukur);
      kirim("consent", "update", { analytics_storage: "denied" });
    };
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
      {izin && <Script src={"https://www.googletagmanager.com/gtag/js?id=" + id} />}
    </div>
  );
}
