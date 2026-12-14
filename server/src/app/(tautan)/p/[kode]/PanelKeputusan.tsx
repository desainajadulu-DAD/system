"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { skemaPermintaanKeputusanPelanggan } from "@/kontrak/tautan-penawaran/kontrak";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import gaya from "../penawaran.module.css";

const ALASAN_CEPAT = ["Harga terlalu tinggi", "Waktu pengerjaan terlalu lama", "Ingin ubah spesifikasi", "Lainnya"] as const;
const PESAN_GAGAL = "Keputusan belum terkirim. Periksa koneksi lalu coba lagi.";

type Dialog = null | "setuju" | "tolak";

/** Tombol Setujui dan Tolak tetap di bawah layar (rancangan Stitch TASK-033). */
export function PanelKeputusan({ kode, versi }: { kode: string; versi: number }): ReactNode {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [alasan, setAlasan] = useState("");
  const [cepat, setCepat] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [galatAlasan, setGalatAlasan] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  function teksAlasan(): string {
    const tambahan = alasan.trim();
    if (cepat === null || cepat === "Lainnya") return tambahan;
    return tambahan === "" ? cepat : `${cepat}. ${tambahan}`;
  }

  async function kirim(keputusan: "SETUJU" | "TOLAK"): Promise<void> {
    const permintaan = skemaPermintaanKeputusanPelanggan.safeParse({
      versi,
      keputusan,
      alasan: keputusan === "TOLAK" ? teksAlasan() : null,
    });
    if (!permintaan.success) {
      setGalatAlasan(permintaan.error.issues[0]?.message ?? "Periksa alasan Anda.");
      return;
    }
    setMemuat(true);
    setGalat(null);
    try {
      const res = await fetch(`/api/v1/tautan/${encodeURIComponent(kode)}/penawaran/keputusan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(permintaan.data),
      });
      if (!res.ok) {
        const isi = (await res.json().catch(() => null)) as { pesan?: string } | null;
        setGalat(isi?.pesan ?? PESAN_GAGAL);
      }
      // Berhasil atau penawaran berubah: muat ulang agar pelanggan melihat keadaan terbaru.
      setDialog(null);
      router.refresh();
    } catch {
      setGalat(PESAN_GAGAL);
    } finally {
      setMemuat(false);
    }
  }

  return (
    <div className={gaya.bilahAksi}>
      {galat === null ? null : (
        <p className={gaya.galat} role="alert">
          {galat}
        </p>
      )}
      <div className={gaya.bilahIsi}>
        <TombolKedua
          type="button"
          onClick={() => {
            setGalatAlasan(null);
            setDialog("tolak");
          }}
        >
          Tolak
        </TombolKedua>
        <TombolUtama
          type="button"
          onClick={() => {
            setDialog("setuju");
          }}
        >
          Setujui penawaran
        </TombolUtama>
      </div>
      <p className={gaya.bilahCatatan}>Dengan menyetujui, Anda menerima rincian dan ketentuan di atas.</p>

      <DialogKonfirmasi
        terbuka={dialog === "setuju"}
        judul="Setujui penawaran ini?"
        isi={`Anda menyetujui versi ${String(versi)} beserta rincian harga, termin, dan ketentuannya.`}
        labelKonfirmasi="Ya, setujui"
        memuat={memuat}
        onKonfirmasi={() => void kirim("SETUJU")}
        onBatal={() => {
          setDialog(null);
        }}
      />
      <DialogKonfirmasi
        terbuka={dialog === "tolak"}
        judul="Tolak penawaran?"
        isi="Beri tahu kami alasannya agar kami bisa menyesuaikan penawaran."
        labelKonfirmasi="Kirim penolakan"
        memuat={memuat}
        onKonfirmasi={() => void kirim("TOLAK")}
        onBatal={() => {
          setDialog(null);
        }}
      >
        <div className={gaya.chip} role="group" aria-label="Alasan cepat">
          {ALASAN_CEPAT.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={cepat === a}
              onClick={() => {
                setCepat(cepat === a ? null : a);
                setGalatAlasan(null);
              }}
            >
              {a}
            </button>
          ))}
        </div>
        <label className={gaya.kolomAlasan}>
          <span>
            Alasan penolakan <span aria-hidden="true">*</span>
          </span>
          <textarea
            value={alasan}
            maxLength={500}
            placeholder="Tulis alasan Anda di sini..."
            aria-invalid={galatAlasan !== null}
            aria-describedby="keterangan-alasan"
            onChange={(e) => {
              setAlasan(e.target.value);
              setGalatAlasan(null);
            }}
          />
          <small id="keterangan-alasan">
            <span role={galatAlasan === null ? undefined : "alert"}>{galatAlasan ?? "Minimal 5 huruf."}</span>
            <span>{alasan.length}/500</span>
          </small>
        </label>
      </DialogKonfirmasi>
    </div>
  );
}
