"use client";

import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useTutupLembar } from "@/komponen/LembarSamping";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { skemaPermintaanUbahHarga, type PermintaanUbahHarga, type VarianKelola } from "@/kontrak/master-produk/kontrak";
import { aksiAjukanHarga } from "../aksi-katalog";
import { periksaRentangHarga } from "../_data/aturan-produk";
import { teksHarga } from "../_data/format-harga";
import { angkaAtauKosong } from "../_data/isian";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

type Metode = PermintaanUbahHarga["harga"]["metode"];

interface Baris {
  /** Kunci tetap per baris agar isian tidak tertukar saat baris dihapus. */
  kunci: number;
  min: string;
  maks: string;
  hargaRp: number | null;
}

interface GalatBaris {
  min?: string;
  maks?: string;
  hargaRp?: string;
}

const OPSI_METODE: { nilai: Metode; label: string }[] = [
  { nilai: "PER_SATUAN", label: "Per satuan jual" },
  { nilai: "PER_M2", label: "Per m² (dihitung dari ukuran)" },
];

function barisAwal(varian: VarianKelola): Baris[] {
  if (varian.harga === null) return [{ kunci: 0, min: String(varian.moq ?? 1), maks: "", hargaRp: null }];
  return varian.harga.tingkat.map((t, i) => ({
    kunci: i,
    min: String(t.jumlahMin),
    maks: t.jumlahMaks === null ? "" : String(t.jumlahMaks),
    hargaRp: t.hargaRp,
  }));
}

/**
 * Formulir ubah harga satu varian di lembar samping (MST-05). Manager dan Admin mengirim usulan ke antrean
 * Persetujuan dan harga lama tetap berlaku sampai Owner menyetujui; Owner langsung berlaku (N29e). Rentang jumlah
 * harus bersambung sampai tanpa batas atas agar setiap jumlah pesanan punya harga.
 */
