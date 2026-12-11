import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriTokoOnline } from "../_data/repositori-toko-online";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

export function generateMetadata(): { title: string } {
  return { title: "Checklist produksi toko online · Sistem DAD" };
}

async function IsiChecklist(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const hasil = await repositoriTokoOnline().checklist(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Checklist tidak bisa dibuka" penjelasan={hasil.galat.pesan} />;
  const c = hasil.data;
  const wajibBelum = c.butir.filter((b) => b.wajib && !b.terpenuhi).length;
  return (
    <>
      <KepalaHalaman
        judul="Checklist sebelum produksi"
        keterangan="Toko online tetap mode DEMO sampai semua butir wajib terpenuhi dan Owner menyetujui."
      />
      <p className={gaya.pesanInfo} role="status" data-testid="status-produksi">
        {c.siapProduksi
          ? "Semua butir wajib terpenuhi. Mode produksi dibuka hanya setelah Owner menyetujui."
          : `Belum siap produksi: ${String(wajibBelum)} butir wajib belum terpenuhi.`}
      </p>
      <Kartu>
        <ul className={gaya.daftarBaris} aria-label="Butir checklist produksi">
          {c.butir.map((b) => (
            <li key={b.kode} className={gayaToko.butirChecklist}>
              <span>
                <span className={gaya.judulBaris}>
                  {b.judul}
                  {b.wajib ? "" : " (tidak wajib)"}
                </span>
                <span className={gayaToko.baris2}>
                  {b.keterangan}
                  {b.keputusan !== null ? ` · keputusan ${b.keputusan}` : ""}
                </span>
              </span>
              <ChipWarna
                warna={b.terpenuhi ? "selesai" : b.wajib ? "bermasalah" : "menunggu"}
                label={b.terpenuhi ? "Terpenuhi" : "Belum"}
              />
            </li>
          ))}
        </ul>
      </Kartu>
    </>
  );
}

/** Checklist konfigurasi sebelum toko online dibuka ke publik (TASK-132). */
export default function HalamanChecklist(): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat checklist" />}>
      <JagaAkses kode="toko-online">
        <IsiChecklist />
      </JagaAkses>
    </Suspense>
  );
}
