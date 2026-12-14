"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { DAFTAR_KODE_SATUAN, skemaPermintaanUbahProduk, type KodeSatuan, type Produk } from "@/kontrak/master/kontrak";
import { aksiUbahProduk } from "../../aksi-katalog";
import gaya from "../../../_umum/layar.module.css";
import gayaKatalog from "../../katalog.module.css";

const OPSI_SATUAN = [{ nilai: "", label: "Belum diatur" }, ...DAFTAR_KODE_SATUAN.map((k) => ({ nilai: k, label: k }))];
const OPSI_SATUAN_WAKTU = [
  { nilai: "HARI_KERJA", label: "hari kerja" },
  { nilai: "MINGGU", label: "minggu" },
];

interface IsianVarian {
  kunci: string;
  id: string | null;
  nama: string;
  spesifikasi: string;
  moq: string;
  kelipatan: string;
  aktif: boolean;
}

const kosongJadiNull = (teks: string): string | null => (teks.trim() === "" ? null : teks.trim());
const satuanAtauNull = (teks: string): KodeSatuan | null => (teks === "" ? null : (teks as KodeSatuan));

/** Angka bulat dari isian; `null` bila kosong, `NaN` bila bukan bilangan bulat. */
function angka(teks: string): number | null {
  const bersih = teks.replace(/\./g, "").trim();
  if (bersih === "") return null;
  return /^\d+$/.test(bersih) ? Number(bersih) : Number.NaN;
}

/**
 * Formulir data produk dan varian (TASK-023). Isian kosong tersimpan sebagai "Belum diatur". Varian lama tidak bisa
 * dihapus, hanya dinonaktifkan (MST-09). MOQ dan kelipatan order diisi terpisah (bagian 7).
 */
