"use client";

import { useState, useSyncExternalStore, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { skemaPermintaanBuatPengguna } from "@/kontrak/pengguna/kontrak";
import { aksiBuatPengguna } from "../aksi-pengguna";
import { OPSI_PERAN } from "../_data/label-pengguna";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

interface Isian {
  nama: string;
  nomorHp: string;
  peran: string;
}

type GalatKolom = Partial<Record<keyof Isian, string>>;

const KOSONG: Isian = { nama: "", nomorHp: "", peran: "" };
const KUNCI_DRAF = "dad:draf:pengguna-baru";
const OPSI_PILIH_PERAN = [{ nilai: "", label: "Pilih peran" }, ...OPSI_PERAN];

/* Draf disimpan di sessionStorage tab ini saja: tidak terkirim ke server dan hilang saat tab ditutup. */
function bacaDrafMentah(): string | null {
  return sessionStorage.getItem(KUNCI_DRAF);
}

function langgananDraf(beritahu: () => void): () => void {
  window.addEventListener("storage", beritahu);
  return () => {
    window.removeEventListener("storage", beritahu);
  };
}

function uraikanDraf(mentah: string | null): Isian | null {
  if (mentah === null) return null;
  try {
    const data = JSON.parse(mentah) as Partial<Isian>;
    return { nama: data.nama ?? "", nomorHp: data.nomorHp ?? "", peran: data.peran ?? "" };
  } catch {
    return null;
  }
}

function galatDariSkema(isian: Isian): GalatKolom {
  const hasil = skemaPermintaanBuatPengguna.safeParse({ ...isian, nama: isian.nama.trim() });
  if (hasil.success) return {};
  const galat: GalatKolom = {};
  for (const isu of hasil.error.issues) {
    const kunci = isu.path[0];
    if ((kunci === "nama" || kunci === "nomorHp" || kunci === "peran") && galat[kunci] === undefined) {
      galat[kunci] = kunci === "peran" ? "Pilih peran akun ini." : isu.message;
    }
  }
  return galat;
}

interface AkunBaru {
  id: string;
  nama: string;
  kataSandiSementara: string;
}

function PanelBerhasil({ akun, onSelesai, onTambahLagi }: { akun: AkunBaru; onSelesai: () => void; onTambahLagi: () => void }): ReactNode {
  const [tersalin, setTersalin] = useState(false);
  return (
    <Kartu>
      <div className={gaya.formulir} role="status" data-testid="akun-dibuat">
        <h2 className={gayaKelola.judulBagian}>Akun {akun.nama} sudah dibuat</h2>
        <p className={gaya.pesanInfo}>
          Kata sandi sementara ini hanya ditampilkan sekali. Berikan langsung kepada {akun.nama}, jangan lewat grup obrolan.
        </p>
        <div className={gaya.kotakSandi}>
          <code data-testid="kata-sandi-sementara">{akun.kataSandiSementara}</code>
          <TombolKedua
            ikon={tersalin ? "centang" : undefined}
            onClick={() => {
              void navigator.clipboard.writeText(akun.kataSandiSementara).then(() => {
                setTersalin(true);
              });
            }}
          >
            {tersalin ? "Tersalin" : "Salin"}
          </TombolKedua>
        </div>
        <div className={gaya.aksiBaris}>
          <TombolUtama onClick={onSelesai}>Buka akun {akun.nama}</TombolUtama>
          <TombolTeks onClick={onTambahLagi}>Tambah pengguna lain</TombolTeks>
        </div>
      </div>
    </Kartu>
  );
}

function Formulir({ awal, dariDraf, onUlang }: { awal: Isian; dariDraf: boolean; onUlang: () => void }): ReactNode {
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<GalatKolom>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [akunBaru, setAkunBaru] = useState<AkunBaru | null>(null);
  const [menyimpan, mulai] = useTransition();
  const kotor = akunBaru === null && (isian.nama !== awal.nama || isian.nomorHp !== awal.nomorHp || isian.peran !== awal.peran);
  const { dialog, keluar } = useJagaPerubahan({
    kotor,
    onSimpanDraf: () => {
      sessionStorage.setItem(KUNCI_DRAF, JSON.stringify(isian));
    },
  });

  function ubah(kunci: keyof Isian, nilai: string): void {
    setIsian((lama) => ({ ...lama, [kunci]: nilai }));
    if (galat[kunci] !== undefined) setGalat((lama) => ({ ...lama, [kunci]: undefined }));
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const galatBaru = galatDariSkema(isian);
    setGalat(galatBaru);
    setGalatUmum(null);
    if (Object.keys(galatBaru).length > 0) return;
    const isi = skemaPermintaanBuatPengguna.parse({ ...isian, nama: isian.nama.trim() });
    mulai(async () => {
      const hasil = await aksiBuatPengguna(isi);
      if (hasil.ok) {
        sessionStorage.removeItem(KUNCI_DRAF);
        setAkunBaru({
          id: hasil.data.pengguna.id,
          nama: hasil.data.pengguna.nama,
          kataSandiSementara: hasil.data.kataSandiSementara,
        });
      } else if (hasil.galat.kode === "NOMOR_HP_SUDAH_DIPAKAI") {
        setGalat({ nomorHp: hasil.galat.pesan });
      } else {
        setGalatUmum(hasil.galat.pesan);
      }
    });
  }

  if (akunBaru !== null) {
    return (
      <PanelBerhasil
        akun={akunBaru}
        onSelesai={() => {
          keluar(`/pengguna/${akunBaru.id}`);
        }}
        onTambahLagi={onUlang}
      />
    );
  }

  return (
    <Kartu>
      <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label="Pengguna baru">
        {dariDraf ? (
          <p className={gaya.pesanInfo}>
            Draf yang Anda simpan sebelumnya dipulihkan.{" "}
            <TombolTeks
              onClick={() => {
                sessionStorage.removeItem(KUNCI_DRAF);
                window.dispatchEvent(new StorageEvent("storage", { key: KUNCI_DRAF }));
              }}
            >
              Hapus draf
            </TombolTeks>
          </p>
        ) : null}
        <KolomTeks
          label="Nama"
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
          label="Nomor HP"
          name="nomorHp"
          inputMode="tel"
          autoComplete="off"
          petunjuk="08…"
          keterangan="Dipakai untuk masuk. Satu nomor HP hanya untuk satu akun."
          value={isian.nomorHp}
          onChange={(e) => {
            ubah("nomorHp", e.target.value.replace(/[\s-]/g, ""));
          }}
          pesanGalat={galat.nomorHp}
          required
        />
        <KolomPilihan
          label="Peran"
          name="peran"
          opsi={OPSI_PILIH_PERAN}
          keterangan="Peran menentukan menu dan data yang bisa dibuka."
          value={isian.peran}
          onChange={(e) => {
            ubah("peran", e.target.value);
          }}
          pesanGalat={galat.peran}
          required
        />
        {galatUmum !== null ? (
          <p className={gaya.pesanGalat} role="alert">
            {galatUmum}
          </p>
        ) : null}
        <div className={gaya.aksiBaris}>
          <TombolUtama type="submit" memuat={menyimpan}>
            Buat akun
          </TombolUtama>
        </div>
        {dialog}
      </form>
    </Kartu>
  );
}

/**
 * Formulir akun baru (AKS-01). Meninggalkan formulir yang sudah diisi memunculkan "Buang perubahan?"
 * dengan pilihan Simpan draf (bagian 3.2). Draf dipulihkan saat formulir dibuka lagi di tab yang sama.
 */
export function FormPenggunaBaru(): ReactNode {
  // Di server dan saat hidrasi draf belum terbaca (null); setelah itu formulir dibuat ulang berisi draf.
  const drafMentah = useSyncExternalStore(langgananDraf, bacaDrafMentah, () => null);
  const draf = uraikanDraf(drafMentah);
  // Naik setiap "Tambah pengguna lain" agar formulir dibuat ulang dalam keadaan kosong.
  const [putaran, setPutaran] = useState(0);
  return (
    <Formulir
      key={`${drafMentah ?? "kosong"}-${String(putaran)}`}
      awal={draf ?? KOSONG}
      dariDraf={draf !== null}
      onUlang={() => {
        setPutaran((n) => n + 1);
      }}
    />
  );
}
