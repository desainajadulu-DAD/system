"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolUtama } from "@/komponen/Tombol";
import {
  skemaPermintaanUbahPengaturanToko,
  type BagianPengaturan,
  type PengaturanToko,
  type PermintaanUbahPengaturanToko,
} from "@/kontrak/toko-pengaturan/kontrak";
import { LABEL_BAGIAN } from "@/modul/toko/pengaturan-toko";
import { atauNull } from "../_data/bentuk-produk-toko";
import { LABEL_TIPE_BERKAS } from "../_data/label-pengaturan-toko";
import { aksiUbahPengaturanToko } from "../aksi-pengaturan-toko";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

type Perubahan = PermintaanUbahPengaturanToko["perubahan"];
const TIPE = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

/** Angka bulat dari isian; kosong = `null`, bukan angka = `NaN` (ditolak skema). */
function angkaAtauNull(teks: string): number | null {
  const t = teks.trim();
  return t === "" ? null : Number(t);
}

function Centang({ label, nilai, ubah }: { label: string; nilai: boolean; ubah: (v: boolean) => void }): ReactNode {
  return (
    <label className={gayaToko.centang}>
      <input
        type="checkbox"
        checked={nilai}
        onChange={(e) => {
          ubah(e.target.checked);
        }}
      />
      {label}
    </label>
  );
}

/** Isian satu kolom teks yang boleh kosong ("Belum diatur"). */
function Isian(props: {
  label: string;
  nilai: string;
  ubah: (v: string) => void;
  keterangan?: string;
  maks?: number;
  jenis?: "text" | "tel" | "email" | "url" | "number";
}): ReactNode {
  return (
    <KolomTeks
      label={props.label}
      value={props.nilai}
      type={props.jenis ?? "text"}
      inputMode={props.jenis === "number" || props.jenis === "tel" ? "numeric" : undefined}
      maxLength={props.maks}
      keterangan={props.keterangan ?? "Kosongkan bila belum ada."}
      onChange={(e) => {
        props.ubah(e.target.value);
      }}
    />
  );
}

