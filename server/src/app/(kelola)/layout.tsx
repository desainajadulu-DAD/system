import { PitaLuring } from "@/komponen/Luring";
import { Suspense, type ReactNode } from "react";
import { PenyediaSnackbar } from "@/komponen/Snackbar";
import { BilahSamping, BilahSampingMemuat } from "./_umum/BilahSamping";
import { JejakLokasi } from "./_umum/JejakLokasi";
import { PemilihPeran } from "./_umum/PemilihPeran";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { LABEL_PERAN } from "./_umum/menu-peran";
import { wajibPelaku } from "./_umum/pelaku";
import { TombolKeluar } from "./_umum/TombolKeluar";
import gaya from "./_umum/kelola.module.css";

/**
 * Pengguna yang sedang masuk dan tombol keluar. Pada data contoh, nama diganti pemilih peran contoh.
 * Perlu cookie, jadi dibaca di dalam Suspense agar kerangka halaman tetap statis.
 */
async function PenggunaHeader(): Promise<ReactNode> {
  const pelaku = await wajibPelaku();
  return (
    <div className={gaya.penggunaHeader}>
      {konfigurasiDariEnv().sumber === "contoh" ? (
        <PemilihPeran peran={pelaku.peran} />
      ) : (
        <span className={gaya.namaPengguna}>
          {pelaku.nama} <span className={gaya.peranPengguna}>· {LABEL_PERAN[pelaku.peran]}</span>
        </span>
      )}
      <TombolKeluar />
    </div>
  );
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
              <PenggunaHeader />
            </Suspense>
          </header>
          <PitaLuring>Anda sedang luring. Sambungkan ke internet sebelum menyimpan perubahan.</PitaLuring>
          <main id="isi" tabIndex={-1} className={gaya.isi}>
            {children}
          </main>
        </div>
      </div>
    </PenyediaSnackbar>
  );
}
