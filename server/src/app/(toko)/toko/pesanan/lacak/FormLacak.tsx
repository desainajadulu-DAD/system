"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { TombolUtama } from "@/komponen/Tombol";
import { skemaPermintaanLacak } from "@/kontrak/status-pesanan/kontrak";
import { useLuring } from "../../_komponen/Luring";
import { teksForm } from "../../_komponen/form";
import gaya from "../../toko.module.css";
import { aksiLacakPesanan } from "./aksi-lacak";

type Galat = Partial<Record<"nomor" | "akhiranWhatsapp" | "umum", string>>;

/** Cari tautan status dengan nomor pesanan dan 4 angka terakhir WhatsApp pemesan (TASK-058). */
export function FormLacak(): ReactNode {
  const router = useRouter();
  const luring = useLuring();
  const [galat, setGalat] = useState<Galat>({});
  const [memproses, mulai] = useTransition();

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const periksa = skemaPermintaanLacak.safeParse({
      nomor: teksForm(data, "nomor"),
      akhiranWhatsapp: teksForm(data, "akhiran"),
    });
    if (!periksa.success) {
      const baru: Galat = {};
      for (const isu of periksa.error.issues) {
        const kolom = isu.path[0];
        if (kolom === "nomor" || kolom === "akhiranWhatsapp") baru[kolom] ??= isu.message;
      }
      setGalat(baru);
      return;
    }
    setGalat({});
    mulai(async () => {
      const hasil = await aksiLacakPesanan(periksa.data);
      if (hasil.ok) router.push(`/toko/status/${encodeURIComponent(hasil.data.kode)}`);
      else setGalat({ umum: hasil.galat.pesan });
    });
  }

  return (
    <form className={gaya.form} onSubmit={kirim} noValidate>
      <KolomTeks
        label="Nomor pesanan"
        name="nomor"
        autoCapitalize="characters"
        keterangan="Tertulis di nota, invoice, atau pesan WhatsApp dari DAD."
        pesanGalat={galat.nomor}
      />
      <KolomTeks
        label="4 angka terakhir WhatsApp pemesan"
        name="akhiran"
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
        keterangan="Untuk memastikan hanya pemesan yang bisa melihat pesanannya."
        pesanGalat={galat.akhiranWhatsapp}
      />
      {galat.umum !== undefined ? (
        <div className={gaya.gagal} role="alert">
          <span aria-hidden="true">!</span>
          <div>{galat.umum}</div>
        </div>
      ) : null}
      <TombolUtama type="submit" ikon="cari" memuat={memproses} nonaktif={luring} alasanNonaktif="Sambungkan internet untuk melacak.">
        Lacak pesanan
      </TombolUtama>
    </form>
  );
}
