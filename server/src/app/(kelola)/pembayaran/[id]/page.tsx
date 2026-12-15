import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { DetailPembayaran } from "@/kontrak/pembayaran/kontrak";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../_umum/pelaku";
import {
  LABEL_DIBALIK,
  LABEL_JENIS_BAYAR,
  LABEL_METODE_BAYAR,
  LABEL_STATUS_BAYAR,
  LABEL_SUMBER_COCOK,
  tanggalIndonesia,
  ukuranBerkas,
  WARNA_STATUS_BAYAR,
} from "../_data/label-pembayaran";
import { repositoriPembayaran } from "../_data/repositori-pembayaran";
import { PanelVerifikasi } from "./PanelVerifikasi";
import gp from "../../pesanan/pesanan.module.css";
import gaya from "../pembayaran.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Rincian pembayaran · Sistem DAD" };
}

function PanelBukti({ p }: { p: DetailPembayaran }): ReactNode {
  return (
    <section aria-labelledby="judul-bukti">
      <Kartu>
        <h2 id="judul-bukti" className={gp.judulKartu}>
          Foto bukti ({p.bukti.length})
        </h2>
        <div className={gaya.bukti}>
          {p.metode === "TUNAI" ? (
            <p className={gp.samar}>Pembayaran tunai dibuktikan dengan struk dan tutup kasir.</p>
          ) : p.bukti.length === 0 ? (
            <div className={gaya.kotakFoto}>Belum ada foto bukti.</div>
          ) : (
            <>
              {/* Tahap DEMO: foto belum disimpan server (penyimpanan berkas TASK-050), jadi hanya keterangannya yang tampil. */}
              <div className={gaya.kotakFoto} data-testid="kotak-foto">
                <span className={gaya.lencanaDemo}>DEMO</span>
                <span>Pratinjau foto tampil setelah penyimpanan berkas tersedia.</span>
              </div>
              <ul className={gaya.daftarFoto} aria-label="Daftar foto bukti">
                {p.bukti.map((b, i) => (
                  <li key={b.id}>
                    Foto {i + 1} · {ukuranBerkas(b.ukuranByte)} · {waktuSingkat(b.diunggahPada)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className={gaya.peringatan}>
            Foto bukti hanya pendukung. Dana dianggap diterima setelah cocok dengan mutasi rekening atau tutup kasir.
          </p>
        </div>
      </Kartu>
    </section>
  );
}

function KartuRincian({ p }: { p: DetailPembayaran }): ReactNode {
  return (
    <section aria-labelledby="judul-rincian">
      <Kartu>
        <h2 id="judul-rincian" className={gp.judulKartu}>
          Rincian
        </h2>
        <dl className={gp.rincian}>
          <dt>Nominal</dt>
          <dd className={gaya.nominal}>
            <strong>{teksRupiah(p.nominalRp)}</strong>
          </dd>
          <dt>Jenis</dt>
          <dd>{LABEL_JENIS_BAYAR[p.jenis]}</dd>
          <dt>Metode</dt>
          <dd>{LABEL_METODE_BAYAR[p.metode]}</dd>
          <dt>Tanggal bayar</dt>
          <dd>{tanggalIndonesia(p.tanggalBayar)}</dd>
          {p.rekeningTujuan === null ? null : (
            <>
              <dt>Rekening tujuan</dt>
              <dd>{p.rekeningTujuan.label}</dd>
            </>
          )}
          <dt>Nama pengirim</dt>
          <dd className={p.namaPengirim === null ? gp.samar : undefined}>{p.namaPengirim ?? "Tidak diisi"}</dd>
          <dt>Catatan</dt>
          <dd className={p.catatan === null ? gp.samar : undefined}>{p.catatan ?? "Tidak diisi"}</dd>
          <dt>Dicatat oleh</dt>
          <dd>
            {p.dicatatOleh.nama} · {waktuSingkat(p.dicatatPada)}
          </dd>
        </dl>
      </Kartu>
    </section>
  );
}

function KartuKeputusan({ p }: { p: DetailPembayaran }): ReactNode {
  if (p.verifikasi === null) return null;
  const v = p.verifikasi;
  return (
    <section aria-labelledby="judul-keputusan">
      <Kartu>
        <h2 id="judul-keputusan" className={gp.judulKartu}>
          Keputusan verifikasi
        </h2>
        <dl className={gp.rincian}>
          <dt>Hasil</dt>
          <dd>{LABEL_STATUS_BAYAR[p.status]}</dd>
          <dt>Oleh</dt>
          <dd>
            {v.oleh.nama} · {waktuSingkat(v.pada)}
          </dd>
          {v.sumber === null ? null : (
            <>
              <dt>Sumber pencocokan</dt>
              <dd>{LABEL_SUMBER_COCOK[v.sumber]}</dd>
            </>
          )}
          {v.alasanTolak === null ? null : (
            <>
              <dt>Alasan ditolak</dt>
              <dd>{v.alasanTolak}</dd>
            </>
          )}
        </dl>
        {p.pembalik === null ? null : (
          <>
            <h3 className={gaya.subjudul}>
              Dibatalkan dengan transaksi pembalik
            </h3>
            <dl className={gp.rincian}>
              <dt>Oleh</dt>
              <dd>
                {p.pembalik.oleh.nama} · {waktuSingkat(p.pembalik.pada)}
              </dd>
              <dt>Alasan</dt>
              <dd>{p.pembalik.alasan}</dd>
            </dl>
          </>
        )}
      </Kartu>
    </section>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPembayaran().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Pembayaran gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;
  const dibalik = p.pembalik !== null;
  return (
    <>
      <header className={gp.kepalaDetail}>
        <KepalaHalaman
          judul={`Pembayaran ${p.pesanan.nomor}${p.demo ? " (DEMO)" : ""}`}
          keterangan={`${p.pesanan.judul} · ${p.pesanan.pelanggan.nama}`}
        />
        <div className={gp.barisLencana}>
          <ChipWarna warna={dibalik ? "draf" : WARNA_STATUS_BAYAR[p.status]} label={dibalik ? LABEL_DIBALIK : LABEL_STATUS_BAYAR[p.status]} />
          {p.demo ? <span className={gaya.lencanaDemo}>DEMO · data contoh, bukan pembayaran sungguhan</span> : null}
        </div>
        <p>
          <Link href={`/pesanan/${encodeURIComponent(p.pesanan.id)}/pembayaran`} className={gp.nomor}>
            Pembayaran pesanan {p.pesanan.nomor}
          </Link>
        </p>
      </header>
      <div className={gp.tataDetail}>
        <div className={gp.kolomUtama}>
          <PanelBukti p={p} />
        </div>
        <aside className={gp.kolomSamping} aria-label="Rincian dan keputusan">
          <KartuRincian p={p} />
          <KartuKeputusan p={p} />
          <section aria-labelledby="judul-tindakan">
            <Kartu>
              <h2 id="judul-tindakan" className={gp.judulKartu}>
                Tindakan
              </h2>
              {/* Kunci dari versi data: setelah keputusan tersimpan, panel dibuat ulang dengan data baru. */}
              <PanelVerifikasi key={p.versiData} p={p} />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/**
 * Rincian dan verifikasi pembayaran (F-036; BYR-05, BYR-06; TASK-042b), setara layar Android TASK-041:
 * foto bukti berdampingan dengan rincian, daftar "Cocokkan dulu", lalu keputusan. Alamat bisa dibuka langsung.
 */
export default function HalamanDetailPembayaran({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pembayaran">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
