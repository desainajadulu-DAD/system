import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelaku, PESAN_PERLU_MASUK } from "../../_umum/pelaku";
import { repositoriKatalog } from "../_data/repositori-katalog";
import gaya from "../../_umum/layar.module.css";
import gayaKatalog from "../katalog.module.css";

export const metadata: Metadata = { title: "Satuan resmi · Sistem DAD" };

const KOLOM: KolomTabel[] = ["Kode", "Simbol", "Nama", "Penggunaan"].map((judul) => ({ kunci: judul, judul }));

async function IsiSatuan(): Promise<ReactNode> {
  const pelaku = await bacaPelaku();
  if (pelaku === null) return <LayarGalat judul="Perlu masuk" penjelasan={PESAN_PERLU_MASUK} />;
  const hasil = await repositoriKatalog().satuan(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Satuan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  return (
    <>
      <p className={gaya.pesanInfo} role="note">
        Satuan dari Master Satuan bagian 2 ditambah BLOK (keputusan A4). RIM, PACK, BOX, dan LOT ditambahkan setelah
        keputusan A3. Konversi antarsatuan terikat bahan atau kemasan dan diisi di modul stok.
      </p>
      <Tabel keterangan="Satuan resmi DAD" kolom={KOLOM}>
        {hasil.data.map((s) => (
          <tr key={s.kode}>
            <td className={gaya.judulBaris}>{s.kode}</td>
            <td>{s.simbol}</td>
            <td>{s.nama}</td>
            <td>
              {s.penggunaan}
              {s.catatan !== null ? <span className={gayaKatalog.baris2}>{s.catatan}</span> : null}
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Satuan resmi (MST-01), hanya baca. */
export default function HalamanSatuan(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Satuan resmi"
        keterangan="Kode satuan yang dipakai di seluruh sistem. PCS, UNIT, M, M1, dan M2 tidak saling menggantikan."
      />
      <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat satuan" />}>
        <JagaAkses kode="katalog">
          <IsiSatuan />
        </JagaAkses>
      </Suspense>
    </>
  );
}
