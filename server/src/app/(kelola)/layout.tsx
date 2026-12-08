import { Suspense, type ReactNode } from "react";
import { PenyediaSnackbar } from "@/komponen/Snackbar";
import { BilahSamping, BilahSampingMemuat } from "./_umum/BilahSamping";
import { JejakLokasi } from "./_umum/JejakLokasi";
import { PemilihPeran } from "./_umum/PemilihPeran";
import { bacaPeranContoh } from "./_umum/peran-contoh";
import gaya from "./_umum/kelola.module.css";

/** Pemilih peran perlu cookie, jadi dibaca di dalam Suspense agar kerangka halaman tetap statis. */
async function PemilihPeranServer(): Promise<ReactNode> {
  return <PemilihPeran peran={await bacaPeranContoh()} />;
}

/**
 * Tata letak web manajemen (TASK-008, WEB-01, WEB-02): bilah samping per peran, header dengan jejak lokasi,
 * dan area konten. Halaman digulir oleh jendela browser (bukan kotak di dalamnya) agar browser
 * memulihkan posisi gulir saat tombol kembali ditekan.
 */
export default function TataLetakKelola({ children }: { children: ReactNode }): ReactNode {
  return (
    <PenyediaSnackbar>
      <div className={gaya.kerangka}>
        <a href="#isi" className={gaya.lewati}>
          Lewati ke isi
        </a>
        <Suspense fallback={<BilahSampingMemuat />}>
          <BilahSamping />
        </Suspense>
        <div className={gaya.kolomKanan}>
          <header className={gaya.header}>
            <Suspense fallback={<nav aria-label="Jejak lokasi" className={gaya.jejak} />}>
              <JejakLokasi />
            </Suspense>
            <Suspense fallback={null}>
              <PemilihPeranServer />
            </Suspense>
          </header>
          <main id="isi" className={gaya.isi}>
            {children}
          </main>
        </div>
      </div>
    </PenyediaSnackbar>
  );
}
