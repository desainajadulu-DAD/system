import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { tanggalIndonesia } from "../pesanan/_data/label-pesanan";
import { hariIniWib } from "../pesanan/RincianPesanan";
import { LABEL_STATUS_PENAWARAN, teksJalur, WARNA_STATUS_PENAWARAN } from "./_data/label-penawaran";
import { repositoriPenawaran } from "./_data/repositori-penawaran";
import { adaSaringan, bacaSaringan, keKueri, tulisQuery, ubahSaringan, type ParameterUrl, type SaringanPenawaran } from "./_data/saringan-penawaran";
import { FormSaringPenawaran } from "./FormSaringPenawaran";
import gayaFormulir from "./formulir.module.css";
import gaya from "./penawaran.module.css";

export const metadata: Metadata = { title: "Penawaran · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<ParameterUrl> };

const JUDUL_KOLOM = ["Nomor", "Pelanggan dan inquiry", "Jalur", "Status", "Berlaku sampai", "Total", "Diubah"];
const KOLOM: KolomTabel[] = JUDUL_KOLOM.map((judul) => ({ kunci: judul, judul }));

const alamat = (saringan: SaringanPenawaran): string => `/penawaran${tulisQuery(saringan)}`;

async function IsiPenawaran({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku, hariIni] = await Promise.all([searchParams, wajibPelaku(), hariIniWib()]);
  const saringan = bacaSaringan(parameter);
  const hasil = await repositoriPenawaran().daftar(pelaku, keKueri(saringan));
  if (!hasil.ok) return <LayarGalat judul="Daftar penawaran gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const { penawaran, kursorBerikutnya, demo } = hasil.data;
  const tersaring = adaSaringan(saringan);

  return (
    <>
      <FormSaringPenawaran key={tulisQuery(saringan)} saringan={saringan} />
      <p className={gaya.samar} role="status">
        {penawaran.length} penawaran{tersaring ? " cocok" : ""}
        {saringan.kursor === null ? "" : " di halaman ini"}
        {demo ? " · data contoh (DEMO)" : ""}
      </p>
      <Tabel
        keterangan="Daftar penawaran"
        kolom={KOLOM}
        keadaan={penawaran.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: tersaring ? "Tidak ada penawaran yang cocok" : "Belum ada penawaran",
          penjelasan: tersaring ? "Ubah atau hapus saringan untuk melihat penawaran lain." : "Catat inquiry pelanggan, lalu susun penawarannya dari web atau aplikasi Android.",
          aksi: tersaring ? <Link href="/penawaran">Hapus semua saringan</Link> : undefined,
        }}
      >
        {penawaran.map((p) => {
          const lewat = p.berlakuSampai !== null && p.berlakuSampai < hariIni && (p.status === "TERKIRIM" || p.status === "KEDALUWARSA");
          return (
            <tr key={p.id}>
              <td>
                <Link href={`/penawaran/${encodeURIComponent(p.id)}`} className={gaya.nomor} data-testid="tautan-detail">
                  {p.nomor}
                </Link>
                <span className={gaya.baris2}>
                  Versi {p.versi}
                  {demo ? " · DEMO" : ""}
                </span>
              </td>
              <td>
                <span className={gaya.judulBaris}>{p.pelanggan.namaUsaha ?? p.pelanggan.nama}</span>
                <span className={gaya.baris2}>
                  {p.pelanggan.namaUsaha === null ? "" : `${p.pelanggan.nama} · `}
                  {p.inquiry.nomor}
                </span>
              </td>
              <td data-testid="sel-jalur">
                <span className={gaya.lencanaJalur}>{teksJalur(p.jalur)}</span>
              </td>
              <td>
                <ChipWarna warna={WARNA_STATUS_PENAWARAN[p.status]} label={LABEL_STATUS_PENAWARAN[p.status]} />
                {p.pesanan === null ? null : <span className={gaya.baris2}>Pesanan {p.pesanan.nomor}</span>}
              </td>
              <td className={lewat ? gaya.lewat : p.berlakuSampai === null ? gaya.samar : undefined}>
                {p.berlakuSampai === null ? "Belum diisi" : tanggalIndonesia(p.berlakuSampai)}
              </td>
              <td className={gaya.angka}>{teksRupiah(p.totalRp)}</td>
              <td className={gaya.waktu}>
                <time dateTime={p.diubahPada}>{waktuSingkat(p.diubahPada)}</time>
              </td>
            </tr>
          );
        })}
      </Tabel>
      {saringan.kursor !== null || kursorBerikutnya !== null ? (
        <nav aria-label="Halaman penawaran" className={gaya.halaman}>
          {saringan.kursor !== null ? <Link href={alamat(ubahSaringan(saringan, { kursor: null }))}>Ke halaman pertama</Link> : <span />}
          {kursorBerikutnya !== null ? <Link href={alamat(ubahSaringan(saringan, { kursor: kursorBerikutnya }))}>Halaman berikutnya</Link> : null}
        </nav>
      ) : null}
    </>
  );
}

/**
 * Daftar penawaran (F-031; PNW-04, PNW-07; TASK-042a): versi terbaru tiap penawaran, terbaru diubah lebih dulu.
 * Saringan, kata cari, dan halaman ada di URL (WEB-02, WEB-03).
 */
export default function HalamanPenawaran({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Penawaran"
        keterangan="Penawaran berversi untuk pelanggan, dari draf sampai menjadi pesanan."
        aksi={
          <Link href="/penawaran/inquiry/baru" className={gayaFormulir.tautanBatal} data-utama="ya">
            Inquiry baru
          </Link>
        }
      />
      <Suspense fallback={<Tabel keterangan="Daftar penawaran" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="penawaran">
          <IsiPenawaran searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
