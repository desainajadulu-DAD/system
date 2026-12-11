"use client";

import { useState, useTransition, type ReactNode } from "react";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { aksiSetujuiKampanye } from "../aksi-member-crm";
import gaya from "../../_umum/layar.module.css";

/** Owner menyetujui draf. Persetujuan tidak mengirim pesan; pengiriman menunggu kanal resmi (T7). */
export function TombolSetujui({ id, judul, penerima }: { id: string; judul: string; penerima: number }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [terbuka, setTerbuka] = useState(false);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  return (
    <>
      <TombolUtama
        onClick={() => {
          setTerbuka(true);
        }}
      >
        Setujui draf
      </TombolUtama>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}
      <DialogKonfirmasi
        terbuka={terbuka}
        judul={`Setujui "${judul}"?`}
        isi={`Perkiraan penerima ${String(penerima)} pelanggan yang setuju promosi. Kampanye belum terkirim karena kanal resmi belum dikonfigurasi.`}
        labelKonfirmasi="Ya, setujui"
        memuat={memproses}
        onBatal={() => {
          setTerbuka(false);
        }}
        onKonfirmasi={() => {
          mulai(async () => {
            const jawaban = await aksiSetujuiKampanye(id, kunci);
            setTerbuka(false);
            if (jawaban.ok) {
              setGalat(null);
              setKunci(crypto.randomUUID());
              tampilkan({ pesan: `Kampanye "${judul}" disetujui. Belum dikirim.` });
            } else {
              setGalat(jawaban.galat.pesan);
            }
          });
        }}
      />
    </>
  );
}
