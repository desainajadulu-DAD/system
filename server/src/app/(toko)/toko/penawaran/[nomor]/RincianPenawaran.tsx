"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  skemaPermintaanKeputusanPenawaran,
  type MetodeBayarToko,
  type PenawaranToko,
  type ProfilToko,
} from "@/kontrak/toko/kontrak";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import { GalatToko } from "@/modul/toko/galat";
import { metodeTersedia } from "@/modul/toko/keranjang";
import {
  LABEL_STATUS_PENAWARAN,
  putuskanPenawaran,
  statusEfektifPenawaran,
  type StatusPenawaran,
} from "@/modul/toko/penawaran";
import {
  nomorPesananBerikut,
  simpanPenawaranDemo,
  simpanPesananDemo,
  usePenawaranDemo,
} from "../../_data/penyimpanan-lokal";
import { useLuring } from "../../_komponen/Luring";
import { BelumDiatur, LencanaDemo } from "../../_komponen/Umum";
import gaya from "../../toko.module.css";

const LABEL_METODE: Record<MetodeBayarToko, string> = { TRANSFER: "Transfer bank", QRIS: "QRIS" };

function teksAturan(p: PenawaranToko): string {
  return p.aturanBayar.jenis === "PENUH"
    ? "Bayar penuh di depan"
    : `DP ${String(p.aturanBayar.dpBp / 100)}% di depan, sisa sebelum barang diserahkan`;
}

function Fakta({ label, isi }: { label: string; isi: string | null }): ReactNode {
  return (
    <>
      <dt>{label}</dt>
      <dd>{isi ?? <BelumDiatur />}</dd>
    </>
  );
}

type Dialog = null | "setuju" | "tolak";

