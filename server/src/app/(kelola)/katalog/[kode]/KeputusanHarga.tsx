"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolBahaya, TombolUtama } from "@/komponen/Tombol";
import { aksiPutuskanHarga } from "../aksi-katalog";
import gaya from "../../_umum/layar.module.css";

/** Owner menyetujui atau menolak usulan harga dari Manager (MST-05). */
export function KeputusanHarga({ id }: { id: string }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<{ catatan?: string; umum?: string }>({});
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function putuskan(keputusan: "SETUJUI" | "TOLAK"): void {
    const isi = catatan.trim();
    if (keputusan === "TOLAK" && isi.length < 3) {
      setGalat({ catatan: "Tulis alasan penolakan." });
      return;
    }
    mulai(async () => {
      const jawaban = await aksiPutuskanHarga(id, {
        kunciIdempotensi: kunci,
        keputusan,
        catatan: isi === "" ? null : isi,
      });
      setKunci(crypto.randomUUID());
      if (jawaban.ok) {
        setGalat({});
        tampilkan({
          pesan: keputusan === "SETUJUI" ? "Harga disetujui." : "Usulan harga ditolak.",
        });
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label={`Keputusan usulan ${id}`}>
      <KolomTeks
        label="Catatan keputusan (wajib bila ditolak)"
        value={catatan}
        maxLength={500}
        pesanGalat={galat.catatan}
        onChange={(e) => {
          setCatatan(e.target.value);
        }}
      />
      {galat.umum !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.umum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolBahaya
          onClick={() => {
            putuskan("TOLAK");
          }}
          nonaktif={memproses}
        >
          Tolak
        </TombolBahaya>
        <TombolUtama
          onClick={() => {
            putuskan("SETUJUI");
          }}
          memuat={memproses}
        >
          Setujui harga
        </TombolUtama>
      </div>
    </div>
  );
}
