"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { bacaRupiah, teksRupiah } from "@/komponen/format-rupiah";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { skemaPermintaanVerifikasi, type HasilVerifikasi, type PermintaanVerifikasi } from "@/kontrak/toko-staf/kontrak";
import { LABEL_HASIL_VERIFIKASI } from "@/modul/toko/staf";
import { aksiVerifikasiPembayaran } from "../aksi-toko-online";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

const PENJELASAN: Record<HasilVerifikasi, string> = {
  TERVERIFIKASI: "Dana masuk sama persis dengan tagihan. Pesanan naik status dan masuk antrean kasir.",
  NOMINAL_TIDAK_COCOK: "Dana masuk tetapi nominalnya berbeda. Kasus kurang atau lebih bayar dibuka otomatis.",
  BELUM_MASUK: "Dana tidak ditemukan di mutasi atau dasbor QRIS. Pelanggan boleh mengunggah ulang.",
  PERLU_PEMERIKSAAN: "Ragu, misalnya nama pengirim berbeda. Tetap menunggu verifikasi dengan tanda.",
};

const URUTAN: readonly HasilVerifikasi[] = ["TERVERIFIKASI", "NOMINAL_TIDAK_COCOK", "BELUM_MASUK", "PERLU_PEMERIKSAAN"];

/**
 * Formulir verifikasi pembayaran online dengan empat hasil (T10). Nominal diketik staf dari mutasi atau
 * dasbor QRIS, tidak diisi otomatis dari klaim pelanggan.
 */
export function FormVerifikasi({
  nomor,
  idPembayaran,
  tagihanRp,
  klaimRp,
  metode,
}: {
  nomor: string;
  idPembayaran: string;
  tagihanRp: number;
  klaimRp: number;
  metode: "TRANSFER" | "QRIS";
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const idJudul = useId();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [hasil, setHasil] = useState<HasilVerifikasi | null>(null);
  const [nominal, setNominal] = useState("");
  const [referensi, setReferensi] = useState("");
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [siap, setSiap] = useState<PermintaanVerifikasi | null>(null);
  const [memproses, mulai] = useTransition();
  const danaDitemukan = hasil === "TERVERIFIKASI" || hasil === "NOMINAL_TIDAK_COCOK";
  const sumber = metode === "TRANSFER" ? "mutasi rekening" : "dasbor QRIS";

  function periksa(): void {
    const baru: Partial<Record<string, string>> = {};
    if (hasil === null) baru.hasil = "Pilih hasil verifikasi.";
    const angka = bacaRupiah(nominal);
    if (danaDitemukan && (!angka.diterima || angka.nilai === null || angka.nilai < 1)) {
      baru.nominal = `Ketik nominal yang masuk menurut ${sumber}.`;
    }
    const isi = skemaPermintaanVerifikasi.safeParse({
      kunciIdempotensi: kunci,
      idPembayaran,
      hasil,
      nominalMasukRp: danaDitemukan && angka.diterima ? angka.nilai : null,
      referensi: danaDitemukan || referensi.trim() !== "" ? referensi.trim() || null : null,
      catatan: catatan.trim() === "" ? null : catatan.trim(),
    });
    if (!isi.success) {
      for (const isu of isi.error.issues) {
        const kolom = String(isu.path.at(0) ?? "umum");
        const nama = kolom === "nominalMasukRp" ? (referensi.trim() === "" ? "referensi" : "nominal") : kolom;
        baru[nama] ??= isu.message;
      }
    }
    setGalat(baru);
    if (Object.keys(baru).length === 0 && isi.success) setSiap(isi.data);
  }

  function kirim(isi: PermintaanVerifikasi): void {
    mulai(async () => {
      const jawaban = await aksiVerifikasiPembayaran(nomor, isi);
      setSiap(null);
      if (jawaban.ok) {
        tampilkan({ pesan: `${idPembayaran}: ${LABEL_HASIL_VERIFIKASI[isi.hasil]} tercatat.` });
        setKunci(crypto.randomUUID());
        setHasil(null);
        setNominal("");
        setReferensi("");
        setCatatan("");
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  return (
    <div className={gayaToko.formVerifikasi}>
      <fieldset className={gayaToko.pilihanHasil} aria-describedby={`${idJudul}-tagihan`}>
        <legend className={gaya.judulBaris}>Hasil verifikasi</legend>
        <p id={`${idJudul}-tagihan`} className={gaya.samar}>
          Tagihan {teksRupiah(tagihanRp)} · klaim pelanggan {teksRupiah(klaimRp)}. Cocokkan dengan {sumber}.
        </p>
        {URUTAN.map((h) => (
          <label key={h} className={gayaToko.opsiHasil} data-hasil={h}>
            <input
              type="radio"
              name={`hasil-${idPembayaran}`}
              value={h}
              checked={hasil === h}
              onChange={() => {
                setHasil(h);
                setGalat({});
              }}
            />
            <span>
              <strong>{LABEL_HASIL_VERIFIKASI[h]}</strong>
              <span className={gayaToko.baris2}>{PENJELASAN[h]}</span>
            </span>
          </label>
        ))}
        {galat.hasil !== undefined ? (
          <p className={gaya.pesanGalat} role="alert">
            {galat.hasil}
          </p>
        ) : null}
      </fieldset>
      {danaDitemukan ? (
        <KolomTeks
          label="Nominal masuk"
          awalan="Rp"
          inputMode="numeric"
          value={nominal}
          keterangan={`Ketik dari ${sumber}, bukan dari bukti pelanggan.`}
          pesanGalat={galat.nominal}
          onChange={(e) => {
            setNominal(e.target.value);
          }}
        />
      ) : null}
      {hasil !== null ? (
        <KolomTeks
          label={danaDitemukan ? "Referensi mutasi" : "Referensi (boleh kosong)"}
          value={referensi}
          maxLength={200}
          keterangan="Contoh: Mutasi rekening 11/12 baris 3. Jangan tulis PIN, OTP, atau kata sandi."
          pesanGalat={galat.referensi}
          onChange={(e) => {
            setReferensi(e.target.value);
          }}
        />
      ) : null}
      {hasil !== null ? (
        <KolomTeks
          label={hasil === "PERLU_PEMERIKSAAN" ? "Apa yang perlu diperiksa" : "Catatan (boleh kosong)"}
          value={catatan}
          maxLength={500}
          pesanGalat={galat.catatan}
          onChange={(e) => {
            setCatatan(e.target.value);
          }}
        />
      ) : null}
      {galat.umum !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.umum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama onClick={periksa} memuat={memproses}>
          Catat hasil verifikasi
        </TombolUtama>
      </div>
      <DialogKonfirmasi
        terbuka={siap !== null}
        judul={siap === null ? "" : `Catat "${LABEL_HASIL_VERIFIKASI[siap.hasil]}" untuk ${idPembayaran}?`}
        isi={
          siap === null
            ? undefined
            : `${siap.nominalMasukRp !== null ? `Dana masuk ${teksRupiah(siap.nominalMasukRp)}. ` : ""}${PENJELASAN[siap.hasil]} Tercatat atas nama Anda dan tidak bisa dibatalkan; koreksi lewat kasus.`
        }
        labelKonfirmasi="Ya, catat"
        memuat={memproses}
        onBatal={() => {
          setSiap(null);
        }}
        onKonfirmasi={() => {
          if (siap !== null) kirim(siap);
        }}
      />
    </div>
  );
}
