"use client";
import { useState } from "react";
import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";
import { segmen, type Tarif, type Segmen } from "@/modul/master/simulasi";
import { teksEstimasi } from "@/modul/master/katalog";
import { galeri } from "@/app/layanan/galeri";
import { situs } from "@/app/layanan/data";
import s from "./master.module.css";

export function KatalogPdf({
  p,
  khusus,
  harga,
  deskripsi,
  foto,
  publik,
}: {
  p: Produk;
  khusus: Tarif[];
  harga: UsulanHarga["tingkat"];
  deskripsi: string;
  foto: string[];
  publik: boolean;
}): React.ReactNode {
  const [jenis, pilih] = useState<Segmen>("Retail");
  const [sibuk, tunggu] = useState(false);
  const [pesan, info] = useState("");
  const [berkas, simpan] = useState<{ file: File; kunci: string } | null>(null);
  const konsep = galeri(p.kode);
  const [sumber, atur] = useState(foto.length ? "Toko" : konsep ? "Konsep" : "Tanpa foto");
  const gambar =
    sumber === "Toko"
      ? foto.slice(0, 2)
      : sumber === "Konsep" && konsep
        ? [konsep.foto[0], konsep.foto.at(2) ?? konsep.foto[1]]
        : [];
  const baris = [
    deskripsi || konsep?.panduan || p.kategori,
    p.estimasi ? "Estimasi " + teksEstimasi(p.estimasi) : "",
    "Spesifikasi dan harga · " + jenis,
  ];
  for (const v of p.varian.filter((x) => x.aktif)) {
    baris.push(
      [
        v.nama,
        v.spesifikasi,
        v.moq ? "Minimum " + String(v.moq) + " " + (p.satuanJual ?? "") : "",
        v.kelipatan ? "Kelipatan " + String(v.kelipatan) : "",
      ]
        .filter(Boolean)
        .join(" · "),
    );
    const daftar =
      jenis === "Retail"
        ? harga
            .filter((h) => h.idVarian === v.id)
            .map((h) => ({ minimum: h.jumlahMin, maksimum: h.jumlahMaks, harga: h.hargaRp }))
        : khusus.filter((h) => h.varian === v.id && h.segmen === jenis).sort((a, b) => a.minimum - b.minimum);
    if (!daftar.length) baris.push("Harga sesuai penawaran");
    daftar.forEach((t, i) => {
      const berikut = daftar.at(i + 1);
      const maks = t.maksimum ?? (berikut ? berikut.minimum - 1 : null);
      baris.push(
        "Harga " +
          String(t.minimum) +
          (maks ? "–" + String(maks) : "+") +
          " " +
          (p.satuanJual ?? "unit") +
          " · Rp" +
          t.harga.toLocaleString("id-ID") +
          " per " +
          (p.satuanJual ?? "unit"),
      );
    });
  }
  if (konsep) baris.push("Galeri konsep · " + situs + "layanan/galeri/" + p.kode);
  if (publik) baris.push("Toko · " + situs + "toko/produk/" + p.kode);
  const isi = baris.filter(Boolean);
  const teks = ["*" + p.nama + " · Desain Aja Dulu*", ...isi].join("\n");
  const kunci = JSON.stringify([teks, gambar]);
  const file = kunci === berkas?.kunci ? berkas.file : null;
  async function buat() {
    tunggu(true);
    info("");
    try {
      const { buatPdf } = await import("./buat-pdf");
      const pdf = await buatPdf(p.kode, p.nama, isi, gambar, sumber === "Konsep");
      simpan({ file: pdf, kunci });
    } catch {
      info("Gagal membuat PDF. Periksa izin akses foto atau pilih tanpa foto.");
    } finally {
      tunggu(false);
    }
  }
  async function bagikan(f: File) {
    try {
      if (typeof navigator.canShare !== "function" || !navigator.canShare({ files: [f] })) {
        info("Unduh PDF dan lampirkan di WhatsApp. Perangkat ini tidak mendukung berbagi PDF langsung.");
        return;
      }
      await navigator.share({ files: [f], text: teks });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        info("Unduh PDF lalu lampirkan ke pesan secara manual.");
    }
  }
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <label>
          Segmen PDF
          <select
            value={jenis}
            onChange={(e) => {
              pilih(e.target.value as Segmen);
              info("");
            }}
          >
            {segmen.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Sumber foto
          <select
            value={sumber}
            onChange={(e) => {
              atur(e.target.value);
              info("");
            }}
          >
            {foto.length > 0 && <option>Toko</option>}
            {konsep && <option>Konsep</option>}
            <option>Tanpa foto</option>
          </select>
        </label>
        {!file ? (
          <button disabled={sibuk} className={s.primary} onClick={() => void buat()}>
            {sibuk ? "Menyiapkan…" : "Buat PDF"}
          </button>
        ) : (
          <>
            <button
              className={s.primary}
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(file);
                a.download = file.name;
                a.click();
                setTimeout(() => {
                  URL.revokeObjectURL(a.href);
                }, 5000);
              }}
            >
              Unduh PDF
            </button>
            <button className={s.wa} onClick={() => void bagikan(file)}>
              Bagikan PDF
            </button>
          </>
        )}
        <a href={"https://wa.me/?text=" + encodeURIComponent(teks)} target="_blank" rel="noreferrer">
          Pesan WhatsApp
        </a>
      </div>
      <span role="status">{pesan}</span>
      <div className={s.calc}>
        <strong>
          {p.nama} · {p.kode}
        </strong>
        <div className={s.row}>
          {gambar.map((x) => (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau sumber katalog eksternal
            <img key={x} style={{ maxWidth: "46%", height: 165, objectFit: "contain" }} alt={p.nama} src={x} />
          ))}
        </div>
        {sumber === "Konsep" && <small>Ilustrasi konsep · Google Stitch</small>}
        {isi.map((x, i) => (
          <div key={i}>{x}</div>
        ))}
      </div>
      <p>
        Periksa segmen sebelum mengirim. Pesan WhatsApp berisi teks. Untuk melampirkan berkas, buat PDF lalu pilih
        Bagikan PDF.
      </p>
    </div>
  );
}
