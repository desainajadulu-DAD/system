"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KotakCentang } from "@/komponen/KotakCentang";
import type { ItemChecklist } from "@/kontrak/master-produk/kontrak";
import { aksiTandaiChecklist } from "../aksi-katalog";
import gaya from "../../_umum/layar.module.css";

type KeadaanSimpan = { kunci: string; jenis: "memuat" | "berhasil" } | { kunci: string; jenis: "galat"; pesan: string } | null;

function keteranganButir(c: ItemChecklist, bolehMencentang: boolean): string | undefined {
  if (c.sumber === "OTOMATIS") return c.catatan === null ? "Otomatis dari data produk." : `Otomatis: ${c.catatan}`;
  if (!bolehMencentang) return c.catatan === null ? "Dicentang Owner." : `Dicentang Owner: ${c.catatan}`;
  return c.catatan ?? undefined;
}

/**
 * Checklist aktivasi produk (MST-03; `02-master-satuan.md` bagian 9). Butir manual dicentang Owner dan langsung
 * tersimpan; butir otomatis dihitung dari data produk sehingga tidak bisa dicentang (keputusan N36).
 */
export function ChecklistAktivasi({
  produkId,
  checklist,
  bolehMencentang,
}: {
  produkId: string;
  checklist: ItemChecklist[];
  bolehMencentang: boolean;
}): ReactNode {
  const [keadaan, setKeadaan] = useState<KeadaanSimpan>(null);
  const [, mulai] = useTransition();
  const terpenuhi = checklist.filter((c) => c.terpenuhi).length;

  function tandai(c: ItemChecklist, centang: boolean): void {
    setKeadaan({ kunci: c.kunci, jenis: "memuat" });
    mulai(async () => {
      const hasil = await aksiTandaiChecklist(produkId, c.kunci, { terpenuhi: centang, catatan: c.catatan });
      setKeadaan(hasil.ok ? { kunci: c.kunci, jenis: "berhasil" } : { kunci: c.kunci, jenis: "galat", pesan: hasil.galat.pesan });
    });
  }

  return (
    <div className={gaya.formulir}>
      <p className={gaya.samar} data-testid="ringkasan-checklist">
        {terpenuhi} dari {checklist.length} butir terpenuhi.
        {terpenuhi < checklist.length ? " Produk hanya bisa diaktifkan bila semua butir terpenuhi." : ""}
      </p>
      <ul className={gaya.daftarBaris} aria-label="Checklist aktivasi">
        {checklist.map((c) => {
          const k = keadaan?.kunci === c.kunci ? keadaan : null;
          const keterangan = keteranganButir(c, bolehMencentang);
          return (
            <li key={c.kunci} data-testid={`checklist-${c.kunci}`}>
              <KotakCentang
                label={c.label}
                name={c.kunci}
                checked={c.terpenuhi}
                onChange={(e) => {
                  tandai(c, e.target.checked);
                }}
                nonaktif={c.sumber === "OTOMATIS" || !bolehMencentang}
                alasanNonaktif={keterangan}
                keterangan={keterangan}
                memuat={k?.jenis === "memuat"}
                berhasil={k?.jenis === "berhasil"}
                pesanGalat={k?.jenis === "galat" ? k.pesan : undefined}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
