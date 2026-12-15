"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import type { DetailPesanan } from "@/kontrak/pesanan/kontrak";
import { aksiTindakanPesanan } from "./aksi-pesanan";
import gaya from "./pesanan.module.css";

type Tindakan = DetailPesanan["tindakan"][number];

/**
 * Tindakan pesanan untuk peran pelaku (PSN-02, PSN-04). Daftar dan syaratnya dari server: tindakan yang tertahan
 * tampil nonaktif dengan alasannya. Setiap tindakan dikonfirmasi dulu; yang butuh alasan memakai dialog berbahaya.
 * Satu kunci idempotensi per tindakan yang dibuka, jadi ketukan ganda tidak memindahkan status dua kali.
 * Pembatalan membuka formulir pembatalan (PSN-07, TASK-043a) agar alasan, biaya, dan persetujuan Owner tercatat.
 */
export function PanelTindakan({ pesanan }: { pesanan: DetailPesanan }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [dipilih, setDipilih] = useState<{ t: Tindakan; kunci: string } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  const utama = pesanan.tindakan.findIndex((t) => t.boleh);

  if (pesanan.tindakan.length === 0) {
    return <p className={gaya.samar}>Tidak ada tindakan untuk peran Anda pada tahap ini.</p>;
  }

  function jalankan(t: Tindakan, kunci: string, alasan: string | null): void {
    mulai(async () => {
      const hasil = await aksiTindakanPesanan(pesanan.id, {
        kunciIdempotensi: kunci,
        versiData: pesanan.versiData,
        kode: t.kode,
        pekerjaanId: t.pekerjaanId,
        alasan,
      });
      setDipilih(null);
      if (hasil.ok) {
        setGalat(null);
        tampilkan({ pesan: `${pesanan.nomor}: ${t.label} tercatat.` });
      } else {
        setGalat(hasil.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.daftarTindakan}>
      {galat === null ? null : (
        <p role="alert" className={gaya.pesanGalat}>
          {galat}
        </p>
      )}
      {pesanan.tindakan.map((t, i) => {
        const Tombol = i === utama ? TombolUtama : TombolKedua;
        if (t.kode === "AJUKAN_PEMBATALAN" && t.boleh) {
          return (
            <div key={`${t.kode}-pesanan`} className={gaya.butirTindakan}>
              <Link href={`/pesanan/${encodeURIComponent(pesanan.id)}/pembatalan`} className={gaya.tautanBahaya}>
                {t.label}
              </Link>
            </div>
          );
        }
        return (
          <div key={`${t.kode}-${t.pekerjaanId ?? "pesanan"}`} className={gaya.butirTindakan}>
            <Tombol
              type="button"
              nonaktif={!t.boleh}
              alasanNonaktif={t.alasanTidakBoleh ?? undefined}
              onClick={() => { setDipilih({ t, kunci: crypto.randomUUID() }); }}
            >
              {t.label}
            </Tombol>
          </div>
        );
      })}
      {dipilih !== null && dipilih.t.butuhAlasan ? (
        <DialogBerbahaya
          terbuka
          judul={`${dipilih.t.label}?`}
          isi={`Pesanan ${pesanan.nomor}. Tulis alasannya; alasan tercatat di riwayat status dan jejak audit.`}
          labelKonfirmasi={dipilih.t.label}
          memuat={memproses}
          onKonfirmasi={(alasan) => { jalankan(dipilih.t, dipilih.kunci, alasan); }}
          onBatal={() => { setDipilih(null); }}
        />
      ) : null}
      {dipilih !== null && !dipilih.t.butuhAlasan ? (
        <DialogKonfirmasi
          terbuka
          judul={`${dipilih.t.label}?`}
          isi={`Status pesanan ${pesanan.nomor} dipindahkan. Perubahan ini tercatat di riwayat status dan jejak audit.`}
          labelKonfirmasi="Ya, pindahkan"
          memuat={memproses}
          onKonfirmasi={() => { jalankan(dipilih.t, dipilih.kunci, null); }}
          onBatal={() => { setDipilih(null); }}
        />
      ) : null}
    </div>
  );
}
