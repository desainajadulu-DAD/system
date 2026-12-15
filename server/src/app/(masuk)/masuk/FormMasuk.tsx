"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition, type SyntheticEvent, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { KolomTeks } from "@/komponen/Kolom";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { skemaNomorHp, skemaPermintaanDuaLangkah } from "@/kontrak/akses/kontrak";
import { kelompokkanRahasia } from "@/modul/akses/masuk-web";
import type { PendaftaranDuaLangkah } from "./_data/repositori-masuk";
import { aksiDaftarDuaLangkah, aksiMasuk, aksiVerifikasiDuaLangkah } from "./aksi-masuk";
import gaya from "./masuk.module.css";

const KUNCI_NOMOR = "dad-nomor-masuk";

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
  const [ingat, setIngat] = useState(false);
  const [bantuan, setBantuan] = useState(false);
  const [penyimpananGagal, setPenyimpananGagal] = useState(false);

  function simpanNomor(nomor: string): void {
    try {
      if (nomor) localStorage.setItem(KUNCI_NOMOR, nomor);
      else localStorage.removeItem(KUNCI_NOMOR);
      setPenyimpananGagal(false);
    } catch {
      setPenyimpananGagal(true);
    }
  }

  const [nomorHp, setNomorHp] = useState("");
  const [kataSandi, setKataSandi] = useState("");
  const [lihatSandi, setLihatSandi] = useState(false);
  const [kode, setKode] = useState("");
  const [sudahSimpan, setSudahSimpan] = useState(false);
  const [galat, setGalat] = useState<{ pesan: string; kolom?: "nomor" | "sandi" | "kode" } | null>(null);
  const [memproses, mulai] = useTransition();

  const pulihkanNomor = useCallback((input: HTMLInputElement | null) => {
    if (!input || input.value) return;
    try {
      const nomor = localStorage.getItem(KUNCI_NOMOR);
      if (nomor && skemaNomorHp.safeParse(nomor).success) {
        setNomorHp(nomor);
        setIngat(true);
      }
    } catch {
      setPenyimpananGagal(true);
    }
  }, []);

  function kembaliKeAwal(pesan?: string): void {
    setLangkah({ jenis: "kredensial" });
    setLihatSandi(false);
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
      if (ingat) simpanNomor(nomorHp.trim());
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
        <div className={gaya.sambutan}>
          <h1>Selamat Datang <span>Kembali.</span></h1>
          <p className={gaya.keterangan}>Masuk ke ruang kerja kreatif Anda.</p>
        </div>
        {pesanUmum !== null ? (
          <p className={gaya.galat} role="alert">
            {pesanUmum}
          </p>
        ) : null}
        <KolomTeks
          label="Nomor HP"
          ikonLabel={<Ikon nama="telepon" ukuran={17} />}
          ref={pulihkanNomor}
          type="tel"
          inputMode="tel"
          autoComplete="username"
          petunjuk="Masukkan nomor HP Anda"
          value={nomorHp}
          maxLength={20}
          pesanGalat={galatKolom("nomor")}
          onChange={(e) => {
            setNomorHp(e.target.value);
          }}
        />
        <KolomTeks
          label="Kata sandi"
          ikonLabel={<Ikon nama="gembok" ukuran={17} />}
          akhiran={
            <button
              type="button"
              className={gaya.mata}
              onClick={() => { setLihatSandi(!lihatSandi); }}
              aria-label={lihatSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              <Ikon nama={lihatSandi ? "lihat" : "sembunyikan"} ukuran={20} />
            </button>
          }
          type={lihatSandi ? "text" : "password"}
          autoComplete="current-password"
          petunjuk="Masukkan kata sandi"
          value={kataSandi}
          maxLength={200}
          pesanGalat={galatKolom("sandi")}
          onChange={(e) => {
            setKataSandi(e.target.value);
          }}
        />
        <div className={gaya.opsi}>
          <label className={gaya.centang}>
            <input
              type="checkbox"
              checked={ingat}
              disabled={memproses}
              onChange={(e) => {
                setIngat(e.target.checked);
                if (!e.target.checked) simpanNomor("");
              }}
            />
            Ingat nomor HP
          </label>
          <button type="button" aria-expanded={bantuan} onClick={() => { setBantuan(!bantuan); }}>
            Lupa kata sandi?
          </button>
        </div>
        {bantuan && <p className={gaya.info}>Hubungi Owner untuk mengatur ulang kata sandi atau membuka akun terkunci.</p>}
        {penyimpananGagal && <p role="status" className={gaya.info}>Penyimpanan nomor di perangkat ini tidak tersedia.</p>}
        <div className={gaya.tombolPenuh}>
          <TombolUtama type="submit" ikon="masuk" memuat={memproses}>
            Masuk
          </TombolUtama>
        </div>
        <p className={gaya.bantuan}><Ikon nama="pelindung" ukuran={19} />Gunakan akun pribadi Anda.</p>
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
        <h1 className={gaya.subjudul}>Siapkan aplikasi autentikator</h1>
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
      <h1 className={gaya.subjudul}>Verifikasi dua langkah</h1>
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
