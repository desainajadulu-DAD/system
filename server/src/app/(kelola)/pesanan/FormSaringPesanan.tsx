"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua } from "@/komponen/Tombol";
import { DAFTAR_STATUS_PESANAN, labelStatus } from "@/komponen/status-pesanan";
import { LABEL_JALUR_PESANAN, LABEL_TENGGAT } from "./_data/label-pesanan";
import { adaSaringan, bacaSaringan, tulisQuery, type SaringanPesanan } from "./_data/saringan-pesanan";
import gaya from "./pesanan.module.css";

const OPSI_STATUS = [
  { nilai: "", label: "Belum selesai" },
  ...DAFTAR_STATUS_PESANAN.map((s) => ({ nilai: s, label: labelStatus(s) })),
];
const OPSI_JALUR = [
  { nilai: "", label: "Semua jalur" },
  ...(["CETAK", "PROYEK", "GABUNGAN"] as const).map((j) => ({ nilai: j, label: LABEL_JALUR_PESANAN[j] })),
];
const OPSI_TENGGAT = [
  { nilai: "", label: "Semua tenggat" },
  ...(["HARI_INI", "TUJUH_HARI"] as const).map((t) => ({ nilai: t, label: LABEL_TENGGAT[t] })),
];

function teks(nilai: FormDataEntryValue | null): string | undefined {
  return typeof nilai === "string" ? nilai : undefined;
}

/**
 * Formulir saring pesanan (PSN-09). Setiap perubahan menjadi alamat baru (riwayat browser bertambah),
 * jadi tombol kembali membatalkan saringan terakhir dan muat ulang memulihkannya.
 * Tanpa JavaScript, formulir tetap bekerja sebagai formulir GET biasa.
 */
export function FormSaringPesanan({
  saringan,
  pilihanPenanggungJawab,
}: {
  saringan: SaringanPesanan;
  pilihanPenanggungJawab: readonly { id: string; nama: string }[];
}): ReactNode {
  const router = useRouter();
  const [sedangPindah, mulai] = useTransition();
  const opsiPj = [
    { nilai: "", label: "Semua penanggung jawab" },
    { nilai: "SAYA", label: "Saya" },
    ...pilihanPenanggungJawab.map((p) => ({ nilai: p.id, label: p.nama })),
  ];

  function terapkan(form: HTMLFormElement): void {
    const data = new FormData(form);
    const baru = bacaSaringan({
      status: teks(data.get("status")),
      jalur: teks(data.get("jalur")),
      pj: teks(data.get("pj")),
      tenggat: teks(data.get("tenggat")),
      terlambat: teks(data.get("terlambat")),
      cari: teks(data.get("cari")),
    });
    mulai(() => {
      router.push(`/pesanan${tulisQuery(baru)}`, { scroll: false });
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
      aria-label="Saring pesanan"
      action="/pesanan"
      method="get"
      onSubmit={kirim}
      className={gaya.formSaring}
      aria-busy={sedangPindah || undefined}
    >
      <KolomTeks
        label="Cari"
        name="cari"
        type="search"
        petunjuk="Nomor, judul, atau pelanggan"
        defaultValue={saringan.cari}
        maxLength={100}
      />
      <KolomPilihan label="Status" name="status" opsi={OPSI_STATUS} defaultValue={saringan.status ?? ""} onChange={ubah} />
      <KolomPilihan label="Jalur" name="jalur" opsi={OPSI_JALUR} defaultValue={saringan.jalur ?? ""} onChange={ubah} />
      <KolomPilihan label="Penanggung jawab" name="pj" opsi={opsiPj} defaultValue={saringan.penanggungJawab ?? ""} onChange={ubah} />
      <KolomPilihan label="Tenggat" name="tenggat" opsi={OPSI_TENGGAT} defaultValue={saringan.tenggat ?? ""} onChange={ubah} />
      <label className={gaya.centang}>
        <input type="checkbox" name="terlambat" value="ya" defaultChecked={saringan.terlambat} onChange={ubah} />
        Hanya terlambat
      </label>
      <div className={gaya.aksiSaring}>
        <TombolKedua type="submit" ikon="cari" memuat={sedangPindah}>
          Terapkan
        </TombolKedua>
        {adaSaringan(saringan) ? <Link href="/pesanan">Hapus saringan</Link> : null}
      </div>
    </form>
  );
}
