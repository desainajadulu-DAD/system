"use client";

import { useState, type ReactNode } from "react";
import { skemaPermintaanUbahPersetujuan, type AkunToko, type PersetujuanKomunikasi } from "@/kontrak/toko/kontrak";
import { waktuSingkat } from "@/komponen/format-waktu";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { GalatToko } from "@/modul/toko/galat";
import { ubahPersetujuan } from "@/modul/toko/member";
import { simpanPersetujuanDemo, usePersetujuanDemo } from "../_data/penyimpanan-lokal";
import { useLuring } from "../_komponen/Luring";
import gaya from "../toko.module.css";

type Satu = PersetujuanKomunikasi["promosiWhatsapp"];

const LABEL_SUMBER: Record<NonNullable<Satu["sumber"]>, string> = {
  CHECKOUT: "saat checkout",
  PERMINTAAN_PENAWARAN: "saat minta penawaran",
  AKUN: "dari halaman akun",
  STAF: "dicatat staf atas permintaan Anda",
};

function riwayat(p: Satu): string {
  return p.diubahPada === null || p.sumber === null
    ? "Belum pernah diubah"
    : `Diubah ${waktuSingkat(p.diubahPada)}, ${LABEL_SUMBER[p.sumber]}`;
}

/**
 * Persetujuan promosi per kanal (TASK-131). Pemberitahuan pesanan tidak termasuk promosi dan tidak
 * bisa dimatikan di sini. Tahap DEMO: pilihan disimpan di perangkat ini.
 */
export function PersetujuanPromosi({ akun }: { akun: AkunToko }): ReactNode {
  const { tampilkan } = useSnackbar();
  const luring = useLuring();
  const tersimpan = usePersetujuanDemo(akun.persetujuan);
  const [draf, setDraf] = useState<{ wa: boolean; email: boolean } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const wa = draf?.wa ?? tersimpan.promosiWhatsapp.aktif;
  const email = draf?.email ?? tersimpan.promosiEmail.aktif;
  const berubah = wa !== tersimpan.promosiWhatsapp.aktif || email !== tersimpan.promosiEmail.aktif;
  const tanpaEmail = akun.pelanggan.email === null;

  function simpan(): void {
    const permintaan = skemaPermintaanUbahPersetujuan.parse({
      kunciIdempotensi: crypto.randomUUID(),
      promosiWhatsapp: wa,
      promosiEmail: email,
    });
    try {
      simpanPersetujuanDemo(ubahPersetujuan({ ...akun, persetujuan: tersimpan }, permintaan, new Date()));
      setDraf(null);
      setGalat(null);
      tampilkan({ pesan: "Pilihan komunikasi disimpan." });
    } catch (err) {
      setGalat(err instanceof GalatToko ? err.message : "Pilihan gagal disimpan. Coba lagi.");
    }
  }

  return (
    <section className={gaya.kotak} aria-labelledby="judul-komunikasi">
      <h2 id="judul-komunikasi">Pilihan komunikasi</h2>
      <p className={gaya.keterangan}>
        Pemberitahuan pesanan (status, tagihan, dan pengingat bayar) tetap dikirim karena diperlukan untuk pesanan
        Anda. Info promo hanya dikirim bila Anda mengizinkan, dan bisa dihentikan kapan saja.
      </p>
      <label className={gaya.barisSakelar}>
        <span>
          <strong>Info promo lewat WhatsApp</strong>
          <span className={gaya.opsiKecil}>{riwayat(tersimpan.promosiWhatsapp)}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={wa}
          onChange={(e) => {
            setDraf({ wa: e.target.checked, email });
          }}
        />
      </label>
      <label className={gaya.barisSakelar}>
        <span>
          <strong>Info promo lewat email</strong>
          <span className={gaya.opsiKecil}>
            {tanpaEmail ? "Email belum diisi, jadi kanal ini belum bisa dipakai" : riwayat(tersimpan.promosiEmail)}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={email}
          disabled={tanpaEmail}
          onChange={(e) => {
            setDraf({ wa, email: e.target.checked });
          }}
        />
      </label>
      {galat !== null ? (
        <div className={gaya.gagal} role="alert">
          <span aria-hidden="true">!</span>
          <div>{galat}</div>
        </div>
      ) : null}
      <TombolUtama
        onClick={simpan}
        nonaktif={!berubah || luring}
        alasanNonaktif={luring ? "Sambungkan internet untuk menyimpan." : "Belum ada perubahan."}
      >
        Simpan pilihan
      </TombolUtama>
    </section>
  );
}
