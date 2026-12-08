import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "./ikon";
import { kelas } from "./keadaan";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "./KeadaanLayar";
import gaya from "./tabel.module.css";

/**
 * Tabel web DAD (`komponen-dan-navigasi.md` 2.2, WEB-03).
 * Urutan dan halaman berupa tautan biasa ke alamat baru, sehingga tersimpan di URL dan riwayat browser.
 * Keadaan relevan: Normal, Memuat, Galat, Kosong.
 */
export type KeadaanTabel = "normal" | "memuat" | "galat" | "kosong";

export interface KolomTabel {
  kunci: string;
  judul: string;
  /** Bila diisi, judul kolom menjadi tautan pengurut. */
  urut?: { href: string; arah: "ascending" | "descending" | "none" };
}

export interface PropsTabel {
  /** Nama tabel untuk pembaca layar. */
  keterangan: string;
  kolom: readonly KolomTabel[];
  keadaan?: KeadaanTabel;
  /** Isi layar kosong; wajib ada penjelasan dan ajakan. */
  kosong?: { judul: string; penjelasan?: string; aksi?: ReactNode };
  galat?: { penjelasan?: string; aksi?: ReactNode };
  children?: ReactNode;
}

function JudulKolom({ kolom }: { kolom: KolomTabel }): ReactNode {
  if (kolom.urut === undefined) return <th scope="col">{kolom.judul}</th>;
  const { href, arah } = kolom.urut;
  return (
    <th scope="col" aria-sort={arah}>
      <Link
        href={href}
        scroll={false}
        className={kelas(gaya.urut, arah !== "none" && gaya.urutAktif)}
        aria-label={`Urutkan menurut ${kolom.judul}`}
      >
        {kolom.judul}
        <Ikon nama={arah === "ascending" ? "urutNaik" : arah === "descending" ? "urutTurun" : "urut"} ukuran={16} />
      </Link>
    </th>
  );
}

export function Tabel({ keterangan, kolom, keadaan = "normal", kosong, galat, children }: PropsTabel): ReactNode {
  const lebar = kolom.length;
  return (
    <div className={gaya.wadah} data-keadaan={keadaan}>
      <table className={gaya.tabel} aria-busy={keadaan === "memuat" || undefined}>
        <caption>{keterangan}</caption>
        <thead>
          <tr>
            {kolom.map((k) => (
              <JudulKolom key={k.kunci} kolom={k} />
            ))}
          </tr>
        </thead>
        <tbody>
          {keadaan === "memuat" ? (
            <tr>
              <td colSpan={lebar} className={gaya.selMemuat}>
                <KerangkaMemuat baris={5} label="Memuat tabel" />
              </td>
            </tr>
          ) : keadaan === "galat" ? (
            <tr>
              <td colSpan={lebar} className={gaya.selPenuh}>
                <LayarGalat tingkatJudul={3} penjelasan={galat?.penjelasan} aksi={galat?.aksi} />
              </td>
            </tr>
          ) : keadaan === "kosong" ? (
            <tr>
              <td colSpan={lebar} className={gaya.selPenuh}>
                <LayarKosong
                  tingkatJudul={3}
                  judul={kosong?.judul ?? "Belum ada data"}
                  penjelasan={kosong?.penjelasan}
                  aksi={kosong?.aksi}
                />
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface PropsPaginasi {
  halaman: number;
  jumlahHalaman: number;
  total: number;
  satuan: string;
  hrefSebelumnya: string | null;
  hrefBerikutnya: string | null;
}

function TautanHalaman({ href, children }: { href: string | null; children: ReactNode }): ReactNode {
  if (href === null) {
    return (
      <span className={gaya.tautanHalaman} aria-disabled="true">
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={gaya.tautanHalaman}>
      {children}
    </Link>
  );
}

/** Navigasi halaman tabel; setiap halaman punya alamat sendiri. */
export function Paginasi({ halaman, jumlahHalaman, total, satuan, hrefSebelumnya, hrefBerikutnya }: PropsPaginasi): ReactNode {
  return (
    <nav className={gaya.paginasi} aria-label="Halaman tabel">
      <span className={gaya.infoHalaman} data-testid="info-halaman">
        Halaman {halaman} dari {jumlahHalaman} · {total} {satuan}
      </span>
      <span className={gaya.tombolHalaman}>
        <TautanHalaman href={hrefSebelumnya}>
          <Ikon nama="kiri" ukuran={18} />
          <span>Halaman sebelumnya</span>
        </TautanHalaman>
        <TautanHalaman href={hrefBerikutnya}>
          <span>Halaman berikutnya</span>
          <Ikon nama="kanan" ukuran={18} />
        </TautanHalaman>
      </span>
    </nav>
  );
}
