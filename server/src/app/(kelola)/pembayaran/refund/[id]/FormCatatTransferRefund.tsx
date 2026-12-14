"use client";

import { useId, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import type { DetailRefund } from "@/kontrak/pembayaran/kontrak";
import { periksaTransfer, type GalatFormulir } from "../../_data/aturan-formulir";
import { aksiCatatTransferRefund, aksiUnggahBukti } from "../../aksi-pembayaran";
import { PilihFoto } from "../../PilihFoto";
import gp from "../../../pesanan/pesanan.module.css";
import gaya from "../../pembayaran.module.css";

/**
 * Catat transfer refund (BYR-10) oleh Owner atau Manager setelah refund disetujui. Refund selalu ditransfer,
 * tidak pernah tunai dari laci kasir, dan wajib berfoto bukti transfer.
 */
export function FormCatatTransferRefund({ r, hariIni }: { r: DetailRefund; hariIni: string }): ReactNode {
  const { tampilkan } = useSnackbar();
  const idCatatan = useId();
  const [tanggal, setTanggal] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [foto, setFoto] = useState<File[]>([]);
  const [galat, setGalat] = useState<GalatFormulir<"tanggal" | "foto"> | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const daftarFoto = foto.map((f) => ({ tipe: f.type, ukuranByte: f.size }));
    const cek = periksaTransfer(tanggal, daftarFoto, hariIni);
    setGalat(cek);
    if (cek !== null) return;
    mulai(async () => {
      const hasil = await aksiCatatTransferRefund(r.refund.id, {
        kunciIdempotensi: kunci,
        versiData: r.versiData,
        tanggalTransfer: tanggal,
        catatan: catatan.trim() === "" ? null : catatan.trim(),
        jumlahBuktiDirencanakan: foto.length,
      });
      setKunci(crypto.randomUUID());
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      const unggah = await aksiUnggahBukti("REFUND", r.refund.id, daftarFoto);
      setGalatServer(null);
      tampilkan({ pesan: unggah.ok ? "Transfer refund tercatat." : `Transfer refund tercatat, tetapi foto gagal dikirim. ${unggah.galat.pesan}` });
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={kirim} noValidate aria-busy={memproses || undefined}>
      {galatServer === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galatServer}
        </p>
      )}
      <KolomTeks
        label="Tanggal transfer"
        type="date"
        max={hariIni}
        value={tanggal}
        onChange={(e) => { setTanggal(e.currentTarget.value); }}
        pesanGalat={galat?.kolom === "tanggal" ? galat.pesan : undefined}
        required
      />
      <PilihFoto
        label="Foto bukti transfer"
        foto={foto}
        onUbah={setFoto}
        pesanGalat={galat?.kolom === "foto" ? galat.pesan : undefined}
        keterangan="Wajib minimal 1 foto. JPG, PNG, atau WebP."
      />
      <div className={gp.formCatatan}>
        <label htmlFor={idCatatan} className={gp.labelArea}>
          Catatan
        </label>
        <textarea id={idCatatan} className={gaya.areaTeks} rows={2} maxLength={300} value={catatan} onChange={(e) => { setCatatan(e.currentTarget.value); }} />
      </div>
      <p className={gp.samar}>Refund selalu lewat transfer, tidak ada refund tunai dari laci kasir.</p>
      <TombolUtama type="submit" memuat={memproses}>
        Simpan transfer refund
      </TombolUtama>
    </form>
  );
}
