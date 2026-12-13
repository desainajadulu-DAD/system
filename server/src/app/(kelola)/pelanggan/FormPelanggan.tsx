"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { skemaNomorWhatsApp } from "@/kontrak/toko/kontrak";
import {
  skemaPermintaanUbahPelanggan,
  type DetailPelanggan,
  type JenisPelanggan,
  type LabelAlamat,
  type PermintaanUbahPelanggan,
  type SumberPelanggan,
} from "@/kontrak/pelanggan/kontrak";
import { bacaTitikMaps, PESAN_TANPA_TITIK, tautanBukaTitik } from "@/umum/titik-maps";
import { aksiBuatPelanggan, aksiCekWhatsapp, aksiUbahPelanggan } from "./aksi-pelanggan";
import { LABEL_ALAMAT, LABEL_JENIS_PELANGGAN, LABEL_SUMBER_PELANGGAN, opsiDari } from "./_data/label-pelanggan";
import gayaPelanggan from "./pelanggan.module.css";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

const MAKS_ALAMAT = 5;
const OPSI_JENIS = [{ nilai: "", label: "Pilih jenis" }, ...opsiDari(LABEL_JENIS_PELANGGAN)];
const OPSI_SUMBER = [{ nilai: "", label: "Pilih sumber" }, ...opsiDari(LABEL_SUMBER_PELANGGAN)];
const OPSI_LABEL_ALAMAT = opsiDari(LABEL_ALAMAT);

interface IsianAlamat {
  /** Kunci React baris ini; bukan id alamat di server. */
  kunci: string;
  label: LabelAlamat;
  alamat: string;
  tautanMaps: string;
}

interface Isian {
  nama: string;
  namaUsaha: string;
  whatsapp: string;
  jenis: JenisPelanggan | "";
  sumber: SumberPelanggan | "";
  alamat: IsianAlamat[];
  promosiWhatsapp: boolean;
  portofolio: boolean;
}

type GalatKolom = Partial<Record<"nama" | "namaUsaha" | "whatsapp" | "jenis" | "sumber" | "alamat", string>> & {
  barisAlamat?: Record<number, Partial<Record<"alamat" | "tautanMaps", string>>>;
};

interface PemilikNomor {
  id: string;
  nama: string;
}

let nomorKunci = 0;
function kunciBaris(): string {
  nomorKunci += 1;
  return `baris-${String(nomorKunci)}`;
}

function isianAwal(p: DetailPelanggan | null): Isian {
  if (p === null) {
    return { nama: "", namaUsaha: "", whatsapp: "", jenis: "", sumber: "", alamat: [], promosiWhatsapp: false, portofolio: false };
  }
  return {
    nama: p.nama,
    namaUsaha: p.namaUsaha ?? "",
    whatsapp: p.whatsapp.startsWith("62") ? `0${p.whatsapp.slice(2)}` : p.whatsapp,
    jenis: p.jenis,
    sumber: p.sumber,
    alamat: p.alamat.map((a) => ({ kunci: a.id, label: a.label, alamat: a.alamat, tautanMaps: a.tautanMaps ?? "" })),
    promosiWhatsapp: p.izin.promosiWhatsapp.aktif,
    portofolio: p.izin.portofolio.aktif,
  };
}

/** Nomor seperti yang biasa ditempel staf (`+62 812-0000-1001`) menjadi `6281200001001`. */
function bersihkanNomor(teks: string): string {
  return teks.replace(/[\s\-.()]/g, "").replace(/^\+/, "");
}

function keIsiPermintaan(isian: Isian): unknown {
  const namaUsaha = isian.namaUsaha.trim();
  return {
    nama: isian.nama.trim(),
    namaUsaha: namaUsaha === "" ? null : namaUsaha,
    whatsapp: isian.whatsapp,
    jenis: isian.jenis,
    sumber: isian.sumber,
    alamat: isian.alamat.map((a) => ({
      label: a.label,
      alamat: a.alamat.trim(),
      tautanMaps: a.tautanMaps.trim() === "" ? null : a.tautanMaps.trim(),
    })),
    izin: { promosiWhatsapp: isian.promosiWhatsapp, portofolio: isian.portofolio },
  };
}

const PESAN_KOLOM: Partial<Record<keyof GalatKolom, string>> = {
  jenis: "Pilih jenis pelanggan.",
  sumber: "Pilih dari mana pelanggan mengenal DAD.",
  whatsapp: "Nomor WhatsApp harus diawali 08 atau 628 dan berisi 10–15 angka.",
};

