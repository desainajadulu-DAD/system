import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { adalahJenisPelanggan, LABEL_JENIS_PELANGGAN, LABEL_SUMBER_PELANGGAN, tampilanWhatsapp } from "./_data/label-pelanggan";
import { bolehKelolaPelanggan, repositoriPelanggan } from "./_data/repositori-pelanggan";
import { FormCariPelanggan } from "./FormCariPelanggan";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

export const metadata: Metadata = { title: "Pelanggan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Nama", "WhatsApp", "Jenis", "Sumber", "Pesanan", "Transaksi terakhir"].map((judul) => ({
  kunci: judul,
  judul,
}));

function satu(nilai: string | string[] | undefined): string {
  return typeof nilai === "string" ? nilai.slice(0, 100) : "";
}

async function IsiPelanggan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, wajibPelaku()]);
  const cari = satu(parameter.cari);
  const jenis = adalahJenisPelanggan(parameter.jenis) ? parameter.jenis : null;
  const hasil = await repositoriPelanggan().daftar(pelaku, { cari, ...(jenis === null ? {} : { jenis }) });
  if (!hasil.ok) return <LayarGalat judul="Daftar pelanggan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const bolehKelola = bolehKelolaPelanggan(pelaku.peran);
  const adaSaringan = cari !== "" || jenis !== null;

  return (
    <>
      <div className={gaya.bilahAlat}>
        <FormCariPelanggan key={`${cari}|${jenis ?? ""}`} cari={cari} jenis={jenis} />
        {bolehKelola ? (
          <Link href="/pelanggan/baru" className={gayaKelola.tautanAksi}>
            Tambah pelanggan
          </Link>
        ) : null}
      </div>
      <p className={gaya.samar} role="status">
        {hasil.data.length} pelanggan{adaSaringan ? " cocok" : ""}
      </p>
      <Tabel
        keterangan="Daftar pelanggan"
        kolom={KOLOM}
        keadaan={hasil.data.length === 0 ? "kosong" : "normal"}
        kosong={
          adaSaringan
            ? {
                judul: "Tidak ada pelanggan yang cocok",
                penjelasan: "Periksa ejaan nama, atau cari dengan 4 angka terakhir nomor WhatsApp.",
                aksi: <Link href="/pelanggan">Hapus pencarian</Link>,
              }
            : {
                judul: "Belum ada pelanggan",
                penjelasan: bolehKelola
                  ? "Tambahkan pelanggan pertama lewat tombol Tambah pelanggan."
                  : "Pelanggan dicatat oleh Admin dan Owner.",
              }
        }
      >
        {hasil.data.map((p) => (
          <tr key={p.id}>
            <td>
              <Link href={`/pelanggan/${p.id}`} className={gaya.tautanNama} data-testid="tautan-pelanggan">
                {p.nama}
              </Link>
              {p.namaUsaha === null ? null : <span className={gaya.samar}> · {p.namaUsaha}</span>}{" "}
              {p.saldoRp > 0 ? <Lencana warna="menunggu">Saldo {teksRupiah(p.saldoRp)}</Lencana> : null}
            </td>
            <td className={gaya.jumlah}>{tampilanWhatsapp(p.whatsapp)}</td>
            <td>{LABEL_JENIS_PELANGGAN[p.jenis]}</td>
            <td>{LABEL_SUMBER_PELANGGAN[p.sumber]}</td>
            <td className={gaya.jumlah}>{p.jumlahPesanan}</td>
            <td className={p.terakhirTransaksi === null ? gaya.samar : undefined}>
              {p.terakhirTransaksi === null ? "Belum ada" : waktuSingkat(p.terakhirTransaksi)}
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/**
 * Daftar pelanggan (F-021; PLG-01, PLG-02, PLG-04). Kata cari dan jenis ada di URL, sehingga tombol kembali
 * dan muat ulang memulihkannya. Owner dan Admin mengelola; data contoh sampai TASK-024 tersambung.
 */
export default function HalamanPelanggan({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pelanggan" keterangan="Data, izin, dan riwayat pelanggan. Data contoh." />
      <Suspense fallback={<Tabel keterangan="Daftar pelanggan" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="pelanggan">
          <IsiPelanggan searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
