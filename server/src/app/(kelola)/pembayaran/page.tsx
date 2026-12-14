import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { RingkasPembayaran } from "@/kontrak/pembayaran/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { LABEL_DIBALIK, LABEL_JENIS_BAYAR, LABEL_METODE_BAYAR, LABEL_STATUS_BAYAR, tanggalIndonesia, WARNA_STATUS_BAYAR } from "./_data/label-pembayaran";
import { repositoriPembayaran } from "./_data/repositori-pembayaran";
import { adaSaringan, bacaSaringan, keKueri, tulisQuery, ubahSaringan, type ParameterUrl, type SaringanPembayaran } from "./_data/saringan-pembayaran";
import { FormSaringPembayaran } from "./FormSaringPembayaran";
import gp from "../pesanan/pesanan.module.css";
import gaya from "./pembayaran.module.css";

export const metadata: Metadata = { title: "Pembayaran · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<ParameterUrl> };

const JUDUL_KOLOM = ["Tanggal bayar", "Pesanan dan pelanggan", "Jenis", "Metode", "Nominal", "Dicatat", "Bukti", "Status", "Aksi"];
const KOLOM: KolomTabel[] = JUDUL_KOLOM.map((judul) => ({ kunci: judul, judul }));

const alamat = (saringan: SaringanPembayaran): string => `/pembayaran${tulisQuery(saringan)}`;

function SelAksi({ p }: { p: RingkasPembayaran }): ReactNode {
  const href = `/pembayaran/${encodeURIComponent(p.id)}`;
  if (p.status !== "MENUNGGU_VERIFIKASI") {
    return (
      <Link href={href} className={gp.nomor} aria-label={`Lihat pembayaran ${p.pesanan.nomor}`}>
        Lihat
      </Link>
    );
  }
  return (
    <>
      <Link href={href} className={gp.nomor} aria-label={`Periksa pembayaran ${p.pesanan.nomor}`} data-testid="tautan-periksa">
        {p.bolehVerifikasi ? "Periksa" : "Lihat"}
      </Link>
      {p.alasanTidakBolehVerifikasi === null ? null : <span className={gaya.alasanSel}>{p.alasanTidakBolehVerifikasi}</span>}
    </>
  );
}

async function IsiPembayaran({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, wajibPelaku()]);
  const saringan = bacaSaringan(parameter);
  const hasil = await repositoriPembayaran().daftar(pelaku, keKueri(saringan));
  if (!hasil.ok) return <LayarGalat judul="Daftar pembayaran gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const { pembayaran, kursorBerikutnya, ringkasan } = hasil.data;
  const tersaring = adaSaringan(saringan);
  const menunggu = saringan.status === "MENUNGGU_VERIFIKASI";

  return (
    <>
      <FormSaringPembayaran key={tulisQuery(saringan)} saringan={saringan} />
      <p className={gaya.pita} role="status">
        <span>
          <strong>{ringkasan.jumlah}</strong> pembayaran {LABEL_STATUS_BAYAR[saringan.status].toLowerCase()}
          {tersaring ? " yang cocok" : ""}
        </span>
        <span>
          Total <strong>{teksRupiah(ringkasan.totalRp)}</strong>
        </span>
      </p>
      <Tabel
        keterangan={`Daftar pembayaran ${LABEL_STATUS_BAYAR[saringan.status].toLowerCase()}, terlama lebih dulu`}
        kolom={KOLOM}
        keadaan={pembayaran.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: tersaring || !menunggu ? "Tidak ada pembayaran yang cocok" : "Antrean verifikasi kosong",
          penjelasan: tersaring
            ? "Ubah atau hapus saringan untuk melihat pembayaran lain."
            : "Pembayaran baru dicatat dari halaman pembayaran pesanan.",
          aksi: tersaring ? <Link href="/pembayaran">Hapus semua saringan</Link> : undefined,
        }}
      >
        {pembayaran.map((p) => (
          <tr key={p.id}>
            <td>
              {tanggalIndonesia(p.tanggalBayar)}
              {p.demo ? (
                <span className={gp.baris2}>
                  <span className={gaya.lencanaDemo}>DEMO</span>
                </span>
              ) : null}
            </td>
            <td>
              <Link href={`/pesanan/${encodeURIComponent(p.pesanan.id)}/pembayaran`} className={gp.nomor}>
                {p.pesanan.nomor}
              </Link>
              <span className={gp.baris2}>{p.pesanan.pelanggan.nama}</span>
            </td>
            <td>{LABEL_JENIS_BAYAR[p.jenis]}</td>
            <td>{LABEL_METODE_BAYAR[p.metode]}</td>
            <td className={gp.angka}>{teksRupiah(p.nominalRp)}</td>
            <td>
              {p.dicatatOleh.nama}
              <span className={gp.baris2}>{waktuSingkat(p.dicatatPada)}</span>
            </td>
            <td className={p.jumlahBukti === 0 ? gp.samar : undefined}>{p.jumlahBukti === 0 ? "Belum ada" : `${String(p.jumlahBukti)} foto`}</td>
            <td>
              <ChipWarna warna={p.dibalik ? "draf" : WARNA_STATUS_BAYAR[p.status]} label={p.dibalik ? LABEL_DIBALIK : LABEL_STATUS_BAYAR[p.status]} />
            </td>
            <td>
              <SelAksi p={p} />
            </td>
          </tr>
        ))}
      </Tabel>
      {saringan.kursor !== null || kursorBerikutnya !== null ? (
        <nav aria-label="Halaman pembayaran" className={gp.halaman}>
          {saringan.kursor !== null ? <Link href={alamat(ubahSaringan(saringan, { kursor: null }))}>Ke halaman pertama</Link> : <span />}
          {kursorBerikutnya !== null ? <Link href={alamat(ubahSaringan(saringan, { kursor: kursorBerikutnya }))}>Halaman berikutnya</Link> : null}
        </nav>
      ) : null}
    </>
  );
}

/**
 * Daftar pembayaran (F-036; BYR-04, BYR-05; TASK-042b), setara antrean verifikasi Android TASK-041.
 * Bawaan antrean "Menunggu verifikasi", terlama lebih dulu agar tidak ada yang tertinggal. Saringan, kata cari,
 * dan halaman ada di URL (WEB-02, WEB-03).
 */
export default function HalamanPembayaran({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pembayaran" keterangan="Antrean verifikasi dan riwayat pembayaran pesanan." />
      <p className={gaya.peringatan}>
        Foto bukti hanya pendukung. Pembayaran sah setelah dana dicocokkan dengan mutasi rekening atau tutup kasir oleh orang
        selain pencatatnya.
      </p>
      <Suspense fallback={<Tabel keterangan="Daftar pembayaran" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="pembayaran">
          <IsiPembayaran searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