function periksa(isian: Isian): { isi: PermintaanUbahPelanggan | null; galat: GalatKolom } {
  const hasil = skemaPermintaanUbahPelanggan.safeParse(keIsiPermintaan(isian));
  if (hasil.success) return { isi: hasil.data, galat: {} };
  const galat: GalatKolom = {};
  for (const isu of hasil.error.issues) {
    const [kunci, indeks, bidang] = isu.path;
    if (kunci === "alamat" && typeof indeks === "number" && (bidang === "alamat" || bidang === "tautanMaps")) {
      galat.barisAlamat ??= {};
      galat.barisAlamat[indeks] ??= {};
      galat.barisAlamat[indeks][bidang] ??= isu.message;
    } else if (
      kunci === "nama" ||
      kunci === "namaUsaha" ||
      kunci === "whatsapp" ||
      kunci === "jenis" ||
      kunci === "sumber" ||
      kunci === "alamat"
    ) {
      galat[kunci] ??= PESAN_KOLOM[kunci] ?? isu.message;
    }
  }
  return { isi: null, galat };
}

/** Keterangan di bawah kolom tautan Maps: titik yang terbaca, atau cara mendapatkan tautan yang benar. */
function infoTautan(tautan: string): { keterangan?: string; galat?: string; titik?: { lintang: number; bujur: number } } {
  if (tautan.trim() === "") return { keterangan: "Opsional. Tempel tautan dari tombol Bagikan di Google Maps." };
  const hasil = bacaTitikMaps(tautan);
  if (hasil.ok) return { keterangan: `Titik terbaca: ${String(hasil.titik.lintang)}, ${String(hasil.titik.bujur)}`, titik: hasil.titik };
  if (hasil.alasan === "BUKAN_TAUTAN" || hasil.alasan === "BUKAN_GOOGLE_MAPS") return { galat: PESAN_TANPA_TITIK[hasil.alasan] };
  return { keterangan: `${PESAN_TANPA_TITIK[hasil.alasan]} Tautan tetap disimpan.` };
}

function BarisAlamat({
  baris,
  indeks,
  galat,
  onUbah,
  onHapus,
}: {
  baris: IsianAlamat;
  indeks: number;
  galat: Partial<Record<"alamat" | "tautanMaps", string>> | undefined;
  onUbah: (ubah: Partial<IsianAlamat>) => void;
  onHapus: () => void;
}): ReactNode {
  const info = infoTautan(baris.tautanMaps);
  return (
    <fieldset className={gayaPelanggan.kelompok}>
      <legend>Alamat {indeks + 1}</legend>
      <div className={gayaPelanggan.kisiDua}>
        <KolomPilihan
          label="Jenis alamat"
          opsi={OPSI_LABEL_ALAMAT}
          value={baris.label}
          onChange={(e) => {
            onUbah({ label: e.target.value === "PASANG" ? "PASANG" : "KIRIM" });
          }}
        />
        <KolomTeks
          label="Alamat"
          autoComplete="off"
          maxLength={300}
          value={baris.alamat}
          onChange={(e) => {
            onUbah({ alamat: e.target.value });
          }}
          pesanGalat={galat?.alamat}
          required
        />
      </div>
      <KolomTeks
        label="Tautan Google Maps"
        type="url"
        inputMode="url"
        autoComplete="off"
        petunjuk="https://maps.google.com/…"
        value={baris.tautanMaps}
        onChange={(e) => {
          onUbah({ tautanMaps: e.target.value });
        }}
        keterangan={info.keterangan}
        pesanGalat={galat?.tautanMaps ?? info.galat}
      />
      <div className={gaya.aksiBaris}>
        {info.titik === undefined ? null : (
          <a href={tautanBukaTitik(info.titik)} target="_blank" rel="noopener noreferrer" className={gaya.tautanNama}>
            Periksa titik di Google Maps
          </a>
        )}
        <TombolTeks onClick={onHapus}>Hapus alamat {indeks + 1}</TombolTeks>
      </div>
    </fieldset>
  );
}

/**
 * Formulir pelanggan baru dan ubah (PLG-01 sampai PLG-03). Nomor WhatsApp diperiksa saat staf selesai mengetik;
 * nomor yang sudah dipakai memunculkan peringatan dengan tautan ke data lama (PLG-02). Izin promosi dan
 * portofolio dicentang terpisah. Meninggalkan formulir yang sudah diubah memunculkan "Buang perubahan?".
 */
