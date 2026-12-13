"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type SyntheticEvent, type ReactNode } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { skemaNomorHp, skemaPermintaanDuaLangkah } from "@/kontrak/akses/kontrak";
import { kelompokkanRahasia } from "@/modul/akses/masuk-web";
import type { PendaftaranDuaLangkah } from "./_data/repositori-masuk";
import { aksiDaftarDuaLangkah, aksiMasuk, aksiVerifikasiDuaLangkah } from "./aksi-masuk";
import gaya from "./masuk.module.css";

type Langkah =
  | { jenis: "kredensial" }
  | { jenis: "kode"; tokenTantangan: string; belumAktif: boolean }
  | { jenis: "pendaftaran"; tokenTantangan: string; data: PendaftaranDuaLangkah };

/**
 * Formulir masuk web manajemen (TASK-143): nomor HP dan kata sandi, lalu verifikasi dua langkah untuk Owner dan
 * Manager (AKS-03). Pesan galat berasal dari kontrak akses; nomor tak dikenal dan kata sandi salah dibalas sama.
 */
export function FormMasuk({ lanjut }: { lanjut?: string }): ReactNode {
  const router = useRouter();
  const [langkah, setLangkah] = useState<Langkah>({ jenis: "kredensial" });
  const [nomorHp, setNomorHp] = useState("");
  const [kataSandi, setKataSandi] = useState("");
  const [lihatSandi, setLihatSandi] = useState(false);
  const [kode, setKode] = useState("");
  const [sudahSimpan, setSudahSimpan] = useState(false);
  const [galat, setGalat] = useState<{ pesan: string; kolom?: "nomor" | "sandi" | "kode" } | null>(null);
  const [memproses, mulai] = useTransition();

  function kembaliKeAwal(pesan?: string): void {
    setLangkah({ jenis: "kredensial" });
    setKode("");
    setKataSandi("");
    setGalat(pesan === undefined ? null : { pesan });
  }

  function kirimKredensial(e: SyntheticEvent): void {
    e.preventDefault();
    if (!skemaNomorHp.safeParse(nomorHp.trim()).success) {
      setGalat({ pesan: "Nomor HP harus diawali 08, 628, atau +628.", kolom: "nomor" });
      return;
    }
    if (kataSandi === "") {
      setGalat({ pesan: "Isi kata sandi.", kolom: "sandi" });
      return;
    }
    mulai(async () => {
      const hasil = await aksiMasuk(nomorHp, kataSandi, lanjut);
      if (!hasil.ok) {
        setKataSandi("");
        setGalat({ pesan: hasil.galat.pesan });
        return;
      }
      setGalat(null);
      if (hasil.data.langkah === "selesai") {
        router.replace(hasil.data.tujuan);
        return;
      }
      setKataSandi("");
      setLangkah({ jenis: "kode", tokenTantangan: hasil.data.tokenTantangan, belumAktif: false });
    });
  }

  function kirimKode(e: SyntheticEvent, tokenTantangan: string): void {
    e.preventDefault();
    const cek = skemaPermintaanDuaLangkah.safeParse({ tokenTantangan, kode });
    if (!cek.success) {
      setGalat({ pesan: cek.error.issues.at(0)?.message ?? "Kode verifikasi tidak sah.", kolom: "kode" });
      return;
    }
    mulai(async () => {
      const hasil = await aksiVerifikasiDuaLangkah(tokenTantangan, cek.data.kode, lanjut);
      if (hasil.ok) {
        router.replace(hasil.data.tujuan);
        return;
      }
      setKode("");
      const k = hasil.galat.kode;
      if (k === "TANTANGAN_KEDALUWARSA" || k === "AKUN_TERKUNCI" || k === "AKUN_DIBLOKIR" || k === "AKUN_NONAKTIF") {
        kembaliKeAwal(hasil.galat.pesan);
      } else if (k === "DUA_LANGKAH_BELUM_AKTIF") {
        setLangkah({ jenis: "kode", tokenTantangan, belumAktif: true });
        setGalat({ pesan: hasil.galat.pesan });
      } else {
        setGalat({ pesan: hasil.galat.pesan, kolom: "kode" });
      }
    });
  }

  function mulaiPendaftaran(tokenTantangan: string): void {
    mulai(async () => {
      const hasil = await aksiDaftarDuaLangkah(tokenTantangan);
      if (!hasil.ok) {
        if (hasil.galat.kode === "TANTANGAN_KEDALUWARSA") kembaliKeAwal(hasil.galat.pesan);
        else setGalat({ pesan: hasil.galat.pesan });
        return;
      }
      setGalat(null);
      setSudahSimpan(false);
      setLangkah({ jenis: "pendaftaran", tokenTantangan, data: hasil.data });
    });
  }

  const pesanUmum = galat !== null && galat.kolom === undefined ? galat.pesan : null;
  const galatKolom = (k: "nomor" | "sandi" | "kode"): string | undefined => (galat?.kolom === k ? galat.pesan : undefined);

  if (langkah.jenis === "kredensial") {
    return (
      <form className={gaya.formulir} onSubmit={kirimKredensial} noValidate aria-label="Masuk">
        {pesanUmum !== null ? (
          <p className={gaya.galat} role="alert">
            {pesanUmum}
          </p>
        ) : null}
        <KolomTeks
          label="Nomor HP"
          type="tel"
          inputMode="tel"
          autoComplete="username"
          petunjuk="Contoh: 081234567890"
          value={nomorHp}
          maxLength={20}
          pesanGalat={galatKolom("nomor")}
          onChange={(e) => {
            setNomorHp(e.target.value);
          }}
        />
        <KolomTeks
          label="Kata sandi"
          type={lihatSandi ? "text" : "password"}
          autoComplete="current-password"
          value={kataSandi}
          maxLength={200}
          pesanGalat={galatKolom("sandi")}
          onChange={(e) => {
            setKataSandi(e.target.value);
          }}
        />
        <label className={gaya.centang}>
          <input
            type="checkbox"
            checked={lihatSandi}
            onChange={(e) => {
              setLihatSandi(e.target.checked);
            }}
          />
          Tampilkan kata sandi
        </label>
        <div className={gaya.tombolPenuh}>
          <TombolUtama type="submit" memuat={memproses}>
            Masuk
          </TombolUtama>
        </div>
        <p className={gaya.keterangan}>Lupa kata sandi atau akun terkunci? Hubungi Owner untuk mengatur ulang akun Anda.</p>
      </form>
    );
  }

  if (langkah.jenis === "pendaftaran") {
    const { data, tokenTantangan } = langkah;
    return (
      <form
        className={gaya.formulir}
        onSubmit={(e) => {
          kirimKode(e, tokenTantangan);
        }}
        noValidate
        aria-label="Daftarkan aplikasi autentikator"
      >
        <ol className={gaya.langkah}>
          <li>Buka aplikasi autentikator di HP Anda (misalnya Google Authenticator atau Microsoft Authenticator).</li>
          <li>
            Pilih tambah akun, lalu masukkan kunci penyiapan di bawah ini. Di HP ini, Anda juga bisa{" "}
            <a className={gaya.tautan} href={data.uriOtpauth}>
              membuka langsung di aplikasi autentikator
            </a>
            .
          </li>
          <li>Ketik kode 6 angka yang muncul di aplikasi.</li>
        </ol>
        <p className={gaya.kunci} aria-label="Kunci penyiapan">
          {kelompokkanRahasia(data.rahasia)}
        </p>
        <section aria-labelledby="judul-cadangan">
          <h2 id="judul-cadangan" className={gaya.subjudul}>
            Kode cadangan (hanya ditampilkan sekali)
          </h2>
          <p className={gaya.keterangan}>
            Simpan di tempat aman. Tiap kode hanya bisa dipakai satu kali bila HP autentikator hilang.
          </p>
          <ul className={gaya.daftarCadangan}>
            {data.kodeCadangan.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </section>
        <label className={gaya.centang}>
          <input
            type="checkbox"
            checked={sudahSimpan}
            onChange={(e) => {
              setSudahSimpan(e.target.checked);
            }}
          />
          Saya sudah menyimpan kode cadangan
        </label>
        <KolomTeks
          label="Kode dari aplikasi autentikator"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={kode}
          maxLength={9}
          nonaktif={!sudahSimpan}
          alasanNonaktif="Simpan kode cadangan dulu."
          pesanGalat={galatKolom("kode")}
          onChange={(e) => {
            setKode(e.target.value);
          }}
        />
        {pesanUmum !== null ? (
          <p className={gaya.galat} role="alert">
            {pesanUmum}
          </p>
        ) : null}
        <div className={gaya.tombolPenuh}>
          <TombolUtama type="submit" memuat={memproses} nonaktif={!sudahSimpan}>
            Aktifkan dan masuk
          </TombolUtama>
        </div>
        <TombolTeks
          onClick={() => {
            kembaliKeAwal();
          }}
        >
          Batal, kembali ke awal
        </TombolTeks>
      </form>
    );
  }

  const { tokenTantangan, belumAktif } = langkah;
  return (
    <form
      className={gaya.formulir}
      onSubmit={(e) => {
        kirimKode(e, tokenTantangan);
      }}
      noValidate
      aria-label="Verifikasi dua langkah"
    >
      <p className={gaya.keterangan}>
        Akun Owner dan Manager wajib verifikasi dua langkah. Ketik kode 6 angka dari aplikasi autentikator, atau kode cadangan
        bila HP autentikator hilang.
      </p>
      {pesanUmum !== null ? (
        <p className={belumAktif ? gaya.info : gaya.galat} role="alert">
          {pesanUmum}
        </p>
      ) : null}
      {belumAktif ? (
        <div className={gaya.tombolPenuh}>
          <TombolUtama
            memuat={memproses}
            onClick={() => {
              mulaiPendaftaran(tokenTantangan);
            }}
          >
            Daftarkan aplikasi autentikator
          </TombolUtama>
        </div>
      ) : (
        <>
          <KolomTeks
            label="Kode verifikasi"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={kode}
            maxLength={9}
            pesanGalat={galatKolom("kode")}
            onChange={(e) => {
              setKode(e.target.value);
            }}
          />
          <div className={gaya.tombolPenuh}>
            <TombolUtama type="submit" memuat={memproses}>
              Verifikasi
            </TombolUtama>
          </div>
        </>
      )}
      <TombolTeks
        onClick={() => {
          kembaliKeAwal();
        }}
      >
        Batal, kembali ke awal
      </TombolTeks>
    </form>
  );
}
