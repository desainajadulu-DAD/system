import type { ReactNode } from "react";
import { waktuSingkat } from "@/komponen/format-waktu";
import { bacaBantuanToko, bacaProfilToko } from "../_data/repositori-toko";
import { BelumDiatur } from "../_komponen/Umum";
import gaya from "../toko.module.css";

export const metadata = { title: "Bantuan" };

/**
 * Bantuan dan kebijakan (TASK-131). Teks diambil dari pengaturan admin (keputusan T6); topik yang
 * belum diisi tampil "Teks kebijakan belum diatur admin", tidak diisi teks karangan.
 */
export default async function HalamanBantuan(): Promise<ReactNode> {
  const [profil, topik] = await Promise.all([bacaProfilToko(), bacaBantuanToko()]);
  return (
    <>
      <h1 className={gaya.judulHalaman}>Bantuan dan kebijakan</h1>
      <p className={gaya.subjudul}>Jawaban singkat seputar order dan pembayaran di Desain Aja Dulu.</p>
      {topik.map((t) => (
        <details key={t.kode} id={t.kode.toLowerCase().replaceAll("_", "-")} className={gaya.kotak}>
          <summary className={gaya.namaProduk}>{t.judul}</summary>
          {t.isi === null ? (
            <p>
              <BelumDiatur teks="Teks kebijakan belum diatur admin" />
            </p>
          ) : (
            <>
              {t.isi.split("\n\n").map((paragraf) => (
                <p key={paragraf}>{paragraf}</p>
              ))}
              {t.diperbaruiPada !== null ? (
                <p className={gaya.opsiKecil}>Diperbarui {waktuSingkat(t.diperbaruiPada)}</p>
              ) : null}
            </>
          )}
        </details>
      ))}
      {profil.kontak.whatsapp === null ? (
        <p className={gaya.keterangan}>
          Kontak WhatsApp resmi: <BelumDiatur />
        </p>
      ) : null}
    </>
  );
}
