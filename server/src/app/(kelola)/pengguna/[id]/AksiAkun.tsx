"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { HasilApi } from "@/contoh/jenis";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolBahaya, TombolKedua } from "@/komponen/Tombol";
import type { DetailPengguna } from "@/kontrak/pengguna/kontrak";
import { adalahPeranInternal } from "../../_umum/menu-peran";
import {
  aksiBlokirPengguna,
  aksiBukaBlokirPengguna,
  aksiCabutSesiPengguna,
  aksiNonaktifkanPengguna,
  aksiUbahPengguna,
} from "../aksi-pengguna";
import { OPSI_PERAN } from "../_data/label-pengguna";
import gaya from "../../_umum/layar.module.css";

type Dialog = "ubah" | "blokir" | "buka" | "nonaktif" | null;

const ALASAN_AKUN_SENDIRI = "Akun Anda sendiri tidak bisa diblokir, dinonaktifkan, atau diubah perannya.";

/**
 * Tindakan Owner pada satu akun (AKS-04, AKS-07). Blokir, buka blokir, dan nonaktifkan wajib beralasan
 * dan tercatat di jejak audit; cabut sesi mengeluarkan semua perangkat tanpa memblokir akun.
 */
export function AksiAkun({ akun, akunSendiri }: { akun: DetailPengguna; akunSendiri: boolean }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  const [nama, setNama] = useState(akun.nama);
  const [peran, setPeran] = useState<string>(akun.peran);

  function jalankan(aksi: () => Promise<HasilApi<DetailPengguna>>, pesanBerhasil: string): void {
    setGalat(null);
    mulai(async () => {
      const hasil = await aksi();
      setDialog(null);
      if (hasil.ok) tampilkan({ pesan: pesanBerhasil });
      else setGalat(hasil.galat.pesan);
    });
  }

  const tutup = (): void => {
    setDialog(null);
  };
  const nonaktif = akun.status === "NONAKTIF";

  return (
    <>
      <div className={gaya.aksiBaris}>
        <TombolKedua
          onClick={() => {
            setNama(akun.nama);
            setPeran(akun.peran);
            setDialog("ubah");
          }}
        >
          Ubah nama atau peran
        </TombolKedua>
        {akun.status === "DIBLOKIR" ? (
          <TombolKedua
            onClick={() => {
              setDialog("buka");
            }}
          >
            Buka blokir
          </TombolKedua>
        ) : (
          <TombolBahaya
            nonaktif={akunSendiri || nonaktif}
            alasanNonaktif={akunSendiri ? ALASAN_AKUN_SENDIRI : "Akun nonaktif tidak bisa diblokir."}
            onClick={() => {
              setDialog("blokir");
            }}
          >
            Blokir akun
          </TombolBahaya>
        )}
        <TombolBahaya
          nonaktif={akunSendiri || nonaktif}
          alasanNonaktif={akunSendiri ? ALASAN_AKUN_SENDIRI : "Akun sudah nonaktif."}
          onClick={() => {
            setDialog("nonaktif");
          }}
        >
          Nonaktifkan
        </TombolBahaya>
      </div>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}

      <DialogKonfirmasi
        terbuka={dialog === "ubah"}
        judul={`Ubah akun ${akun.nama}`}
        labelKonfirmasi="Simpan"
        memuat={memproses}
        onBatal={tutup}
        onKonfirmasi={() => {
          const peranBaru = adalahPeranInternal(peran) ? peran : akun.peran;
          jalankan(() => aksiUbahPengguna(akun.id, { nama: nama.trim(), peran: peranBaru }), "Perubahan akun tersimpan.");
        }}
      >
        <KolomTeks
          label="Nama"
          value={nama}
          onChange={(e) => {
            setNama(e.target.value);
          }}
          pesanGalat={nama.trim() === "" ? "Nama wajib diisi." : undefined}
        />
        <KolomPilihan
          label="Peran"
          opsi={OPSI_PERAN}
          value={peran}
          nonaktif={akunSendiri}
          alasanNonaktif={ALASAN_AKUN_SENDIRI}
          onChange={(e) => {
            setPeran(e.target.value);
          }}
        />
      </DialogKonfirmasi>

      <DialogBerbahaya
        terbuka={dialog === "blokir"}
        judul={`Blokir akun ${akun.nama}?`}
        isi="Semua perangkatnya langsung keluar dan tidak bisa masuk lagi sampai blokir dibuka. Alasan tercatat di jejak audit."
        labelKonfirmasi="Blokir"
        memuat={memproses}
        onBatal={tutup}
        onKonfirmasi={(alasan) => {
          jalankan(() => aksiBlokirPengguna(akun.id, alasan), `Akun ${akun.nama} diblokir.`);
        }}
      />

      <DialogBerbahaya
        terbuka={dialog === "buka"}
        judul={`Buka blokir ${akun.nama}?`}
        isi="Akun bisa dipakai masuk lagi. Alasan tercatat di jejak audit."
        labelKonfirmasi="Buka blokir"
        memuat={memproses}
        onBatal={tutup}
        onKonfirmasi={(alasan) => {
          jalankan(() => aksiBukaBlokirPengguna(akun.id, alasan), `Blokir akun ${akun.nama} dibuka.`);
        }}
      />

      <DialogBerbahaya
        terbuka={dialog === "nonaktif"}
        judul={`Nonaktifkan ${akun.nama}?`}
        isi="Untuk karyawan yang sudah keluar. Akun tidak dihapus agar riwayat transaksinya tetap utuh, tetapi tidak bisa dipakai masuk lagi."
        labelKonfirmasi="Nonaktifkan"
        memuat={memproses}
        onBatal={tutup}
        onKonfirmasi={(alasan) => {
          jalankan(() => aksiNonaktifkanPengguna(akun.id, alasan), `Akun ${akun.nama} dinonaktifkan.`);
        }}
      />
    </>
  );
}

/** Tombol keluarkan semua perangkat di bagian daftar sesi. */
export function TombolCabutSesi({ akun }: { akun: DetailPengguna }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [terbuka, setTerbuka] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  return (
    <>
      <TombolKedua
        nonaktif={akun.sesiAktif === 0}
        alasanNonaktif="Tidak ada perangkat yang sedang masuk."
        onClick={() => {
          setTerbuka(true);
        }}
      >
        Keluarkan semua perangkat
      </TombolKedua>
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}
      <DialogKonfirmasi
        terbuka={terbuka}
        judul="Keluarkan semua perangkat?"
        isi={`${akun.nama} harus masuk lagi di setiap HP. Akun tidak diblokir.`}
        labelKonfirmasi="Keluarkan"
        memuat={memproses}
        onBatal={() => {
          setTerbuka(false);
        }}
        onKonfirmasi={() => {
          setGalat(null);
          mulai(async () => {
            const hasil = await aksiCabutSesiPengguna(akun.id);
            setTerbuka(false);
            if (hasil.ok) tampilkan({ pesan: `Semua perangkat ${akun.nama} sudah dikeluarkan.` });
            else setGalat(hasil.galat.pesan);
          });
        }}
      />
    </>
  );
}
