"use client";

import Link from "next/link";
import { useId, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolBahaya } from "@/komponen/Tombol";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { ResponsPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import { aksiAjukanPembatalan, aksiJalankanPembatalan } from "../../aksi-pesanan";
import gp from "../../pesanan.module.css";
import gaya from "../../../pembayaran/pembayaran.module.css";

type KolomGalat = "alasan" | "catatan";

/** Pemeriksaan sisi layar; server tetap memeriksa ulang dengan kontrak yang sama. */
export function periksaPembatalan(alasan: string, catatan: string): { kolom: KolomGalat; pesan: string } | null {
  const a = alasan.trim();
  if (a.length < 5) return { kolom: "alasan", pesan: "Tulis alasan pembatalan, minimal 5 huruf." };
  if (a.length > 500) return { kolom: "alasan", pesan: "Alasan paling banyak 500 huruf." };
  if (catatan.trim().length > 500) return { kolom: "catatan", pesan: "Catatan biaya paling banyak 500 huruf." };
  return null;
}

function Menunggu({ r }: { r: ResponsPembatalan }): ReactNode {
  return (
    <>
      <p>
        Pengajuan <strong>{r.terakhir?.persetujuan?.nomor}</strong> menunggu keputusan Owner. Pesanan belum dibatalkan.
      </p>
      <p>
        <Link href="/persetujuan" className={gaya.tautan}>
          Buka antrean persetujuan
        </Link>
      </p>
    </>
  );
}

function SudahDibatalkan({ r }: { r: ResponsPembatalan }): ReactNode {
  return (
    <>
      <p>Semua pekerjaan pesanan ini sudah dibatalkan. Riwayat dan jejak audit tetap tersimpan.</p>
      {r.ringkasan.kelebihanDpRp > 0 ? (
        <p className={gp.samar}>Kelebihan di atas DP {teksRupiah(r.ringkasan.kelebihanDpRp)} bisa diajukan refund bila disetujui Owner.</p>
      ) : null}
      <p>
        <Link href={`/pesanan/${encodeURIComponent(r.pesanan.id)}/pembayaran`} className={gaya.tautan}>
          Buka pembayaran pesanan
        </Link>
      </p>
    </>
  );
}

/** Tombol menjalankan pembatalan yang sudah disetujui Owner. */
function Jalankan({ r }: { r: ResponsPembatalan }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [terbuka, setTerbuka] = useState(false);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function jalankan(): void {
    mulai(async () => {
      const hasil = await aksiJalankanPembatalan(r.pesanan.id, { kunciIdempotensi: kunci, versiData: r.pesanan.versiData });
      setKunci(crypto.randomUUID());
      setTerbuka(false);
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: `${r.pesanan.nomor} dibatalkan.` });
    });
  }

  return (
    <>
      {galatServer === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galatServer}
        </p>
      )}
      <p>Owner sudah menyetujui pengajuan {r.terakhir?.persetujuan?.nomor}. Jalankan pembatalan agar semua pekerjaan berhenti.</p>
      <TombolBahaya
        type="button"
        memuat={memproses}
        onClick={() => {
          setTerbuka(true);
        }}
      >
        Jalankan pembatalan
      </TombolBahaya>
      <DialogKonfirmasi
        terbuka={terbuka}
        judul={`Jalankan pembatalan ${r.pesanan.nomor}?`}
        isi="Semua pekerjaan pesanan ini berhenti dan tidak bisa dilanjutkan lagi. DP tidak dikembalikan."
        labelKonfirmasi="Jalankan pembatalan"
        labelBatal="Kembali"
        memuat={memproses}
        onKonfirmasi={jalankan}
        onBatal={() => {
          setTerbuka(false);
        }}
      />
    </>
  );
}

