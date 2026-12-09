"use client";

import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useTutupLembar } from "@/komponen/LembarSamping";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { skemaIsianVarian, type VarianKelola } from "@/kontrak/master-produk/kontrak";
import { aksiBuatVarian, aksiUbahVarian } from "../aksi-katalog";
import { angkaAtauKosong, galatPerBidang, teksAtauNull } from "../_data/isian";
import gaya from "../../_umum/layar.module.css";

interface Isian {
  nama: string;
  moq: string;
  kelipatan: string;
  catatan: string;
}

type Galat = Partial<Record<keyof Isian, string>>;

const KOLOM_GALAT: Record<string, keyof Isian> = { nama: "nama", moq: "moq", kelipatan: "kelipatan", catatan: "catatan" };

/**
 * Formulir tambah atau ubah varian di lembar samping (MST-02, R14): nama, MOQ, dan kelipatan sebagai dua bidang
 * terpisah. Harga tidak diubah di sini, karena perubahan harga punya alurnya sendiri (MST-05).
 */
export function FormVarian({
  produkId,
  satuan,
  varian,
  hrefTutup,
}: {
  produkId: string;
  satuan: string;
  /** `null` untuk varian baru. */
  varian: VarianKelola | null;
  hrefTutup: string;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const tutup = useTutupLembar(hrefTutup);
  const [awal] = useState<Isian>(() => ({
    nama: varian?.nama ?? "",
    moq: varian === null || varian.moq === null ? "" : String(varian.moq),
    kelipatan: varian === null || varian.kelipatan === null ? "" : String(varian.kelipatan),
    catatan: varian?.catatan ?? "",
  }));
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<Galat>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  const kotor = !tersimpan && JSON.stringify(isian) !== JSON.stringify(awal);
  const { dialog, setelahBersih } = useJagaPerubahan({ kotor });

  function ubah(kunci: keyof Isian, nilai: string): void {
    setIsian((lama) => ({ ...lama, [kunci]: nilai }));
    if (galat[kunci] !== undefined) setGalat((lama) => ({ ...lama, [kunci]: undefined }));
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    setGalatUmum(null);
    const moq = angkaAtauKosong(isian.moq);
    const kelipatan = angkaAtauKosong(isian.kelipatan);
    if (moq === "salah" || kelipatan === "salah") {
      setGalat({
        moq: moq === "salah" ? "Isi dengan bilangan bulat, misalnya 12." : undefined,
        kelipatan: kelipatan === "salah" ? "Isi dengan bilangan bulat, misalnya 6." : undefined,
      });
      return;
    }
    const cek = skemaIsianVarian.safeParse({ nama: isian.nama, moq, kelipatan, catatan: teksAtauNull(isian.catatan) });
    if (!cek.success) {
      setGalat(galatPerBidang(cek.error.issues, KOLOM_GALAT));
      return;
    }
    setGalat({});
    mulai(async () => {
      const hasil = varian === null ? await aksiBuatVarian(produkId, cek.data) : await aksiUbahVarian(produkId, varian.id, cek.data);
      if (!hasil.ok) {
        if (hasil.galat.kode === "VARIAN_SUDAH_ADA") setGalat({ nama: hasil.galat.pesan });
        else setGalatUmum(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: varian === null ? `Varian ${cek.data.nama} ditambahkan tanpa harga.` : `Varian ${cek.data.nama} tersimpan.` });
      setTersimpan(true);
      setelahBersih(tutup);
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={varian === null ? "Varian baru" : `Ubah varian ${varian.nama}`}>
      <KolomTeks
        label="Nama varian"
        name="nama"
        autoComplete="off"
        petunjuk="Misalnya A3 atau 20 ft"
        value={isian.nama}
        onChange={(e) => {
          ubah("nama", e.target.value);
        }}
        pesanGalat={galat.nama}
        required
      />
      <KolomTeks
        label={`MOQ (${satuan})`}
        name="moq"
        inputMode="numeric"
        autoComplete="off"
        keterangan="Jumlah minimal pesanan. Kosongkan bila belum ditetapkan Owner."
        value={isian.moq}
        onChange={(e) => {
          ubah("moq", e.target.value);
        }}
        pesanGalat={galat.moq}
      />
      <KolomTeks
        label={`Kelipatan order (${satuan})`}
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
        label="Catatan"
        name="catatan"
        autoComplete="off"
        petunjuk="Misalnya 1 blok = 50 lembar"
        value={isian.catatan}
        onChange={(e) => {
          ubah("catatan", e.target.value);
        }}
        pesanGalat={galat.catatan}
      />
      {varian === null ? <p className={gaya.samar}>Varian baru belum punya harga sampai harganya diisi lewat Ubah harga.</p> : null}
      {galatUmum !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galatUmum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama type="submit" memuat={menyimpan}>
          {varian === null ? "Tambah varian" : "Simpan varian"}
        </TombolUtama>
      </div>
      {dialog}
    </form>
  );
}
