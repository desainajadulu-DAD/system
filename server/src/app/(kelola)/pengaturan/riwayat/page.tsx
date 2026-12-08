import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { tampilNilai } from "../_data/nilai-pengaturan";
import { repositoriPengaturan } from "../_data/repositori-pengaturan";
import gaya from "../../_umum/layar.module.css";

export const metadata: Metadata = { title: "Riwayat pengaturan · Sistem DAD" };

const KOLOM: KolomTabel[] = ["Waktu", "Pengaturan", "Perubahan", "Berlaku mulai", "Oleh", "Alasan"].map((judul) => ({
  kunci: judul,
  judul,
}));

async function IsiRiwayat(): Promise<ReactNode> {
  const hasil = await repositoriPengaturan().riwayat(await bacaPelakuContoh());
  if (!hasil.ok) return <LayarGalat judul="Riwayat gagal dimuat" penjelasan={hasil.galat.pesan} />;
  return (
    <Tabel
      keterangan="Riwayat perubahan pengaturan"
      kolom={KOLOM}
      keadaan={hasil.data.length === 0 ? "kosong" : "normal"}
      kosong={{
        judul: "Belum ada perubahan",
        penjelasan: "Setiap perubahan pengaturan tercatat di sini beserta alasannya.",
        aksi: <Link href="/pengaturan">Ke pengaturan</Link>,
      }}
    >
      {hasil.data.map((r) => (
        <tr key={r.id}>
          <td>{waktuSingkat(r.waktu)}</td>
          <td>{r.label}</td>
          <td>
            <span className={gaya.samar}>{tampilNilai(r.jenis, r.nilaiLama)}</span> →{" "}
            <strong>{tampilNilai(r.jenis, r.nilaiBaru)}</strong>
          </td>
          <td>{tanggalPanjang(r.berlakuMulai)}</td>
          <td>{r.pengubah.nama}</td>
          <td>{r.alasan}</td>
        </tr>
      ))}
    </Tabel>
  );
}

/** Riwayat perubahan pengaturan (PGT-02): siapa, kapan, nilai lama dan baru, serta alasannya. */
export default function HalamanRiwayatPengaturan(): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Riwayat perubahan" keterangan="Semua perubahan pengaturan, terbaru di atas. Data contoh." />
      <Suspense fallback={<Tabel keterangan="Riwayat perubahan pengaturan" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="pengaturan">
          <IsiRiwayat />
        </JagaAkses>
      </Suspense>
    </>
  );
}
