import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Ikon, type NamaIkon } from "./ikon";
import { kelas, type KeadaanKomponen, type KeadaanPratinjau } from "./keadaan";
import { buatTautanWhatsApp } from "./tautan-whatsapp";
import gaya from "./tombol.module.css";

/**
 * Tombol web DAD, setara `TombolDad.kt` (TASK-006).
 *
 * | Keadaan  | Utama, Kedua | Teks, Ikon, Mengambang | WhatsApp |
 * |----------|--------------|------------------------|----------|
 * | Normal, Ditekan, Fokus, Nonaktif | ya | ya | ya |
 * | Memuat   | ya | ya | — |
 * | Berhasil | ya | — | — |
 * | Galat    | — | — | nomor tidak valid |
 * | Kosong   | — | — | — |
 */
type Varian = "utama" | "kedua" | "teks" | "ikon" | "mengambang" | "bahaya";

export interface PropsTombol extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
  /** Tidak bisa ditekan. Sertakan {@link alasanNonaktif} bila alasannya perlu diketahui pengguna. */
  nonaktif?: boolean;
  alasanNonaktif?: string;
  /** Indikator berputar di dalam tombol; tombol tidak bisa ditekan dua kali. */
  memuat?: boolean;
  /** Tanda centang setelah aksi berhasil. */
  berhasil?: boolean;
  ikon?: NamaIkon;
  /** Hanya untuk Galeri komponen: memaksa tampilan ditekan atau fokus. */
  pratinjau?: KeadaanPratinjau;
}

function keadaanTombol(p: Pick<PropsTombol, "nonaktif" | "memuat" | "berhasil" | "pratinjau">): KeadaanKomponen {
  if (p.memuat === true) return "memuat";
  if (p.nonaktif === true) return "nonaktif";
  if (p.berhasil === true) return "berhasil";
  return p.pratinjau ?? "normal";
}

function TombolDasar({
  varian,
  nonaktif = false,
  alasanNonaktif,
  memuat = false,
  berhasil = false,
  ikon,
  pratinjau,
  className,
  children,
  type = "button",
  ...lainnya
}: PropsTombol & { varian: Varian }): ReactNode {
  const idAlasan = useId();
  const keadaan = keadaanTombol({ nonaktif, memuat, berhasil, pratinjau });
  const tampilAlasan = nonaktif && !memuat && alasanNonaktif !== undefined;
  const isi = (
    <>
      {berhasil && !memuat ? (
        <span className={gaya.centang}>
          <Ikon nama="centang" ukuran={20} />
        </span>
      ) : ikon !== undefined ? (
        <Ikon nama={ikon} ukuran={varian === "ikon" ? 24 : 20} />
      ) : null}
      {children}
    </>
  );
  return (
    <span className={gaya.wadah} data-keadaan={keadaan}>
      <button
        {...lainnya}
        type={type}
        disabled={nonaktif || memuat}
        aria-busy={memuat || undefined}
        aria-describedby={tampilAlasan ? idAlasan : lainnya["aria-describedby"]}
        className={kelas(
          gaya.tombol,
          gaya[varian],
          pratinjau === "ditekan" && gaya.pratinjauDitekan,
          pratinjau === "fokus" && gaya.pratinjauFokus,
          className,
        )}
      >
        {memuat ? (
          <>
            <span className={gaya.isiTersembunyi}>{isi}</span>
            <span className={gaya.indikator} role="progressbar" aria-label="Memuat" />
          </>
        ) : (
          isi
        )}
      </button>
      {tampilAlasan ? (
        <span id={idAlasan} className={gaya.alasan}>
          {alasanNonaktif}
        </span>
      ) : null}
    </span>
  );
}

/** Aksi utama layar: ungu, tulisan putih. */
export function TombolUtama(props: PropsTombol): ReactNode {
  return <TombolDasar {...props} varian="utama" />;
}

/** Aksi kedua: garis teal dengan tulisan arang. */
export function TombolKedua(props: PropsTombol): ReactNode {
  return <TombolDasar {...props} varian="kedua" />;
}

/** Aksi berbahaya berlatar merah galat; hanya di dalam dialog berbahaya. */
export function TombolBahaya(props: PropsTombol): ReactNode {
  return <TombolDasar {...props} varian="bahaya" />;
}

/** Aksi ringan tanpa latar. */
export function TombolTeks(props: Omit<PropsTombol, "berhasil">): ReactNode {
  return <TombolDasar {...props} varian="teks" />;
}

/** Tombol ikon bulat 48 × 48; `label` wajib karena menjadi nama untuk pembaca layar. */
export function TombolIkon({
  label,
  ikon,
  ...props
}: Omit<PropsTombol, "berhasil" | "children" | "ikon"> & { label: string; ikon: NamaIkon }): ReactNode {
  return <TombolDasar {...props} varian="ikon" ikon={ikon} aria-label={label} title={label} />;
}

/** Tombol aksi mengambang (FAB) untuk aksi utama layar, misalnya "Pesanan baru". */
export function TombolAksiMengambang({
  ikon = "tambah",
  ...props
}: Omit<PropsTombol, "berhasil">): ReactNode {
  return <TombolDasar {...props} varian="mengambang" ikon={ikon} />;
}

export interface PropsTombolWhatsApp {
  nomor: string;
  /** Pesan siap kirim. */
  pesan: string;
  label?: string;
  nonaktif?: boolean;
  alasanNonaktif?: string;
  pratinjau?: KeadaanPratinjau;
}

/**
 * Tombol WhatsApp satu ketuk: membuka `wa.me` di tab baru dengan pesan siap kirim.
 * Bila nomor bukan nomor HP Indonesia, tombol menjadi nonaktif dengan pesan galat (keputusan terbuka I10).
 */
export function TombolWhatsApp({
  nomor,
  pesan,
  label = "Kirim lewat WhatsApp",
  nonaktif = false,
  alasanNonaktif,
  pratinjau,
}: PropsTombolWhatsApp): ReactNode {
  const idPesan = useId();
  const tautan = buatTautanWhatsApp(nomor, pesan);
  if (tautan === null || nonaktif) {
    const galat = tautan === null;
    return (
      <span className={gaya.wadah} data-keadaan={galat ? "galat" : "nonaktif"}>
        <button
          type="button"
          disabled
          aria-describedby={idPesan}
          className={kelas(gaya.tombol, gaya.whatsapp, galat && gaya.galat)}
        >
          <Ikon nama="whatsapp" ukuran={20} />
          {label}
        </button>
        <span id={idPesan} className={galat ? gaya.pesanGalat : gaya.alasan}>
          {galat ? "Nomor WhatsApp tidak valid" : alasanNonaktif}
        </span>
      </span>
    );
  }
  return (
    <span className={gaya.wadah} data-keadaan={pratinjau ?? "normal"}>
      <a
        href={tautan}
        target="_blank"
        rel="noopener noreferrer"
        className={kelas(
          gaya.tombol,
          gaya.whatsapp,
          pratinjau === "ditekan" && gaya.pratinjauDitekan,
          pratinjau === "fokus" && gaya.pratinjauFokus,
        )}
      >
        <Ikon nama="whatsapp" ukuran={20} />
        {label}
      </a>
    </span>
  );
}
