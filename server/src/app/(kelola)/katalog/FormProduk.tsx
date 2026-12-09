"use client";

import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { KotakCentang } from "@/komponen/KotakCentang";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import {
  SATUAN_RESMI,
  skemaPermintaanBuatProduk,
  skemaPermintaanUbahProduk,
  type IsianProduk,
  type PermintaanBuatProduk,
  type ProdukKelola,
} from "@/kontrak/master-produk/kontrak";
import { aksiBuatProduk, aksiUbahProduk } from "./aksi-katalog";
import { angkaAtauKosong, galatPerBidang, teksAtauNull } from "./_data/isian";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

interface Isian {
  kode: string;
  nama: string;
  kategori: string;
  subkategori: string;
  satuanJual: string;
  satuanProduksi: string;
  bolehKasir: boolean;
  estimasiMin: string;
  estimasiMaks: string;
  estimasiSatuan: string;
  varianNama: string;
  moq: string;
  kelipatan: string;
  catatanVarian: string;
}

type Galat = Partial<Record<keyof Isian, string>>;

const OPSI_SATUAN = SATUAN_RESMI.map((s) => ({ nilai: s.kode, label: `${s.kode} · ${s.nama}` }));
const OPSI_SATUAN_JUAL = [{ nilai: "", label: "Pilih satuan jual" }, ...OPSI_SATUAN];
const OPSI_SATUAN_PRODUKSI = [{ nilai: "", label: "Belum ditetapkan" }, ...OPSI_SATUAN];
const OPSI_SATUAN_ESTIMASI = [
  { nilai: "HARI_KERJA", label: "Hari kerja" },
  { nilai: "MINGGU", label: "Minggu" },
];

function isianAwal(produk: ProdukKelola | null): Isian {
  const estimasi = produk === null ? null : produk.estimasi;
  return {
    kode: produk?.kode ?? "",
    nama: produk?.nama ?? "",
    kategori: produk?.kategori ?? "",
    subkategori: produk?.subkategori ?? "",
    satuanJual: produk?.satuanJual ?? "",
    satuanProduksi: produk?.satuanProduksi ?? "",
    bolehKasir: produk?.bolehKasir ?? false,
    estimasiMin: estimasi === null ? "" : String(estimasi.min),
    estimasiMaks: estimasi === null ? "" : String(estimasi.maks),
    estimasiSatuan: estimasi === null ? "HARI_KERJA" : estimasi.satuan,
    varianNama: produk === null ? "Standar" : "",
    moq: "",
    kelipatan: "",
    catatanVarian: "",
  };
}

/** Peta jalur galat skema ke kolom formulir. */
const KOLOM_GALAT: Record<string, keyof Isian> = {
  kode: "kode",
  nama: "nama",
  kategori: "kategori",
  subkategori: "subkategori",
  satuanJual: "satuanJual",
  satuanProduksi: "satuanProduksi",
  "estimasi.min": "estimasiMin",
  "estimasi.maks": "estimasiMaks",
  "varianAwal.nama": "varianNama",
  "varianAwal.moq": "moq",
  "varianAwal.kelipatan": "kelipatan",
  "varianAwal.catatan": "catatanVarian",
};

/** Ubah isian teks menjadi isi permintaan; angka yang bukan bilangan bulat langsung jadi galat kolom. */
function susunIsi(isian: Isian, baru: boolean): { ok: true; isi: unknown } | { ok: false; galat: Galat } {
  const galat: Galat = {};
  const angka = (kunci: "estimasiMin" | "estimasiMaks" | "moq" | "kelipatan"): number | null => {
    const hasil = angkaAtauKosong(isian[kunci]);
    if (hasil === "salah") galat[kunci] = "Isi dengan bilangan bulat, misalnya 12.";
    return hasil === "salah" ? null : hasil;
  };
  const min = angka("estimasiMin");
  const maks = angka("estimasiMaks");
  const moq = angka("moq");
  const kelipatan = angka("kelipatan");
  if ((min === null) !== (maks === null) && galat.estimasiMin === undefined && galat.estimasiMaks === undefined) {
    galat[min === null ? "estimasiMin" : "estimasiMaks"] = "Isi keduanya, atau kosongkan keduanya bila belum ditetapkan.";
  }
  if (Object.keys(galat).length > 0) return { ok: false, galat };

  const data: IsianProduk = {
    nama: isian.nama,
    kategori: isian.kategori,
    subkategori: teksAtauNull(isian.subkategori),
    satuanJual: isian.satuanJual,
    satuanProduksi: teksAtauNull(isian.satuanProduksi),
    bolehKasir: isian.bolehKasir,
    estimasi:
      min === null || maks === null ? null : { min, maks, satuan: isian.estimasiSatuan === "MINGGU" ? "MINGGU" : "HARI_KERJA" },
  };
  if (!baru) return { ok: true, isi: data };
  const isi: PermintaanBuatProduk = {
    ...data,
    kode: isian.kode.trim().toUpperCase(),
    varianAwal: { nama: isian.varianNama, moq, kelipatan, catatan: teksAtauNull(isian.catatanVarian) },
  };
  return { ok: true, isi };
}

