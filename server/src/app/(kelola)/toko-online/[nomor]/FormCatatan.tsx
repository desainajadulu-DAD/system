"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua } from "@/komponen/Tombol";
import { skemaPermintaanCatatan } from "@/kontrak/toko-staf/kontrak";
import { aksiTambahCatatan } from "../aksi-toko-online";
import gaya from "../../_umum/layar.module.css";

/** Tambah catatan internal; hanya terlihat staf. */
export function FormCatatan({ nomor }: { nomor: string }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [isi, setIsi] = useState("");
  const [galat, setGalat] = useState<string | undefined>();
  const [memproses, mulai] = useTransition();

  function simpan(): void {
    const periksa = skemaPermintaanCatatan.safeParse({ kunciIdempotensi: kunci, isi });
    if (!periksa.success) {
      setGalat(periksa.error.issues.at(0)?.message);
      return;
    }
    mulai(async () => {
      const jawaban = await aksiTambahCatatan(nomor, periksa.data);
      if (jawaban.ok) {
        setIsi("");
        setGalat(undefined);
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: "Catatan internal tersimpan." });
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.formulir}>
      <KolomTeks
        label="Catatan baru"
        value={isi}
        maxLength={1000}
        pesanGalat={galat}
        onChange={(e) => {
          setIsi(e.target.value);
        }}
      />
      <div className={gaya.aksiBaris}>
        <TombolKedua onClick={simpan} memuat={memproses}>
          Simpan catatan
        </TombolKedua>
      </div>
    </div>
  );
}
