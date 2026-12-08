"use client";

import { useState, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import gaya from "./galeri.module.css";

const abaikan = (): void => undefined;

function Contoh({ judul, children, penuh = false }: { judul: string; children: ReactNode; penuh?: boolean }): ReactNode {
  return (
    <figure className={penuh ? `${gaya.contoh} ${gaya.penuh}` : gaya.contoh}>
      <figcaption>{judul}</figcaption>
      {children}
    </figure>
  );
}

/** Kolom rupiah: semua keadaan dan satu kolom yang bisa dicoba. */
export function GaleriKolomRupiah(): ReactNode {
  const [nilai, setNilai] = useState<number | null>(null);
  return (
    <div className={gaya.kisiLebar}>
      <Contoh judul="Coba ketik">
        <KolomRupiah
          label="Nominal uji"
          nilai={nilai}
          onNilaiBerubah={setNilai}
          keterangan={nilai === null ? "Hanya bilangan bulat" : `Tersimpan sebagai ${String(nilai)}`}
        />
      </Contoh>
      <Contoh judul="Normal">
        <KolomRupiah label="Uang muka" nilai={1250000} onNilaiBerubah={abaikan} />
      </Contoh>
      <Contoh judul="Fokus">
        <KolomRupiah label="Uang muka" nilai={1250000} onNilaiBerubah={abaikan} pratinjau="fokus" />
      </Contoh>
      <Contoh judul="Kosong">
        <KolomRupiah label="Uang muka" nilai={null} onNilaiBerubah={abaikan} petunjuk="0" />
      </Contoh>
      <Contoh judul="Nonaktif">
        <KolomRupiah
          label="Uang muka"
          nilai={1250000}
          onNilaiBerubah={abaikan}
          nonaktif
          alasanNonaktif="Pembayaran sudah diverifikasi"
        />
      </Contoh>
      <Contoh judul="Memuat">
        <KolomRupiah label="Uang muka" nilai={1250000} onNilaiBerubah={abaikan} memuat />
      </Contoh>
      <Contoh judul="Galat">
        <KolomRupiah label="Uang muka" nilai={0} onNilaiBerubah={abaikan} pesanGalat="Nominal harus lebih dari nol" />
      </Contoh>
      <Contoh judul="Berhasil">
        <KolomRupiah label="Uang muka" nilai={1250000} onNilaiBerubah={abaikan} berhasil />
      </Contoh>
    </div>
  );
}

/** Dialog konfirmasi, dialog berbahaya, dan snackbar dengan Batalkan. */
export function GaleriLapisan(): ReactNode {
  const { tampilkan } = useSnackbar();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [berbahaya, setBerbahaya] = useState(false);
  return (
    <div className={gaya.barisDemo}>
      <TombolKedua
        onClick={() => {
          setKonfirmasi(true);
        }}
      >
        Kirim penawaran contoh
      </TombolKedua>
      <TombolKedua
        onClick={() => {
          setBerbahaya(true);
        }}
      >
        Batalkan pesanan contoh
      </TombolKedua>
      <TombolUtama
        ikon="tutup"
        onClick={() => {
          tampilkan({
            pesan: "Baris dihapus",
            labelAksi: "Batalkan",
            onAksi: () => {
              tampilkan({ pesan: "Penghapusan dibatalkan" });
            },
          });
        }}
      >
        Hapus baris contoh
      </TombolUtama>
      <DialogKonfirmasi
        terbuka={konfirmasi}
        judul="Kirim penawaran?"
        isi="Penawaran contoh akan dikirim ke pelanggan lewat WhatsApp."
        labelKonfirmasi="Kirim"
        onKonfirmasi={() => {
          setKonfirmasi(false);
          tampilkan({ pesan: "Penawaran terkirim" });
        }}
        onBatal={() => {
          setKonfirmasi(false);
        }}
      />
      <DialogBerbahaya
        terbuka={berbahaya}
        judul="Batalkan pesanan?"
        isi="Pembatalan butuh persetujuan Owner dan tercatat di jejak audit."
        labelKonfirmasi="Ya, batalkan"
        onKonfirmasi={(alasan) => {
          setBerbahaya(false);
          tampilkan({ pesan: `Pembatalan diajukan: ${alasan}` });
        }}
        onBatal={() => {
          setBerbahaya(false);
        }}
      />
    </div>
  );
}
