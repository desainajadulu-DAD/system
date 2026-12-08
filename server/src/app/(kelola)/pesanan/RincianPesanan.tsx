import { connection } from "next/server";
import type { ReactNode } from "react";
import { ChipStatus, Lencana } from "@/komponen/Kartu";
import { LABEL_JALUR, terlambat, type PesananContoh } from "./_data/pesanan-contoh";
import gaya from "./pesanan.module.css";

const formatTanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** `2026-12-08` menjadi `8 Des 2026`. */
export function tanggalIndonesia(tanggal: string): string {
  return formatTanggal.format(new Date(`${tanggal}T00:00:00Z`));
}

/** Tenggat dengan tanda Terlambat (PSN-05). */
export function Tenggat({ pesanan, hariIni }: { pesanan: PesananContoh; hariIni: string }): ReactNode {
  return (
    <span className={gaya.tenggat}>
      <time dateTime={pesanan.tenggat}>{tanggalIndonesia(pesanan.tenggat)}</time>
      {terlambat(pesanan, hariIni) ? <Lencana>Terlambat</Lencana> : null}
    </span>
  );
}

/** Rincian ringkas pesanan contoh, dipakai di side sheet dan layar detail. */
export function RincianPesanan({ pesanan, hariIni }: { pesanan: PesananContoh; hariIni: string }): ReactNode {
  return (
    <dl className={gaya.rincian}>
      <dt>Pelanggan</dt>
      <dd>{pesanan.pelanggan}</dd>
      <dt>Produk</dt>
      <dd>{pesanan.produk}</dd>
      <dt>Jalur</dt>
      <dd>{LABEL_JALUR[pesanan.jalur]}</dd>
      <dt>Status</dt>
      <dd>
        <ChipStatus status={pesanan.status} />
      </dd>
      <dt>Tenggat</dt>
      <dd>
        <Tenggat pesanan={pesanan} hariIni={hariIni} />
      </dd>
    </dl>
  );
}

/**
 * Tanggal hari ini `YYYY-MM-DD` menurut zona waktu toko (WIB).
 * `connection()` menandai layar sebagai dinamis agar tanggal dihitung saat diminta, bukan saat dibangun.
 */
export async function hariIniWib(): Promise<string> {
  await connection();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}
