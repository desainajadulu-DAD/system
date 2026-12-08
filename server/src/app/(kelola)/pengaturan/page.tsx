import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { tanggalWib } from "@/contoh/repositori";
import { Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { LembarSamping, TautanLembar } from "@/komponen/LembarSamping";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { skemaKelompokPengaturan, type Pengaturan } from "@/kontrak/pengaturan/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { tampilNilai } from "./_data/nilai-pengaturan";
import { repositoriPengaturan } from "./_data/repositori-pengaturan";
import { FormUbahPengaturan } from "./FormUbahPengaturan";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

export const metadata: Metadata = { title: "Pengaturan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function BarisPengaturan({ p }: { p: Pengaturan }): ReactNode {
  return (
    <li data-testid={`pengaturan-${p.kunci}`}>
      <div>
        <div className={gaya.judulBaris}>{p.label}</div>
        <div className={gaya.keteranganBaris}>{p.keterangan}</div>
        <div className={gaya.keteranganBaris}>
          {p.sumber}
          {p.berlakuSejak !== null ? ` · berlaku sejak ${tanggalPanjang(p.berlakuSejak)}` : null}
          {p.diubahOleh !== null && p.diubahPada !== null ? ` · ${p.diubahOleh.nama}, ${waktuSingkat(p.diubahPada)}` : null}
        </div>
        {p.terjadwal !== null ? (
          <div className={gaya.keteranganBaris}>
            <Lencana warna="menunggu">
              Mulai {tanggalPanjang(p.terjadwal.berlakuMulai)}: {tampilNilai(p.jenis, p.terjadwal.nilai)}
            </Lencana>
          </div>
        ) : null}
      </div>
      <div className={gaya.aksiBaris}>
        {p.nilai === null ? (
          <Lencana>Belum diisi</Lencana>
        ) : (
          <strong className={gaya.jumlah} data-testid="nilai-pengaturan">
            {tampilNilai(p.jenis, p.nilai)}
          </strong>
        )}
        <TautanLembar href={`/pengaturan?ubah=${p.kunci}`} className={gaya.chipSaring} aria-label={`Ubah ${p.label}`}>
          Ubah
        </TautanLembar>
      </div>
    </li>
  );
}

async function IsiPengaturan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  await connection();
  const hariIni = tanggalWib(new Date());
  const hasil = await repositoriPengaturan().daftar(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Pengaturan gagal dimuat" penjelasan={hasil.galat.pesan} />;

  const kosong = hasil.data.filter((p) => p.nilai === null);
  const diubah = typeof parameter.ubah === "string" ? hasil.data.find((p) => p.kunci === parameter.ubah) : undefined;

  return (
    <>
      <div className={gaya.bilahAlat}>
        {kosong.length > 0 ? (
          <p className={gaya.pesanInfo} role="status">
            {kosong.length} pengaturan belum diisi. Fitur yang membutuhkannya belum bisa dipakai sampai Owner mengisinya.
          </p>
        ) : (
          <span />
        )}
        <Link href="/pengaturan/riwayat" className={gaya.chipSaring}>
          Riwayat perubahan
        </Link>
      </div>
      {skemaKelompokPengaturan.options.map((kelompok) => {
        const isi = hasil.data.filter((p) => p.kelompok === kelompok);
        if (isi.length === 0) return null;
        const idJudul = `kelompok-${kelompok.replace(/\s+/g, "-").toLowerCase()}`;
        return (
          <section key={kelompok} className={gayaKelola.bagian} aria-labelledby={idJudul}>
            <h2 id={idJudul} className={gayaKelola.judulBagian}>
              {kelompok}
            </h2>
            <Kartu>
              <ul className={gaya.daftarBaris}>
                {isi.map((p) => (
                  <BarisPengaturan key={p.kunci} p={p} />
                ))}
              </ul>
            </Kartu>
          </section>
        );
      })}
      {diubah !== undefined ? (
        <LembarSamping key={diubah.kunci} judul={`Ubah ${diubah.label}`} hrefTutup="/pengaturan">
          <FormUbahPengaturan pengaturan={diubah} hariIni={hariIni} hrefTutup="/pengaturan" />
        </LembarSamping>
      ) : null}
    </>
  );
}

/**
 * Pengaturan sistem (F-015; PGT-01 sampai PGT-03), hanya Owner (keputusan N16). Angka bisnis dibaca
 * dari sini, tidak ditulis di kode. Lembar ubah tersimpan di URL sehingga tombol kembali menutupnya.
 */
export default function HalamanPengaturan({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pengaturan" keterangan="Angka bisnis dan tanggal berlakunya. Data contoh." />
      <Suspense fallback={<KerangkaMemuat />}>
        <JagaAkses kode="pengaturan">
          <IsiPengaturan searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
