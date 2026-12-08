"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua } from "@/komponen/Tombol";
import { DAFTAR_STATUS_PESANAN, labelStatus } from "@/komponen/status-pesanan";
import { LABEL_JALUR } from "./_data/pesanan-contoh";
import { bacaSaringan, tulisQuery, ubahSaringan, type SaringanPesanan } from "./_data/saringan-pesanan";
import gaya from "./pesanan.module.css";

const OPSI_STATUS = [
  { nilai: "", label: "Semua status" },
  ...DAFTAR_STATUS_PESANAN.map((s) => ({ nilai: s, label: labelStatus(s) })),
];
const OPSI_JALUR = [
  { nilai: "", label: "Semua jalur" },
  { nilai: "CETAK", label: `Jalur ${LABEL_JALUR.CETAK}` },
  { nilai: "PROYEK", label: `Jalur ${LABEL_JALUR.PROYEK}` },
];

function teks(nilai: FormDataEntryValue | null): string | undefined {
  return typeof nilai === "string" ? nilai : undefined;
}

/**
 * Formulir saring pesanan. Setiap perubahan menjadi alamat baru (riwayat browser bertambah),
 * jadi tombol kembali membatalkan saringan terakhir dan muat ulang memulihkannya.
 * Tanpa JavaScript, formulir tetap bekerja sebagai formulir GET biasa.
 */
export function FormSaringPesanan({ saringan }: { saringan: SaringanPesanan }): ReactNode {
  const router = useRouter();
  const [sedangPindah, mulai] = useTransition();

  function terapkan(form: HTMLFormElement): void {
    const data = new FormData(form);
    const baru = ubahSaringan(saringan, {
      ...bacaSaringan({
        status: teks(data.get("status")),
        jalur: teks(data.get("jalur")),
        cari: teks(data.get("cari")),
      }),
      urut: saringan.urut,
      arah: saringan.arah,
    });
    mulai(() => {
      router.push(`/pesanan${tulisQuery(baru)}`, { scroll: false });
    });
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    terapkan(e.currentTarget);
  }

  return (
    <form
      role="search"
      aria-label="Saring pesanan"
      action="/pesanan"
      method="get"
      onSubmit={kirim}
      className={gaya.formSaring}
      aria-busy={sedangPindah || undefined}
    >
      <KolomPilihan
        label="Status"
        name="status"
        opsi={OPSI_STATUS}
        defaultValue={saringan.status ?? ""}
        onChange={(e) => {
          if (e.currentTarget.form !== null) terapkan(e.currentTarget.form);
        }}
      />
      <KolomPilihan
        label="Jalur"
        name="jalur"
        opsi={OPSI_JALUR}
        defaultValue={saringan.jalur ?? ""}
        onChange={(e) => {
          if (e.currentTarget.form !== null) terapkan(e.currentTarget.form);
        }}
      />
      <KolomTeks
        label="Cari"
        name="cari"
        type="search"
        petunjuk="Nomor atau nama pelanggan"
        defaultValue={saringan.cari}
        maxLength={100}
      />
      <TombolKedua type="submit" ikon="cari" memuat={sedangPindah}>
        Terapkan
      </TombolKedua>
    </form>
  );
}
