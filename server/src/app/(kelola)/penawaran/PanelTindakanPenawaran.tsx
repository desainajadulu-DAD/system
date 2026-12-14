"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import type { DetailPenawaranWeb } from "./_data/repositori-penawaran";
import { aksiBuatPesanan, aksiKirimPenawaran, aksiTautanBaruPenawaran, aksiVersiBaruPenawaran } from "./aksi-penawaran";
import gaya from "./penawaran.module.css";

type Dialog = "kirim" | "versi" | "tautan" | "pesanan";

/** Versi yang bisa dibuat versi barunya: terkirim, ditolak, atau kedaluwarsa, dan harus versi terakhir (PNW-04). */
const BOLEH_VERSI_BARU = new Set(["TERKIRIM", "DITOLAK", "KEDALUWARSA"]);

/**
 * Tindakan penawaran (PNW-04, PNW-07, PSN-01): kirim ke pelanggan, buat pesanan dari penawaran yang disetujui,
 * unduh PDF, salin atau ganti tautan pelanggan, dan versi baru. Syaratnya dari server; tombol yang belum bisa
 * dipakai tampil nonaktif dengan alasannya. Satu kunci idempotensi per dialog yang dibuka.
 */
export function PanelTindakanPenawaran({ detail }: { detail: DetailPenawaranWeb }): ReactNode {
  const { penawaran: p, konteks, hak, demo } = detail;
  const router = useRouter();
  const { tampilkan } = useSnackbar();
  const [dialog, setDialog] = useState<{ jenis: Dialog; kunci: string } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [judul, setJudul] = useState(`${p.pelanggan.namaUsaha ?? p.pelanggan.nama} – ${p.nomor}`);
  const [tenggat, setTenggat] = useState("");
  const [memproses, mulai] = useTransition();
  const versiTerbaru = konteks.versi.at(0);
  const terbaru = versiTerbaru === undefined || versiTerbaru.id === p.id;

  const buka = (jenis: Dialog): void => {
    setGalat(null);
    setDialog({ jenis, kunci: crypto.randomUUID() });
  };
  const tutup = (): void => {
    setDialog(null);
  };

  function jalankan<T>(kerja: () => Promise<{ ok: true; data: T } | { ok: false; galat: { pesan: string } }>, berhasil: (data: T) => void): void {
    mulai(async () => {
      const hasil = await kerja();
      setDialog(null);
      if (hasil.ok) {
        setGalat(null);
        berhasil(hasil.data);
      } else {
        setGalat(hasil.galat.pesan);
      }
    });
  }

  async function salinTautan(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      tampilkan({ pesan: "Tautan pelanggan disalin." });
    } catch {
      setGalat("Tautan tidak bisa disalin otomatis. Salin dari kotak tautan di bawah.");
    }
  }

  // Buat pesanan baru tampil setelah penawaran terkirim: nonaktif selama menunggu jawaban pelanggan.
  const bisaBuatPesanan = hak.buatPesanan && konteks.pesanan === null && (p.status === "TERKIRIM" || p.status === "DISETUJUI");
  const alasanPesanan = p.status === "DISETUJUI" ? undefined : "Menunggu jawaban pelanggan.";
  const tampilKirim = hak.kelola && (p.status === "DRAF" || p.status === "MENUNGGU_PERSETUJUAN_INTERNAL");
  const tampilVersi = hak.kelola && terbaru && BOLEH_VERSI_BARU.has(p.status);
  // Tombol utama: langkah berikutnya yang paling mungkin dipakai.
  const TombolPesanan = !tampilKirim && p.status === "DISETUJUI" ? TombolUtama : TombolKedua;

  return (
    <div className={gaya.daftarTindakan}>
      {galat === null ? null : (
        <p role="alert" className={gaya.pesanGalat}>
          {galat}
        </p>
      )}
      {!terbaru ? (
        <p className={gaya.catatanVersi}>
          Ini versi lama.{" "}
          <Link href={`/penawaran/${encodeURIComponent(versiTerbaru.id)}`}>Buka versi {versiTerbaru.versi}</Link>
        </p>
      ) : null}
      {tampilKirim ? (
        <TombolUtama
          type="button"
          nonaktif={!p.bolehDikirim}
          alasanNonaktif={p.alasanTidakBisaDikirim ?? undefined}
          onClick={() => { buka("kirim"); }}
        >
          Kirim ke pelanggan
        </TombolUtama>
      ) : null}
      {konteks.pesanan !== null ? (
        <Link href={`/pesanan/${encodeURIComponent(konteks.pesanan.id)}`} className={gaya.tautanPesanan}>
          Buka pesanan {konteks.pesanan.nomor}
        </Link>
      ) : bisaBuatPesanan && terbaru ? (
        <TombolPesanan type="button" nonaktif={p.status !== "DISETUJUI"} alasanNonaktif={alasanPesanan} onClick={() => { buka("pesanan"); }}>
          Buat pesanan
        </TombolPesanan>
      ) : null}
      {demo ? (
        <TombolKedua type="button" ikon="unduh" nonaktif alasanNonaktif="PDF tersedia setelah layar tersambung ke server (data contoh).">
          Unduh PDF
        </TombolKedua>
      ) : (
        <a href={`/api/v1/penawaran/${encodeURIComponent(p.id)}/pdf`} target="_blank" rel="noopener" className={gaya.tombolTautan}>
          Unduh PDF
        </a>
      )}
      {p.tautan === null ? null : (
        <>
          <TombolKedua type="button" onClick={() => { void salinTautan(p.tautan?.url ?? ""); }}>
            Salin tautan pelanggan
          </TombolKedua>
          <p className={gaya.kotakTautan} data-testid="tautan-pelanggan">
            {p.tautan.url}
          </p>
          {hak.kelola ? (
            <TombolKedua type="button" onClick={() => { buka("tautan"); }}>
              Ganti tautan pelanggan
            </TombolKedua>
          ) : null}
        </>
      )}
      {tampilVersi ? (
        <TombolKedua type="button" onClick={() => { buka("versi"); }}>
          Buat versi baru
        </TombolKedua>
      ) : null}

      {dialog?.jenis === "kirim" ? (
        <DialogKonfirmasi
          terbuka
          judul="Kirim penawaran ke pelanggan?"
          isi={`${p.nomor} versi ${String(p.versi)} dikunci dan tautan pelanggan dibuat. Perubahan berikutnya lewat versi baru.`}
          labelKonfirmasi="Ya, kirim"
          memuat={memproses}
          onKonfirmasi={() => {
            jalankan(
              () => aksiKirimPenawaran(p.id, { kunciIdempotensi: dialog.kunci }),
              () => { tampilkan({ pesan: `${p.nomor} terkirim. Salin tautannya untuk pelanggan.` }); },
            );
          }}
          onBatal={tutup}
        />
      ) : null}
      {dialog?.jenis === "versi" ? (
        <DialogKonfirmasi
          terbuka
          judul="Buat versi baru?"
          isi={`Isi versi ${String(p.versi)} disalin menjadi draf versi ${String(p.versi + 1)}. Versi lama tetap tersimpan dan bisa dibaca.`}
          labelKonfirmasi="Buat versi baru"
          memuat={memproses}
          onKonfirmasi={() => {
            jalankan(
              () => aksiVersiBaruPenawaran(p.id, { kunciIdempotensi: dialog.kunci }),
              (baru) => {
                tampilkan({ pesan: `Versi ${String(baru.versi)} ${baru.nomor} dibuat.` });
                router.push(`/penawaran/${encodeURIComponent(baru.id)}`);
              },
            );
          }}
          onBatal={tutup}
        />
      ) : null}
      {dialog?.jenis === "tautan" ? (
        <DialogBerbahaya
          terbuka
          judul="Ganti tautan pelanggan?"
          isi="Tautan lama langsung tidak bisa dibuka. Tulis alasannya; alasan tercatat di jejak audit."
          labelKonfirmasi="Ganti tautan"
          memuat={memproses}
          onKonfirmasi={(alasan) => {
            jalankan(
              () => aksiTautanBaruPenawaran(p.id, { kunciIdempotensi: dialog.kunci, alasan }),
              () => { tampilkan({ pesan: "Tautan baru dibuat. Kirim ulang ke pelanggan." }); },
            );
          }}
          onBatal={tutup}
        />
      ) : null}
      {dialog?.jenis === "pesanan" ? (
        <DialogKonfirmasi
          terbuka
          judul="Buat pesanan dari penawaran ini?"
          isi={`Item, harga, dan termin ${p.nomor} versi ${String(p.versi)} disalin ke pesanan. Pesanan menunggu DP terverifikasi sebelum dikerjakan.`}
          labelKonfirmasi="Buat pesanan"
          memuat={memproses}
          onKonfirmasi={() => {
            if (judul.trim().length < 2) {
              setGalat("Judul pesanan minimal 2 huruf.");
              return;
            }
            jalankan(
              () =>
                aksiBuatPesanan(konteks.penawaranId, {
                  kunciIdempotensi: dialog.kunci,
                  judul: judul.trim(),
                  tenggat: tenggat === "" ? null : tenggat,
                  penanggungJawabId: null,
                  catatan: null,
                }),
              (pesanan) => { tampilkan({ pesan: `Pesanan ${pesanan.nomor} dibuat.` }); },
            );
          }}
          onBatal={tutup}
        >
          <div className={gaya.formDialog}>
            <KolomTeks label="Judul pesanan" value={judul} maxLength={200} onChange={(e) => { setJudul(e.currentTarget.value); }} />
            <KolomTeks
              label="Tenggat"
              type="date"
              keterangan="Kosongkan bila belum dijadwalkan."
              value={tenggat}
              onChange={(e) => { setTenggat(e.currentTarget.value); }}
            />
            <p className={gaya.samar}>Penanggung jawab: Anda. Bisa diganti di pesanan.</p>
          </div>
        </DialogKonfirmasi>
      ) : null}
    </div>
  );
}