export function FormPelanggan({ pelanggan }: { pelanggan: DetailPelanggan | null }): ReactNode {
  const [awal] = useState(() => isianAwal(pelanggan));
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<GalatKolom>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [pemilikNomor, setPemilikNomor] = useState<PemilikNomor | null>(null);
  const [menyimpan, mulai] = useTransition();
  const [, mulaiCek] = useTransition();
  // Satu kunci per formulir: tombol simpan yang tertekan dua kali tidak membuat pelanggan ganda.
  const [kunciIdempotensi] = useState(() => crypto.randomUUID());
  const nomorTerakhirDicek = useRef<string | null>(null);
  const { tampilkan } = useSnackbar();
  const [tersimpan, setTersimpan] = useState(false);
  const kotor = !tersimpan && JSON.stringify(isian) !== JSON.stringify(awal);
  const { dialog, keluar } = useJagaPerubahan({ kotor });
  const kembaliKe = pelanggan === null ? "/pelanggan" : `/pelanggan/${encodeURIComponent(pelanggan.id)}`;

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]): void {
    setIsian((lama) => ({ ...lama, [kunci]: nilai }));
    if (kunci in galat) setGalat((lama) => ({ ...lama, [kunci]: undefined }));
  }

  function ubahAlamat(indeks: number, ubahan: Partial<IsianAlamat>): void {
    setIsian((lama) => ({ ...lama, alamat: lama.alamat.map((a, i) => (i === indeks ? { ...a, ...ubahan } : a)) }));
    if (galat.barisAlamat?.[indeks] !== undefined) {
      setGalat((lama) => ({ ...lama, barisAlamat: { ...lama.barisAlamat, [indeks]: {} } }));
    }
  }

  /** PLG-02: tanya server apakah nomor sudah dipakai pelanggan lain. Nomor sendiri (saat mengubah) bukan ganda. */
  function cekNomor(nomor: string): void {
    if (!skemaNomorWhatsApp.safeParse(nomor).success) {
      setPemilikNomor(null);
      return;
    }
    if (nomorTerakhirDicek.current === nomor) return;
    nomorTerakhirDicek.current = nomor;
    mulaiCek(async () => {
      const hasil = await aksiCekWhatsapp(nomor);
      if (nomorTerakhirDicek.current !== nomor) return;
      const pemilik = hasil.ok ? hasil.data.terdaftar : null;
      setPemilikNomor(pemilik !== null && pemilik.id !== pelanggan?.id ? pemilik : null);
    });
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const { isi, galat: galatBaru } = periksa(isian);
    setGalat(galatBaru);
    setGalatUmum(null);
    if (isi === null) {
      setGalatUmum("Periksa kolom yang ditandai.");
      return;
    }
    if (pemilikNomor !== null) {
      setGalat({ whatsapp: "Nomor ini sudah dipakai pelanggan lain." });
      return;
    }
    mulai(async () => {
      const hasil = pelanggan === null ? await aksiBuatPelanggan({ kunciIdempotensi, ...isi }) : await aksiUbahPelanggan(pelanggan.id, isi);
      if (hasil.ok) {
        setTersimpan(true);
        tampilkan({ pesan: pelanggan === null ? `Pelanggan ${hasil.data.nama} tersimpan.` : "Perubahan tersimpan." });
        keluar(`/pelanggan/${encodeURIComponent(hasil.data.id)}`);
      } else if (hasil.galat.kode === "NOMOR_WA_SUDAH_TERDAFTAR") {
        setGalat({ whatsapp: hasil.galat.pesan });
        nomorTerakhirDicek.current = null;
        cekNomor(isi.whatsapp);
      } else {
        setGalatUmum(hasil.galat.pesan);
      }
    });
  }

  return (
    <Kartu>
      <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={pelanggan === null ? "Pelanggan baru" : "Ubah pelanggan"}>
        <div className={gayaPelanggan.kisiDua}>
          <KolomTeks
            label="Nama"
            name="nama"
            autoComplete="off"
            maxLength={100}
            value={isian.nama}
            onChange={(e) => {
              ubah("nama", e.target.value);
            }}
            pesanGalat={galat.nama}
            required
          />
          <KolomTeks
            label="Nama usaha"
            name="namaUsaha"
            autoComplete="off"
            maxLength={100}
            keterangan="Opsional, untuk UMKM, kantor, atau sekolah."
            value={isian.namaUsaha}
            onChange={(e) => {
              ubah("namaUsaha", e.target.value);
            }}
            pesanGalat={galat.namaUsaha}
          />
        </div>
        <KolomTeks
          label="Nomor WhatsApp"
          name="whatsapp"
          inputMode="tel"
          autoComplete="off"
          petunjuk="08…"
          keterangan="Satu nomor untuk satu pelanggan."
          value={isian.whatsapp}
          onChange={(e) => {
            ubah("whatsapp", bersihkanNomor(e.target.value));
            setPemilikNomor(null);
            nomorTerakhirDicek.current = null;
          }}
          onBlur={(e) => {
            cekNomor(bersihkanNomor(e.target.value));
          }}
          pesanGalat={galat.whatsapp}
          required
        />
        {pemilikNomor === null ? null : (
          <div className={gayaPelanggan.peringatan} role="alert" data-testid="peringatan-nomor-ganda">
            <strong>Nomor ini sudah terdaftar atas nama {pemilikNomor.nama}.</strong>
            <span>Satu nomor WhatsApp hanya untuk satu pelanggan. Buka data yang lama bila orangnya sama.</span>
            <Link href={`/pelanggan/${encodeURIComponent(pemilikNomor.id)}`} className={gaya.tautanNama}>
              Buka data {pemilikNomor.nama}
            </Link>
          </div>
        )}
        <div className={gayaPelanggan.kisiDua}>
          <KolomPilihan
            label="Jenis pelanggan"
            name="jenis"
            opsi={OPSI_JENIS}
            value={isian.jenis}
            onChange={(e) => {
              const nilai = e.target.value;
              ubah("jenis", nilai in LABEL_JENIS_PELANGGAN ? (nilai as JenisPelanggan) : "");
            }}
            pesanGalat={galat.jenis}
            required
          />
          <KolomPilihan
            label="Sumber pelanggan"
            name="sumber"
            opsi={OPSI_SUMBER}
            keterangan="Dari mana pelanggan mengenal DAD."
            value={isian.sumber}
            onChange={(e) => {
              const nilai = e.target.value;
              ubah("sumber", nilai in LABEL_SUMBER_PELANGGAN ? (nilai as SumberPelanggan) : "");
            }}
            pesanGalat={galat.sumber}
            required
          />
        </div>

        <h2 className={gayaKelola.judulBagian}>Alamat</h2>
        {isian.alamat.length === 0 ? <p className={gaya.samar}>Belum ada alamat. Alamat boleh ditambahkan nanti.</p> : null}
        {isian.alamat.map((baris, indeks) => (
          <BarisAlamat
            key={baris.kunci}
            baris={baris}
            indeks={indeks}
            galat={galat.barisAlamat?.[indeks]}
            onUbah={(ubahan) => {
              ubahAlamat(indeks, ubahan);
            }}
            onHapus={() => {
              ubah(
                "alamat",
                isian.alamat.filter((_, i) => i !== indeks),
              );
              setGalat((lama) => ({ ...lama, barisAlamat: undefined }));
            }}
          />
        ))}
        {galat.alamat === undefined ? null : (
          <p className={gaya.pesanGalat} role="alert">
            {galat.alamat}
          </p>
        )}
        <div>
          <TombolTeks
            ikon="tambah"
            nonaktif={isian.alamat.length >= MAKS_ALAMAT}
            alasanNonaktif={`Paling banyak ${String(MAKS_ALAMAT)} alamat.`}
            onClick={() => {
              ubah("alamat", [...isian.alamat, { kunci: kunciBaris(), label: "KIRIM", alamat: "", tautanMaps: "" }]);
            }}
          >
            Tambah alamat
          </TombolTeks>
        </div>

        <fieldset className={gayaPelanggan.kelompok}>
          <legend>Izin pelanggan</legend>
          <p className={gaya.samar}>Centang hanya bila pelanggan sendiri menyetujui. Setiap perubahan dicatat waktunya.</p>
          <label className={gayaPelanggan.centang}>
            <input
              type="checkbox"
              name="promosiWhatsapp"
              checked={isian.promosiWhatsapp}
              onChange={(e) => {
                ubah("promosiWhatsapp", e.target.checked);
              }}
            />
            <span>
              Setuju menerima promosi lewat WhatsApp
              <small>Pesan tentang pesanan tetap dikirim walau tidak dicentang.</small>
            </span>
          </label>
          <label className={gayaPelanggan.centang}>
            <input
              type="checkbox"
              name="portofolio"
              checked={isian.portofolio}
              onChange={(e) => {
                ubah("portofolio", e.target.checked);
              }}
            />
            <span>
              Foto hasil pesanan boleh dipakai sebagai portofolio
              <small>Untuk media sosial dan situs DAD.</small>
            </span>
          </label>
        </fieldset>

        {galatUmum === null ? null : (
          <p className={gaya.pesanGalat} role="alert">
            {galatUmum}
          </p>
        )}
        <div className={gaya.aksiBaris}>
          <TombolUtama type="submit" memuat={menyimpan}>
            {pelanggan === null ? "Simpan pelanggan" : "Simpan perubahan"}
          </TombolUtama>
          <Link href={kembaliKe} className={gaya.tautanNama}>
            Batal
          </Link>
        </div>
        {dialog}
      </form>
    </Kartu>
  );
}
