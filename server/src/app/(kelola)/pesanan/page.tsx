import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { ChipStatus, Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { LembarSamping, TautanLembar } from "@/komponen/LembarSamping";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { LABEL_JALUR_PESANAN } from "./_data/label-pesanan";
import { repositoriPesanan } from "./_data/repositori-pesanan";
import { adaSaringan, bacaSaringan, keKueri, tulisQuery, ubahSaringan, type ParameterUrl, type SaringanPesanan } from "./_data/saringan-pesanan";
import { FormSaringPesanan } from "./FormSaringPesanan";
import { hariIniWib, RincianPesanan, Tenggat } from "./RincianPesanan";
import gaya from "./pesanan.module.css";

export const metadata: Metadata = { title: "Pesanan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<ParameterUrl> };

const JUDUL_KOLOM = ["Nomor", "Judul dan pelanggan", "Jalur", "Status", "Tenggat", "Penanggung jawab"];
const KOLOM_MEMUAT: KolomTabel[] = [...JUDUL_KOLOM, "Aksi"].map((judul) => ({ kunci: judul, judul }));

const alamat = (saringan: SaringanPesanan): string => `/pesanan${tulisQuery(saringan)}`;

function alamatLembar(saringan: SaringanPesanan, id: string): string {
  const dasar = alamat(saringan);
  return `${dasar}${dasar.includes("?") ? "&" : "?"}lembar=${encodeURIComponent(id)}`;
}

async function IsiPesanan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku, hariIni] = await Promise.all([searchParams, wajibPelaku(), hariIniWib()]);
  const saringan = bacaSaringan(parameter);
  const hasil = await repositoriPesanan().daftar(pelaku, keKueri(saringan));
  if (!hasil.ok) return <LayarGalat judul="Daftar pesanan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const { pesanan, kursorBerikutnya, pilihanPenanggungJawab } = hasil.data;
  const lihatUang = pesanan.some((p) => p.pembayaran !== null);
  const idLembar = typeof parameter.lembar === "string" ? parameter.lembar : undefined;
  const pesananLembar = idLembar === undefined ? undefined : pesanan.find((p) => p.id === idLembar);
  const tersaring = adaSaringan(saringan);
  const kolom: KolomTabel[] = [...JUDUL_KOLOM, ...(lihatUang ? ["Sisa tagihan"] : []), "Aksi"].map((judul) => ({ kunci: judul, judul }));

  return (
    <>
      {/* Kunci dari alamat: formulir dibuat ulang saat tombol kembali mengubah saringan, jadi isinya ikut pulih. */}
      <FormSaringPesanan key={tulisQuery(saringan)} saringan={saringan} pilihanPenanggungJawab={pilihanPenanggungJawab} />
      <p className={gaya.samar} role="status">
        {pesanan.length} pesanan{tersaring ? " cocok" : ""}
        {saringan.kursor === null ? "" : " di halaman ini"}
      </p>
      <Tabel
        keterangan="Daftar pesanan"
        kolom={kolom}
        keadaan={pesanan.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: tersaring ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan berjalan",
          penjelasan: tersaring
            ? "Ubah atau hapus saringan untuk melihat pesanan lain."
            : "Pesanan dibuat dari penawaran yang sudah disetujui pelanggan.",
          aksi: tersaring ? <Link href="/pesanan">Hapus semua saringan</Link> : undefined,
        }}
      >
        {pesanan.map((p) => (
          <tr key={p.id} className={p.terlambat ? gaya.barisTerlambat : undefined}>
            <td>
              <Link href={`/pesanan/${encodeURIComponent(p.id)}`} className={gaya.nomor} data-testid="tautan-detail">
                {p.nomor}
              </Link>
              {p.demo ? <span className={gaya.baris2}>DEMO</span> : null}
            </td>
            <td>
              <span className={gaya.judulBaris}>{p.judul}</span>
              <span className={gaya.baris2}>{p.pelanggan.nama}</span>
            </td>
            <td data-testid="sel-jalur">
              <span className={gaya.lencanaJalur}>{LABEL_JALUR_PESANAN[p.jalur]}</span>
            </td>
            <td>
              <ChipStatus status={p.status} />
            </td>
            <td>
              <Tenggat tenggat={p.tenggat} terlambat={p.terlambat} hariIni={hariIni} />
            </td>
            <td className={p.penanggungJawab === null ? gaya.samar : undefined}>{p.penanggungJawab?.nama ?? "Belum ditentukan"}</td>
            {lihatUang ? (
              <td className={gaya.angka}>
                {p.pembayaran === null ? "–" : teksRupiah(p.pembayaran.sisaRp)}
                {p.pembayaran !== null && !p.pembayaran.dpTerverifikasi ? (
                  <span className={gaya.baris2}>
                    <Lencana warna="menunggu">DP belum</Lencana>
                  </span>
                ) : null}
              </td>
            ) : null}
            <td>
              <TautanLembar href={alamatLembar(saringan, p.id)} className={gaya.lihatCepat} aria-label={`Lihat cepat ${p.nomor}`} title="Lihat cepat">
                <Ikon nama="titikTiga" ukuran={20} />
              </TautanLembar>
            </td>
          </tr>
        ))}
      </Tabel>
      {saringan.kursor !== null || kursorBerikutnya !== null ? (
        <nav aria-label="Halaman pesanan" className={gaya.halaman}>
          {saringan.kursor !== null ? <Link href={alamat(ubahSaringan(saringan, { kursor: null }))}>Ke halaman pertama</Link> : <span />}
          {kursorBerikutnya !== null ? (
            <Link href={alamat(ubahSaringan(saringan, { kursor: kursorBerikutnya }))}>Halaman berikutnya</Link>
          ) : null}
        </nav>
      ) : null}
      {pesananLembar !== undefined ? (
        <LembarSamping key={pesananLembar.id} judul={`Ringkasan pesanan ${pesananLembar.nomor}`} hrefTutup={alamat(saringan)}>
          <RincianPesanan pesanan={pesananLembar} hariIni={hariIni} />
          <p className={gaya.aksiLembar}>
            <Link href={`/pesanan/${encodeURIComponent(pesananLembar.id)}`} className={gaya.nomor}>
              Buka detail pesanan
            </Link>
          </p>
        </LembarSamping>
      ) : null}
    </>
  );
}

/**
 * Daftar pesanan (F-034; PSN-05, PSN-09; TASK-042a). Saringan, kata cari, halaman, dan lembar samping yang
 * terbuka semuanya ada di URL (WEB-02, WEB-03). Urutan dari server: terbaru diubah lebih dulu.
 */
export default function HalamanPesanan({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pesanan" keterangan="Pesanan dua jalur: Cetak, Proyek, dan gabungan." />
      <Suspense fallback={<Tabel keterangan="Daftar pesanan" kolom={KOLOM_MEMUAT} keadaan="memuat" />}>
        <JagaAkses kode="pesanan">
          <IsiPesanan searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
