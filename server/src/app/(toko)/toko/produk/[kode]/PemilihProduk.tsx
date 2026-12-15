"use client";

import { penawaran, tokoPublik, whatsapp } from "@/modul/toko/publik";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { ProdukToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import { hargaSatuan, JUMLAH_MAKSIMAL } from "@/modul/toko/keranjang";
import { tambahKeKeranjang } from "../../_data/penyimpanan-lokal";
import gaya from "../../toko.module.css";

/** Penghitung jumlah dengan tombol − dan + (area sentuh 48 px). */
export function Penghitung({
  nilai,
  onUbah,
  label,
}: {
  nilai: number;
  onUbah: (n: number) => void;
  label: string;
}): ReactNode {
  return (
    <div className={gaya.penghitung} role="group" aria-label={label}>
      <button
        type="button"
        aria-label="Kurangi"
        disabled={nilai <= 1}
        onClick={() => {
          onUbah(nilai - 1);
        }}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={JUMLAH_MAKSIMAL}
        value={nilai}
        aria-label={label}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isInteger(n) && n >= 1 && n <= JUMLAH_MAKSIMAL) onUbah(n);
        }}
      />
      <button
        type="button"
        aria-label="Tambah"
        disabled={nilai >= JUMLAH_MAKSIMAL}
        onClick={() => {
          onUbah(nilai + 1);
        }}
      >
        +
      </button>
    </div>
  );
}

/**
 * Pilihan opsi, jumlah, dan tombol beli (produk siap beli) atau minta penawaran (produk custom).
 * Harga di sini perkiraan dari katalog; harga sah dihitung ulang server saat checkout.
 */
export function PemilihProduk({ produk }: { produk: ProdukToko }): ReactNode {
  const router = useRouter();
  const { tampilkan } = useSnackbar();
  const [opsi, setOpsi] = useState<Record<string, string>>({});
  const [jumlah, setJumlah] = useState(1);
  const [cobaKirim, setCobaKirim] = useState(false);

  if (!produk.bisaDibeli) {
    return (
      <>
        <div className={gaya.info}>
          <span aria-hidden="true">ℹ</span>
          <div>
            Produk ini dipesan lewat penawaran. Ceritakan ukuran, jumlah, dan referensi Anda; tim DAD mengirim
            rincian harga untuk Anda setujui sebelum membayar.
          </div>
        </div>
        {tokoPublik && (
          <fieldset className={gaya.grupOpsi}>
            <legend>Jumlah yang ingin dipesan</legend>
            <Penghitung nilai={jumlah} onUbah={setJumlah} label="Jumlah" />
          </fieldset>
        )}
        <div className={gaya.bilahBeli}>
          <TombolKedua
            onClick={() => {
              tambahKeKeranjang({ kodeProduk: produk.kode, jumlah, opsi: {}, catatan: null });
              tampilkan({ pesan: "Disimpan di keranjang sebagai permintaan penawaran." });
            }}
          >
            Simpan di keranjang
          </TombolKedua>
          <Link
            href={
              tokoPublik
                ? whatsapp(
                    "mohon penawaran untuk " +
                      String(jumlah) +
                      " × " +
                      produk.nama +
                      " (" +
                      produk.kode +
                      "). Ukuran dan bahan: …",
                  )
                : penawaran(produk)
            }
            className={gaya.tautanUtama}
          >
            Minta Penawaran
          </Link>
        </div>
      </>
    );
  }

  const { hargaRp } = hargaSatuan(produk, opsi);

  function tambah(langsungBayar: boolean): void {
    setCobaKirim(true);
    if (hargaRp === null) return;
    tambahKeKeranjang({ kodeProduk: produk.kode, jumlah, opsi, catatan: null });
    if (langsungBayar) {
      router.push("/toko/keranjang");
      return;
    }
    tampilkan({ pesan: `${produk.nama} ditambahkan ke keranjang.` });
  }

  return (
    <>
      {produk.opsi.map((o) => (
        <fieldset key={o.kode} className={gaya.grupOpsi}>
          <legend>
            {o.nama}{" "}
            {o.wajib ? (
              <span className={gaya.wajib}>*</span>
            ) : (
              <span className={gaya.keterangan}>(opsional)</span>
            )}
          </legend>
          <div className={gaya.barisChip}>
            {o.pilihan.map((p) => (
              <label key={p.kode} className={gaya.chip}>
                <input
                  type="radio"
                  name={`opsi-${o.kode}`}
                  value={p.kode}
                  checked={opsi[o.kode] === p.kode}
                  onChange={() => {
                    setOpsi((lama) => ({ ...lama, [o.kode]: p.kode }));
                  }}
                />
                {p.nama}
                {p.tambahanRp !== null && p.tambahanRp > 0 ? ` +${teksRupiah(p.tambahanRp)}` : ""}
              </label>
            ))}
            {!o.wajib && Object.hasOwn(opsi, o.kode) && (
              <button
                type="button"
                className={gaya.chip}
                onClick={() => {
                  setOpsi((lama) => {
                    return Object.fromEntries(Object.entries(lama).filter(([kode]) => kode !== o.kode));
                  });
                }}
              >
                Hapus pilihan {o.nama}
              </button>
            )}
          </div>
          {cobaKirim && o.wajib && !(o.kode in opsi) ? (
            <p className={gaya.pesanGalat} role="alert">
              Pilih {o.nama.toLowerCase()} dulu.
            </p>
          ) : null}
        </fieldset>
      ))}
      <fieldset className={gaya.grupOpsi}>
        <legend>Jumlah{produk.satuan !== null ? ` (${produk.satuan})` : ""}</legend>
        <Penghitung nilai={jumlah} onUbah={setJumlah} label="Jumlah" />
      </fieldset>
      {hargaRp !== null && (
        <p className={gaya.keterangan}>
          {teksRupiah(hargaRp)} × {jumlah} {produk.satuan ?? ""} · Belum termasuk ongkir
        </p>
      )}
      <div className={gaya.bilahBeli}>
        <div aria-live="polite" aria-atomic="true">
          <span className={gaya.keterangan}>Perkiraan harga</span>
          <strong className={gaya.harga}>
            {hargaRp === null ? "Pilih opsi dulu" : teksRupiah(hargaRp * jumlah)}
          </strong>
        </div>
        <div className={gaya.barisAksi}>
          <TombolKedua
            ikon="keranjang"
            onClick={() => {
              tambah(false);
            }}
            aria-label="Tambah ke keranjang"
          >
            Keranjang
          </TombolKedua>
          <TombolUtama
            onClick={() => {
              tambah(true);
            }}
          >
            {tokoPublik ? "Lanjut" : "Beli"}
          </TombolUtama>
        </div>
      </div>
    </>
  );
}