export function FormHarga({
  produkId,
  satuan,
  varian,
  langsungBerlaku,
  hrefTutup,
}: {
  produkId: string;
  satuan: string;
  varian: VarianKelola;
  /** `true` untuk Owner: tanpa antrean persetujuan. */
  langsungBerlaku: boolean;
  hrefTutup: string;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const tutup = useTutupLembar(hrefTutup);
  const [awal] = useState(() => ({ metode: varian.harga === null ? "PER_SATUAN" : varian.harga.metode, baris: barisAwal(varian) }));
  const [metode, setMetode] = useState<Metode>(awal.metode);
  const [baris, setBaris] = useState<Baris[]>(awal.baris);
  const [alasan, setAlasan] = useState("");
  const [galatBaris, setGalatBaris] = useState<GalatBaris[]>([]);
  const [galatAlasan, setGalatAlasan] = useState<string | undefined>();
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  const kotor = !tersimpan && (metode !== awal.metode || JSON.stringify(baris) !== JSON.stringify(awal.baris) || alasan !== "");
  const { dialog, setelahBersih } = useJagaPerubahan({ kotor });

  function ubahBaris(indeks: number, ubahan: Partial<Baris>): void {
    setBaris((lama) => lama.map((b, i) => (i === indeks ? { ...b, ...ubahan } : b)));
    setGalatBaris((lama) => lama.map((g, i) => (i === indeks ? {} : g)));
    setGalatUmum(null);
  }

  function tambahBaris(): void {
    setBaris((lama) => {
      const terakhir = lama[lama.length - 1];
      const batas = angkaAtauKosong(terakhir.maks);
      const mulaiBaru = typeof batas === "number" ? String(batas + 1) : "";
      return [...lama, { kunci: Math.max(...lama.map((b) => b.kunci)) + 1, min: mulaiBaru, maks: "", hargaRp: null }];
    });
  }

  /** Baca baris isian menjadi rentang harga; `null` bila ada kolom yang salah (galat ditampilkan per baris). */
  function bacaRentang(): PermintaanUbahHarga["harga"] | null {
    const galat: GalatBaris[] = [];
    const tingkat = baris.map((b, i) => {
      const min = angkaAtauKosong(b.min);
      const maks = angkaAtauKosong(b.maks);
      const g: GalatBaris = {};
      if (typeof min !== "number" || min < 1) g.min = "Isi jumlah mulai, bilangan bulat minimal 1.";
      if (maks === "salah" || maks === 0) g.maks = "Isi bilangan bulat, atau kosongkan untuk tanpa batas atas.";
      else if (maks !== null && typeof min === "number" && maks < min) g.maks = "Tidak boleh lebih kecil dari jumlah mulai.";
      if (b.hargaRp === null || b.hargaRp < 1) g.hargaRp = "Isi harga dalam rupiah.";
      galat[i] = g;
      return { jumlahMin: typeof min === "number" ? min : 0, jumlahMaks: typeof maks === "number" ? maks : null, hargaRp: b.hargaRp ?? 0 };
    });
    setGalatBaris(galat);
    return galat.some((g) => Object.keys(g).length > 0) ? null : { metode, tingkat };
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    setGalatUmum(null);
    const harga = bacaRentang();
    const alasanBersih = alasan.trim();
    setGalatAlasan(alasanBersih === "" ? "Alasan wajib diisi." : undefined);
    if (harga === null || alasanBersih === "") return;
    const cek = skemaPermintaanUbahHarga.safeParse({ harga, alasan: alasanBersih });
    if (!cek.success) {
      setGalatUmum(cek.error.issues[0]?.message ?? "Daftar harga tidak valid.");
      return;
    }
    const salah = periksaRentangHarga(cek.data.harga, varian.moq);
    if (salah !== null) {
      setGalatUmum(salah);
      return;
    }
    mulai(async () => {
      const hasil = await aksiAjukanHarga(produkId, varian.id, cek.data);
      if (!hasil.ok) {
        setGalatUmum(hasil.galat.pesan);
        return;
      }
      const { pengajuan } = hasil.data;
      tampilkan({
        pesan: pengajuan.perluPersetujuan
          ? `Usulan harga dikirim sebagai ${pengajuan.persetujuan.nomor}. Harga lama tetap berlaku sampai Owner menyetujui.`
          : `Harga baru ${varian.nama} berlaku sekarang dan tercatat di riwayat harga.`,
      });
      setTersimpan(true);
      setelahBersih(tutup);
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={`Harga varian ${varian.nama}`}>
      <p className={gaya.samar}>
        Berlaku sekarang: <strong data-testid="harga-berlaku-lembar">{teksHarga(varian.harga, satuan)}</strong>
      </p>
      <p className={gaya.pesanInfo} role="note">
        {langsungBerlaku
          ? "Sebagai Owner, harga baru langsung berlaku dan tercatat di riwayat harga."
          : "Usulan masuk antrean Persetujuan. Harga lama tetap berlaku sampai Owner menyetujui (MST-05)."}
      </p>
      <KolomPilihan
        label="Cara menghitung"
        name="metode"
        opsi={OPSI_METODE}
        value={metode}
        onChange={(e) => {
          setMetode(e.target.value === "PER_M2" ? "PER_M2" : "PER_SATUAN");
        }}
      />
      {baris.map((b, i) => (
        <fieldset key={b.kunci} className={gaya.formulir} data-testid="rentang-harga">
          <legend className={gayaKelola.judulBagian}>Rentang {i + 1}</legend>
          <KolomTeks
            label={`Mulai jumlah (${satuan})`}
            name={`min-${String(i)}`}
            inputMode="numeric"
            autoComplete="off"
            value={b.min}
            onChange={(e) => {
              ubahBaris(i, { min: e.target.value });
            }}
            pesanGalat={galatBaris[i]?.min}
            required
          />
          <KolomTeks
            label={`Sampai jumlah (${satuan})`}
            name={`maks-${String(i)}`}
            inputMode="numeric"
            autoComplete="off"
            keterangan={i === baris.length - 1 ? "Rentang terakhir dikosongkan: tanpa batas atas." : undefined}
            value={b.maks}
            onChange={(e) => {
              ubahBaris(i, { maks: e.target.value });
            }}
            pesanGalat={galatBaris[i]?.maks}
          />
          <KolomRupiah
            label={metode === "PER_M2" ? "Harga per m²" : `Harga per ${satuan}`}
            name={`harga-${String(i)}`}
            nilai={b.hargaRp}
            onNilaiBerubah={(nilai) => {
              ubahBaris(i, { hargaRp: nilai });
            }}
            pesanGalat={galatBaris[i]?.hargaRp}
          />
          {baris.length > 1 ? (
            <TombolTeks
              onClick={() => {
                setBaris((lama) => lama.filter((_, j) => j !== i));
                setGalatBaris([]);
              }}
            >
              Hapus rentang {i + 1}
            </TombolTeks>
          ) : null}
        </fieldset>
      ))}
      <div className={gaya.aksiBaris}>
        <TombolKedua ikon="tambah" onClick={tambahBaris}>
          Tambah rentang
        </TombolKedua>
      </div>
      <KolomTeks
        label="Alasan perubahan"
        name="alasan"
        autoComplete="off"
        petunjuk="Misalnya harga bahan naik dari pemasok"
        keterangan="Tercatat di permintaan persetujuan dan riwayat harga."
        value={alasan}
        onChange={(e) => {
          setAlasan(e.target.value);
          setGalatAlasan(undefined);
        }}
        pesanGalat={galatAlasan}
        required
      />
      {galatUmum !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galatUmum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama type="submit" memuat={menyimpan}>
          {langsungBerlaku ? "Simpan harga" : "Kirim usulan harga"}
        </TombolUtama>
      </div>
      {dialog}
    </form>
  );
}
