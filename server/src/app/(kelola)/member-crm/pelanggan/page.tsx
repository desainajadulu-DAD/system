import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { skemaKodeSegmen, type KodeSegmen, type PelangganCrm } from "@/kontrak/member-crm/kontrak";
import { DEFINISI_SEGMEN, bolehDihubungi } from "@/modul/member/crm";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriMemberCrm } from "../_data/repositori-member-crm";
import { KerangkaCrm } from "../KerangkaCrm";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

export const metadata: Metadata = { title: "Pelanggan dan segmen · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Pelanggan", "WhatsApp", "Pesanan selesai", "Total belanja", "Belanja terakhir", "Promosi"].map(
  (judul) => ({ kunci: judul, judul }),
);

function teksPromosi(p: PelangganCrm): string {
  const kanal = [bolehDihubungi(p, "WHATSAPP") ? "WhatsApp" : null, bolehDihubungi(p, "EMAIL") ? "Email" : null].filter(
    (k) => k !== null,
  );
  return kanal.length === 0 ? "Tidak setuju" : kanal.join(", ");
}

async function IsiPelanggan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  const cek = skemaKodeSegmen.safeParse(parameter.segmen);
  const aktif: KodeSegmen | null = cek.success ? cek.data : null;
  const repo = repositoriMemberCrm();
  const [daftar, segmen] = await Promise.all([repo.pelanggan(pelaku), repo.segmen(pelaku)]);
  if (!daftar.ok) return <LayarGalat judul="Pelanggan gagal dimuat" penjelasan={daftar.galat.pesan} />;
  if (!segmen.ok) return <LayarGalat judul="Segmen gagal dimuat" penjelasan={segmen.galat.pesan} />;
  const baris = aktif === null ? daftar.data : daftar.data.filter(DEFINISI_SEGMEN[aktif].anggota);

  return (
    <>
      <section aria-labelledby="judul-segmen">
        <h2 id="judul-segmen" className={gayaKelola.judulBagian}>
          Segmen
        </h2>
        <p className={gaya.samar}>
          Setiap segmen memakai dasar tertulis di bawah. Segmen berdasarkan lama tidak belanja menunggu angka dari Owner.
        </p>
        <div className={gayaCrm.kisi}>
          {segmen.data.map((s) => (
            <Kartu
              key={s.kode}
              href={aktif === s.kode ? "/member-crm/pelanggan" : `/member-crm/pelanggan?segmen=${s.kode}`}
              label={`${s.nama}, ${String(s.jumlahAnggota)} pelanggan`}
            >
              <div className={gayaCrm.kepalaKartu}>
                <span className={gaya.judulBaris}>{s.nama}</span>
                <span className={gaya.jumlah} aria-current={aktif === s.kode ? "true" : undefined}>
                  {s.jumlahAnggota}
                  {aktif === s.kode ? " · dipilih" : ""}
                </span>
              </div>
              <span className={gayaCrm.baris2}>Dasar: {s.dasar}</span>
              <span className={gayaCrm.baris2}>
                Boleh dihubungi: WhatsApp {s.bolehWhatsapp} · email {s.bolehEmail}
              </span>
            </Kartu>
          ))}
        </div>
      </section>
      <Tabel
        keterangan={aktif === null ? "Semua pelanggan" : `Pelanggan segmen ${DEFINISI_SEGMEN[aktif].nama}`}
        kolom={KOLOM}
        keadaan={baris.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: "Tidak ada pelanggan di segmen ini",
          aksi: <Link href="/member-crm/pelanggan">Lihat semua pelanggan</Link>,
        }}
      >
        {baris.map((p) => (
          <tr key={p.id}>
            <td>
              <Link href={`/member-crm/pelanggan/${p.id}`} className={gaya.tautanNama}>
                {p.nama}
              </Link>
              {p.demo ? <span className={gayaCrm.baris2}>DEMO</span> : null}
            </td>
            <td className={gayaCrm.tanpaPatah}>{p.whatsapp}</td>
            <td className={gaya.jumlah}>{p.jumlahPesananSelesai}</td>
            <td className={`${gaya.jumlah} ${gayaCrm.tanpaPatah}`}>{teksRupiah(p.totalBelanjaRp)}</td>
            <td>{p.belanjaTerakhir === null ? <span className={gaya.samar}>Belum ada</span> : waktuSingkat(p.belanjaTerakhir)}</td>
            <td>{teksPromosi(p)}</td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Pelanggan toko dengan segmen yang dasarnya terlihat (TASK-133). */
export default function HalamanPelangganCrm(props: PropsHalaman): ReactNode {
  return (
    <KerangkaCrm
      judul="Pelanggan dan segmen"
      keterangan="Data kontak hanya untuk layanan dan promosi yang disetujui pelanggan."
      labelMemuat="Memuat pelanggan"
    >
      <IsiPelanggan {...props} />
    </KerangkaCrm>
  );
}
