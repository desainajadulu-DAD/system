"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolBahaya, TombolKedua, TombolUtama } from "@/komponen/Tombol";
import type { ProdukKelola } from "@/kontrak/master-produk/kontrak";
import { aksiHapusProduk, aksiUbahStatusProduk } from "../aksi-katalog";
import { checklistLengkap, statusBerikutnya } from "../_data/aturan-produk";
import { LABEL_STATUS_PRODUK, type StatusProduk } from "../_data/label-produk";
import gaya from "../../_umum/layar.module.css";

type Dialog = { jenis: "status"; ke: StatusProduk } | { jenis: "hapus" } | null;

const LABEL_TOMBOL: Record<StatusProduk, string> = {
  DRAF: "Kembalikan ke Draf",
  PERLU_VERIFIKASI: "Ajukan verifikasi",
  AKTIF: "Aktifkan",
  NONAKTIF: "Nonaktifkan",
};

/**
 * Tombol status produk untuk Owner (MST-02, MST-03, MST-09): ajukan verifikasi, kembalikan ke draf, aktifkan
 * (hanya bila checklist lengkap), nonaktifkan (wajib beralasan), dan hapus untuk draf yang belum dipakai.
 */
export function AksiProduk({ produk }: { produk: ProdukKelola }): ReactNode {
  const { tampilkan } = useSnackbar();
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  const lengkap = checklistLengkap(produk.checklist);
  const bolehHapus = produk.status === "DRAF" && !produk.dipakaiTransaksi;
  const statusDialog = dialog?.jenis === "status" ? dialog.ke : null;

  function ubahStatus(ke: StatusProduk, alasan: string | null): void {
    setGalat(null);
    mulai(async () => {
      const hasil = await aksiUbahStatusProduk(produk.id, { status: ke, alasan });
      setDialog(null);
      if (hasil.ok) tampilkan({ pesan: `${produk.kode} sekarang berstatus ${LABEL_STATUS_PRODUK[ke]}.` });
      else setGalat(hasil.galat.pesan);
    });
  }

  function hapus(alasan: string): void {
    setGalat(null);
    mulai(async () => {
      const hasil = await aksiHapusProduk(produk.id, { alasan });
      setDialog(null);
      if (hasil.ok) {
        tampilkan({ pesan: `${produk.kode} ${produk.nama} dihapus.` });
        router.replace("/katalog");
      } else {
        setGalat(hasil.galat.pesan);
      }
    });
  }

  return (
    <>
      <div className={gaya.aksiBaris}>
        {statusBerikutnya(produk.status).map((ke) => {
          const buka = () => {
            setDialog({ jenis: "status", ke });
          };
          if (ke === "NONAKTIF") {
            return (
              <TombolBahaya key={ke} onClick={buka}>
                {LABEL_TOMBOL[ke]}
              </TombolBahaya>
            );
          }
          if (ke === "AKTIF") {
            return (
              <TombolUtama key={ke} nonaktif={!lengkap} alasanNonaktif="Lengkapi checklist aktivasi dulu" onClick={buka}>
                {LABEL_TOMBOL[ke]}
              </TombolUtama>
            );
          }
          return (
            <TombolKedua key={ke} onClick={buka}>
              {LABEL_TOMBOL[ke]}
            </TombolKedua>
          );
        })}
        {bolehHapus ? (
          <TombolBahaya
            onClick={() => {
              setDialog({ jenis: "hapus" });
            }}
          >
            Hapus produk
          </TombolBahaya>
        ) : null}
      </div>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}

      <DialogKonfirmasi
        terbuka={statusDialog !== null && statusDialog !== "NONAKTIF"}
        judul={statusDialog === null ? "" : `${LABEL_TOMBOL[statusDialog]} ${produk.kode}?`}
        isi={
          statusDialog === "AKTIF"
            ? "Produk tampil di katalog dan kalkulator, dan bisa dipakai penawaran serta kasir."
            : "Status baru tercatat atas nama Anda."
        }
        labelKonfirmasi={statusDialog === null ? "" : LABEL_TOMBOL[statusDialog]}
        memuat={memproses}
        onBatal={() => {
          setDialog(null);
        }}
        onKonfirmasi={() => {
          if (statusDialog !== null) ubahStatus(statusDialog, null);
        }}
      />
      <DialogBerbahaya
        terbuka={statusDialog === "NONAKTIF"}
        judul={`Nonaktifkan ${produk.kode}?`}
        isi="Produk tidak bisa dipakai penawaran dan kasir baru. Data dan riwayatnya tetap tersimpan (MST-09)."
        labelKonfirmasi="Nonaktifkan"
        memuat={memproses}
        onBatal={() => {
          setDialog(null);
        }}
        onKonfirmasi={(alasan) => {
          ubahStatus("NONAKTIF", alasan);
        }}
      />
      <DialogBerbahaya
        terbuka={dialog?.jenis === "hapus"}
        judul={`Hapus ${produk.kode} ${produk.nama}?`}
        isi="Hanya draf yang belum pernah dipakai transaksi yang bisa dihapus. Tindakan ini tidak bisa dibatalkan."
        labelKonfirmasi="Hapus"
        memuat={memproses}
        onBatal={() => {
          setDialog(null);
        }}
        onKonfirmasi={hapus}
      />
    </>
  );
}
