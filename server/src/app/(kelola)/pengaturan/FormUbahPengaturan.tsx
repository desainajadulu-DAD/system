"use client";

import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useTutupLembar } from "@/komponen/LembarSamping";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { tanggalPanjang } from "@/komponen/format-waktu";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import type { Pengaturan } from "@/kontrak/pengaturan/kontrak";
import { aksiUbahPengaturan } from "./aksi-pengaturan";
import { bacaMasukanNilai, masukanDariNilai, tampilNilai } from "./_data/nilai-pengaturan";
import gaya from "../_umum/layar.module.css";

interface Galat {
  nilai?: string;
  berlakuMulai?: string;
  alasan?: string;
}

const AWALAN: Partial<Record<Pengaturan["jenis"], string>> = { rupiah: "Rp" };
const KETERANGAN_NILAI: Record<Pengaturan["jenis"], string> = {
  persen_bp: "Dalam persen, misalnya 50 atau 12,5.",
  rupiah: "Rupiah bulat tanpa koma.",
  hari: "Jumlah hari.",
  kali: "Jumlah kali.",
  meter: "Jarak dalam meter.",
  teks: "Teks bebas.",
};

/**
 * Formulir ubah pengaturan di lembar samping (PGT-02): nilai baru, tanggal berlaku, dan alasan.
 * Tanggal hari ini langsung berlaku; tanggal mendatang dijadwalkan. Transaksi lama tidak ikut berubah.
 */
export function FormUbahPengaturan({
  pengaturan,
  hariIni,
  hrefTutup,
}: {
  pengaturan: Pengaturan;
  hariIni: string;
  hrefTutup: string;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const tutup = useTutupLembar(hrefTutup);
  const awal = masukanDariNilai(pengaturan.jenis, pengaturan.nilai);
  const [nilai, setNilai] = useState(awal);
  const [berlakuMulai, setBerlakuMulai] = useState(hariIni);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<Galat>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  const kotor = !tersimpan && (nilai !== awal || berlakuMulai !== hariIni || alasan !== "");
  const { dialog, setelahBersih } = useJagaPerubahan({ kotor });

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const dibaca = bacaMasukanNilai(pengaturan.jenis, nilai);
    const galatBaru: Galat = {};
    if (!dibaca.ok) galatBaru.nilai = dibaca.pesan;
    if (berlakuMulai === "" || berlakuMulai < hariIni) galatBaru.berlakuMulai = "Pilih hari ini atau tanggal mendatang.";
    if (alasan.trim() === "") galatBaru.alasan = "Alasan wajib diisi.";
    setGalat(galatBaru);
    setGalatUmum(null);
    if (!dibaca.ok || Object.keys(galatBaru).length > 0) return;

    mulai(async () => {
      const hasil = await aksiUbahPengaturan(pengaturan.kunci, { nilai: dibaca.nilai, berlakuMulai, alasan: alasan.trim() });
      if (!hasil.ok) {
        setGalatUmum(hasil.galat.pesan);
        return;
      }
      const teksNilai = tampilNilai(pengaturan.jenis, dibaca.nilai);
      tampilkan({
        pesan:
          berlakuMulai === hariIni
            ? `${pengaturan.label} sekarang ${teksNilai}.`
            : `${pengaturan.label} dijadwalkan ${teksNilai} mulai ${tanggalPanjang(berlakuMulai)}.`,
      });
      setTersimpan(true);
      setelahBersih(tutup);
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={`Ubah ${pengaturan.label}`}>
      <p className={gaya.samar}>
        Berlaku sekarang: <strong>{tampilNilai(pengaturan.jenis, pengaturan.nilai)}</strong>
      </p>
      <KolomTeks
        label="Nilai baru"
        name="nilai"
        inputMode={pengaturan.jenis === "teks" ? undefined : "decimal"}
        autoComplete="off"
        awalan={AWALAN[pengaturan.jenis]}
        keterangan={KETERANGAN_NILAI[pengaturan.jenis]}
        value={nilai}
        onChange={(e) => {
          setNilai(e.target.value);
          setGalat((g) => ({ ...g, nilai: undefined }));
        }}
        pesanGalat={galat.nilai}
        required
      />
      <KolomTeks
        label="Berlaku mulai"
        name="berlakuMulai"
        type="date"
        min={hariIni}
        keterangan="Hari ini langsung berlaku. Tanggal mendatang dijadwalkan."
        value={berlakuMulai}
        onChange={(e) => {
          setBerlakuMulai(e.target.value);
          setGalat((g) => ({ ...g, berlakuMulai: undefined }));
        }}
        pesanGalat={galat.berlakuMulai}
        required
      />
      <KolomTeks
        label="Alasan"
        name="alasan"
        autoComplete="off"
        petunjuk="Misalnya keputusan rapat 8 Desember"
        keterangan="Tercatat di riwayat perubahan."
        value={alasan}
        onChange={(e) => {
          setAlasan(e.target.value);
          setGalat((g) => ({ ...g, alasan: undefined }));
        }}
        pesanGalat={galat.alasan}
        required
      />
      {galatUmum !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galatUmum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama type="submit" memuat={menyimpan}>
          Simpan perubahan
        </TombolUtama>
      </div>
      {dialog}
    </form>
  );
}
