"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, SlidersHorizontal } from "lucide-react";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { paketTersedia, rekomendasi } from "@/modul/toko/etalase";
import { whatsapp } from "@/modul/toko/publik";
import { GridProduk } from "./KartuProduk";
import { HargaProduk } from "./Umum";
import s from "../toko.module.css";

export function PilihanUsaha({ produk }: { produk: ProdukToko[] }): ReactNode {
  const paket = paketTersedia(produk);
  const [aktif, pilih] = useState(0);
  const [lewati, ubah] = useState<string[]>([]);
  const [kueri, cari] = useState("");
  const [teks, tanya] = useState("");
  const p = paket.at(aktif);
  const daftar = p?.isi ?? produk.slice(0, 4);
  const isi = daftar.filter((x) => !lewati.includes(x.kode));
  const cocok = kueri ? rekomendasi(produk, kueri) : [];
  if (!produk.length) return null;
  return (
    <>
      <section className={s.usaha}>
        <h2>Pilihan untuk usaha Anda</h2>
        {p && <p className={s.keterangan}>Pilih jenis usaha untuk melihat produk yang bisa dipesan bersama.</p>}
        {paket.length > 0 && (
          <div className={s.barisChip} role="group" aria-label="Jenis usaha">
            {paket.map((k, i) => (
              <button
                className={s.chip}
                key={k.nama}
                aria-pressed={i === aktif}
                onClick={() => {
                  pilih(i);
                  ubah([]);
                }}
              >
                {k.nama}
              </button>
            ))}
          </div>
        )}
        <GridProduk produk={daftar} label="Inspirasi usaha" />
        <div className={s.caption}>
          Gambar bertanda konsep merupakan ilustrasi desain.{" "}
          <Link href="/toko/katalog">
            Semua produk <ArrowRight size={16} />
          </Link>
        </div>
        {p && (
          <div className={s.paket}>
            <div>
              <small>Paket {p.nama}</small>
              <h3>Bahas satu paket dalam sekali chat.</h3>
              <p>Pilih kebutuhan Anda. Tim DAD akan merinci harga dan waktu produksi.</p>
              <div className={s.pilihan}>
                {daftar.map((x) => (
                  <label key={x.kode}>
                    <input
                      type="checkbox"
                      checked={!lewati.includes(x.kode)}
                      onChange={(e) => {
                        ubah(e.target.checked ? lewati.filter((k) => k !== x.kode) : [...lewati, x.kode]);
                      }}
                    />
                    {x.nama}
                  </label>
                ))}
              </div>
            </div>
            {isi.length ? (
              <a
                className={s.tautanUtama}
                href={whatsapp(
                  "saya ingin membahas paket " +
                    p.nama +
                    ". Mohon rincian harga dan waktu produksi untuk:\n" +
                    isi.map((x) => x.nama + " (" + x.kode + ")").join("\n"),
                )}
              >
                <MessageCircle size={18} />
                Konsultasi WhatsApp
              </a>
            ) : (
              <p role="status">Pilih setidaknya satu produk.</p>
            )}
          </div>
        )}
      </section>
      <section className={s.usaha}>
        <h2>Produk apa yang Anda butuhkan?</h2>
        <form
          className={s.cari}
          onSubmit={(e) => {
            e.preventDefault();
            cari(teks.trim());
          }}
        >
          <SlidersHorizontal size={20} />
          <input
            aria-label="Ceritakan kebutuhan"
            type="search"
            placeholder="Misalnya, ingin buka kedai kopi"
            value={teks}
            onChange={(e) => {
              tanya(e.target.value);
              if (!e.target.value) cari("");
            }}
            required
            maxLength={240}
          />
          <button type="submit" aria-label="Cari rekomendasi">
            <ArrowRight size={20} />
          </button>
        </form>
        <p aria-live="polite" className={s.keterangan}>
          {kueri
            ? cocok.length
              ? "Rekomendasi untuk “" + kueri + "”"
              : "Belum ada yang cocok. Coba sebutkan jenis usaha atau produk."
            : "Rekomendasi dihitung di perangkat ini dari katalog yang tersedia."}
        </p>
        {cocok.length > 0 && <GridProduk produk={cocok} label="Rekomendasi sesuai kebutuhan" />}
        <Bandingkan produk={produk} />
      </section>
    </>
  );
}

function Bandingkan({ produk }: { produk: ProdukToko[] }): ReactNode {
  const [kode, pilih] = useState([produk[0]?.kode, produk[1]?.kode]);
  if (produk.length < 2) return null;
  return (
    <details className={s.lipat}>
      <summary>Bandingkan dua produk</summary>
      <div className={s.banding}>
        {kode.map((k, i) => {
          const p = produk.find((x) => x.kode === k);
          if (!p) return null;
          return (
            <div key={i}>
              <label>
                Produk {i + 1}
                <select
                  value={k}
                  onChange={(e) => {
                    pilih(kode.map((v, j) => (i === j ? e.target.value : v)));
                  }}
                >
                  {produk.map((x) => (
                    <option key={x.kode} disabled={kode[1 - i] === x.kode} value={x.kode}>
                      {x.nama}
                    </option>
                  ))}
                </select>
              </label>
              <HargaProduk produk={p} />
              <p>{p.deskripsi}</p>
              {p.varian?.map((v) => (
                <p key={v.id}>
                  <strong>{v.nama}</strong>
                  {v.moq ? " · Min. " + String(v.moq) + " " + (p.satuan ?? "unit") : ""}
                </p>
              ))}
              <p>{p.estimasiPengerjaan ?? "Jadwal dikonfirmasi tim DAD"}</p>
              <Link href={"/toko/produk/" + encodeURIComponent(k)}>Detail {p.nama}</Link>
            </div>
          );
        })}
      </div>
    </details>
  );
}
