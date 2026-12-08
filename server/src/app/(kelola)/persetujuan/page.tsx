import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { StatusPersetujuan } from "@/kontrak/persetujuan/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../_umum/menu-peran";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import {
  adalahStatusPersetujuan,
  alasanTidakBisaMemutuskan,
  DAFTAR_STATUS_PERSETUJUAN,
  LABEL_JENIS_PERSETUJUAN,
  LABEL_STATUS_PERSETUJUAN,
  WARNA_STATUS_PERSETUJUAN,
} from "./_data/label-persetujuan";
import { repositoriPersetujuan } from "./_data/repositori-persetujuan";
import gaya from "../_umum/layar.module.css";

export const metadata: Metadata = { title: "Persetujuan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Nomor", "Jenis", "Ringkasan", "Nilai", "Pemohon", "Diajukan", "Status"].map((judul) => ({
  kunci: judul,
  judul,
}));

function SaringStatus({
  aktif,
  jumlah,
}: {
  aktif: StatusPersetujuan | null;
  jumlah: Record<StatusPersetujuan | "SEMUA", number>;
}): ReactNode {
  const pilihan: { nilai: StatusPersetujuan | null; label: string; jumlah: number }[] = [
    { nilai: null, label: "Semua", jumlah: jumlah.SEMUA },
    ...DAFTAR_STATUS_PERSETUJUAN.map((s) => ({ nilai: s, label: LABEL_STATUS_PERSETUJUAN[s], jumlah: jumlah[s] })),
  ];
  return (
    <nav aria-label="Saring status persetujuan">
      <ul className={gaya.saringan}>
        {pilihan.map((p) => (
          <li key={p.label}>
            <Link
              href={p.nilai === null ? "/persetujuan" : `/persetujuan?status=${p.nilai}`}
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

async function IsiPersetujuan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  const status = adalahStatusPersetujuan(parameter.status) ? parameter.status : null;
  const hasil = await repositoriPersetujuan().daftar(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Antrean persetujuan gagal dimuat" penjelasan={hasil.galat.pesan} />;

  const jumlah = { SEMUA: hasil.data.length, MENUNGGU: 0, DISETUJUI: 0, DITOLAK: 0 };
  for (const p of hasil.data) jumlah[p.status] += 1;
  const baris = status === null ? hasil.data : hasil.data.filter((p) => p.status === status);

  return (
    <>
      <div className={gaya.bilahAlat}>
        <SaringStatus aktif={status} jumlah={jumlah} />
      </div>
      <Tabel
        keterangan="Antrean persetujuan"
        kolom={KOLOM}
        keadaan={baris.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul:
            status === null
              ? "Belum ada permintaan persetujuan"
              : `Tidak ada permintaan ${LABEL_STATUS_PERSETUJUAN[status].toLowerCase()}`,
          penjelasan:
            pelaku.peran === "ADMIN"
              ? "Permintaan yang Anda ajukan, misalnya diskon atau refund, muncul di sini."
              : "Diskon, refund, void, PO, dan kegiatan lain yang butuh persetujuan muncul di sini.",
          aksi: status === null ? undefined : <Link href="/persetujuan">Lihat semua permintaan</Link>,
        }}
      >
        {baris.map((p) => (
          <tr key={p.id}>
            <td>
              <Link href={`/persetujuan/${p.id}`} className={gaya.tautanNama} data-testid="tautan-persetujuan">
                {p.nomor}
              </Link>{" "}
              {alasanTidakBisaMemutuskan(pelaku, p) === null ? <Lencana warna="menunggu">Giliran Anda</Lencana> : null}
            </td>
            <td>{LABEL_JENIS_PERSETUJUAN[p.jenis]}</td>
            <td>{p.ringkasan}</td>
            <td className={p.nominalRp === null ? gaya.samar : gaya.jumlah}>
              {p.nominalRp === null ? "—" : teksRupiah(p.nominalRp)}
            </td>
            <td>
              {p.pemohon.nama}
              <span className={gaya.samar}> · {LABEL_PERAN[p.pemohon.peran]}</span>
            </td>
            <td>{waktuSingkat(p.diajukan)}</td>
            <td>
              <ChipWarna warna={WARNA_STATUS_PERSETUJUAN[p.status]} label={LABEL_STATUS_PERSETUJUAN[p.status]} />
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/**
 * Antrean persetujuan (F-016; APV-01), untuk Owner, Manager, dan Admin (keputusan N16).
 * Admin hanya melihat permintaan yang ia ajukan. Saringan status ada di URL agar tombol kembali memulihkannya.
 */
export default function HalamanPersetujuan({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Persetujuan"
        keterangan="Permintaan yang butuh pemeriksaan Manager atau persetujuan Owner. Data contoh."
      />
      <Suspense fallback={<Tabel keterangan="Antrean persetujuan" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="persetujuan">
          <IsiPersetujuan searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
