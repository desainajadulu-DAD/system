"use client";
import { useState, type ReactNode } from "react";
import { Share2, ShoppingBag } from "lucide-react";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { hitungPilihan, rangkaiPesan } from "@/modul/toko/etalase";
import { labelOpsi } from "@/modul/toko/keranjang";
import { whatsapp } from "@/modul/toko/publik";
import { tambahKeKeranjang } from "../../_data/penyimpanan-lokal";
import { Penghitung } from "./PemilihProduk";
import s from "../../toko.module.css";

export function Penawaran({ produk: p, file }: { produk: ProdukToko; file: File | null }): ReactNode {
  const varian = p.varian ?? [];
  const [id, setId] = useState(varian.at(0)?.id);
  const v = varian.find((x) => x.id === id);
  const [opsi, pilih] = useState<Record<string, string>>({});
  const [jumlah, atur] = useState(v?.moq ?? 1);
  const [catatan, tulis] = useState("");
  const { tampilkan } = useSnackbar();
  const { satuan, total, masalah } = hitungPilihan(p, v, opsi, jumlah);
  const rincian = [v?.nama, ...labelOpsi(p, opsi).map((o) => o.nama + ": " + o.pilihan)].filter(Boolean).join(" · ");
  const pesan = rangkaiPesan(p, jumlah, rincian, catatan);
  function simpan() {
    if (masalah) return;
    tambahKeKeranjang({ kodeProduk: p.kode, idVarian: id, jumlah, opsi, catatan: catatan.trim() || null });
    tampilkan({ pesan: "Pilihan disimpan di keranjang." + (file ? " Bagikan berkas secara terpisah." : "") });
  }
  async function bagikan() {
    if (!file || masalah) return;
    try {
      const data = { files: [file], text: "Halo Desain Aja Dulu, " + pesan };
      if ("canShare" in navigator && navigator.canShare(data)) {
        await navigator.share(data);
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    tampilkan({ pesan: "Buka WhatsApp lewat Minta penawaran, lalu lampirkan berkas secara manual." });
  }
  return (
    <>
      {varian.length > 1 && (
        <fieldset className={s.grupOpsi}>
          <legend>Varian</legend>
          <div className={s.pilihan}>
            {varian.map((x) => (
              <button
                className={s.chip}
                key={x.id}
                aria-pressed={x.id === id}
                onClick={() => {
                  setId(x.id);
                  atur(x.moq ?? 1);
                }}
              >
                {x.nama}
              </button>
            ))}
          </div>
          <details className={s.lipat}>
            <summary>Bandingkan varian</summary>
            {varian.map((x) => (
              <p key={x.id}>
                <strong>{x.nama}</strong> ·{" "}
                {x.moq ? "Minimal " + String(x.moq) + " " + (p.satuan ?? "unit") : "Konfirmasi minimum"}
                {x.kelipatan ? " · Kelipatan " + String(x.kelipatan) : ""}
                {x.tingkat.map((t) => (
                  <span key={t.jumlahMin}>
                    {" "}
                    · {t.jumlahMin}
                    {t.jumlahMaks ? "–" + String(t.jumlahMaks) : "+"} {teksRupiah(t.hargaRp)}/{p.satuan ?? "unit"}
                  </span>
                ))}
              </p>
            ))}
          </details>
        </fieldset>
      )}
      {v && (v.moq || v.kelipatan || v.nama !== "Varian utama") && (
        <div className={s.minimum}>
          {v.nama !== "Varian utama" && <strong>{v.nama} </strong>}
          {v.moq && (
            <>
              Minimal {v.moq} {p.satuan ?? "unit"}{" "}
            </>
          )}
          {v.kelipatan && <> · Kelipatan {v.kelipatan}</>}
        </div>
      )}
      {p.opsi.map((o) => (
        <fieldset className={s.grupOpsi} key={o.kode}>
          <legend>
            {o.nama}
            {o.wajib ? " *" : " (opsional)"}
          </legend>
          <div className={s.pilihan}>
            {o.pilihan.map((x) => (
              <button
                className={s.chip}
                key={x.kode}
                aria-pressed={opsi[o.kode] === x.kode}
                onClick={() => {
                  pilih(
                    !o.wajib && opsi[o.kode] === x.kode
                      ? Object.fromEntries(Object.entries(opsi).filter(([k]) => k !== o.kode))
                      : { ...opsi, [o.kode]: x.kode },
                  );
                }}
              >
                {x.nama}
                {x.tambahanRp ? " +" + teksRupiah(x.tambahanRp) : ""}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className={s.grupOpsi}>
        <legend>Jumlah {p.satuan ? "(" + p.satuan + ")" : ""}</legend>
        <Penghitung nilai={jumlah} onUbah={atur} label="Jumlah" />
      </fieldset>
      <label className={s.catatan}>
        Catatan pesanan
        <textarea
          rows={3}
          value={catatan}
          onChange={(e) => {
            tulis(e.target.value);
          }}
          placeholder="Ukuran, bahan, warna, atau tanggal dibutuhkan…"
          maxLength={360}
        />
      </label>
      <div aria-live="polite">
        {masalah ? (
          <p className={s.pesanGalat}>{masalah}</p>
        ) : total !== null && satuan !== null ? (
          <p>
            Estimasi {teksRupiah(satuan)} × {jumlah} = <strong>{teksRupiah(total)}</strong> sebelum ongkir.
          </p>
        ) : (
          <p className={s.keterangan}>Tim DAD akan mengonfirmasi harga dan jadwal sebelum pembayaran.</p>
        )}
      </div>
      {file && (
        <>
          <p className={s.keterangan}>
            Tautan WhatsApp hanya membawa teks. Bagikan {file.name} lewat menu perangkat atau lampirkan sendiri di chat.
          </p>
          <button className={s.chip} disabled={!!masalah} onClick={() => void bagikan()}>
            <Share2 size={18} />
            Bagikan berkas dan pesan
          </button>
        </>
      )}
      <div className={s.aksiPesan}>
        <button className={s.chip} disabled={!!masalah} onClick={simpan}>
          <ShoppingBag size={17} />
          Keranjang
        </button>
        {masalah ? (
          <button className={s.tautanUtama} disabled>
            Minta penawaran
          </button>
        ) : (
          <a className={s.tautanUtama} href={whatsapp(pesan)}>
            Minta penawaran
          </a>
        )}
      </div>
    </>
  );
}