/** Formulir satu bagian pengaturan toko; nilai kosong dikirim sebagai `null` dan tampil "Belum diatur". */
export function FormBagianPengaturan({
  pengaturan,
  bagian,
}: {
  pengaturan: PengaturanToko;
  bagian: BagianPengaturan;
}): ReactNode {
  const { tampilkan } = useSnackbar();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();

  const k = pengaturan.identitasKontak;
  const [kontak, setKontak] = useState({
    nama: k.nama,
    keterangan: k.keterangan,
    whatsapp: k.whatsapp ?? "",
    email: k.email ?? "",
    alamat: k.alamat ?? "",
    jamOperasional: k.jamOperasional ?? "",
    tautanPeta: k.tautanPeta ?? "",
  });
  const [ambil, setAmbil] = useState(pengaturan.pengambilan);
  const u = pengaturan.unggahan;
  const [unggahan, setUnggahan] = useState({
    ukuranMb: u.ukuranMaksimalByte === null ? "" : String(u.ukuranMaksimalByte / 1_000_000),
    jumlah: String(u.jumlahMaksimal),
    tipe: u.tipeDiizinkan,
  });
  const b = pengaturan.pembayaran;
  const [bayar, setBayar] = useState({
    bank: b.transfer?.bank ?? "",
    nomorRekening: b.transfer?.nomorRekening ?? "",
    atasNama: b.transfer?.atasNama ?? "",
    namaMerchant: b.qris?.namaMerchant ?? "",
    nmid: b.qris?.nmid ?? "",
    gambarUrl: b.qris?.gambarUrl ?? "",
    batasJam: b.batasWaktuBayarJam === null ? "" : String(b.batasWaktuBayarJam),
  });
  const [checkout, setCheckout] = useState(pengaturan.checkout);

  /** Tiga isian satu kelompok: semua kosong = `null`, sebagian terisi = galat. */
  // Penjaga "Buang perubahan?" saat isian berubah tetapi belum disimpan.
  const potret = JSON.stringify({ kontak, ambil, unggahan, bayar, checkout });
  const [potretAwal, setPotretAwal] = useState(potret);
  const { dialog } = useJagaPerubahan({ kotor: potret !== potretAwal || alasan !== "" });

  function kelompok<T extends Record<string, string>>(isi: T, nama: string): T | null | string {
    const terisi = Object.values(isi).filter((v) => v.trim() !== "").length;
    if (terisi === 0) return null;
    if (terisi < Object.keys(isi).length) return `Lengkapi semua isian ${nama} atau kosongkan semuanya.`;
    return Object.fromEntries(Object.entries(isi).map(([a, v]) => [a, v.trim()])) as T;
  }

  function buatPerubahan(): Perubahan | string {
    switch (bagian) {
      case "IDENTITAS_KONTAK":
        return {
          bagian,
          nilai: {
            nama: kontak.nama.trim(),
            keterangan: kontak.keterangan.trim(),
            whatsapp: atauNull(kontak.whatsapp),
            email: atauNull(kontak.email),
            alamat: atauNull(kontak.alamat),
            jamOperasional: atauNull(kontak.jamOperasional),
            tautanPeta: atauNull(kontak.tautanPeta),
          },
        };
      case "PENGAMBILAN":
        return { bagian, nilai: ambil };
      case "UNGGAHAN": {
        const mb = angkaAtauNull(unggahan.ukuranMb);
        return {
          bagian,
          nilai: {
            ukuranMaksimalByte: mb === null ? null : Math.round(mb * 1_000_000),
            jumlahMaksimal: Number(unggahan.jumlah),
            tipeDiizinkan: TIPE.filter((t) => unggahan.tipe.includes(t)),
          },
        };
      }
      case "PEMBAYARAN": {
        const transfer = kelompok(
          {
            bank: bayar.bank,
            nomorRekening: bayar.nomorRekening,
            atasNama: bayar.atasNama,
          },
          "rekening",
        );
        const qris = kelompok(
          {
            namaMerchant: bayar.namaMerchant,
            nmid: bayar.nmid,
            gambarUrl: bayar.gambarUrl,
          },
          "QRIS",
        );
        if (typeof transfer === "string") return transfer;
        if (typeof qris === "string") return qris;
        return {
          bagian,
          nilai: {
            transfer,
            qris,
            batasWaktuBayarJam: angkaAtauNull(bayar.batasJam),
          },
        };
      }
      case "CHECKOUT":
        return { bagian, nilai: checkout };
    }
  }

  function simpan(): void {
    const perubahan = buatPerubahan();
    if (typeof perubahan === "string") {
      setGalat(perubahan);
      return;
    }
    const periksa = skemaPermintaanUbahPengaturanToko.safeParse({
      kunciIdempotensi: kunci,
      perubahan,
      alasan,
    });
    if (!periksa.success) {
      setGalat(periksa.error.issues.at(0)?.message ?? "Isian belum benar.");
      return;
    }
    mulai(async () => {
      const jawaban = await aksiUbahPengaturanToko(periksa.data);
      if (jawaban.ok) {
        setGalat(null);
        setAlasan("");
        setPotretAwal(potret);
        setKunci(crypto.randomUUID());
        tampilkan({
          pesan: `${LABEL_BAGIAN[bagian]} tersimpan dan tercatat di riwayat.`,
        });
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label={`Ubah ${LABEL_BAGIAN[bagian]}`}>
      {dialog}
      {bagian === "IDENTITAS_KONTAK" ? (
        <div className={gayaToko.kisiDua}>
          <Isian
            label="Nama toko"
            nilai={kontak.nama}
            maks={100}
            keterangan="Wajib diisi."
            ubah={(v) => {
              setKontak({ ...kontak, nama: v });
            }}
          />
          <Isian
            label="Keterangan singkat"
            nilai={kontak.keterangan}
            maks={200}
            keterangan="Wajib diisi."
            ubah={(v) => {
              setKontak({ ...kontak, keterangan: v });
            }}
          />
          <Isian
            label="WhatsApp resmi"
            jenis="tel"
            nilai={kontak.whatsapp}
            maks={15}
            keterangan="Diawali 08 atau 628. Kosongkan bila belum ada."
            ubah={(v) => {
              setKontak({ ...kontak, whatsapp: v });
            }}
          />
          <Isian
            label="Email"
            jenis="email"
            nilai={kontak.email}
            maks={200}
            ubah={(v) => {
              setKontak({ ...kontak, email: v });
            }}
          />
          <Isian
            label="Alamat pengambilan"
            nilai={kontak.alamat}
            maks={300}
            ubah={(v) => {
              setKontak({ ...kontak, alamat: v });
            }}
          />
          <Isian
            label="Jam operasional"
            nilai={kontak.jamOperasional}
            maks={200}
            ubah={(v) => {
              setKontak({ ...kontak, jamOperasional: v });
            }}
          />
          <Isian
            label="Tautan Google Maps"
            jenis="url"
            nilai={kontak.tautanPeta}
            maks={500}
            ubah={(v) => {
              setKontak({ ...kontak, tautanPeta: v });
            }}
          />
        </div>
      ) : null}

      {bagian === "PENGAMBILAN" ? (
        <fieldset className={gayaToko.grupIsian}>
          <legend>Cara pesanan sampai ke pelanggan</legend>
          <Centang
            label="Ambil di tempat"
            nilai={ambil.ambilDiTempat}
            ubah={(v) => {
              setAmbil({ ...ambil, ambilDiTempat: v });
            }}
          />
          <Centang
            label="Dikirim"
            nilai={ambil.kirim}
            ubah={(v) => {
              setAmbil({ ...ambil, kirim: v });
            }}
          />
          <p className={gaya.samar}>Ongkos kirim dan area layanan belum diatur, jadi pengiriman dihitung lewat WhatsApp.</p>
        </fieldset>
      ) : null}

      {bagian === "UNGGAHAN" ? (
        <>
          <div className={gayaToko.kisiDua}>
            <Isian
              label="Ukuran maksimal per berkas (MB)"
              jenis="number"
              nilai={unggahan.ukuranMb}
              ubah={(v) => {
                setUnggahan({ ...unggahan, ukuranMb: v });
              }}
            />
            <Isian
              label="Jumlah berkas maksimal"
              jenis="number"
              nilai={unggahan.jumlah}
              keterangan="1–20 berkas per pesanan."
              ubah={(v) => {
                setUnggahan({ ...unggahan, jumlah: v });
              }}
            />
          </div>
          <fieldset className={gayaToko.grupIsian}>
            <legend>Jenis berkas yang diterima</legend>
            {TIPE.map((t) => (
              <Centang
                key={t}
                label={LABEL_TIPE_BERKAS[t] ?? t}
                nilai={unggahan.tipe.includes(t)}
                ubah={(v) => {
                  setUnggahan({
                    ...unggahan,
                    tipe: v ? [...unggahan.tipe, t] : unggahan.tipe.filter((x) => x !== t),
                  });
                }}
              />
            ))}
          </fieldset>
        </>
      ) : null}

      {bagian === "PEMBAYARAN" ? (
        <>
          <p className={gaya.pesanInfo} role="note">
            Isi hanya dengan rekening dan QRIS resmi DAD. Jangan menulis PIN, kata sandi bank, OTP, atau kredensial merchant di
            sini. Hanya transfer bank dan QRIS yang tersedia.
          </p>
          <fieldset className={gayaToko.grupIsian}>
            <legend>Rekening transfer</legend>
            <div className={gayaToko.kisiDua}>
              <Isian
                label="Nama bank"
                nilai={bayar.bank}
                maks={60}
                ubah={(v) => {
                  setBayar({ ...bayar, bank: v });
                }}
              />
              <Isian
                label="Nomor rekening"
                jenis="tel"
                nilai={bayar.nomorRekening}
                maks={20}
                keterangan="Hanya angka. Kosongkan bila belum ada."
                ubah={(v) => {
                  setBayar({ ...bayar, nomorRekening: v });
                }}
              />
              <Isian
                label="Atas nama"
                nilai={bayar.atasNama}
                maks={100}
                ubah={(v) => {
                  setBayar({ ...bayar, atasNama: v });
                }}
              />
            </div>
          </fieldset>
          <fieldset className={gayaToko.grupIsian}>
            <legend>QRIS</legend>
            <div className={gayaToko.kisiDua}>
              <Isian
                label="Nama merchant"
                nilai={bayar.namaMerchant}
                maks={100}
                ubah={(v) => {
                  setBayar({ ...bayar, namaMerchant: v });
                }}
              />
              <Isian
                label="NMID"
                nilai={bayar.nmid}
                maks={40}
                ubah={(v) => {
                  setBayar({ ...bayar, nmid: v });
                }}
              />
              <Isian
                label="Alamat gambar QRIS"
                nilai={bayar.gambarUrl}
                maks={500}
                keterangan="Unggah gambar QRIS tersedia di tahap backend."
                ubah={(v) => {
                  setBayar({ ...bayar, gambarUrl: v });
                }}
              />
            </div>
          </fieldset>
          <Isian
            label="Batas waktu bayar (jam)"
            jenis="number"
            nilai={bayar.batasJam}
            keterangan="1–720 jam. Kosongkan bila belum ditetapkan."
            ubah={(v) => {
              setBayar({ ...bayar, batasJam: v });
            }}
          />
        </>
      ) : null}

      {bagian === "CHECKOUT" ? (
        <>
          <KolomPilihan
            label="Mode checkout"
            value={checkout.mode}
            opsi={[
              {
                nilai: "DEMO",
                label: "DEMO (pesanan uji coba, tidak diproses)",
              },
              { nilai: "PRODUKSI", label: "Produksi (pesanan sungguhan)" },
            ]}
            keterangan="Mode produksi hanya bisa dibuka bila semua syarat terpenuhi."
            onChange={(e) => {
              setCheckout({
                ...checkout,
                mode: e.target.value === "PRODUKSI" ? "PRODUKSI" : "DEMO",
              });
            }}
          />
          <Centang
            label="Checkout dibuka"
            nilai={checkout.dibuka}
            ubah={(v) => {
              setCheckout({ ...checkout, dibuka: v });
            }}
          />
        </>
      ) : null}

      <KolomTeks
        label="Alasan perubahan"
        value={alasan}
        maxLength={500}
        keterangan="Wajib. Tercatat di riwayat dan jejak audit."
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
          {`Simpan ${LABEL_BAGIAN[bagian].toLowerCase()}`}
        </TombolUtama>
      </div>
    </div>
  );
}