function PanelKeputusan({ p, profil }: { p: PenawaranToko; profil: ProfilToko }): ReactNode {
  const router = useRouter();
  const luring = useLuring();
  const { tampilkan } = useSnackbar();
  const metode = metodeTersedia(profil);
  const [kunci] = useState(() => crypto.randomUUID());
  const [pilihan, setPilihan] = useState<MetodeBayarToko | null>(metode.length === 1 ? (metode.at(0) ?? null) : null);
  const [setujuKetentuan, setSetujuKetentuan] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  function bukaSetuju(): void {
    if (pilihan === null || !setujuKetentuan) {
      setGalat(
        pilihan === null ? "Pilih metode bayar terlebih dahulu." : "Centang persetujuan ketentuan penawaran terlebih dahulu.",
      );
      return;
    }
    setGalat(null);
    setDialog("setuju");
  }

  function putuskan(keputusan: "SETUJU" | "TOLAK"): void {
    const permintaan = skemaPermintaanKeputusanPenawaran.safeParse({
      kunciIdempotensi: kunci,
      versi: p.versi,
      keputusan,
      metodeBayar: keputusan === "SETUJU" ? pilihan : null,
      alasan: keputusan === "TOLAK" && alasan.trim() !== "" ? alasan.trim() : null,
      setujuKetentuan: keputusan === "SETUJU" && setujuKetentuan,
    });
    if (!permintaan.success) {
      setGalat("Data keputusan belum lengkap. Periksa kembali.");
      setDialog(null);
      return;
    }
    setMemuat(true);
    try {
      const hasil = putuskanPenawaran(p, permintaan.data, {
        profil,
        nomorPesanan: nomorPesananBerikut("DEMO-PR"),
        waktu: new Date(),
      });
      if (hasil.pesanan !== null) simpanPesananDemo(hasil.pesanan, kunci);
      simpanPenawaranDemo(hasil.penawaran);
      setDialog(null);
      if (hasil.pesanan !== null) {
        router.push(`/toko/pesanan/${encodeURIComponent(hasil.pesanan.nomor)}?baru=1`);
      } else {
        tampilkan({ pesan: "Penawaran ditolak. Terima kasih atas tanggapan Anda." });
      }
    } catch (err) {
      setGalat(err instanceof GalatToko ? err.message : "Keputusan gagal dikirim. Coba lagi.");
      setDialog(null);
    } finally {
      setMemuat(false);
    }
  }

  return (
    <aside className={gaya.kotak} aria-labelledby="judul-keputusan">
      <h2 id="judul-keputusan">Keputusan Anda</h2>
      <fieldset className={gaya.pilihanRadio}>
        <legend className={gaya.labelKolom}>Metode bayar DP</legend>
        {(["TRANSFER", "QRIS"] as const).map((m) => (
          <label key={m} className={gaya.opsiRadio}>
            <input
              type="radio"
              name="metode"
              value={m}
              checked={pilihan === m}
              disabled={!metode.includes(m)}
              onChange={() => {
                setPilihan(m);
              }}
            />
            <span>
              <strong>{LABEL_METODE[m]}</strong>
              {!metode.includes(m) ? <span className={gaya.opsiKecil}> · belum tersedia</span> : null}
            </span>
          </label>
        ))}
      </fieldset>
      <label className={gaya.centang}>
        <input
          type="checkbox"
          checked={setujuKetentuan}
          onChange={(e) => {
            setSetujuKetentuan(e.target.checked);
          }}
        />
        <span>
          Saya sudah membaca rincian, ketentuan revisi, dan ketentuan pembatalan penawaran versi {p.versi}.
        </span>
      </label>
      {galat !== null ? (
        <div className={gaya.gagal} role="alert">
          <span aria-hidden="true">!</span>
          <div>{galat}</div>
        </div>
      ) : null}
      <TombolUtama
        ikon="centang"
        onClick={bukaSetuju}
        nonaktif={luring}
        alasanNonaktif="Sambungkan internet untuk mengirim keputusan."
      >
        Setujui penawaran
      </TombolUtama>
      <TombolKedua
        onClick={() => {
          setDialog("tolak");
        }}
        nonaktif={luring}
        alasanNonaktif="Sambungkan internet untuk mengirim keputusan."
      >
        Tolak penawaran
      </TombolKedua>
      <p className={gaya.keterangan}>
        Butuh perubahan? Hubungi staf DAD untuk revisi penawaran sebelum memutuskan.
      </p>

      <DialogKonfirmasi
        terbuka={dialog === "setuju"}
        judul="Setujui penawaran?"
        isi={`Pesanan dibuat dan Anda diminta membayar ${teksRupiah(p.dpRp)} lewat ${pilihan === null ? "" : LABEL_METODE[pilihan]}. Pengerjaan dimulai setelah pembayaran diverifikasi staf.`}
        labelKonfirmasi="Ya, setujui"
        memuat={memuat}
        onKonfirmasi={() => {
          putuskan("SETUJU");
        }}
        onBatal={() => {
          setDialog(null);
        }}
      />
      <DialogKonfirmasi
        terbuka={dialog === "tolak"}
        judul="Tolak penawaran ini?"
        isi="Penawaran tidak bisa disetujui lagi setelah ditolak. Anda tetap bisa meminta penawaran baru."
        labelKonfirmasi="Ya, tolak"
        memuat={memuat}
        onKonfirmasi={() => {
          putuskan("TOLAK");
        }}
        onBatal={() => {
          setDialog(null);
        }}
      >
        <KolomTeks
          label="Alasan (opsional)"
          keterangan="Membantu kami menyusun penawaran yang lebih sesuai."
          value={alasan}
          onChange={(e) => {
            setAlasan(e.target.value);
          }}
        />
      </DialogKonfirmasi>
    </aside>
  );
}

function KeadaanKeputusan({ p, status }: { p: PenawaranToko; status: StatusPenawaran }): ReactNode {
  if (status === "DISETUJUI" && p.keputusan !== null && p.keputusan.nomorPesanan !== null) {
    return (
      <div className={gaya.sukses} role="status">
        <Ikon nama="centang" ukuran={22} />
        <div>
          Anda menyetujui penawaran ini {waktuSingkat(p.keputusan.pada)}. Lanjutkan pembayaran di pesanan{" "}
          <Link href={`/toko/pesanan/${encodeURIComponent(p.keputusan.nomorPesanan)}`} className={gaya.nomorPesanan}>
            {p.keputusan.nomorPesanan}
          </Link>
          .
        </div>
      </div>
    );
  }
  if (status === "DITOLAK") {
    return (
      <div className={gaya.info} role="status">
        <span aria-hidden="true">ℹ</span>
        <div>
          Anda menolak penawaran ini{p.keputusan !== null ? ` ${waktuSingkat(p.keputusan.pada)}` : ""}.{" "}
          <Link href="/toko/penawaran">Minta penawaran baru</Link>
        </div>
      </div>
    );
  }
  if (status === "KEDALUWARSA") {
    return (
      <div className={gaya.peringatan} role="status">
        <span aria-hidden="true">!</span>
        <div>
          Masa berlaku penawaran ini sudah habis, jadi tidak bisa disetujui. Harga dan jadwal perlu diperiksa ulang
          staf. <Link href="/toko/penawaran">Minta penawaran baru</Link>
        </div>
      </div>
    );
  }
  return null;
}

