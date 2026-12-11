"use client";

import { useState, useTransition, type ReactNode } from "react";
import { bacaRupiah } from "@/komponen/format-rupiah";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import { skemaPermintaanBuktiWhatsapp } from "@/kontrak/toko-staf/kontrak";
import type { MetodeBayarToko } from "@/kontrak/toko/kontrak";
import { aksiCatatBuktiWhatsapp } from "../aksi-toko-online";
import gaya from "../../_umum/layar.module.css";

const OPSI_METODE = [
  { nilai: "TRANSFER", label: "Transfer bank" },
  { nilai: "QRIS", label: "QRIS" },
] as const;

type Galat = Partial<Record<"nominal" | "waktu" | "berkas" | "umum", string>>;

/**
 * Staf mencatat bukti yang dikirim pelanggan lewat WhatsApp (TASK-142). Hasilnya pembayaran
 * "Menunggu verifikasi" atas nama pencatat; verifikasi tetap oleh Manager atau Owner lain.
 */
export function FormBuktiWhatsapp({ nomor, metodeAwal }: { nomor: string; metodeAwal: MetodeBayarToko }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [terbuka, setTerbuka] = useState(false);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [metode, setMetode] = useState<MetodeBayarToko>(metodeAwal);
  const [nominal, setNominal] = useState("");
  const [waktu, setWaktu] = useState("");
  const [pengirim, setPengirim] = useState("");
  const [berkas, setBerkas] = useState<File | null>(null);
  const [galat, setGalat] = useState<Galat>({});
  const [memproses, mulai] = useTransition();

  if (!terbuka) {
    return (
      <div className={gaya.aksiBaris}>
        <p className={gaya.samar}>Pelanggan mengirim bukti lewat WhatsApp? Catat di sini agar bisa diverifikasi.</p>
        <TombolKedua ikon="whatsapp" onClick={() => { setTerbuka(true); }}>
          Catat bukti dari WhatsApp
        </TombolKedua>
      </div>
    );
  }

  function simpan(): void {
    const baru: Galat = {};
    const angka = bacaRupiah(nominal);
    if (!angka.diterima || angka.nilai === null || angka.nilai < 1) baru.nominal = "Isi nominal yang ditulis pelanggan.";
    const tanggal = waktu === "" ? null : new Date(waktu);
    if (tanggal === null || Number.isNaN(tanggal.getTime())) baru.waktu = "Isi tanggal dan jam bayar dari pesan pelanggan.";
    if (berkas === null) baru.berkas = "Simpan foto bukti dari chat WhatsApp, lalu pilih di sini.";
    setGalat(baru);
    if (Object.keys(baru).length > 0 || tanggal === null || !angka.diterima || angka.nilai === null) return;
    const periksa = skemaPermintaanBuktiWhatsapp.safeParse({
      kunciIdempotensi: kunci,
      metode,
      nominalDiklaimRp: angka.nilai,
      waktuBayarDiklaim: tanggal.toISOString(),
      namaPengirim: pengirim.trim() === "" ? null : pengirim.trim(),
      // Tahap DEMO: foto belum dikirim ke server; penyimpanan berkas asli lewat TASK-050.
      idBerkas: `DEMO-BERKAS-WA-${kunci.slice(0, 8)}`,
    });
    if (!periksa.success) {
      setGalat({ umum: periksa.error.issues.at(0)?.message ?? "Data bukti tidak valid." });
      return;
    }
    mulai(async () => {
      const jawaban = await aksiCatatBuktiWhatsapp(nomor, periksa.data);
      if (jawaban.ok) {
        setTerbuka(false);
        setNominal("");
        setWaktu("");
        setPengirim("");
        setBerkas(null);
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: "Bukti dari WhatsApp dicatat. Menunggu verifikasi oleh orang lain." });
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  return (
    <div className={gaya.formulir} aria-label="Catat bukti dari WhatsApp" role="group">
      <p className={gaya.samar}>
        Nominal dan waktu hanya petunjuk dari pelanggan. Pembayaran tetap menunggu verifikasi mutasi oleh Manager atau
        Owner, dan Anda tidak bisa memverifikasi bukti yang Anda catat sendiri.
      </p>
      <KolomPilihan
        label="Metode"
        opsi={OPSI_METODE}
        value={metode}
        onChange={(e) => { setMetode(e.target.value === "QRIS" ? "QRIS" : "TRANSFER"); }}
      />
      <KolomTeks
        label="Nominal menurut pelanggan"
        awalan="Rp"
        inputMode="numeric"
        value={nominal}
        pesanGalat={galat.nominal}
        onChange={(e) => { setNominal(e.target.value); }}
      />
      <KolomTeks
        label="Tanggal dan jam bayar"
        type="datetime-local"
        value={waktu}
        pesanGalat={galat.waktu}
        onChange={(e) => { setWaktu(e.target.value); }}
      />
      <KolomTeks
        label="Nama pengirim (opsional)"
        value={pengirim}
        maxLength={100}
        onChange={(e) => { setPengirim(e.target.value); }}
      />
      <KolomTeks
        label="Foto bukti dari WhatsApp"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        pesanGalat={galat.berkas}
        keterangan="Simpan foto dari chat, lalu pilih di sini."
        onChange={(e) => { setBerkas(e.target.files?.[0] ?? null); }}
      />
      {galat.umum !== undefined ? (
        <p className={gaya.samar} role="alert">
          {galat.umum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolKedua onClick={() => { setTerbuka(false); }}>Batal</TombolKedua>
        <TombolUtama onClick={simpan} memuat={memproses}>
          Simpan bukti
        </TombolUtama>
      </div>
    </div>
  );
}
