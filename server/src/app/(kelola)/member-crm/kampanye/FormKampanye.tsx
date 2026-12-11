"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import {
  skemaKanalPromosi,
  skemaKodeSegmen,
  skemaPermintaanBuatKampanye,
  type KanalPromosi,
  type KodeSegmen,
  type Segmen,
} from "@/kontrak/member-crm/kontrak";
import { DEFINISI_SEGMEN, LABEL_KANAL } from "@/modul/member/crm";
import { aksiBuatKampanye, aksiSaranKampanye } from "../aksi-member-crm";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

/**
 * Formulir draf kampanye. Saran AI hanya mengisi kolom untuk ditinjau; staf tetap menyimpannya sendiri
 * sebagai draf, dan Owner yang menyetujui. Tidak ada tombol kirim karena kanal resmi belum ada (T7).
 */
export function FormKampanye({ segmen }: { segmen: readonly Segmen[] }): ReactNode {
  const { tampilkan } = useSnackbar();
  const id = useId();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [judul, setJudul] = useState("");
  const [kanal, setKanal] = useState<KanalPromosi>("WHATSAPP");
  const [kodeSegmen, setKodeSegmen] = useState<KodeSegmen>("SETUJU_PROMOSI");
  const [isi, setIsi] = useState("");
  const [dariSaran, setDariSaran] = useState(false);
  const [peringatan, setPeringatan] = useState<string | null>(null);
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [memproses, mulai] = useTransition();

  const s = segmen.find((x) => x.kode === kodeSegmen);
  const penerima = s === undefined ? 0 : kanal === "WHATSAPP" ? s.bolehWhatsapp : s.bolehEmail;

  function mintaSaran(): void {
    mulai(async () => {
      const jawaban = await aksiSaranKampanye({ segmen: kodeSegmen, kanal });
      if (jawaban.ok) {
        setJudul(jawaban.data.judul);
        setIsi(jawaban.data.isi);
        setDariSaran(true);
        setPeringatan(jawaban.data.peringatan);
        setGalat({});
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  function simpan(): void {
    const cek = skemaPermintaanBuatKampanye.safeParse({
      kunciIdempotensi: kunci,
      judul,
      kanal,
      segmen: kodeSegmen,
      isi,
      sumber: dariSaran ? "SARAN_AI" : "MANUSIA",
    });
    if (!cek.success) {
      const baru: Partial<Record<string, string>> = {};
      for (const isu of cek.error.issues) baru[String(isu.path.at(0) ?? "umum")] ??= isu.message;
      setGalat(baru);
      return;
    }
    mulai(async () => {
      const jawaban = await aksiBuatKampanye(cek.data);
      if (jawaban.ok) {
        tampilkan({ pesan: `Draf "${jawaban.data.judul}" tersimpan. Menunggu persetujuan Owner.` });
        setKunci(crypto.randomUUID());
        setJudul("");
        setIsi("");
        setDariSaran(false);
        setPeringatan(null);
        setGalat({});
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  return (
    <Kartu>
      <div className={gaya.formulir}>
        <KolomPilihan
          label="Segmen"
          value={kodeSegmen}
          opsi={skemaKodeSegmen.options.map((k) => ({ nilai: k, label: DEFINISI_SEGMEN[k].nama }))}
          keterangan={`Dasar: ${DEFINISI_SEGMEN[kodeSegmen].dasar}`}
          onChange={(e) => {
            setKodeSegmen(skemaKodeSegmen.parse(e.target.value));
          }}
        />
        <KolomPilihan
          label="Kanal"
          value={kanal}
          opsi={skemaKanalPromosi.options.map((k) => ({ nilai: k, label: LABEL_KANAL[k] }))}
          keterangan={`Perkiraan penerima: ${String(penerima)} pelanggan yang setuju promosi lewat ${LABEL_KANAL[kanal]}.`}
          onChange={(e) => {
            setKanal(skemaKanalPromosi.parse(e.target.value));
          }}
        />
        <div className={gaya.aksiBaris}>
          <TombolKedua onClick={mintaSaran} memuat={memproses}>
            Minta saran AI
          </TombolKedua>
        </div>
        {peringatan !== null ? (
          <p className={gaya.pesanInfo} role="note" data-testid="peringatan-saran">
            {peringatan}
          </p>
        ) : null}
        <KolomTeks
          label="Judul draf"
          value={judul}
          maxLength={100}
          pesanGalat={galat.judul}
          onChange={(e) => {
            setJudul(e.target.value);
          }}
        />
        <div>
          <label htmlFor={`${id}-isi`} className={gayaCrm.labelKolom}>
            Isi pesan
          </label>
          <textarea
            id={`${id}-isi`}
            className={gayaCrm.areaTeks}
            value={isi}
            maxLength={1000}
            aria-invalid={galat.isi !== undefined || undefined}
            aria-describedby={`${id}-isi-ket`}
            onChange={(e) => {
              setIsi(e.target.value);
            }}
          />
          <p id={`${id}-isi-ket`} className={gaya.samar}>
            Jangan menulis harga, diskon, atau janji yang belum ditetapkan Owner.
          </p>
          {galat.isi !== undefined ? (
            <p className={gaya.pesanGalat} role="alert">
              {galat.isi}
            </p>
          ) : null}
        </div>
        {galat.umum !== undefined ? (
          <p className={gaya.pesanGalat} role="alert">
            {galat.umum}
          </p>
        ) : null}
        <div className={gaya.aksiBaris}>
          <TombolUtama onClick={simpan} memuat={memproses}>
            Simpan sebagai draf
          </TombolUtama>
        </div>
      </div>
    </Kartu>
  );
}
