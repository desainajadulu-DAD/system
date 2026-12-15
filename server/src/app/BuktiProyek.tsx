import Image from "next/image";
import type { ReactNode } from "react";
import { proyek } from "./bukti";
import s from "./landing.module.css";

export function Bukti(): ReactNode {
  const tayang = proyek.filter((p) => p.izinTayang && p.sebelum && p.sesudah && p.sebelum !== p.sesudah);
  if (!tayang.length) return null;
  return (
    <section id="hasil-produksi" className={s.wrap}>
      <h2>Proyek pelanggan</h2>
      {tayang.map((p) => (
        <article key={p.judul}>
          <h3>{p.judul}</h3>
          <div className={s.bukti}>
            {[
              ["Sebelum", p.sebelum],
              ["Sesudah", p.sesudah],
            ].map(([label, foto]) => (
              <figure key={label}>
                <Image
                  width={960}
                  height={640}
                  src={foto}
                  alt={p.judul + " · " + label}
                  sizes="(max-width: 600px) 90vw, 45vw"
                />
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
          {p.video && (
            <video width="640" controls playsInline preload="none" poster={p.sesudah} src={p.video.sumber}>
              <track kind="captions" srcLang="id" label="Indonesia" src={p.video.teks} default />
            </video>
          )}
          {p.ulasan?.terverifikasi && (
            <blockquote>
              “{p.ulasan.kutipan}” <cite>{p.ulasan.nama}</cite>
            </blockquote>
          )}
        </article>
      ))}
    </section>
  );
}
