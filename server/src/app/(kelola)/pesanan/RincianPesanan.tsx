import { connection } from "next/server";
import type { ReactNode } from "react";
import { ChipStatus, Lencana } from "@/komponen/Kartu";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { RingkasPesanan } from "@/kontrak/pesanan/kontrak";
import { hariTerlambat, LABEL_JALUR_PESANAN, tanggalIndonesia } from "./_data/label-pesanan";
import gaya from "./pesanan.module.css";

/** Tenggat dengan tanda terlambat dari server (PSN-05) dan jumlah harinya. */
export function Tenggat({ tenggat, terlambat, hariIni }: { tenggat: string | null; terlambat: boolean; hariIni: string }): ReactNode {
  if (tenggat === null) return <span className={gaya.samar}>Belum dijadwalkan</span>;
  const hari = hariTerlambat(tenggat, hariIni);
  return (
    <span className={gaya.tenggat}>
      <time dateTime={tenggat}>{tanggalIndonesia(tenggat)}</time>
      {terlambat ? <Lencana>{hari > 0 ? `Terlambat ${String(hari)} hari` : "Terlambat"}</Lencana> : null}
    </span>
  );
}

/** Rincian ringkas satu pesanan, dipakai di lembar samping daftar. */
export function RincianPesanan({ pesanan, hariIni }: { pesanan: RingkasPesanan; hariIni: string }): ReactNode {
  return (
    <dl className={gaya.rincian}>
      <dt>Judul</dt>
      <dd>{pesanan.judul}</dd>
      <dt>Pelanggan</dt>
      <dd>{pesanan.pelanggan.nama}</dd>
      <dt>Jalur</dt>
      <dd>{LABEL_JALUR_PESANAN[pesanan.jalur]}</dd>
      <dt>Status</dt>
      <dd>
        <ChipStatus status={pesanan.status} />
      </dd>
      <dt>Tenggat</dt>
      <dd>
        <Tenggat tenggat={pesanan.tenggat} terlambat={pesanan.terlambat} hariIni={hariIni} />
      </dd>
      <dt>Penanggung jawab</dt>
      <dd>{pesanan.penanggungJawab?.nama ?? "Belum ditentukan"}</dd>
      {pesanan.pembayaran === null ? null : (
        <>
          <dt>Sisa tagihan</dt>
          <dd className={gaya.angka}>{teksRupiah(pesanan.pembayaran.sisaRp)}</dd>
        </>
      )}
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
