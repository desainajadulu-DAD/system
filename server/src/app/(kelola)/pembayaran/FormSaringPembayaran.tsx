"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua } from "@/komponen/Tombol";
import { DAFTAR_METODE_BAYAR, DAFTAR_STATUS_PEMBAYARAN } from "@/kontrak/pembayaran/kontrak";
import { LABEL_METODE_BAYAR, LABEL_STATUS_BAYAR } from "./_data/label-pembayaran";
import { adaSaringan, bacaSaringan, tulisQuery, type SaringanPembayaran } from "./_data/saringan-pembayaran";
import gaya from "./pembayaran.module.css";

const OPSI_STATUS = DAFTAR_STATUS_PEMBAYARAN.map((s) => ({ nilai: s, label: LABEL_STATUS_BAYAR[s] }));
const OPSI_METODE = [{ nilai: "", label: "Semua metode" }, ...DAFTAR_METODE_BAYAR.map((m) => ({ nilai: m, label: LABEL_METODE_BAYAR[m] }))];

function teks(nilai: FormDataEntryValue | null): string | undefined {
  return typeof nilai === "string" ? nilai : undefined;
}

/**
 * Formulir saring pembayaran. Setiap perubahan menjadi alamat baru, jadi tombol kembali membatalkan saringan
 * terakhir dan muat ulang memulihkannya (WEB-02, WEB-03). Tanpa JavaScript tetap bekerja sebagai formulir GET.
 */
export function FormSaringPembayaran({ saringan }: { saringan: SaringanPembayaran }): ReactNode {
  const router = useRouter();
  const [sedangPindah, mulai] = useTransition();

  function terapkan(form: HTMLFormElement): void {
    const data = new FormData(form);
    const baru = bacaSaringan({ status: teks(data.get("status")), metode: teks(data.get("metode")), cari: teks(data.get("cari")) });
    mulai(() => {
      router.push(`/pembayaran${tulisQuery(baru)}`, { scroll: false });
    });
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    terapkan(e.currentTarget);
  }

  const ubah = (e: { currentTarget: { form: HTMLFormElement | null } }): void => {
    if (e.currentTarget.form !== null) terapkan(e.currentTarget.form);
  };

  return (
    <form
      role="search"
      aria-label="Saring pembayaran"
      action="/pembayaran"
      method="get"
      onSubmit={kirim}
      className={gaya.formSaring}
      aria-busy={sedangPindah || undefined}
    >
      <KolomTeks label="Cari" name="cari" type="search" petunjuk="Nomor pesanan atau pelanggan" defaultValue={saringan.cari} maxLength={100} />
      <KolomPilihan label="Status" name="status" opsi={OPSI_STATUS} defaultValue={saringan.status} onChange={ubah} />
      <KolomPilihan label="Metode" name="metode" opsi={OPSI_METODE} defaultValue={saringan.metode ?? ""} onChange={ubah} />
      <div className={gaya.barisTombol}>
        <TombolKedua type="submit" ikon="cari" memuat={sedangPindah}>
          Terapkan
        </TombolKedua>
        {adaSaringan(saringan) ? <Link href="/pembayaran">Hapus saringan</Link> : null}
      </div>
    </form>
  );
}