/** Formulir pengajuan: alasan wajib, biaya yang sudah keluar opsional (belum ada modul biaya). */
function Ajukan({ r }: { r: ResponsPembatalan }): ReactNode {
  const { tampilkan } = useSnackbar();
  const idAlasan = useId();
  const idCatatan = useId();
  const [alasan, setAlasan] = useState("");
  const [biaya, setBiaya] = useState<number | null>(null);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<{ kolom: KolomGalat; pesan: string } | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [memproses, mulai] = useTransition();
  const langsung = !r.butuhPersetujuan;

  function periksa(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const cek = periksaPembatalan(alasan, catatan);
    setGalat(cek);
    if (cek === null) setKonfirmasi(true);
  }

  function kirim(): void {
    mulai(async () => {
      const isiCatatan = catatan.trim();
      const hasil = await aksiAjukanPembatalan(r.pesanan.id, {
        kunciIdempotensi: kunci,
        versiData: r.pesanan.versiData,
        alasan: alasan.trim(),
        biayaKeluarRp: biaya,
        catatanBiaya: isiCatatan === "" ? null : isiCatatan,
      });
      setKunci(crypto.randomUUID());
      setKonfirmasi(false);
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: langsung ? `${r.pesanan.nomor} dibatalkan.` : `${r.pesanan.nomor}: pembatalan diajukan, menunggu Owner.` });
    });
  }

  const galatAlasan = galat?.kolom === "alasan" ? galat.pesan : undefined;
  const galatCatatan = galat?.kolom === "catatan" ? galat.pesan : undefined;
  const label = langsung ? "Batalkan pesanan" : "Ajukan pembatalan";

  return (
    <form className={gaya.formulir} onSubmit={periksa} noValidate aria-busy={memproses || undefined}>
      {galatServer === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galatServer}
        </p>
      )}
      <div className={gp.formCatatan}>
        <label htmlFor={idAlasan} className={gp.labelArea}>
          Alasan pembatalan
        </label>
        <textarea
          id={idAlasan}
          className={gaya.areaTeks}
          rows={3}
          maxLength={500}
          value={alasan}
          aria-invalid={galatAlasan !== undefined || undefined}
          aria-describedby={`${idAlasan}-bawah`}
          onChange={(e) => {
            setAlasan(e.currentTarget.value);
          }}
        />
        <span id={`${idAlasan}-bawah`} className={galatAlasan === undefined ? gp.samar : gp.pesanGalat}>
          {galatAlasan ?? "Minimal 5 huruf. Tercatat di jejak audit."}
        </span>
      </div>
      <KolomRupiah
        label="Biaya yang sudah keluar (opsional)"
        nilai={biaya}
        onNilaiBerubah={setBiaya}
        keterangan="Perkiraan bahan atau jasa yang sudah terpakai. Kosongkan bila belum ada."
      />
      <div className={gp.formCatatan}>
        <label htmlFor={idCatatan} className={gp.labelArea}>
          Catatan biaya (opsional)
        </label>
        <textarea
          id={idCatatan}
          className={gaya.areaTeks}
          rows={2}
          maxLength={500}
          value={catatan}
          aria-invalid={galatCatatan !== undefined || undefined}
          aria-describedby={`${idCatatan}-bawah`}
          onChange={(e) => {
            setCatatan(e.currentTarget.value);
          }}
        />
        <span id={`${idCatatan}-bawah`} className={galatCatatan === undefined ? gp.samar : gp.pesanGalat}>
          {galatCatatan ?? "Misalnya bahan yang sudah dipotong."}
        </span>
      </div>
      <p className={gp.samar}>
        {langsung
          ? "Anda Owner: pesanan langsung dibatalkan dan tercatat di jejak audit."
          : "Pengajuan masuk persetujuan Owner. Pesanan baru dibatalkan setelah disetujui lalu dijalankan."}
      </p>
      <TombolBahaya type="submit" memuat={memproses}>
        {label}
      </TombolBahaya>
      <DialogKonfirmasi
        terbuka={konfirmasi}
        judul={langsung ? `Batalkan ${r.pesanan.nomor} sekarang?` : `Ajukan pembatalan ${r.pesanan.nomor}?`}
        isi={`DP ${teksRupiah(r.ringkasan.dpTidakDikembalikanRp)} tidak dikembalikan.${langsung ? " Semua pekerjaan langsung berhenti." : ""}`}
        labelKonfirmasi={label}
        labelBatal="Kembali"
        memuat={memproses}
        onKonfirmasi={kirim}
        onBatal={() => {
          setKonfirmasi(false);
        }}
      />
    </form>
  );
}

/** Isi kolom tindakan sesuai `langkah` dari server. */
export function FormPembatalan({ r }: { r: ResponsPembatalan }): ReactNode {
  switch (r.langkah) {
    case "AJUKAN":
      return <Ajukan r={r} />;
    case "MENUNGGU_PERSETUJUAN":
      return <Menunggu r={r} />;
    case "JALANKAN":
      return <Jalankan r={r} />;
    case "SUDAH_DIBATALKAN":
      return <SudahDibatalkan r={r} />;
    case "TIDAK_BOLEH":
      return (
        <p role="note" className={gp.samar}>
          {r.alasanTidakBoleh}
        </p>
      );
  }
}