/** Rincian penawaran dan keputusan pelanggan (TASK-131). Keputusan DEMO disimpan di perangkat ini. */
export function RincianPenawaran({ contoh, profil }: { contoh: PenawaranToko; profil: ProfilToko }): ReactNode {
  const { penawaran: p, siap } = usePenawaranDemo(contoh);
  const [sekarang] = useState(() => new Date());
  if (!siap) return <KerangkaMemuat baris={6} label="Memuat penawaran" />;
  const status = statusEfektifPenawaran(p, sekarang);

  return (
    <>
      <Link href="/toko/pesanan" className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        Pesanan saya
      </Link>
      <h1 className={gaya.judulHalaman}>
        {p.judul} {p.demo ? <LencanaDemo /> : null}
      </h1>
      <p className={gaya.subjudul}>
        <span className={gaya.chipBayar} data-status={status} role="status">
          {LABEL_STATUS_PENAWARAN[status]}
        </span>{" "}
        <span className={gaya.nomorPesanan}>{p.nomor}</span> · versi {p.versi}
      </p>
      <KeadaanKeputusan p={p} status={status} />

      <div className={gaya.tataCheckout}>
        <div>
          <section className={gaya.kotak} aria-labelledby="judul-rincian-penawaran">
            <h2 id="judul-rincian-penawaran">Rincian pekerjaan</h2>
            <dl className={gaya.ringkasan}>
              {p.baris.map((b) => (
                <div key={b.deskripsi}>
                  <dt>
                    {b.deskripsi}
                    <span className={gaya.opsiKecil}>
                      {" "}
                      · {b.jumlah} {b.satuan ?? ""} × {teksRupiah(b.hargaSatuanRp)}
                    </span>
                  </dt>
                  <dd>{teksRupiah(b.subtotalRp)}</dd>
                </div>
              ))}
              <div className={gaya.total}>
                <dt>Total</dt>
                <dd>{teksRupiah(p.totalRp)}</dd>
              </div>
            </dl>
          </section>

          <section className={gaya.kotak} aria-labelledby="judul-bayar-penawaran">
            <h2 id="judul-bayar-penawaran">Pembayaran</h2>
            <dl className={gaya.ringkasan}>
              <div>
                <dt>{p.aturanBayar.jenis === "DP" ? "DP dibayar setelah setuju" : "Dibayar setelah setuju"}</dt>
                <dd>{teksRupiah(p.dpRp)}</dd>
              </div>
              <div>
                <dt>Sisa sebelum barang diserahkan</dt>
                <dd>{teksRupiah(p.sisaSetelahDpRp)}</dd>
              </div>
            </dl>
            <p className={gaya.keterangan}>
              {teksAturan(p)}. Pengerjaan dimulai setelah pembayaran diverifikasi staf dari mutasi rekening atau dasbor
              QRIS, bukan dari bukti unggahan.
            </p>
          </section>

          <section className={gaya.kotak} aria-labelledby="judul-ketentuan">
            <h2 id="judul-ketentuan">Ketentuan</h2>
            <dl className={gaya.daftarFakta}>
              <Fakta label="Berlaku sampai" isi={p.berlakuSampai === null ? null : waktuSingkat(p.berlakuSampai)} />
              <Fakta label="Estimasi pengerjaan" isi={p.estimasiPengerjaan} />
              <Fakta label="Revisi" isi={p.ketentuanRevisi} />
              <Fakta label="Pembatalan" isi={p.ketentuanPembatalan} />
              <Fakta label="Pengambilan" isi={p.caraAmbil === "KIRIM" ? "Dikirim" : "Ambil di tempat"} />
              {p.catatan !== null ? <Fakta label="Catatan staf" isi={p.catatan} /> : null}
            </dl>
            <p className={gaya.keterangan}>
              Dari permintaan <span className={gaya.nomorPesanan}>{p.nomorPermintaan}</span> · dibuat{" "}
              {waktuSingkat(p.dibuatPada)} · untuk {p.pelanggan.nama} ({p.pelanggan.whatsappTersamar})
            </p>
          </section>
        </div>
        {status === "MENUNGGU_PERSETUJUAN" ? <PanelKeputusan p={p} profil={profil} /> : null}
      </div>
    </>
  );
}
