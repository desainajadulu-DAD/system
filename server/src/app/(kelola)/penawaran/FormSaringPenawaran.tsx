"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua } from "@/komponen/Tombol";
import { DAFTAR_STATUS_PENAWARAN, LABEL_JALUR, LABEL_STATUS_PENAWARAN } from "./_data/label-penawaran";
import { adaSaringan, bacaSaringan, tulisQuery, type SaringanPenawaran } from "./_data/saringan-penawaran";
import gaya from "./penawaran.module.css";

const OPSI_STATUS = [{ nilai: "", label: "Semua status" }, ...DAFTAR_STATUS_PENAWARAN.map((s) => ({ nilai: s, label: LABEL_STATUS_PENAWARAN[s] }))];
const OPSI_JALUR = [{ nilai: "", label: "Semua jalur" }, ...(["CETAK", "PROYEK"] as const).map((j) => ({ nilai: j, label: LABEL_JALUR[j] }))];

const teks = (nilai: FormDataEntryValue | null): string | undefined => (typeof nilai === "string" ? nilai : undefined);

/**
 * Formulir saring penawaran. Setiap perubahan menjadi alamat baru, jadi tombol kembali membatalkan saringan
 * terakhir dan muat ulang memulihkannya. Tanpa JavaScript tetap bekerja sebagai formulir GET biasa.
 */
export function FormSaringPenawaran({ saringan }: { saringan: SaringanPenawaran }): ReactNode {
  const router = useRouter();
  const [sedangPindah, mulai] = useTransition();

  function terapkan(form: HTMLFormElement): void {
    const data = new FormData(form);
    const baru = bacaSaringan({ status: teks(data.get("status")), jalur: teks(data.get("jalur")), cari: teks(data.get("cari")) });
    mulai(() => {
      router.push(`/penawaran${tulisQuery(baru)}`, { scroll: false });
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
      aria-label="Saring penawaran"
      action="/penawaran"
      method="get"
      onSubmit={kirim}
      className={gaya.formSaring}
      aria-busy={sedangPindah || undefined}
    >
      <KolomTeks label="Cari" name="cari" type="search" petunjuk="Nomor, inquiry, atau pelanggan" defaultValue={saringan.cari} maxLength={100} />
      <KolomPilihan label="Status" name="status" opsi={OPSI_STATUS} defaultValue={saringan.status ?? ""} onChange={ubah} />
      <KolomPilihan label="Jalur" name="jalur" opsi={OPSI_JALUR} defaultValue={saringan.jalur ?? ""} onChange={ubah} />
      <div className={gaya.aksiSaring}>
        <TombolKedua type="submit" ikon="cari" memuat={sedangPindah}>
          Terapkan
        </TombolKedua>
        {adaSaringan(saringan) ? <Link href="/penawaran">Hapus saringan</Link> : null}
      </div>
    </form>
  );
}
