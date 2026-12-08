"use client";

import { useState, useTransition, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolBahaya, TombolUtama } from "@/komponen/Tombol";
import type { PermintaanKeputusan } from "@/kontrak/persetujuan/kontrak";
import { aksiPutuskanPersetujuan } from "../aksi-persetujuan";
import gaya from "../../_umum/layar.module.css";

type Dialog = "setuju" | "tolak" | null;

/**
 * Tombol setujui dan tolak untuk langkah yang sedang menunggu (APV-01). Menolak wajib beralasan;
 * menyetujui boleh dengan catatan. Keduanya tercatat bersama nama pemutus dan waktunya.
 */
export function KeputusanPersetujuan({
  id,
  nomor,
  labelSetuju,
  pesanSetuju,
}: {
  id: string;
  nomor: string;
  /** "Teruskan ke Owner" untuk langkah pemeriksaan, "Setujui" untuk keputusan akhir. */
  labelSetuju: string;
  /** Notifikasi setelah berhasil, misalnya "APV-0007 diteruskan ke Owner." */
  pesanSetuju: string;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  function kirim(isi: PermintaanKeputusan, pesanBerhasil: string): void {
    setGalat(null);
    mulai(async () => {
      const hasil = await aksiPutuskanPersetujuan(id, isi);
      setDialog(null);
      if (hasil.ok) tampilkan({ pesan: pesanBerhasil });
      else setGalat(hasil.galat.pesan);
    });
  }

  return (
    <>
      <div className={gaya.aksiBaris}>
        <TombolUtama
          onClick={() => {
            setCatatan("");
            setDialog("setuju");
          }}
        >
          {labelSetuju}
        </TombolUtama>
        <TombolBahaya
          onClick={() => {
            setDialog("tolak");
          }}
        >
          Tolak
        </TombolBahaya>
      </div>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}

      <DialogKonfirmasi
        terbuka={dialog === "setuju"}
        judul={`${labelSetuju} ${nomor}?`}
        isi="Keputusan tercatat atas nama Anda dan tidak bisa dibatalkan."
        labelKonfirmasi={labelSetuju}
        memuat={memproses}
        onBatal={() => {
          setDialog(null);
        }}
        onKonfirmasi={() => {
          const alasan = catatan.trim() === "" ? null : catatan.trim();
          kirim({ keputusan: "SETUJU", alasan }, pesanSetuju);
        }}
      >
        <KolomTeks
          label="Catatan (boleh kosong)"
          value={catatan}
          maxLength={500}
          onChange={(e) => {
            setCatatan(e.target.value);
          }}
        />
      </DialogKonfirmasi>

      <DialogBerbahaya
        terbuka={dialog === "tolak"}
        judul={`Tolak ${nomor}?`}
        isi="Permintaan berakhir dan pemohon melihat alasan Anda. Keputusan tidak bisa dibatalkan."
        labelKonfirmasi="Tolak"
        memuat={memproses}
        onBatal={() => {
          setDialog(null);
        }}
        onKonfirmasi={(alasan) => {
          kirim({ keputusan: "TOLAK", alasan }, `${nomor} ditolak.`);
        }}
      />
    </>
  );
}
