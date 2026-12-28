"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { ZoomIn, X, Upload, Rotate3D } from "lucide-react";
import type { ProdukToko, ProfilToko } from "@/kontrak/toko/kontrak";
import { periksaBerkas, teksUkuran, BATAS_TEKNIS_BYTE } from "@/modul/toko/berkas";
import { mediaProduk } from "../../_komponen/media";
import { Ilustrasi } from "../../_komponen/Umum";
import s from "../../toko.module.css";

export function Galeri({ produk }: { produk: ProdukToko }): ReactNode {
  const foto = mediaProduk(produk);
  const [pilih, pilihFoto] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const f = foto.at(pilih) ?? foto.at(0);
  if (!f) return <Ilustrasi produk={produk} besar />;
  return (
    <>
      <button
        type="button"
        className={s.besar}
        aria-label="Perbesar gambar"
        onClick={() => dialog.current?.showModal()}
      >
        <Image src={f.url} alt={f.alt} unoptimized fill loading="eager" />
        <ZoomIn size={36} />
      </button>
      {foto.length > 1 && (
        <div className={s.thumb}>
          {foto.map((item, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === pilih}
              aria-label={"Gambar " + String(i + 1)}
              onClick={() => {
                pilihFoto(i);
              }}
            >
              <Image src={item.url} alt={item.alt} unoptimized width={112} height={84} />
            </button>
          ))}
        </div>
      )}
      <p className={s.keterangan}>
        {produk.foto.length ? f.alt : "Ilustrasi konsep. Hasil akhir mengikuti bahan dan desain yang disetujui."}
      </p>
      <dialog aria-label="Gambar produk" className={s.zoom} ref={dialog}>
        <button aria-label="Tutup gambar" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <Image src={f.url} alt={f.alt} unoptimized width={1280} height={960} />
      </dialog>
    </>
  );
}

/** Model kemasan sederhana. Semua gambar lokal dilepas saat berkas diganti atau halaman ditutup. */
export function Studio({
  produk,
  batas,
  file,
  atur,
}: {
  produk: ProdukToko;
  batas: ProfilToko["batasUnggah"];
  file: File | null;
  atur: (f: File | null) => void;
}): ReactNode {
  const [putar, sudut] = useState(0);
  const [gambar, tampil] = useState("");
  const [galat, lapor] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const awal = useRef(0);
  const tas = ["P01", "P02"].includes(produk.kode);
  const kotak = produk.kode === "P08";
  const model = tas || kotak;
  const maks = Math.min(batas.ukuranMaksimalByte ?? BATAS_TEKNIS_BYTE, BATAS_TEKNIS_BYTE);
  useEffect(() => {
    if (!file?.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      tampil(url);
    };
    img.onerror = () => {
      lapor("Gambar rusak atau tidak dapat dibuka.");
      atur(null);
    };
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file, atur]);
  function baca(f: File | null) {
    tampil("");
    lapor("");
    if (input.current) input.current.value = "";
    if (f) {
      const masalah = periksaBerkas([{ nama: f.name, tipe: f.type, ukuranByte: f.size }], batas).at(0);
      if (masalah) {
        lapor(masalah.pesan);
        atur(null);
        return;
      }
    }
    atur(f);
  }
  return (
    <details className={s.lipat}>
      <summary>{model ? "Coba desain & putar 360°" : "Lampirkan desain atau referensi"}</summary>
      {model && (
        <>
          <div
            className={s.adegan}
            aria-hidden="true"
            onPointerDown={(e) => {
              awal.current = e.clientX - putar;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                sudut(((Math.round(e.clientX - awal.current) % 360) + 360) % 360);
            }}
          >
            <div
              className={s.model}
              data-tas={tas}
              style={{ transform: "rotateX(-9deg) rotateY(" + String(putar) + "deg)" }}
            >
              <div className={s.depan}>
                {gambar ? <Image unoptimized src={gambar} width={100} height={88} alt="" /> : <span>Logo Anda</span>}
              </div>
              <div className={s.belakang} />
              <div className={s.kiri} />
              <div className={s.kanan} />
              <div className={s.atas} />
            </div>
          </div>
          <label className={s.putar}>
            <Rotate3D size={20} />
            Putar kemasan · {putar}°
            <input
              type="range"
              min="0"
              max="360"
              value={putar}
              onChange={(e) => {
                sudut(Number(e.target.value));
              }}
            />
          </label>
          <p className={s.keterangan}>Simulasi bentuk dan posisi logo. Warna dan skala dapat berbeda saat dicetak.</p>
        </>
      )}
      {!model && gambar && (
        <Image className={s.contoh} unoptimized src={gambar} width={300} height={180} alt="Pratinjau berkas lokal" />
      )}
      <p className={s.keterangan}>
        Pilih gambar atau PDF hingga {teksUkuran(maks)}. Berkas tetap di perangkat sampai Anda membagikannya. PDF hanya
        sebagai lampiran.
      </p>
      <input
        type="file"
        ref={input}
        hidden
        accept={batas.tipeDiizinkan.join(",")}
        onChange={(e) => {
          baca(e.target.files?.[0] ?? null);
        }}
      />
      <button type="button" className={s.chip} onClick={() => input.current?.click()}>
        <Upload size={18} />
        {file ? "Ganti berkas" : "Pilih berkas"}
      </button>
      {file && (
        <p>
          {file.name}{" "}
          <button
            type="button"
            className={s.chip}
            onClick={() => {
              baca(null);
            }}
          >
            Hapus berkas
          </button>
        </p>
      )}
      {galat && (
        <p role="alert" className={s.pesanGalat}>
          {galat}
        </p>
      )}
    </details>
  );
}
