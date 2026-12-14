"use client";

import { useId, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua } from "@/komponen/Tombol";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import { periksaRefund, type GalatFormulir } from "./_data/aturan-formulir";
import { aksiAjukanRefund } from "./aksi-pembayaran";
import gp from "../pesanan/pesanan.module.css";
import gaya from "./pembayaran.module.css";

/**
 * Ajukan refund (BYR-10). Pengajuan masuk antrean persetujuan Owner; dana belum berkurang sampai refund
 * disetujui dan transfernya dicatat. Nominal paling besar batas refund dari server.
 */
export function FormAjukanRefund({ k }: { k: KeuanganPesanan }): ReactNode {
  const { tampilkan } = useSnackbar();
  const idAlasan = useId();
  const [nominal, setNominal] = useState<number | null>(null);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<GalatFormulir<"nominal" | "alasan"> | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  if (!k.bolehAjukanRefund) {
    return <p className={gp.samar}>{k.alasanTidakBolehRefund}</p>;
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const cek = periksaRefund(nominal, alasan, k.batasRefundRp);
    setGalat(cek);
    if (cek !== null || nominal === null) return;
    mulai(async () => {
      const hasil = await aksiAjukanRefund(k.pesanan.id, { kunciIdempotensi: kunci, nominalUsulanRp: nominal, alasan: alasan.trim() });
      setKunci(crypto.randomUUID());
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      setGalatServer(null);
      setNominal(null);
      setAlasan("");
      tampilkan({ pesan: `${k.pesanan.nomor}: refund diajukan, menunggu persetujuan.` });
    });
  }

  const galatAlasan = galat?.kolom === "alasan" ? galat.pesan : undefined;

  return (
    <form className={gaya.formulir} onSubmit={kirim} noValidate aria-busy={memproses || undefined}>
      {galatServer === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galatServer}
        </p>
      )}
      <KolomRupiah
        label="Nominal refund"
        nilai={nominal}
        onNilaiBerubah={setNominal}
        keterangan={`Maksimal ${teksRupiah(k.batasRefundRp)}.`}
        pesanGalat={galat?.kolom === "nominal" ? galat.pesan : undefined}
      />
      <div className={gp.formCatatan}>
        <label htmlFor={idAlasan} className={gp.labelArea}>
          Alasan refund
        </label>
        <textarea
          id={idAlasan}
          className={gaya.areaTeks}
          rows={2}
          maxLength={300}
          value={alasan}
          aria-invalid={galatAlasan !== undefined || undefined}
          aria-describedby={`${idAlasan}-bawah`}
          onChange={(e) => { setAlasan(e.currentTarget.value); }}
        />
        <span id={`${idAlasan}-bawah`} className={galatAlasan === undefined ? gp.samar : gp.pesanGalat}>
          {galatAlasan ?? "Minimal 5 huruf. Tercatat di jejak audit."}
        </span>
      </div>
      <p className={gp.samar}>
        Refund masuk persetujuan Pembatalan dan refund. Dana belum berkurang sampai refund disetujui dan transfernya dicatat.
      </p>
      <TombolKedua type="submit" memuat={memproses}>
        Kirim pengajuan
      </TombolKedua>
    </form>
  );
}
