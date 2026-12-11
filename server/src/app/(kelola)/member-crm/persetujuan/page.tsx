import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { waktuSingkat } from "@/komponen/format-waktu";
import { LABEL_KANAL, LABEL_SUMBER_PERSETUJUAN } from "@/modul/member/crm";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriMemberCrm } from "../_data/repositori-member-crm";
import { KerangkaCrm } from "../KerangkaCrm";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

export const metadata: Metadata = { title: "Persetujuan promosi · Sistem DAD" };

const KOLOM: KolomTabel[] = ["Waktu", "Pelanggan", "Kanal", "Perubahan", "Sumber", "Teks yang ditampilkan"].map((judul) => ({
  kunci: judul,
  judul,
}));

async function IsiPersetujuan(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const hasil = await repositoriMemberCrm().persetujuan(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Persetujuan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const d = hasil.data;
  return (
    <>
      <div className={gayaCrm.kisi}>
        <Kartu>
          <span className={gaya.samar}>Setuju promosi WhatsApp</span>
          <span className={gayaCrm.angkaBesar}>{d.promosiWhatsapp}</span>
          <span className={gayaCrm.baris2}>dari {d.jumlahPelanggan} pelanggan</span>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>Setuju promosi email</span>
          <span className={gayaCrm.angkaBesar}>{d.promosiEmail}</span>
          <span className={gayaCrm.baris2}>hanya pelanggan yang mengisi email</span>
        </Kartu>
      </div>
      <p className={gaya.samar}>
        Persetujuan diubah pelanggan sendiri di halaman akun toko. Staf tidak mengubahnya dari sini; riwayat tidak pernah
        dihapus.
      </p>
      <Tabel
        keterangan="Riwayat persetujuan promosi"
        kolom={KOLOM}
        keadaan={d.riwayat.length === 0 ? "kosong" : "normal"}
        kosong={{ judul: "Belum ada persetujuan tercatat" }}
      >
        {d.riwayat.map((r) => (
          <tr key={`${r.idPelanggan}-${r.waktu}-${r.kanal}`}>
            <td className={gayaCrm.tanpaPatah}>{waktuSingkat(r.waktu)}</td>
            <td>
              <Link href={`/member-crm/pelanggan/${r.idPelanggan}`} className={gaya.tautanNama}>
                {r.nama}
              </Link>
            </td>
            <td>{LABEL_KANAL[r.kanal]}</td>
            <td>
              <ChipWarna warna={r.aktif ? "selesai" : "draf"} label={r.aktif ? "Setuju" : "Berhenti"} />
            </td>
            <td>{LABEL_SUMBER_PERSETUJUAN[r.sumber]}</td>
            <td className={gaya.samar}>{r.teksDitampilkan}</td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Pusat persetujuan promosi (TASK-133). */
export default function HalamanPersetujuanPromosi(): ReactNode {
  return (
    <KerangkaCrm
      judul="Persetujuan promosi"
      keterangan="Siapa yang setuju menerima promosi, lewat kanal apa, dan kapan."
      labelMemuat="Memuat persetujuan"
    >
      <IsiPersetujuan />
    </KerangkaCrm>
  );
}
