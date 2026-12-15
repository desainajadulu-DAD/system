"use client";

import { useId, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import { nominalCepat, periksaCatat, rekeningUntuk, type GalatFormulir, type KolomCatat, type Metode } from "./_data/aturan-formulir";
import { LABEL_METODE_BAYAR } from "./_data/label-pembayaran";
import { aksiCatatPembayaran, aksiUnggahBukti } from "./aksi-pembayaran";
import { PilihFoto } from "./PilihFoto";
import gp from "../pesanan/pesanan.module.css";
import gaya from "./pembayaran.module.css";

const kosongkan = (teks: string): string | null => (teks.trim() === "" ? null : teks.trim());

/**
 * Catat pembayaran pesanan (BYR-03, BYR-04). Hasilnya selalu "Menunggu verifikasi": foto bukti hanya pendukung,
 * dana dianggap diterima setelah orang lain mencocokkannya dengan mutasi rekening atau tutup kasir.
 * Metode yang belum tersedia (tunai di kasir, rekening belum diatur) tampil nonaktif dengan alasannya.
 */
export function FormCatatPembayaran({ k, hariIni }: { k: KeuanganPesanan; hariIni: string }): ReactNode {
  const { tampilkan } = useSnackbar();
  const idCatatan = useId();
  const pertama = k.metode.find((m) => m.tersedia)?.kode ?? null;
  const [metode, setMetode] = useState<Metode | null>(pertama);
  const [nominal, setNominal] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState(hariIni);
  const [rekening, setRekening] = useState<string | null>(null);
  const [pengirim, setPengirim] = useState("");
  const [catatan, setCatatan] = useState("");
  const [foto, setFoto] = useState<File[]>([]);
  const [galat, setGalat] = useState<GalatFormulir<KolomCatat> | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  const daftarRekening = rekeningUntuk(k, metode);
  const pesanKolom = (kolom: KolomCatat): string | undefined => (galat?.kolom === kolom ? galat.pesan : undefined);

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const rekeningDipakai = metode === "TUNAI" ? null : rekening;
    const cek = periksaCatat(
      { metode, nominalRp: nominal, tanggalBayar: tanggal, rekeningTujuanId: rekeningDipakai, foto: foto.map((f) => ({ tipe: f.type, ukuranByte: f.size })) },
      k,
      hariIni,
    );
    setGalat(cek);
    if (cek !== null || metode === null || nominal === null) return;
    mulai(async () => {
      const hasil = await aksiCatatPembayaran(k.pesanan.id, {
        kunciIdempotensi: kunci,
        metode,
        nominalRp: nominal,
        tanggalBayar: tanggal,
        rekeningTujuanId: rekeningDipakai,
        namaPengirim: kosongkan(pengirim),
        catatan: kosongkan(catatan),
        jumlahBuktiDirencanakan: foto.length,
      });
      // Server sudah menjawab, jadi kiriman berikutnya adalah permintaan baru dengan kunci baru.
      setKunci(crypto.randomUUID());
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      const unggah = foto.length === 0 ? null : await aksiUnggahBukti("PEMBAYARAN", hasil.data.id, foto.map((f) => ({ tipe: f.type, ukuranByte: f.size })));
      setGalatServer(null);
      setNominal(null);
      setPengirim("");
      setCatatan("");
      setFoto([]);
      tampilkan({
        pesan:
          unggah === null || unggah.ok
            ? `${k.pesanan.nomor}: pembayaran tercatat, menunggu verifikasi.`
            : `${k.pesanan.nomor}: pembayaran tercatat, tetapi foto gagal dikirim. ${unggah.galat.pesan}`,
      });
    });
  }

  if (!k.bolehCatat) {
    return <p className={gaya.belumDiatur}>{k.alasanTidakBolehCatat}</p>;
  }

  return (
    <form className={gaya.formulir} onSubmit={kirim} noValidate aria-busy={memproses || undefined}>
      {galatServer === null ? null : (
        <p role="alert" className={gp.pesanGalat}>
          {galatServer}
        </p>
      )}
      <fieldset className={gaya.kelompok} aria-describedby={pesanKolom("metode") === undefined ? undefined : "galat-metode"}>
        <legend>Metode bayar</legend>
        {k.metode.map((m) => (
          <label key={m.kode} className={gaya.pilihan}>
            <input
              type="radio"
              name="metode"
              value={m.kode}
              checked={metode === m.kode}
              disabled={!m.tersedia}
              onChange={() => {
                setMetode(m.kode);
                setRekening(null);
              }}
            />
            <span>
              {LABEL_METODE_BAYAR[m.kode]}
              {m.alasanTidakTersedia === null ? null : <small>{m.alasanTidakTersedia}</small>}
            </span>
          </label>
        ))}
        {pesanKolom("metode") === undefined ? null : (
          <span id="galat-metode" className={gp.pesanGalat}>
            {pesanKolom("metode")}
          </span>
        )}
      </fieldset>
      <KolomRupiah label="Nominal diterima" nilai={nominal} onNilaiBerubah={setNominal} pesanGalat={pesanKolom("nominal")} />
      {nominalCepat(k).length === 0 ? null : (
        <div className={gaya.pintasan}>
          {nominalCepat(k).map((c) => (
            <button key={c.label} type="button" className={gaya.chipPintas} onClick={() => { setNominal(c.nominalRp); }}>
              {c.label} {teksRupiah(c.nominalRp)}
            </button>
          ))}
        </div>
      )}
      <KolomTeks
        label="Tanggal bayar"
        type="date"
        max={hariIni}
        value={tanggal}
        onChange={(e) => { setTanggal(e.currentTarget.value); }}
        pesanGalat={pesanKolom("tanggal")}
        required
      />
      {metode === "TUNAI" ? null : (
        <fieldset className={gaya.kelompok}>
          <legend>Rekening atau QRIS tujuan</legend>
          {daftarRekening.length === 0 ? (
            <p className={gaya.belumDiatur}>Belum diatur: rekening resmi belum diisi Owner di Pengaturan.</p>
          ) : (
            daftarRekening.map((r) => (
              <label key={r.id} className={gaya.pilihan}>
                <input type="radio" name="rekening" value={r.id} checked={rekening === r.id} onChange={() => { setRekening(r.id); }} />
                <span>
                  {r.label}
                  {k.demo ? <small>DEMO, bukan rekening sungguhan</small> : null}
                </span>
              </label>
            ))
          )}
          <span className={pesanKolom("rekening") === undefined ? gp.samar : gp.pesanGalat}>
            {pesanKolom("rekening") ?? "Pilih sesuai yang tertulis di bukti dari pelanggan."}
          </span>
        </fieldset>
      )}
      {metode === "TUNAI" ? null : (
        <KolomTeks
          label="Nama pengirim"
          value={pengirim}
          maxLength={100}
          onChange={(e) => { setPengirim(e.currentTarget.value); }}
          keterangan="Sesuai nama di bukti transfer, untuk dicocokkan dengan mutasi rekening."
        />
      )}
      <div className={gp.formCatatan}>
        <label htmlFor={idCatatan} className={gp.labelArea}>
          Catatan
        </label>
        <textarea id={idCatatan} className={gaya.areaTeks} rows={2} maxLength={300} value={catatan} onChange={(e) => { setCatatan(e.currentTarget.value); }} />
      </div>
      <PilihFoto
        label="Foto bukti"
        foto={foto}
        onUbah={setFoto}
        pesanGalat={pesanKolom("foto")}
        keterangan={metode === "TUNAI" ? "Tidak wajib untuk tunai." : "Wajib untuk transfer dan QRIS. JPG, PNG, atau WebP."}
      />
      <p className={gp.samar}>
        Pembayaran tercatat sebagai Menunggu verifikasi. Dana dianggap diterima setelah Owner atau Manager mencocokkannya dengan
        mutasi rekening atau tutup kasir.
      </p>
      <TombolUtama type="submit" memuat={memproses}>
        Simpan pembayaran
      </TombolUtama>
    </form>
  );
}