export function FormProduk({ produk: p }: { produk: Produk }): ReactNode {
  const router = useRouter();
  const { tampilkan } = useSnackbar();
  const [nama, setNama] = useState(p.nama);
  const [kategori, setKategori] = useState(p.kategori);
  const [subkategori, setSubkategori] = useState(p.subkategori ?? "");
  const [satuanJual, setSatuanJual] = useState<string>(p.satuanJual ?? "");
  const [satuanProduksi, setSatuanProduksi] = useState<string>(p.satuanProduksi ?? "");
  const [satuanPembelian, setSatuanPembelian] = useState<string>(p.satuanPembelian ?? "");
  const [estMin, setEstMin] = useState(p.estimasi === null ? "" : String(p.estimasi.min));
  const [estMaks, setEstMaks] = useState(p.estimasi === null ? "" : String(p.estimasi.maks));
  const [estSatuan, setEstSatuan] = useState<"HARI_KERJA" | "MINGGU">(p.estimasi?.satuan ?? "HARI_KERJA");
  const [bolehKasir, setBolehKasir] = useState(p.bolehKasir);
  const [wajibCatatanKasir, setWajibCatatanKasir] = useState(p.wajibCatatanKasir);
  const [perluDikerjakanKasir, setPerluDikerjakanKasir] = useState(p.perluDikerjakanKasir);
  const [varian, setVarian] = useState<IsianVarian[]>(() =>
    p.varian.map((v) => ({
      kunci: v.id,
      id: v.id,
      nama: v.nama,
      spesifikasi: v.spesifikasi ?? "",
      moq: v.moq === null ? "" : String(v.moq),
      kelipatan: v.kelipatan === null ? "" : String(v.kelipatan),
      aktif: v.aktif,
    })),
  );
  const [urut, setUrut] = useState(1);
  const [galat, setGalat] = useState<string | null>(null);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function ubahVarian(k: string, ubah: Partial<IsianVarian>): void {
    setVarian((lama) => lama.map((v) => (v.kunci === k ? { ...v, ...ubah } : v)));
  }

  function simpan(): void {
    const min = angka(estMin);
    const maks = angka(estMaks);
    if ((min === null) !== (maks === null)) {
      setGalat("Isi estimasi paling cepat dan paling lama, atau kosongkan keduanya.");
      return;
    }
    const isiVarian = varian.map((v) => ({
      id: v.id,
      nama: v.nama.trim(),
      spesifikasi: kosongJadiNull(v.spesifikasi),
      moq: angka(v.moq),
      kelipatan: angka(v.kelipatan),
      aktif: v.aktif,
    }));
    if (isiVarian.some((v) => Number.isNaN(v.moq) || Number.isNaN(v.kelipatan))) {
      setGalat("MOQ dan kelipatan harus bilangan bulat, atau dikosongkan bila belum diatur.");
      return;
    }
    const periksa = skemaPermintaanUbahProduk.safeParse({
      kunciIdempotensi: kunci,
      nama: nama.trim(),
      kategori: kategori.trim(),
      subkategori: kosongJadiNull(subkategori),
      satuanJual: satuanAtauNull(satuanJual),
      satuanProduksi: satuanAtauNull(satuanProduksi),
      satuanPembelian: satuanAtauNull(satuanPembelian),
      estimasi: min === null || maks === null ? null : { min, maks, satuan: estSatuan },
      bolehKasir,
      wajibCatatanKasir,
      perluDikerjakanKasir,
      varian: isiVarian,
    });
    if (!periksa.success) {
      setGalat(periksa.error.issues.at(0)?.message ?? "Data produk tidak valid.");
      return;
    }
    mulai(async () => {
      const jawaban = await aksiUbahProduk(p.kode, periksa.data);
      setKunci(crypto.randomUUID());
      if (jawaban.ok) {
        tampilkan({ pesan: "Data produk disimpan." });
        router.replace(`/katalog/${p.kode}`);
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label="Data produk">
      <div className={gayaKatalog.kisiDua}>
        <KolomTeks
          label="Nama produk"
          value={nama}
          maxLength={120}
          onChange={(e) => {
            setNama(e.target.value);
          }}
        />
        <KolomTeks
          label="Kategori"
          value={kategori}
          maxLength={120}
          onChange={(e) => {
            setKategori(e.target.value);
          }}
        />
        <KolomTeks
          label="Subkategori"
          value={subkategori}
          maxLength={120}
          keterangan="Kosongkan bila belum diatur."
          onChange={(e) => {
            setSubkategori(e.target.value);
          }}
        />
        <KolomPilihan
          label="Satuan jual"
          opsi={OPSI_SATUAN}
          value={satuanJual}
          onChange={(e) => {
            setSatuanJual(e.target.value);
          }}
        />
        <KolomPilihan
          label="Satuan produksi"
          opsi={OPSI_SATUAN}
          value={satuanProduksi}
          onChange={(e) => {
            setSatuanProduksi(e.target.value);
          }}
        />
        <KolomPilihan
          label="Satuan pembelian bahan"
          opsi={OPSI_SATUAN}
          value={satuanPembelian}
          keterangan="Mengganti satuan membatalkan konfirmasi konversi."
          onChange={(e) => {
            setSatuanPembelian(e.target.value);
          }}
        />
      </div>
      <fieldset className={gayaKatalog.kisiDua}>
        <legend className={gayaKatalog.judulBagian}>Estimasi pengerjaan</legend>
        <KolomTeks
          label="Paling cepat"
          inputMode="numeric"
          value={estMin}
          onChange={(e) => {
            setEstMin(e.target.value);
          }}
        />
        <KolomTeks
          label="Paling lama"
          inputMode="numeric"
          value={estMaks}
          onChange={(e) => {
            setEstMaks(e.target.value);
          }}
        />
        <KolomPilihan
          label="Satuan waktu"
          opsi={OPSI_SATUAN_WAKTU}
          value={estSatuan}
          onChange={(e) => {
            setEstSatuan(e.target.value === "MINGGU" ? "MINGGU" : "HARI_KERJA");
          }}
        />
      </fieldset>
      <label className={gayaKatalog.centang}>
        <input
          type="checkbox"
          checked={bolehKasir}
          onChange={(e) => {
            setBolehKasir(e.target.checked);
          }}
        />
        Boleh dijual langsung di kasir (berlaku hanya bila produk aktif dan berharga)
      </label>
      <label className={gayaKatalog.centang}>
        <input
          type="checkbox"
          checked={wajibCatatanKasir}
          onChange={(e) => {
            setWajibCatatanKasir(e.target.checked);
          }}
        />
        Wajib catatan di kasir sebelum dibayar (misalnya teks stempel, ukuran huruf, warna tinta)
      </label>
      <label className={gayaKatalog.centang}>
        <input
          type="checkbox"
          checked={perluDikerjakanKasir}
          onChange={(e) => {
            setPerluDikerjakanKasir(e.target.checked);
          }}
        />
        Perlu dikerjakan setelah dibayar di kasir: pesanannya masuk antrean dan mendapat nomor ambil
      </label>

      <h2 className={gayaKatalog.judulBagian}>Varian</h2>
      <p className={gaya.samar}>
        MOQ adalah jumlah minimum; kelipatan adalah interval jumlah setelah MOQ. Keduanya diisi terpisah. Varian lama
        tidak bisa dihapus, hanya dinonaktifkan.
      </p>
      {varian.map((v) => (
        <div key={v.kunci} className={gayaKatalog.barisVarian} role="group" aria-label={`Varian ${v.nama || "baru"}`}>
          <KolomTeks
            label="Nama varian"
            value={v.nama}
            maxLength={120}
            onChange={(e) => {
              ubahVarian(v.kunci, { nama: e.target.value });
            }}
          />
          <KolomTeks
            label="Spesifikasi"
            value={v.spesifikasi}
            maxLength={300}
            keterangan="Ukuran, bahan, warna, atau finishing."
            onChange={(e) => {
              ubahVarian(v.kunci, { spesifikasi: e.target.value });
            }}
          />
          <KolomTeks
            label="MOQ"
            inputMode="numeric"
            value={v.moq}
            onChange={(e) => {
              ubahVarian(v.kunci, { moq: e.target.value });
            }}
          />
          <KolomTeks
            label="Kelipatan order"
            inputMode="numeric"
            value={v.kelipatan}
            onChange={(e) => {
              ubahVarian(v.kunci, { kelipatan: e.target.value });
            }}
          />
          <label className={gayaKatalog.centang}>
            <input
              type="checkbox"
              checked={v.aktif}
              onChange={(e) => {
                ubahVarian(v.kunci, { aktif: e.target.checked });
              }}
            />
            Varian aktif
          </label>
          {v.id === null ? (
            <TombolTeks
              onClick={() => {
                setVarian((lama) => lama.filter((x) => x.kunci !== v.kunci));
              }}
            >
              Batalkan varian baru
            </TombolTeks>
          ) : null}
        </div>
      ))}
      <div className={gaya.aksiBaris}>
        <TombolTeks
          onClick={() => {
            setVarian((lama) => [
              ...lama,
              {
                kunci: `baru-${String(urut)}`,
                id: null,
                nama: "",
                spesifikasi: "",
                moq: "",
                kelipatan: "",
                aktif: true,
              },
            ]);
            setUrut(urut + 1);
          }}
        >
          Tambah varian
        </TombolTeks>
      </div>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <Link href={`/katalog/${p.kode}`} className={gayaKatalog.tautanTombol}>
          Batal
        </Link>
        <TombolUtama onClick={simpan} memuat={memproses}>
          Simpan data produk
        </TombolUtama>
      </div>
    </div>
  );
}
