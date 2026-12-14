import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ambilDb } from "@/db/koneksi";
import type { PenawaranPelanggan } from "@/kontrak/tautan-penawaran/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import type { DataKop } from "@/modul/dokumen/pdf";
import { bacaKop } from "@/modul/dokumen/penawaran-pdf";
import { bacaPenawaranPelanggan, klienDariHeader } from "@/modul/tautan/penawaran";
import logo from "@/modul/dokumen/aset/logo-dad.png";
import { GalatAplikasi } from "@/umum/galat";
import gaya from "../penawaran.module.css";
import { PanelKeputusan } from "./PanelKeputusan";

type PropsHalaman = { params: Promise<{ kode: string }> };

// Tautan pribadi pelanggan: jangan diindeks dan jangan bocorkan alamat lewat Referer.
export const metadata: Metadata = {
  title: "Penawaran Desain Aja Dulu",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const LABEL_STATUS: Record<PenawaranPelanggan["status"], { teks: string; kelas: string }> = {
  MENUNGGU_KEPUTUSAN: { teks: "Menunggu jawaban Anda", kelas: gaya.lencanaMenunggu },
  DISETUJUI: { teks: "Disetujui", kelas: gaya.lencanaSetuju },
  DITOLAK: { teks: "Ditolak", kelas: gaya.lencanaTolak },
  KEDALUWARSA: { teks: "Masa berlaku habis", kelas: gaya.lencana },
  SEDANG_DIPERBARUI: { teks: "Sedang diperbarui", kelas: gaya.lencana },
};

function tautanWhatsApp(nomor: string | null): string | null {
  if (nomor === null) return null;
  const angka = nomor.replace(/\D/g, "").replace(/^0/, "62");
  return angka.length >= 10 ? `https://wa.me/${angka}` : null;
}

function persen(bp: number): string {
  return `${(bp / 100).toLocaleString("id-ID")}%`;
}

function Kaki({ kop }: { kop: DataKop }): ReactNode {
  const wa = tautanWhatsApp(kop.whatsapp);
  return (
    <footer className={gaya.kaki}>
      <strong>Desain Aja Dulu (DAD)</strong>
      {kop.alamat === null ? null : <p>{kop.alamat}</p>}
      <div className={gaya.tautanKaki}>
        {wa === null ? null : (
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <Ikon nama="whatsapp" ukuran={18} /> Hubungi via WhatsApp
          </a>
        )}
        {kop.tautanMaps === null ? null : (
          <a href={kop.tautanMaps} target="_blank" rel="noopener noreferrer">
            Lokasi workshop
          </a>
        )}
      </div>
      {kop.mediaSosial === null ? null : <p>{kop.mediaSosial}</p>}
    </footer>
  );
}

function Kepala({ alamatPdf }: { alamatPdf: string }): ReactNode {
  return (
    <header className={gaya.kepala}>
      <div className={gaya.merek}>
        <Image src={logo} alt="" width={40} height={40} preload />
        <div>
          <strong>Desain Aja Dulu</strong>
          <span>Print &amp; Signage</span>
        </div>
      </div>
      <a className={gaya.unduh} href={alamatPdf} aria-label="Unduh PDF penawaran">
        <Ikon nama="unduh" />
      </a>
    </header>
  );
}

function Rincian({ p, alamatPdf }: { p: PenawaranPelanggan; alamatPdf: string }): ReactNode {
  const status = LABEL_STATUS[p.status];
  const k = p.ketentuan;
  return (
    <>
      <section>
        <h1 className={gaya.judul}>Penawaran {p.nomor}</h1>
        <div className={gaya.lencanaBaris}>
          <span className={gaya.lencana}>Versi {p.versi}</span>
          <span className={`${gaya.lencana} ${status.kelas}`}>{status.teks}</span>
        </div>
      </section>

      {p.status === "SEDANG_DIPERBARUI" ? (
        <p className={gaya.info} role="status">
          Tim DAD sedang memperbarui penawaran ini. Rincian terbaru akan muncul di tautan yang sama setelah dikirim ulang.
        </p>
      ) : null}
      {p.status === "KEDALUWARSA" ? (
        <p className={gaya.info} role="status">
          Masa berlaku penawaran ini sudah habis. Hubungi DAD lewat WhatsApp untuk meminta penawaran baru.
        </p>
      ) : null}
      {p.status === "DITOLAK" && p.keputusan !== null ? (
        <p className={gaya.info} role="status">
          Anda menolak penawaran ini pada {waktuSingkat(p.keputusan.pada)}. Alasan: {p.keputusan.alasan}
        </p>
      ) : null}

      <section className={gaya.kartu}>
        <dl className={gaya.fakta}>
          <div>
            <dt>Untuk:</dt>
            <dd>{p.pelanggan.namaUsaha === null ? p.pelanggan.nama : `${p.pelanggan.nama} (${p.pelanggan.namaUsaha})`}</dd>
          </div>
          <div>
            <dt>Berlaku sampai</dt>
            <dd>{tanggalPanjang(p.berlakuSampai)}</dd>
          </div>
        </dl>
      </section>

      <section className={gaya.kartu} aria-labelledby="judul-rincian">
        <h2 id="judul-rincian">Rincian pekerjaan</h2>
        <ul className={gaya.daftar}>
          {p.baris.map((b, i) => (
            <li key={i} className={gaya.baris}>
              <strong>{b.deskripsi}</strong>
              {b.ukuran === null && b.spesifikasi === null ? null : (
                <p className={gaya.keterangan}>
                  {[b.ukuran === null ? null : `Ukuran ${String(b.ukuran.lebarCm)} x ${String(b.ukuran.tinggiCm)} cm`, b.spesifikasi]
                    .filter((x) => x !== null)
                    .join(", ")}
                </p>
              )}
              <div className={gaya.angkaBaris}>
                <span className={gaya.keterangan}>
                  {b.jumlah.toLocaleString("id-ID")} {b.satuan} x {teksRupiah(b.hargaSatuanRp)}
                </span>
                <span className={gaya.angka}>{teksRupiah(b.subtotalRp)}</span>
              </div>
            </li>
          ))}
          {p.biayaTambahan.map((b, i) => (
            <li key={`biaya-${String(i)}`} className={gaya.baris}>
              <div className={gaya.angkaBaris}>
                <strong>{b.deskripsi}</strong>
                <span className={gaya.angka}>{teksRupiah(b.nominalRp)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${gaya.kartu} ${gaya.ringkas}`} aria-label="Ringkasan harga">
        <div>
          <span>Subtotal</span>
          <span className={gaya.angka}>{teksRupiah(p.subtotalRp)}</span>
        </div>
        {p.diskon === null ? null : (
          <div className={gaya.diskon}>
            <span>Diskon{p.diskon.nilaiBp === null ? "" : ` ${persen(p.diskon.nilaiBp)}`}</span>
            <span className={gaya.angka}>-{teksRupiah(p.diskon.nominalRp)}</span>
          </div>
        )}
        <div className={gaya.total}>
          <span>Total</span>
          <span className={gaya.angka}>{teksRupiah(p.totalRp)}</span>
        </div>
      </section>

      <section className={gaya.kartu} aria-labelledby="judul-termin">
        <h2 id="judul-termin">Termin pembayaran</h2>
        <ol className={gaya.termin}>
          {p.termin.map((t) => (
            <li key={t.urutan}>
              <span className={gaya.nomorTermin}>{t.urutan}</span>
              <span>
                {t.nama} {persen(t.persenBp)}
                {t.syarat === null ? null : <span className={gaya.keterangan}> · {t.syarat}</span>}
              </span>
              <span className={gaya.angka}>{teksRupiah(t.nominalRp)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={gaya.kartu} aria-labelledby="judul-ketentuan">
        <h2 id="judul-ketentuan">Ketentuan</h2>
        <dl className={gaya.ketentuan}>
          {k.estimasiPengerjaan === null ? null : (
            <>
              <dt>Estimasi pengerjaan</dt>
              <dd>{k.estimasiPengerjaan}</dd>
            </>
          )}
          {k.jatahRevisi === null ? null : (
            <>
              <dt>Jatah revisi</dt>
              <dd>{k.jatahRevisi} kali</dd>
            </>
          )}
          {k.pengecualian === null ? null : (
            <>
              <dt>Pengecualian</dt>
              <dd>{k.pengecualian}</dd>
            </>
          )}
          {k.garansi === null ? null : (
            <>
              <dt>Garansi</dt>
              <dd>{k.garansi}</dd>
            </>
          )}
          {p.catatan === null ? null : (
            <>
              <dt>Catatan</dt>
              <dd>{p.catatan}</dd>
            </>
          )}
        </dl>
        {k.ketentuanPembatalan === null ? null : (
          <p className={gaya.peringatan}>
            <Ikon nama="galat" ukuran={20} />
            <span>{k.ketentuanPembatalan}</span>
          </p>
        )}
      </section>

      <a className={gaya.tombolGaris} href={alamatPdf}>
        <Ikon nama="unduh" ukuran={20} /> Unduh PDF
      </a>
    </>
  );
}

function Disetujui({ p, alamatPdf, kop }: { p: PenawaranPelanggan; alamatPdf: string; kop: DataKop }): ReactNode {
  const dp = p.termin[0];
  const wa = tautanWhatsApp(kop.whatsapp);
  return (
    <section className={`${gaya.kartu} ${gaya.terimaKasih}`} role="status">
      <span className={gaya.ikonBesar}>
        <Ikon nama="centang" ukuran={40} />
      </span>
      <h1 className={gaya.judul}>Terima kasih, penawaran disetujui</h1>
      <p>
        Penawaran <strong>{p.nomor} versi {p.versi}</strong> disetujui pada{" "}
        <strong>{p.keputusan === null ? "-" : waktuSingkat(p.keputusan.pada)}</strong>. Tim kami akan menghubungi Anda lewat
        WhatsApp untuk pembayaran {dp.nama}.
      </p>
      <div className={gaya.info} style={{ width: "100%" }}>
        <div className={gaya.angkaBaris}>
          <span>Total</span>
          <span className={gaya.angka}>{teksRupiah(p.totalRp)}</span>
        </div>
        <div className={gaya.angkaBaris}>
          <span>
            {dp.nama} {persen(dp.persenBp)}
          </span>
          <span className={gaya.angka}>{teksRupiah(dp.nominalRp)}</span>
        </div>
      </div>
      <a className={gaya.tombolGaris} style={{ width: "100%" }} href={alamatPdf}>
        <Ikon nama="unduh" ukuran={20} /> Unduh PDF penawaran
      </a>
      {wa === null ? null : (
        <div className={gaya.tautanKaki}>
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <Ikon nama="whatsapp" ukuran={18} /> Chat WhatsApp DAD
          </a>
        </div>
      )}
    </section>
  );
}

async function IsiHalaman({ params }: PropsHalaman): Promise<ReactNode> {
  const { kode } = await params;
  await connection();
  const db = ambilDb();
  const klien = klienDariHeader(await headers());
  let penawaran: PenawaranPelanggan;
  try {
    ({ penawaran } = await bacaPenawaranPelanggan(db, kode, klien));
  } catch (galat) {
    if (galat instanceof GalatAplikasi && galat.kode === "TIDAK_DITEMUKAN") notFound();
    if (galat instanceof GalatAplikasi && galat.kode === "TERLALU_BANYAK_PERMINTAAN") {
      return (
        <main className={gaya.tidakDitemukan}>
          <h1>Terlalu banyak percobaan</h1>
          <p>Tunggu beberapa menit lalu buka tautan dari DAD lagi.</p>
        </main>
      );
    }
    throw galat;
  }
  const kop = await bacaKop(db, new Date());
  const alamatPdf = `/api/v1/tautan/${encodeURIComponent(kode)}/penawaran/pdf`;
  return (
    <div className={`${gaya.halaman} ${penawaran.bolehDiputuskan ? "" : gaya.halamanTanpaAksi}`}>
      <Kepala alamatPdf={alamatPdf} />
      <main className={gaya.isi}>
        {penawaran.status === "DISETUJUI" ? (
          <Disetujui p={penawaran} alamatPdf={alamatPdf} kop={kop} />
        ) : (
          <Rincian p={penawaran} alamatPdf={alamatPdf} />
        )}
      </main>
      <Kaki kop={kop} />
      {penawaran.bolehDiputuskan ? <PanelKeputusan kode={kode} versi={penawaran.versi} /> : null}
    </div>
  );
}

/** Penawaran untuk pelanggan lewat tautan berkode acak, tanpa akun (TASK-033; TTS-01, TTS-04). */
export default function HalamanPenawaranPelanggan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat penawaran" />}>
      <IsiHalaman {...props} />
    </Suspense>
  );
}
