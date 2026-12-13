"use client";

import { useState, useTransition, type ReactNode } from "react";
import { bacaRupiah } from "@/komponen/format-rupiah";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import type { TingkatHarga } from "@/kontrak/master/kontrak";
import { aksiAjukanHarga } from "../aksi-katalog";
import gaya from "../../_umum/layar.module.css";
import gayaKatalog from "../katalog.module.css";

interface BarisIsian {
  kunci: number;
  idVarian: string;
  jumlahMin: string;
  jumlahMaks: string;
  harga: string;
}

interface VarianHarga {
  id: string;
  nama: string;
  moq: number | null;
}

function bacaBulat(teks: string): number | null {
  const bersih = teks.replace(/\./g, "").trim();
  return /^\d+$/.test(bersih) ? Number(bersih) : null;
}

/**
 * Formulir daftar harga per varian dan rentang jumlah (MST-05). Dari Manager menjadi usulan yang menunggu Owner;
 * dari Owner langsung tercatat disetujui. Rentang diperiksa ulang oleh server.
 */
export function FormHarga({
  kode,
  varian,
  hariIni,
  owner,
}: {
  kode: string;
  varian: readonly VarianHarga[];
  hariIni: string;
  owner: boolean;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [terbuka, setTerbuka] = useState(false);
  const [urut, setUrut] = useState(varian.length);
  const awal = (): BarisIsian[] =>
    varian.map((v, i) => ({
      kunci: i,
      idVarian: v.id,
      jumlahMin: String(v.moq ?? 1),
      jumlahMaks: "",
      harga: "",
    }));
  const [baris, setBaris] = useState<BarisIsian[]>(awal);
  const [berlaku, setBerlaku] = useState(hariIni);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<{
    baris?: string;
    alasan?: string;
    umum?: string;
  }>({});
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  if (!terbuka) {
    return (
      <div className={gaya.aksiBaris}>
        <TombolKedua
          onClick={() => {
            setTerbuka(true);
          }}
        >
          {owner ? "Isi harga" : "Ajukan harga ke Owner"}
        </TombolKedua>
      </div>
    );
  }

  function ubahBaris(k: number, bidang: keyof Omit<BarisIsian, "kunci">, nilai: string): void {
    setBaris((lama) => lama.map((b) => (b.kunci === k ? { ...b, [bidang]: nilai } : b)));
  }

  function simpan(): void {
    const tingkat: TingkatHarga[] = [];
    for (const b of baris) {
      const jumlahMin = bacaBulat(b.jumlahMin);
      const jumlahMaks = b.jumlahMaks.trim() === "" ? null : bacaBulat(b.jumlahMaks);
      const harga = bacaRupiah(b.harga);
      if (jumlahMin === null || jumlahMin < 1 || (b.jumlahMaks.trim() !== "" && jumlahMaks === null)) {
        setGalat({
          baris: 'Jumlah harus bilangan bulat. Kosongkan batas atas untuk "ke atas".',
        });
        return;
      }
      if (!harga.diterima || harga.nilai === null || harga.nilai < 1) {
        setGalat({
          baris: "Isi harga dalam rupiah penuh untuk setiap rentang.",
        });
        return;
      }
      tingkat.push({
        idVarian: b.idVarian,
        jumlahMin,
        jumlahMaks,
        hargaRp: harga.nilai,
      });
    }
    if (alasan.trim().length < 3) {
      setGalat({ alasan: "Tulis alasan atau dasar harga." });
      return;
    }
    mulai(async () => {
      const jawaban = await aksiAjukanHarga(kode, {
        kunciIdempotensi: kunci,
        tingkat,
        berlakuMulai: berlaku,
        alasan: alasan.trim(),
      });
      setKunci(crypto.randomUUID());
      if (jawaban.ok) {
        setGalat({});
        setTerbuka(false);
        setBaris(awal());
        setAlasan("");
        tampilkan({
          pesan:
            jawaban.data.status === "DISETUJUI"
              ? "Harga disimpan dan disetujui Owner."
              : "Usulan harga dikirim. Menunggu keputusan Owner.",
        });
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  const opsiVarian = varian.map((v) => ({ nilai: v.id, label: v.nama }));

  return (
    <div className={gaya.formulir} role="group" aria-label={owner ? "Isi harga" : "Ajukan harga ke Owner"}>
      <p className={gaya.samar}>
        Harga dalam rupiah penuh per satuan jual. Rentang pertama tiap varian dimulai dari MOQ, rentang berikutnya
        bersambung, dan batas atas dikosongkan untuk &ldquo;ke atas&rdquo;.{" "}
        {owner ? "Harga dari Owner langsung tercatat disetujui." : "Harga baru berlaku setelah disetujui Owner."}
      </p>
      {baris.map((b, i) => (
        <div key={b.kunci} className={gayaKatalog.barisTingkat} role="group" aria-label={`Rentang ${String(i + 1)}`}>
          <KolomPilihan
            label="Varian"
            opsi={opsiVarian}
            value={b.idVarian}
            onChange={(e) => {
              ubahBaris(b.kunci, "idVarian", e.target.value);
            }}
          />
          <KolomTeks
            label="Jumlah dari"
            inputMode="numeric"
            value={b.jumlahMin}
            onChange={(e) => {
              ubahBaris(b.kunci, "jumlahMin", e.target.value);
            }}
          />
          <KolomTeks
            label="Sampai (kosong = ke atas)"
            inputMode="numeric"
            value={b.jumlahMaks}
            onChange={(e) => {
              ubahBaris(b.kunci, "jumlahMaks", e.target.value);
            }}
          />
          <KolomTeks
            label="Harga per satuan"
            awalan="Rp"
            inputMode="numeric"
            value={b.harga}
            onChange={(e) => {
              ubahBaris(b.kunci, "harga", e.target.value);
            }}
          />
          {baris.length > 1 ? (
            <TombolTeks
              onClick={() => {
                setBaris((lama) => lama.filter((x) => x.kunci !== b.kunci));
              }}
            >
              Hapus rentang
            </TombolTeks>
          ) : null}
        </div>
      ))}
      {galat.baris !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.baris}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolTeks
          onClick={() => {
            setBaris((lama) => [
              ...lama,
              {
                kunci: urut,
                idVarian: varian[0]?.id ?? "",
                jumlahMin: "",
                jumlahMaks: "",
                harga: "",
              },
            ]);
            setUrut(urut + 1);
          }}
        >
          Tambah rentang
        </TombolTeks>
      </div>
      <div className={gayaKatalog.kisiDua}>
        <KolomTeks
          label="Berlaku mulai"
          type="date"
          min={hariIni}
          value={berlaku}
          onChange={(e) => {
            setBerlaku(e.target.value);
          }}
        />
        <KolomTeks
          label="Alasan atau dasar harga"
          value={alasan}
          maxLength={500}
          pesanGalat={galat.alasan}
          onChange={(e) => {
            setAlasan(e.target.value);
          }}
        />
      </div>
      {galat.umum !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.umum}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolKedua
          onClick={() => {
            setTerbuka(false);
            setGalat({});
          }}
        >
          Batal
        </TombolKedua>
        <TombolUtama onClick={simpan} memuat={memproses}>
          {owner ? "Simpan harga" : "Kirim ke Owner"}
        </TombolUtama>
      </div>
    </div>
  );
}
