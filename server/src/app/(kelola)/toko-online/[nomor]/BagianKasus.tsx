"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { bacaRupiah, teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import {
  skemaJenisKasus,
  skemaPermintaanKasus,
  skemaPermintaanSelesaiKasus,
  type JenisKasus,
  type KasusPesanan,
  type StafPelaku,
} from "@/kontrak/toko-staf/kontrak";
import { LABEL_JENIS_KASUS, LABEL_STATUS_KASUS } from "@/modul/toko/staf";
import { aksiBukaKasus, aksiSelesaikanKasus } from "../aksi-toko-online";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

const PETUNJUK_JENIS: Record<JenisKasus, string> = {
  KURANG_BAYAR: "Dana masuk kurang dari tagihan. Minta pelanggan melunasi kekurangan lalu verifikasi bersama.",
  LEBIH_BAYAR: "Dana masuk lebih dari tagihan. Kelebihan dikembalikan atau dipakai untuk pelunasan sesuai kesepakatan.",
  BAYAR_GANDA: "Pelanggan membayar dua kali untuk tagihan yang sama.",
  PEMBATALAN:
    "Pesanan dibatalkan. DP tidak dikembalikan bila pembatalan dari pelanggan (G2); pengecualian hanya dengan persetujuan Owner.",
  REFUND:
    "Pengembalian dana menunggu persetujuan Owner. Transfer ke rekening atas nama pelanggan, bukan dari laci kasir.",
};

/** Siapa boleh menyelesaikan kasus; sama dengan aturan di server (`selesaikanKasus`). */
function alasanTidakBolehSelesai(k: KasusPesanan, pelaku: StafPelaku): string | null {
  if (pelaku.peran !== "OWNER" && pelaku.peran !== "MANAGER") return "Kasus diselesaikan Manager atau Owner.";
  if (k.jenis === "REFUND" && pelaku.peran !== "OWNER") return "Refund hanya disetujui Owner.";
  if (pelaku.peran !== "OWNER" && k.dibuka.oleh.id === pelaku.id) return "Kasus yang Anda buka diselesaikan orang lain.";
  return null;
}

