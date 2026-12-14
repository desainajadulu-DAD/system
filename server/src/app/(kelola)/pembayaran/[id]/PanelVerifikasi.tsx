"use client";

import { useState, useTransition, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { DetailPembayaran, KodeTindakanPembayaran } from "@/kontrak/pembayaran/kontrak";
import { LABEL_SUMBER_COCOK } from "../_data/label-pembayaran";
import { aksiBalikPembayaran, aksiVerifikasiPembayaran } from "../aksi-pembayaran";
import gp from "../../pesanan/pesanan.module.css";
import gaya from "../pembayaran.module.css";

type Sumber = keyof typeof LABEL_SUMBER_COCOK;
type Tindakan = DetailPembayaran["tindakan"][number];

const PESAN_BERHASIL: Record<KodeTindakanPembayaran, string> = {
  VERIFIKASI: "Pembayaran terverifikasi",
  TOLAK: "Pembayaran ditolak",
  BALIK: "Pembayaran dibatalkan dengan pembalik",
};

/**
 * Keputusan verifikasi (BYR-05, BYR-06; R07). Daftar dan syarat tindakan dari server: tindakan yang tertahan
 * tampil nonaktif dengan alasannya (misalnya "Anda yang mencatat pembayaran ini"). Verifikasi baru aktif setelah
 * ketiga pencocokan dicentang dan sumbernya dipilih; ini penjaga di layar, server tetap pemeriksa akhir.
 * Satu kunci idempotensi per dialog yang dibuka, jadi klik ganda tidak memutuskan dua kali.
 */
export function PanelVerifikasi({ p }: { p: DetailPembayaran }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [cocok, setCocok] = useState([false, false, false]);
  const [sumber, setSumber] = useState<Sumber | null>(p.metode === "TUNAI" ? "TUTUP_KASIR" : null);
  const [dipilih, setDipilih] = useState<{ t: Tindakan; kunci: string } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  const verifikasi = p.tindakan.find((t) => t.kode === "VERIFIKASI");
  const tolak = p.tindakan.find((t) => t.kode === "TOLAK");
  const balik = p.tindakan.find((t) => t.kode === "BALIK");
  const siap = cocok.every(Boolean) && sumber !== null;
  const bolehPutus = verifikasi?.boleh === true;

  function jalankan(t: Tindakan, kunci: string, alasan: string | null): void {
    mulai(async () => {
      const hasil =
        t.kode === "BALIK"
          ? await aksiBalikPembayaran(p.id, { kunciIdempotensi: kunci, versiData: p.versiData, alasan: alasan ?? "" })
          : await aksiVerifikasiPembayaran(p.id, {
              kunciIdempotensi: kunci,
              versiData: p.versiData,
              hasil: t.kode === "VERIFIKASI" ? "TERVERIFIKASI" : "DITOLAK",
              sumber: t.kode === "VERIFIKASI" ? sumber : null,
              alasan: t.kode === "TOLAK" ? alasan : null,
            });
      setDipilih(null);
      if (hasil.ok) {
        setGalat(null);
        tampilkan({ pesan: `${p.pesanan.nomor}: ${PESAN_BERHASIL[t.kode]}.` });
      } else {
        setGalat(hasil.galat.pesan);
      }
    });
  }

  const buka = (t: Tindakan): void => {
    setDipilih({ t, kunci: crypto.randomUUID() });
  };

  if (p.tindakan.length === 0) {
    return <p className={gp.samar}>Tidak ada tindakan untuk peran Anda pada pembayaran ini.</p>;
  }

  const labelCocok = [
    `Dana ${teksRupiah(p.nominalRp)} ada di mutasi rekening atau tutup kasir`,
    "Tanggal dan rekening tujuan sama",
    "Nama pengirim sesuai, atau perbedaannya sudah dicek",
  ];

  return (
    <div className={gaya.formulir}>
      {galat === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galat}
        </p>
      )}
      {verifikasi !== undefined ? (
        <>
          {verifikasi.alasanTidakBoleh === null ? null : (
            <p className={gaya.peringatan} data-testid="alasan-tidak-boleh">
              {verifikasi.alasanTidakBoleh}
            </p>
          )}
          <fieldset className={gaya.kelompok} disabled={!bolehPutus}>
            <legend>Cocokkan dulu</legend>
            {labelCocok.map((label, i) => (
              <label key={label} className={gaya.pilihan}>
                <input
                  type="checkbox"
                  checked={cocok[i]}
                  onChange={(e) => {
                    const centang = e.currentTarget.checked;
                    setCocok((lama) => lama.map((v, j) => (j === i ? centang : v)));
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className={gaya.kelompok} disabled={!bolehPutus}>
            <legend>Sumber pencocokan</legend>
            {(Object.keys(LABEL_SUMBER_COCOK) as Sumber[]).map((s) => (
              <label key={s} className={gaya.pilihan}>
                <input type="radio" name="sumber" value={s} checked={sumber === s} onChange={() => { setSumber(s); }} />
                <span>{LABEL_SUMBER_COCOK[s]}</span>
              </label>
            ))}
          </fieldset>
          <div className={gaya.barisTombol}>
            {tolak === undefined ? null : (
              <TombolKedua nonaktif={!tolak.boleh} onClick={() => { buka(tolak); }}>
                {tolak.label}
              </TombolKedua>
            )}
            <TombolUtama
              nonaktif={!bolehPutus || !siap}
              alasanNonaktif={bolehPutus && !siap ? "Centang ketiga pencocokan dan pilih sumbernya dulu." : undefined}
              onClick={() => { buka(verifikasi); }}
            >
              {verifikasi.label}
            </TombolUtama>
          </div>
        </>
      ) : null}
      {balik === undefined ? null : (
        <TombolKedua nonaktif={!balik.boleh} alasanNonaktif={balik.alasanTidakBoleh ?? undefined} onClick={() => { buka(balik); }}>
          {balik.label}
        </TombolKedua>
      )}
      {dipilih !== null && dipilih.t.butuhAlasan ? (
        <DialogBerbahaya
          terbuka
          judul={`${dipilih.t.label}?`}
          isi={
            dipilih.t.kode === "BALIK"
              ? "Pembayaran yang sudah terverifikasi dibatalkan dengan transaksi pembalik. Data asli tetap tersimpan. Tulis alasannya, minimal 5 huruf."
              : "Pembayaran ditandai ditolak dan tidak dihitung. Tulis alasannya agar pencatat bisa memperbaiki, minimal 5 huruf."
          }
          labelKonfirmasi={dipilih.t.label}
          memuat={memproses}
          onKonfirmasi={(alasan) => { jalankan(dipilih.t, dipilih.kunci, alasan); }}
          onBatal={() => { setDipilih(null); }}
        />
      ) : null}
      {dipilih !== null && !dipilih.t.butuhAlasan ? (
        <DialogKonfirmasi
          terbuka
          judul="Verifikasi pembayaran?"
          isi={`${teksRupiah(p.nominalRp)} untuk pesanan ${p.pesanan.nomor} dihitung sebagai dana diterima, dicocokkan dari ${
            sumber === null ? "" : LABEL_SUMBER_COCOK[sumber].toLowerCase()
          }. Keputusan ini tercatat di jejak audit.`}
          labelKonfirmasi="Ya, verifikasi"
          memuat={memproses}
          onKonfirmasi={() => { jalankan(dipilih.t, dipilih.kunci, null); }}
          onBatal={() => { setDipilih(null); }}
        />
      ) : null}
    </div>
  );
}
