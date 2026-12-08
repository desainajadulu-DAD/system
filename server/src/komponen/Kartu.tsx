import Link from "next/link";
import type { ReactNode } from "react";
import { kelas, type KeadaanKomponen, type KeadaanPratinjau } from "./keadaan";
import { KerangkaMemuat } from "./KeadaanLayar";
import { kelompokWarnaStatus, labelStatus, type KelompokWarnaStatus, type StatusPesanan } from "./status-pesanan";
import gaya from "./kartu.module.css";

/**
 * Kartu web DAD, setara `KartuDad` Android (TASK-006).
 * Keadaan relevan: Normal, Ditekan, Fokus (bila bisa dibuka), Nonaktif, Memuat (kerangka).
 * Kartu kaca hanya untuk layar ringkasan; layar kasir memakai kartu padat (`sistem-desain.md` bagian 2).
 */
export interface PropsKartu {
  children?: ReactNode;
  /** Bila diisi, seluruh kartu menjadi tautan. */
  href?: string;
  /** Nama tautan untuk pembaca layar bila isi kartu kurang jelas. */
  label?: string;
  kaca?: boolean;
  nonaktif?: boolean;
  memuat?: boolean;
  pratinjau?: KeadaanPratinjau;
  className?: string;
}

export function Kartu({
  children,
  href,
  label,
  kaca = false,
  nonaktif = false,
  memuat = false,
  pratinjau,
  className,
}: PropsKartu): ReactNode {
  const keadaan: KeadaanKomponen = memuat ? "memuat" : nonaktif ? "nonaktif" : (pratinjau ?? "normal");
  const kelasKartu = kelas(
    gaya.kartu,
    kaca ? gaya.kaca : gaya.padat,
    nonaktif && gaya.nonaktif,
    pratinjau === "ditekan" && gaya.pratinjauDitekan,
    pratinjau === "fokus" && gaya.pratinjauFokus,
    className,
  );
  const isi = memuat ? <KerangkaMemuat baris={3} /> : children;
  if (href !== undefined && !nonaktif && !memuat) {
    return (
      <Link href={href} aria-label={label} className={kelasKartu} data-keadaan={keadaan}>
        {isi}
      </Link>
    );
  }
  return (
    <div className={kelasKartu} data-keadaan={keadaan} aria-disabled={nonaktif || undefined} aria-busy={memuat || undefined}>
      {isi}
    </div>
  );
}

/** Chip status pesanan dengan warna kelompok PRD 5.2. Nama status dibaca pembaca layar sebagai "Status: …". */
export function ChipStatus({ status }: { status: StatusPesanan }): ReactNode {
  const label = labelStatus(status);
  return (
    <span className={kelas(gaya.chip, gaya[kelompokWarnaStatus(status)])} data-status={status} data-keadaan="normal">
      <span className="sr-only">Status: </span>
      {label}
    </span>
  );
}

/**
 * Chip berwarna untuk status selain status pesanan, misalnya status akun atau permintaan persetujuan.
 * Warna memakai lima kelompok status yang sama dengan chip pesanan.
 */
export function ChipWarna({ warna, label }: { warna: KelompokWarnaStatus; label: string }): ReactNode {
  return (
    <span className={kelas(gaya.chip, gaya[warna])} data-keadaan="normal">
      <span className="sr-only">Status: </span>
      {label}
    </span>
  );
}

/** Lencana kecil, misalnya tanda Terlambat (PSN-05) dengan warna bermasalah. */
export function Lencana({ children, warna = "bermasalah" }: { children: ReactNode; warna?: "bermasalah" | "menunggu" }): ReactNode {
  return <span className={kelas(gaya.lencana, gaya[warna])}>{children}</span>;
}
