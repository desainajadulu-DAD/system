"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua } from "@/komponen/Tombol";
import type { JenisPelanggan } from "@/kontrak/pelanggan/kontrak";
import { LABEL_JENIS_PELANGGAN, opsiDari } from "./_data/label-pelanggan";
import gaya from "./pelanggan.module.css";

const OPSI_JENIS = [{ nilai: "", label: "Semua jenis" }, ...opsiDari(LABEL_JENIS_PELANGGAN)];

/** Alamat daftar untuk kata cari dan jenis; kosong tidak ditulis agar alamat tetap pendek. */
export function alamatDaftar(cari: string, jenis: string): string {
  const q = new URLSearchParams();
  if (cari.trim() !== "") q.set("cari", cari.trim());
  if (jenis !== "") q.set("jenis", jenis);
  const teks = q.toString();
  return teks === "" ? "/pelanggan" : `/pelanggan?${teks}`;
}

/**
 * Cari pelanggan menurut nama, nama usaha, atau nomor WhatsApp. Setiap pencarian menjadi alamat baru,
 * jadi tombol kembali dan muat ulang memulihkannya. Tanpa JavaScript tetap bekerja sebagai formulir GET.
 */
export function FormCariPelanggan({ cari, jenis }: { cari: string; jenis: JenisPelanggan | null }): ReactNode {
  const router = useRouter();
  const [sedangPindah, mulai] = useTransition();

  function terapkan(form: HTMLFormElement): void {
    const data = new FormData(form);
    const kata = data.get("cari");
    const pilihan = data.get("jenis");
    const tujuan = alamatDaftar(typeof kata === "string" ? kata : "", typeof pilihan === "string" ? pilihan : "");
    mulai(() => {
      router.push(tujuan, { scroll: false });
    });
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    terapkan(e.currentTarget);
  }

  return (
    <form
      role="search"
      aria-label="Cari pelanggan"
      action="/pelanggan"
      method="get"
      onSubmit={kirim}
      className={gaya.formCari}
      aria-busy={sedangPindah || undefined}
    >
      <KolomTeks
        label="Cari"
        name="cari"
        type="search"
        petunjuk="Nama, nama usaha, atau nomor WhatsApp"
        defaultValue={cari}
        maxLength={100}
        autoComplete="off"
      />
      <KolomPilihan
        label="Jenis pelanggan"
        name="jenis"
        opsi={OPSI_JENIS}
        defaultValue={jenis ?? ""}
        onChange={(e) => {
          if (e.currentTarget.form !== null) terapkan(e.currentTarget.form);
        }}
      />
      <TombolKedua type="submit" ikon="cari" memuat={sedangPindah}>
        Cari
      </TombolKedua>
    </form>
  );
}
