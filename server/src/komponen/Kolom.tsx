import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { Ikon } from "./ikon";
import { kelas, type KeadaanKomponen } from "./keadaan";
import gaya from "./kolom.module.css";

/**
 * Kolom isian web DAD, setara `KolomTeks` Android (TASK-006): label di atas, petunjuk saat kosong,
 * keterangan atau pesan galat di bawah. Keadaan Ditekan tidak relevan untuk kolom isian.
 */
export interface PropsKolom {
  label: string;
  ikonLabel?: ReactNode;
  /** Teks samar di dalam kolom saat masih kosong. */
  petunjuk?: string;
  /** Teks bantuan di bawah kolom. */
  keterangan?: string;
  pesanGalat?: string;
  nonaktif?: boolean;
  alasanNonaktif?: string;
  /** Kolom hanya bisa dibaca dan menampilkan indikator. */
  memuat?: boolean;
  /** Tanda centang, misalnya setelah nilai tersimpan. */
  berhasil?: boolean;
  awalan?: string;
  /** Hanya untuk Galeri komponen. */
  pratinjau?: "fokus";
}

function keadaanKolom(p: PropsKolom, kosong: boolean): KeadaanKomponen {
  if (p.memuat === true) return "memuat";
  if (p.nonaktif === true) return "nonaktif";
  if (p.pesanGalat !== undefined) return "galat";
  if (p.berhasil === true) return "berhasil";
  if (p.pratinjau === "fokus") return "fokus";
  return kosong ? "kosong" : "normal";
}

interface PropsBingkai extends PropsKolom {
  id: string;
  kosong: boolean;
  children: (idKeterangan: string | undefined) => ReactNode;
  akhiran?: ReactNode;
}

/** Bingkai bersama untuk kolom teks dan kolom pilihan. */
function BingkaiKolom({ id, kosong, children, akhiran, ...p }: PropsBingkai): ReactNode {
  const keadaan = keadaanKolom(p, kosong);
  const teksBawah = p.pesanGalat ?? (p.nonaktif === true ? p.alasanNonaktif : undefined) ?? p.keterangan;
  const idKeterangan = teksBawah === undefined ? undefined : `${id}-keterangan`;
  return (
    <div
      className={kelas(gaya.wadah, keadaan === "galat" && gaya.galat, p.nonaktif === true && gaya.nonaktif, p.memuat === true && gaya.memuat)}
      data-keadaan={keadaan}
    >
      <label htmlFor={id} className={gaya.label}>
        {p.ikonLabel}{p.label}
      </label>
      <div className={kelas(gaya.bingkai, p.pratinjau === "fokus" && gaya.pratinjauFokus)}>
        {p.awalan !== undefined ? <span className={gaya.awalan}>{p.awalan}</span> : null}
        {children(idKeterangan)}
        {akhiran}
        {p.memuat === true ? <span className={gaya.indikator} role="progressbar" aria-label="Memuat" /> : null}
        {keadaan === "berhasil" ? (
          <span className={gaya.penanda} role="img" aria-label="Berhasil">
            <Ikon nama="centang" ukuran={20} />
          </span>
        ) : null}
        {keadaan === "galat" ? (
          <span className={gaya.penandaGalat}>
            <Ikon nama="galat" ukuran={20} />
          </span>
        ) : null}
      </div>
      {teksBawah !== undefined ? (
        <span id={idKeterangan} className={keadaan === "galat" ? gaya.pesanGalat : gaya.keterangan}>
          {teksBawah}
        </span>
      ) : null}
    </div>
  );
}

export type PropsKolomTeks = PropsKolom & { akhiran?: ReactNode } & Omit<ComponentPropsWithRef<"input">, "disabled" | "placeholder">;

export function KolomTeks({
  label,
  ikonLabel,
  akhiran,
  petunjuk,
  keterangan,
  pesanGalat,
  nonaktif = false,
  alasanNonaktif,
  memuat = false,
  berhasil = false,
  awalan,
  pratinjau,
  id,
  ...masukan
}: PropsKolomTeks): ReactNode {
  const idBawaan = useId();
  const idKolom = id ?? idBawaan;
  const isi = masukan.value ?? masukan.defaultValue ?? "";
  return (
    <BingkaiKolom
      id={idKolom}
      kosong={String(isi) === ""}
      {...{ label, ikonLabel, akhiran, petunjuk, keterangan, pesanGalat, nonaktif, alasanNonaktif, memuat, berhasil, awalan, pratinjau }}
    >
      {(idKeterangan) => (
        <input
          {...masukan}
          id={idKolom}
          className={gaya.masukan}
          placeholder={petunjuk}
          disabled={nonaktif}
          readOnly={memuat || masukan.readOnly}
          aria-busy={memuat || undefined}
          aria-invalid={pesanGalat !== undefined || undefined}
          aria-describedby={idKeterangan}
        />
      )}
    </BingkaiKolom>
  );
}

export interface OpsiPilihan {
  nilai: string;
  label: string;
}

export type PropsKolomPilihan = Omit<PropsKolom, "petunjuk" | "awalan" | "berhasil"> &
  Omit<ComponentPropsWithRef<"select">, "disabled" | "children"> & { opsi: readonly OpsiPilihan[] };

/** Pilihan tunggal berbentuk daftar turun (dropdown). */
export function KolomPilihan({
  label,
  keterangan,
  pesanGalat,
  nonaktif = false,
  alasanNonaktif,
  memuat = false,
  pratinjau,
  opsi,
  id,
  ...pilihan
}: PropsKolomPilihan): ReactNode {
  const idBawaan = useId();
  const idKolom = id ?? idBawaan;
  return (
    <BingkaiKolom
      id={idKolom}
      kosong={opsi.length === 0}
      akhiran={
        <span className={gaya.panah}>
          <Ikon nama="urutTurun" ukuran={20} />
        </span>
      }
      {...{ label, keterangan, pesanGalat, nonaktif, alasanNonaktif, memuat, pratinjau }}
    >
      {(idKeterangan) => (
        <select
          {...pilihan}
          id={idKolom}
          className={kelas(gaya.masukan, gaya.pilihan)}
          disabled={nonaktif || memuat}
          aria-invalid={pesanGalat !== undefined || undefined}
          aria-describedby={idKeterangan}
        >
          {opsi.map((o) => (
            <option key={o.nilai} value={o.nilai}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </BingkaiKolom>
  );
}
