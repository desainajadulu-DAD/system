import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import gaya from "../penawaran.module.css";

/** Kode salah atau dicabut: tidak menyebut nomor, nama, atau data apa pun (TASK-033). */
export default function TautanTidakDitemukan(): ReactNode {
  return (
    <main className={gaya.tidakDitemukan}>
      <span className={gaya.ikonBesar}>
        <Ikon nama="kosong" ukuran={40} />
      </span>
      <h1>Tautan tidak ditemukan</h1>
      <p>Tautan ini tidak berlaku atau sudah diganti. Hubungi DAD lewat WhatsApp untuk meminta tautan baru.</p>
    </main>
  );
}
