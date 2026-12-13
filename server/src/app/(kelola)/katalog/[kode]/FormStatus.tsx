"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import type { StatusProduk } from "@/kontrak/master/kontrak";
import { aksiUbahStatusProduk } from "../aksi-katalog";
import gaya from "../../_umum/layar.module.css";

/** Owner mengubah status produk. Aktif hanya bila checklist lengkap; server menolak bila belum (MST-03). */
export function FormStatus({
  kode,
  tujuan,
  butirKurang,
}: {
  kode: string;
  tujuan: readonly { status: StatusProduk; label: string }[];
  /** Jumlah butir checklist yang belum terpenuhi; dipakai untuk memberi tahu sebelum mencoba mengaktifkan. */
  butirKurang: number;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [status, setStatus] = useState<StatusProduk>(tujuan[0]?.status ?? "DRAF");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<{ alasan?: string; umum?: string }>({});
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function simpan(): void {
    if (alasan.trim().length < 3) {
      setGalat({ alasan: "Tulis alasan perubahan status." });
      return;
    }
    mulai(async () => {
      const jawaban = await aksiUbahStatusProduk(kode, {
        kunciIdempotensi: kunci,
        status,
        alasan: alasan.trim(),
      });
      if (jawaban.ok) {
        setGalat({});
        setAlasan("");
        setKunci(crypto.randomUUID());
        tampilkan({
          pesan: `Status produk menjadi ${tujuan.find((t) => t.status === status)?.label ?? status}.`,
        });
      } else {
        setGalat({ umum: jawaban.galat.pesan });
        setKunci(crypto.randomUUID());
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label="Ubah status produk">
      <KolomPilihan
        label="Status baru"
        opsi={tujuan.map((t) => ({ nilai: t.status, label: t.label }))}
        value={status}
        keterangan={
          status === "AKTIF" && butirKurang > 0
            ? `Masih ${String(butirKurang)} butir checklist belum terpenuhi, jadi produk belum bisa diaktifkan.`
            : undefined
        }
        onChange={(e) => {
          setStatus(e.target.value as StatusProduk);
        }}
      />
      <KolomTeks
        label="Alasan"
        value={alasan}
        maxLength={500}
        pesanGalat={galat.alasan}
        onChange={(e) => {
          setAlasan(e.target.value);
        }}
      />
      {galat.umum !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.umum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama onClick={simpan} memuat={memproses}>
          Ubah status
        </TombolUtama>
      </div>
    </div>
  );
}
