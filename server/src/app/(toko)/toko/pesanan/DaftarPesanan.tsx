"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode, SyntheticEvent } from "react";
import { teksRupiah } from "@/komponen/format-rupiah";
import { Ikon } from "@/komponen/ikon";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { useDaftarPesananDemo } from "../_data/penyimpanan-lokal";
import { teksForm } from "../_komponen/form";
import gaya from "../toko.module.css";

/**
 * Daftar pesanan di perangkat ini dan pencarian dengan nomor (TASK-130). Riwayat lengkap per akun
 * ada di halaman akun member (TASK-131).
 */
export function DaftarPesanan(): ReactNode {
  const router = useRouter();
  const daftar = useDaftarPesananDemo();

  function cari(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const nomor = teksForm(new FormData(e.currentTarget), "nomor").toUpperCase();
    if (nomor !== "") router.push(`/toko/pesanan/${encodeURIComponent(nomor)}`);
  }

  return (
    <>
      <form role="search" className={gaya.cari} onSubmit={cari}>
        <Ikon nama="pesanan" ukuran={20} />
        <label htmlFor="nomor-pesanan" className="sr-only">
          Nomor pesanan
        </label>
        <input id="nomor-pesanan" name="nomor" placeholder="Nomor pesanan, mis. DEMO-TK-0001" autoCapitalize="characters" />
        <button type="submit" aria-label="Lacak pesanan">
          <Ikon nama="kanan" ukuran={20} />
        </button>
      </form>
      <h2 className={gaya.judulBagian}>Di perangkat ini</h2>
      {daftar.length === 0 ? (
        <LayarKosong
          tingkatJudul={3}
          ikon="pesanan"
          judul="Belum ada pesanan"
          penjelasan="Pesanan yang Anda buat dari perangkat ini akan tampil di sini."
          aksi={
            <Link href="/toko/katalog" className={gaya.tautanUtama}>
              Mulai belanja
            </Link>
          }
        />
      ) : (
        <ul className={gaya.daftarKeranjang}>
          {daftar.map((p) => (
            <li key={p.nomor} className={gaya.kotak}>
              <Link href={`/toko/pesanan/${encodeURIComponent(p.nomor)}`} className={gaya.nomorPesanan}>
                {p.nomor}
              </Link>
              <p className={gaya.opsiKecil}>
                {p.baris.length} item · {teksRupiah(p.totalRp)}
              </p>
              <span className={gaya.chipBayar} data-status={p.pembayaran.statusBayar}>
                {LABEL_STATUS_BAYAR[p.pembayaran.statusBayar]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
