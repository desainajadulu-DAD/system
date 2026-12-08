import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { StatusAkun } from "@/kontrak/pengguna/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../_umum/menu-peran";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { adalahStatusAkun, DAFTAR_STATUS_AKUN, LABEL_STATUS_AKUN, WARNA_STATUS_AKUN } from "./_data/label-pengguna";
import { repositoriPengguna } from "./_data/repositori-pengguna";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

export const metadata: Metadata = { title: "Pengguna · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Nama", "Nomor HP", "Peran", "Status", "Perangkat masuk", "Terakhir aktif"].map((judul) => ({
  kunci: judul,
  judul,
}));

function SaringStatus({ aktif, jumlah }: { aktif: StatusAkun | null; jumlah: Record<StatusAkun | "SEMUA", number> }): ReactNode {
  const pilihan: { nilai: StatusAkun | null; label: string; jumlah: number }[] = [
    { nilai: null, label: "Semua", jumlah: jumlah.SEMUA },
    ...DAFTAR_STATUS_AKUN.map((s) => ({ nilai: s, label: LABEL_STATUS_AKUN[s], jumlah: jumlah[s] })),
  ];
  return (
    <nav aria-label="Saring status akun">
      <ul className={gaya.saringan}>
        {pilihan.map((p) => (
          <li key={p.label}>
            <Link
              href={p.nilai === null ? "/pengguna" : `/pengguna?status=${p.nilai}`}
              scroll={false}
              className={gaya.chipSaring}
              aria-current={p.nilai === aktif ? "page" : undefined}
            >
              {p.label} <span className={gaya.jumlah}>({p.jumlah})</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function IsiPengguna({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  const status = adalahStatusAkun(parameter.status) ? parameter.status : null;
  const hasil = await repositoriPengguna().daftar(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Daftar pengguna gagal dimuat" penjelasan={hasil.galat.pesan} />;

  const jumlah = { SEMUA: hasil.data.length, AKTIF: 0, DIBLOKIR: 0, NONAKTIF: 0 };
  for (const p of hasil.data) jumlah[p.status] += 1;
  const baris = status === null ? hasil.data : hasil.data.filter((p) => p.status === status);

  return (
    <>
      <div className={gaya.bilahAlat}>
        <SaringStatus aktif={status} jumlah={jumlah} />
        <Link href="/pengguna/baru" className={gayaKelola.tautanAksi}>
          Tambah pengguna
        </Link>
      </div>
      <Tabel
        keterangan="Daftar pengguna"
        kolom={KOLOM}
        keadaan={baris.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: `Tidak ada akun ${status === null ? "" : LABEL_STATUS_AKUN[status].toLowerCase()}`.trim(),
          penjelasan: "Akun karyawan dibuat Owner lewat tombol Tambah pengguna.",
          aksi: status === null ? undefined : <Link href="/pengguna">Lihat semua akun</Link>,
        }}
      >
        {baris.map((p) => (
          <tr key={p.id}>
            <td>
              <Link href={`/pengguna/${p.id}`} className={gaya.tautanNama} data-testid="tautan-pengguna">
                {p.nama}
              </Link>{" "}
              {p.id === pelaku.id ? <Lencana warna="menunggu">Anda</Lencana> : null}
            </td>
            <td>{p.nomorHp}</td>
            <td>{LABEL_PERAN[p.peran]}</td>
            <td>
              <ChipWarna warna={WARNA_STATUS_AKUN[p.status]} label={LABEL_STATUS_AKUN[p.status]} />
            </td>
            <td className={gaya.jumlah}>{p.sesiAktif}</td>
            <td className={p.terakhirAktif === null ? gaya.samar : undefined}>
              {p.terakhirAktif === null ? "Belum pernah masuk" : waktuSingkat(p.terakhirAktif)}
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/**
 * Daftar akun karyawan (F-012; AKS-01, AKS-04, AKS-07), hanya untuk Owner (keputusan N16).
 * Saringan status ada di URL sehingga tombol kembali dan muat ulang memulihkannya.
 */
export default function HalamanPengguna({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pengguna" keterangan="Akun karyawan, peran, dan perangkat yang sedang masuk. Data contoh." />
      <Suspense fallback={<Tabel keterangan="Daftar pengguna" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="pengguna">
          <IsiPengguna searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
