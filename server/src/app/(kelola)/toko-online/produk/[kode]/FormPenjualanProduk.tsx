"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import { skemaPermintaanUbahProdukToko, type ProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import { aksiUbahProdukToko } from "../../aksi-pengaturan-toko";
import gaya from "../../../_umum/layar.module.css";
import gayaToko from "../../toko-online.module.css";

type JenisAturan = "BELUM" | "PENUH" | "DP";

/** Cara jual, aturan bayar, dan harga tambahan opsi; hanya Owner (N31). */
export function FormPenjualanProduk({ produk, dpMinimalPersen }: { produk: ProdukTokoStaf; dpMinimalPersen: number }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [jenisJual, setJenisJual] = useState(produk.jenisJual);
  const [aturan, setAturan] = useState<JenisAturan>(produk.aturanBayar?.jenis ?? "BELUM");
  const [dpPersen, setDpPersen] = useState(produk.aturanBayar?.jenis === "DP" ? String(produk.aturanBayar.dpBp / 100) : "");
  const [harga, setHarga] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(produk.opsi.flatMap((o) => o.pilihan.map((x) => [`${o.kode}/${x.kode}`, x.tambahanRp]))),
  );
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  // Penjaga "Buang perubahan?" saat isian berubah tetapi belum disimpan.
  const potret = JSON.stringify({ jenisJual, aturan, dpPersen, harga });
  const [potretAwal, setPotretAwal] = useState(potret);
  const { dialog } = useJagaPerubahan({ kotor: potret !== potretAwal || alasan !== "" });

  function simpan(): void {
    const aturanBayar =
      aturan === "BELUM"
        ? null
        : aturan === "PENUH"
          ? { jenis: "PENUH" as const }
          : { jenis: "DP" as const, dpBp: Math.round(Number(dpPersen) * 100) };
    const periksa = skemaPermintaanUbahProdukToko.safeParse({
      kunciIdempotensi: kunci,
      perubahan: {
        bagian: "PENJUALAN",
        jenisJual,
        aturanBayar,
        hargaTambahan: produk.opsi.flatMap((o) =>
          o.pilihan.map((x) => ({
            kodeOpsi: o.kode,
            kodePilihan: x.kode,
            tambahanRp: harga[`${o.kode}/${x.kode}`] ?? null,
          })),
        ),
      },
      alasan,
    });
    if (!periksa.success) {
      setGalat(periksa.error.issues.at(0)?.message ?? "Isian belum benar.");
      return;
    }
    mulai(async () => {
      const jawaban = await aksiUbahProdukToko(produk.kode, periksa.data);
      if (jawaban.ok) {
        setGalat(null);
        setAlasan("");
        setPotretAwal(potret);
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: "Cara jual dan aturan bayar tersimpan." });
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label="Penjualan produk toko">
      {dialog}
      <div className={gayaToko.kisiDua}>
        <KolomPilihan
          label="Cara jual"
          value={jenisJual}
          opsi={[
            { nilai: "PENAWARAN", label: "Lewat penawaran" },
            { nilai: "SIAP_BELI", label: "Siap beli (checkout)" },
          ]}
          onChange={(e) => {
            setJenisJual(e.target.value === "SIAP_BELI" ? "SIAP_BELI" : "PENAWARAN");
          }}
        />
        <KolomPilihan
          label="Aturan bayar"
          value={aturan}
          opsi={[
            { nilai: "BELUM", label: "Belum diatur" },
            { nilai: "PENUH", label: "Bayar penuh" },
            { nilai: "DP", label: "DP lalu pelunasan" },
          ]}
          onChange={(e) => {
            setAturan(e.target.value as JenisAturan);
          }}
        />
        {aturan === "DP" ? (
          <KolomTeks
            label="Besar DP (%)"
            type="number"
            inputMode="numeric"
            value={dpPersen}
            keterangan={`Minimal ${String(dpMinimalPersen)}% sesuai pengaturan sistem.`}
            onChange={(e) => {
              setDpPersen(e.target.value);
            }}
          />
        ) : null}
      </div>
      {produk.opsi.length > 0 ? (
        <fieldset className={gayaToko.grupIsian}>
          <legend>Harga tambahan pilihan</legend>
          <p className={gaya.samar}>Kosongkan bila belum ditetapkan; isi 0 bila tanpa tambahan.</p>
          {produk.opsi.map((o) => (
            <div key={o.kode} className={gayaToko.kisiDua} role="group" aria-label={`Harga opsi ${o.nama}`}>
              {o.pilihan.map((x) => (
                <KolomRupiah
                  key={x.kode}
                  label={`${o.nama}: ${x.nama}`}
                  nilai={harga[`${o.kode}/${x.kode}`] ?? null}
                  onNilaiBerubah={(n) => {
                    setHarga((lama) => ({
                      ...lama,
                      [`${o.kode}/${x.kode}`]: n,
                    }));
                  }}
                />
              ))}
            </div>
          ))}
        </fieldset>
      ) : (
        <p className={gaya.samar}>Produk ini belum punya opsi, jadi tidak ada harga tambahan.</p>
      )}
      <KolomTeks
        label="Alasan perubahan"
        value={alasan}
        maxLength={500}
        keterangan="Wajib. Tercatat di jejak audit."
        onChange={(e) => {
          setAlasan(e.target.value);
        }}
      />
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama onClick={simpan} memuat={memproses}>
          Simpan cara jual
        </TombolUtama>
      </div>
    </div>
  );
}