export function BagianKasus({
  nomor,
  kasus,
  pelaku,
}: {
  nomor: string;
  kasus: readonly KasusPesanan[];
  pelaku: StafPelaku;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [memproses, mulai] = useTransition();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [bukaForm, setBukaForm] = useState(false);
  const [jenis, setJenis] = useState<JenisKasus>("KURANG_BAYAR");
  const [nominal, setNominal] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [diselesaikan, setDiselesaikan] = useState<KasusPesanan | null>(null);
  const [penyelesaian, setPenyelesaian] = useState("");
  const [galatSelesai, setGalatSelesai] = useState<string | undefined>();

  function simpanKasus(): void {
    const angka = bacaRupiah(nominal);
    const isi = skemaPermintaanKasus.safeParse({
      kunciIdempotensi: kunci,
      jenis,
      nominalRp: angka.diterima ? angka.nilai : null,
      keterangan,
    });
    if (!isi.success) {
      const baru: Partial<Record<string, string>> = {};
      for (const isu of isi.error.issues) baru[String(isu.path.at(0) ?? "umum")] ??= isu.message;
      setGalat(baru);
      return;
    }
    mulai(async () => {
      const jawaban = await aksiBukaKasus(nomor, isi.data);
      if (jawaban.ok) {
        tampilkan({ pesan: `Kasus ${LABEL_JENIS_KASUS[jenis].toLowerCase()} dibuka.` });
        setKunci(crypto.randomUUID());
        setBukaForm(false);
        setNominal("");
        setKeterangan("");
        setGalat({});
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  function selesaikan(k: KasusPesanan): void {
    const isi = skemaPermintaanSelesaiKasus.safeParse({ kunciIdempotensi: kunci, penyelesaian });
    if (!isi.success) {
      setGalatSelesai(isi.error.issues.at(0)?.message);
      return;
    }
    mulai(async () => {
      const jawaban = await aksiSelesaikanKasus(nomor, k.id, isi.data);
      if (jawaban.ok) {
        tampilkan({ pesan: `Kasus ${k.id} selesai.` });
        setKunci(crypto.randomUUID());
        setDiselesaikan(null);
        setPenyelesaian("");
        setGalatSelesai(undefined);
      } else {
        setGalatSelesai(jawaban.galat.pesan);
      }
    });
  }

  return (
    <>
      {kasus.length === 0 ? <p className={gaya.samar}>Tidak ada kasus untuk pesanan ini.</p> : null}
      {kasus.map((k) => {
        const alasan = alasanTidakBolehSelesai(k, pelaku);
        return (
          <Kartu key={k.id} className={gayaToko.kartuPembayaran}>
            <div className={gayaToko.kepalaKartu}>
              <span className={gaya.judulBaris}>
                {k.id} · {LABEL_JENIS_KASUS[k.jenis]}
                {k.nominalRp !== null ? ` · ${teksRupiah(k.nominalRp)}` : ""}
              </span>
              <ChipWarna
                warna={k.status === "SELESAI" ? "selesai" : k.status === "TERBUKA" ? "bermasalah" : "menunggu"}
                label={LABEL_STATUS_KASUS[k.status]}
              />
            </div>
            <p>{k.keterangan}</p>
            <p className={gaya.samar}>
              Dibuka {k.dibuka.oleh.nama} · {waktuSingkat(k.dibuka.pada)}
            </p>
            {k.selesai !== null ? (
              <p className={gaya.samar}>
                Selesai {k.selesai.oleh.nama} · {waktuSingkat(k.selesai.pada)}: {k.selesai.penyelesaian}
              </p>
            ) : alasan === null ? (
              <div className={gaya.aksiBaris}>
                <TombolKedua
                  onClick={() => {
                    setDiselesaikan(k);
                    setGalatSelesai(undefined);
                  }}
                >
                  {k.jenis === "REFUND" ? "Setujui dan selesaikan" : "Selesaikan kasus"}
                </TombolKedua>
              </div>
            ) : (
              <p className={gaya.samar}>{alasan}</p>
            )}
          </Kartu>
        );
      })}

      {bukaForm ? (
        <Kartu className={gayaToko.kartuPembayaran}>
          <div className={gaya.formulir}>
            <KolomPilihan
              label="Jenis kasus"
              value={jenis}
              opsi={skemaJenisKasus.options.map((j) => ({ nilai: j, label: LABEL_JENIS_KASUS[j] }))}
              keterangan={PETUNJUK_JENIS[jenis]}
              onChange={(e) => {
                setJenis(skemaJenisKasus.parse(e.target.value));
              }}
            />
            {jenis === "PEMBATALAN" ? null : (
              <KolomTeks
                label="Nominal"
                awalan="Rp"
                inputMode="numeric"
                value={nominal}
                pesanGalat={galat.nominalRp}
                onChange={(e) => {
                  setNominal(e.target.value);
                }}
              />
            )}
            <KolomTeks
              label="Keterangan"
              value={keterangan}
              maxLength={1000}
              pesanGalat={galat.keterangan}
              onChange={(e) => {
                setKeterangan(e.target.value);
              }}
            />
            {galat.umum !== undefined ? (
              <p className={gaya.pesanGalat} role="alert">
                {galat.umum}
              </p>
            ) : null}
            <div className={gaya.aksiBaris}>
              <TombolUtama onClick={simpanKasus} memuat={memproses}>
                Buka kasus
              </TombolUtama>
              <TombolKedua
                onClick={() => {
                  setBukaForm(false);
                }}
              >
                Batal
              </TombolKedua>
            </div>
          </div>
        </Kartu>
      ) : (
        <div className={gaya.aksiBaris}>
          <TombolKedua
            onClick={() => {
              setBukaForm(true);
            }}
          >
            Buka kasus baru
          </TombolKedua>
        </div>
      )}

      <DialogKonfirmasi
        terbuka={diselesaikan !== null}
        judul={diselesaikan === null ? "" : `Selesaikan ${diselesaikan.id}?`}
        isi="Tulis bagaimana kasus diselesaikan. Penyelesaian tercatat atas nama Anda dan tidak bisa diubah."
        labelKonfirmasi="Selesaikan"
        memuat={memproses}
        onBatal={() => {
          setDiselesaikan(null);
        }}
        onKonfirmasi={() => {
          if (diselesaikan !== null) selesaikan(diselesaikan);
        }}
      >
        <KolomTeks
          label="Penyelesaian"
          value={penyelesaian}
          maxLength={1000}
          pesanGalat={galatSelesai}
          onChange={(e) => {
            setPenyelesaian(e.target.value);
          }}
        />
      </DialogKonfirmasi>
    </>
  );
}