/**
 * Formulir produk baru dan ubah produk (MST-02), hanya Owner (keputusan N18a). Produk baru selalu Draf tanpa
 * harga; jalur mengikuti awalan kode (P Jalur Cetak, W Jalur Proyek) dan kode tidak bisa diubah setelah dibuat.
 * Meninggalkan formulir yang sudah diisi memunculkan "Buang perubahan?" (bagian 3.2).
 */
export function FormProduk({ produk }: { produk: ProdukKelola | null }): ReactNode {
  const baru = produk === null;
  // Harga dibaca per satuan jual, jadi satuan terkunci begitu ada harga atau usulan harga (N37).
  const satuanTerkunci = produk !== null && produk.varian.some((v) => v.harga !== null || v.hargaMenunggu !== null);
  const { tampilkan } = useSnackbar();
  const [awal] = useState(() => isianAwal(produk));
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<Galat>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  const kotor = !tersimpan && JSON.stringify(isian) !== JSON.stringify(awal);
  const { dialog, keluar } = useJagaPerubahan({ kotor });

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]): void {
    setIsian((lama) => ({ ...lama, [kunci]: nilai }));
    if (galat[kunci] !== undefined) setGalat((lama) => ({ ...lama, [kunci]: undefined }));
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    setGalatUmum(null);
    const susun = susunIsi(isian, baru);
    if (!susun.ok) {
      setGalat(susun.galat);
      return;
    }
    const skema = baru ? skemaPermintaanBuatProduk : skemaPermintaanUbahProduk;
    const cek = skema.safeParse(susun.isi);
    if (!cek.success) {
      setGalat(galatPerBidang<keyof Isian>(cek.error.issues, KOLOM_GALAT, "satuanJual", "Pilih satuan jual."));
      return;
    }
    setGalat({});
    mulai(async () => {
      const hasil =
        produk === null
          ? await aksiBuatProduk(cek.data as PermintaanBuatProduk)
          : await aksiUbahProduk(produk.id, cek.data);
      if (!hasil.ok) {
        if (hasil.galat.kode === "KODE_PRODUK_SUDAH_DIPAKAI") setGalat({ kode: hasil.galat.pesan });
        else setGalatUmum(hasil.galat.pesan);
        return;
      }
      setTersimpan(true);
      tampilkan({ pesan: baru ? `${hasil.data.kode} ${hasil.data.nama} dibuat sebagai Draf.` : "Perubahan produk tersimpan." });
      keluar(`/katalog/${hasil.data.kode}`);
    });
  }

  const awalanKode = isian.kode.trim().toUpperCase().charAt(0);
  const keteranganKode =
    awalanKode === "P" ? "Jalur Cetak (printshop)." : awalanKode === "W" ? "Jalur Proyek (workshop)." : "Awalan P untuk Jalur Cetak, W untuk Jalur Proyek.";

  return (
    <Kartu>
      <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={baru ? "Produk baru" : `Ubah ${produk.nama}`}>
        {baru ? (
          <KolomTeks
            label="Kode produk"
            name="kode"
            autoComplete="off"
            petunjuk="P13"
            keterangan={`${keteranganKode} Kode tidak bisa diubah setelah dibuat.`}
            value={isian.kode}
            onChange={(e) => {
              ubah("kode", e.target.value.toUpperCase());
            }}
            pesanGalat={galat.kode}
            required
          />
        ) : null}
        <KolomTeks
          label="Nama produk"
          name="nama"
          autoComplete="off"
          value={isian.nama}
          onChange={(e) => {
            ubah("nama", e.target.value);
          }}
          pesanGalat={galat.nama}
          required
        />
        <KolomTeks
          label="Kategori"
          name="kategori"
          autoComplete="off"
          petunjuk="Kemasan"
          value={isian.kategori}
          onChange={(e) => {
            ubah("kategori", e.target.value);
          }}
          pesanGalat={galat.kategori}
          required
        />
        <KolomTeks
          label="Subkategori"
          name="subkategori"
          autoComplete="off"
          keterangan="Boleh dikosongkan; wajib benar sebelum produk diaktifkan."
          value={isian.subkategori}
          onChange={(e) => {
            ubah("subkategori", e.target.value);
          }}
          pesanGalat={galat.subkategori}
        />
        <KolomPilihan
          label="Satuan jual"
          name="satuanJual"
          opsi={OPSI_SATUAN_JUAL}
          keterangan="Dari Master Satuan. Satuan lain menunggu keputusan Owner (A3)."
          value={isian.satuanJual}
          onChange={(e) => {
            ubah("satuanJual", e.target.value);
          }}
          pesanGalat={galat.satuanJual}
          nonaktif={satuanTerkunci}
          alasanNonaktif="Tidak bisa diganti: varian produk ini sudah punya harga atau usulan harga."
          required
        />
        <KolomPilihan
          label="Satuan produksi"
          name="satuanProduksi"
          opsi={OPSI_SATUAN_PRODUKSI}
          value={isian.satuanProduksi}
          onChange={(e) => {
            ubah("satuanProduksi", e.target.value);
          }}
          pesanGalat={galat.satuanProduksi}
        />
        <fieldset className={gaya.formulir}>
          <legend className={gayaKelola.judulBagian}>Estimasi pengerjaan</legend>
          <KolomTeks
            label="Paling cepat"
            name="estimasiMin"
            inputMode="numeric"
            autoComplete="off"
            value={isian.estimasiMin}
            onChange={(e) => {
              ubah("estimasiMin", e.target.value);
            }}
            pesanGalat={galat.estimasiMin}
          />
          <KolomTeks
            label="Paling lama"
            name="estimasiMaks"
            inputMode="numeric"
            autoComplete="off"
            keterangan="Kosongkan keduanya bila estimasi belum ditetapkan Owner."
            value={isian.estimasiMaks}
            onChange={(e) => {
              ubah("estimasiMaks", e.target.value);
            }}
            pesanGalat={galat.estimasiMaks}
          />
          <KolomPilihan
            label="Satuan waktu"
            name="estimasiSatuan"
            opsi={OPSI_SATUAN_ESTIMASI}
            value={isian.estimasiSatuan}
            onChange={(e) => {
              ubah("estimasiSatuan", e.target.value);
            }}
          />
        </fieldset>
        <KotakCentang
          label="Boleh dijual langsung di kasir"
          name="bolehKasir"
          keterangan="Tanpa penawaran, misalnya produk satuan berharga tetap."
          checked={isian.bolehKasir}
          onChange={(e) => {
            ubah("bolehKasir", e.target.checked);
          }}
        />
        {baru ? (
          <fieldset className={gaya.formulir}>
            <legend className={gayaKelola.judulBagian}>Varian pertama</legend>
            <KolomTeks
              label="Nama varian"
              name="varianNama"
              autoComplete="off"
              value={isian.varianNama}
              onChange={(e) => {
                ubah("varianNama", e.target.value);
              }}
              pesanGalat={galat.varianNama}
              required
            />
            <KolomTeks
              label="MOQ (jumlah minimal pesanan)"
              name="moq"
              inputMode="numeric"
              autoComplete="off"
              keterangan="Dalam satuan jual. Kosongkan bila belum ditetapkan Owner."
              value={isian.moq}
              onChange={(e) => {
                ubah("moq", e.target.value);
              }}
              pesanGalat={galat.moq}
            />
            <KolomTeks
              label="Kelipatan order"
              name="kelipatan"
              inputMode="numeric"
              autoComplete="off"
              keterangan="Terpisah dari MOQ (R14). Kosongkan bila jumlah berapa pun di atas MOQ boleh."
              value={isian.kelipatan}
              onChange={(e) => {
                ubah("kelipatan", e.target.value);
              }}
              pesanGalat={galat.kelipatan}
            />
            <KolomTeks
              label="Catatan varian"
              name="catatanVarian"
              autoComplete="off"
              value={isian.catatanVarian}
              onChange={(e) => {
                ubah("catatanVarian", e.target.value);
              }}
              pesanGalat={galat.catatanVarian}
            />
            <p className={gaya.samar}>Harga diisi setelah produk dibuat, lewat tombol Ubah harga di halaman produk.</p>
          </fieldset>
        ) : null}
        {galatUmum !== null ? (
          <p className={gaya.pesanGalat} role="alert">
            {galatUmum}
          </p>
        ) : null}
        <div className={gaya.aksiBaris}>
          <TombolUtama type="submit" memuat={menyimpan}>
            {baru ? "Buat produk" : "Simpan perubahan"}
          </TombolUtama>
        </div>
        {dialog}
      </form>
    </Kartu>
  );
}
