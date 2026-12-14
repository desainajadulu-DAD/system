"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { aksiUbahCatatanPesanan } from "./aksi-pesanan";
import gaya from "./pesanan.module.css";

const PANJANG_MAKSIMAL = 500;

/** Catatan internal pesanan (PSN KELOLA). Tidak tampil ke pelanggan dan tidak mengubah status. */
export function FormCatatanPesanan({
  id,
  nomor,
  versiData,
  catatan,
  bolehUbah,
}: {
  id: string;
  nomor: string;
  versiData: number;
  catatan: string | null;
  bolehUbah: boolean;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const idArea = useId();
  const [mengubah, setMengubah] = useState(false);
  const [teks, setTeks] = useState(catatan ?? "");
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  function simpan(): void {
    mulai(async () => {
      const hasil = await aksiUbahCatatanPesanan(id, { kunciIdempotensi: kunci, versiData, catatan: teks.trim() === "" ? null : teks.trim() });
      if (hasil.ok) {
        setMengubah(false);
        setGalat(null);
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: `Catatan ${nomor} disimpan.` });
      } else {
        setGalat(hasil.galat.pesan);
      }
    });
  }

  if (!mengubah) {
    return (
      <>
        <p className={catatan === null ? gaya.samar : gaya.catatan}>{catatan ?? "Belum ada catatan."}</p>
        {bolehUbah ? (
          <TombolKedua type="button" onClick={() => { setMengubah(true); }}>
            Ubah catatan
          </TombolKedua>
        ) : null}
      </>
    );
  }

  return (
    <div className={gaya.formCatatan}>
      <label htmlFor={idArea} className={gaya.labelArea}>
        Catatan internal
      </label>
      <textarea
        id={idArea}
        className={gaya.areaTeks}
        value={teks}
        maxLength={PANJANG_MAKSIMAL}
        rows={4}
        onChange={(e) => { setTeks(e.currentTarget.value); }}
        aria-describedby={`${idArea}-sisa`}
      />
      <p id={`${idArea}-sisa`} className={gaya.samar}>
        {teks.length}/{PANJANG_MAKSIMAL} huruf. Kosongkan untuk menghapus catatan.
      </p>
      {galat === null ? null : (
        <p role="alert" className={gaya.pesanGalat}>
          {galat}
        </p>
      )}
      <div className={gaya.aksiSaring}>
        <TombolUtama type="button" onClick={simpan} memuat={memproses}>
          Simpan catatan
        </TombolUtama>
        <TombolTeks
          type="button"
          onClick={() => {
            setTeks(catatan ?? "");
            setMengubah(false);
            setGalat(null);
          }}
        >
          Batal
        </TombolTeks>
      </div>
    </div>
  );
}
