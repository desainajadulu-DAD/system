"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import type { BatasUnggah } from "@/kontrak/berkas/kontrak";
import { Ikon } from "@/komponen/ikon";
import gu from "../unggah.module.css";

interface Kiriman {
  id: number;
  nama: string;
  ukuran: number;
  persen: number;
  batal: () => void;
}

const PESAN_GAGAL = "gagal terkirim. Periksa koneksi lalu coba lagi.";

export function teksUkuran(byte: number): string {
  if (byte >= 1_000_000) return `${(Math.round(byte / 100_000) / 10).toLocaleString("id-ID")} MB`;
  return `${String(Math.max(1, Math.round(byte / 1000)))} KB`;
}

/** Pemeriksaan cepat di HP; server tetap memeriksa isi berkas yang sebenarnya. */
function alasanDitolak(f: File, batas: BatasUnggah): string | null {
  if (!(batas.tipeDiizinkan as readonly string[]).includes(f.type)) {
    return `${f.name}: jenis berkas tidak diterima. Gunakan JPG, PNG, WEBP, atau PDF.`;
  }
  if (f.size === 0) return `${f.name}: berkas kosong.`;
  if (f.size > batas.ukuranMaksimalByte) {
    return `${f.name}: berkas terlalu besar (maksimal ${teksUkuran(batas.ukuranMaksimalByte)}).`;
  }
  return null;
}

/** Kirim satu berkas dengan kemajuan; `XMLHttpRequest` dipakai karena `fetch` belum melaporkan kemajuan unggah. */
function kirimBerkas(kode: string, f: File, onPersen: (p: number) => void): { selesai: Promise<string | null>; batal: () => void } {
  const xhr = new XMLHttpRequest();
  const selesai = new Promise<string | null>((terima) => {
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onPersen(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        terima(null);
        return;
      }
      let pesan = `${f.name} ${PESAN_GAGAL}`;
      try {
        pesan = (JSON.parse(xhr.responseText) as { pesan?: string }).pesan ?? pesan;
      } catch {
        // respons bukan JSON: pakai pesan umum
      }
      terima(pesan);
    };
    xhr.onerror = () => { terima(`${f.name} ${PESAN_GAGAL}`); };
    xhr.onabort = () => { terima(null); };
  });
  xhr.open("POST", `/api/v1/tautan/${encodeURIComponent(kode)}/unggah`);
  xhr.setRequestHeader("Content-Type", f.type);
  xhr.setRequestHeader("X-Nama-Berkas", encodeURIComponent(f.name));
  xhr.send(f);
  return { selesai, batal: () => { xhr.abort(); } };
}

/** Area unggah, daftar yang sedang dikirim, dan galat per berkas (rancangan Stitch TASK-050). */
export function PanelUnggah({
  kode,
  batas,
  sisa,
  alasanTutup,
}: {
  kode: string;
  batas: BatasUnggah;
  /** Jumlah berkas yang masih boleh dikirim. */
  sisa: number;
  alasanTutup: string | null;
}): ReactNode {
  const router = useRouter();
  const masukan = useRef<HTMLInputElement>(null);
  const [kiriman, setKiriman] = useState<Kiriman[]>([]);
  const [galat, setGalat] = useState<string[]>([]);
  const [seret, setSeret] = useState(false);
  const nomor = useRef(0);
  const tertutup = alasanTutup !== null;

  async function proses(daftar: File[]): Promise<void> {
    const pesan: string[] = [];
    const lolos: File[] = [];
    for (const f of daftar) {
      const alasan = alasanDitolak(f, batas);
      if (alasan !== null) pesan.push(alasan);
      else if (lolos.length >= sisa) pesan.push(`${f.name}: melebihi batas ${String(batas.jumlahMaksimal)} file untuk satu pesanan.`);
      else lolos.push(f);
    }
    setGalat(pesan);
    let adaBerhasil = false;
    // Dikirim satu per satu agar koneksi HP yang lambat tidak terbagi dan urutan sama dengan pilihan pelanggan.
    for (const f of lolos) {
      const id = ++nomor.current;
      const k = kirimBerkas(kode, f, (persen) => {
        setKiriman((s) => s.map((x) => (x.id === id ? { ...x, persen } : x)));
      });
      setKiriman((s) => [...s, { id, nama: f.name, ukuran: f.size, persen: 0, batal: k.batal }]);
      const hasil = await k.selesai;
      setKiriman((s) => s.filter((x) => x.id !== id));
      if (hasil === null) adaBerhasil = true;
      else setGalat((g) => [...g, hasil]);
    }
    if (adaBerhasil) router.refresh();
  }

  function pilih(): void {
    if (!tertutup) masukan.current?.click();
  }

  function jatuhkan(e: DragEvent<HTMLButtonElement>): void {
    e.preventDefault();
    setSeret(false);
    if (!tertutup) void proses([...e.dataTransfer.files]);
  }

  return (
    <>
      {tertutup ? (
        <p className={gu.galatBaris} role="status">
          <Ikon nama="galat" ukuran={20} />
          <span>{alasanTutup}</span>
        </p>
      ) : (
        <button
          type="button"
          className={gu.areaUnggah}
          data-seret={seret ? "ya" : "tidak"}
          onClick={pilih}
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => { setSeret(false); }}
          onDrop={jatuhkan}
        >
          <span className={gu.ikonAwan}>
            <Ikon nama="unggah" ukuran={28} />
          </span>
          Ketuk untuk memilih file
          <span className={gu.petunjuk}>atau seret file ke sini</span>
        </button>
      )}
      <input
        ref={masukan}
        type="file"
        multiple
        hidden
        accept={batas.tipeDiizinkan.join(",")}
        aria-label="Pilih file desain"
        onChange={(e) => {
          const daftar = [...(e.target.files ?? [])];
          e.target.value = "";
          void proses(daftar);
        }}
      />

      {kiriman.length === 0 ? null : (
        <section aria-labelledby="judul-dikirim">
          <h2 id="judul-dikirim" className={gu.judulBagian}>
            Sedang dikirim
          </h2>
          <ul className={gu.daftarBerkas} aria-live="polite">
            {kiriman.map((k) => (
              <li key={k.id} className={gu.barisBerkas}>
                <span className={gu.ikonBerkas}>
                  <Ikon nama="unggah" ukuran={20} />
                </span>
                <span className={gu.namaBerkas}>
                  <strong>{k.nama}</strong>
                  <span className={gu.petunjuk}>
                    {teksUkuran(k.ukuran)} · {k.persen}%
                  </span>
                  <span className={gu.bilah} role="progressbar" aria-valuenow={k.persen} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${String(k.persen)}%` }} />
                  </span>
                </span>
                <button type="button" className={gu.tombolIkon} onClick={k.batal} aria-label={`Batalkan ${k.nama}`}>
                  <Ikon nama="tutup" ukuran={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {galat.map((g, i) => (
        <p key={i} className={gu.galatBaris} role="alert">
          <Ikon nama="galat" ukuran={20} />
          <span>{g}</span>
        </p>
      ))}
    </>
  );
}
