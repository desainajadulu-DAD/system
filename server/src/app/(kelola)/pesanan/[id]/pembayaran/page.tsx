import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { KeuanganPesanan } from "@/kontrak/pembayaran/kontrak";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import {
  LABEL_DIBALIK,
  LABEL_JENIS_BAYAR,
  LABEL_METODE_BAYAR,
  LABEL_STATUS_BAYAR,
  LABEL_STATUS_REFUND,
  WARNA_STATUS_BAYAR,
  WARNA_STATUS_REFUND,
} from "../../../pembayaran/_data/label-pembayaran";
import { repositoriPembayaran } from "../../../pembayaran/_data/repositori-pembayaran";
import { FormAjukanRefund } from "../../../pembayaran/FormAjukanRefund";
import { FormCatatPembayaran } from "../../../pembayaran/FormCatatPembayaran";
import { hariIniWib } from "../../RincianPesanan";
import gp from "../../pesanan.module.css";
import gaya from "../../../pembayaran/pembayaran.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Pembayaran pesanan · Sistem DAD" };
}

function KartuDana({ k }: { k: KeuanganPesanan }): ReactNode {
  return (
    <section aria-labelledby="judul-dana">
      <Kartu>
        <div className={gp.kepalaPekerjaan}>
          <h2 id="judul-dana" className={gp.judulKartu}>
            Ringkasan dana
          </h2>
          {k.dpTerverifikasi ? <span className={gp.lencanaBaik}>DP terverifikasi</span> : <Lencana warna="menunggu">DP belum terverifikasi</Lencana>}
        </div>
        <dl className={gp.angkaBayar}>
          <dt>Total pesanan</dt>
          <dd>{teksRupiah(k.totalRp)}</dd>
          <dt>Syarat DP</dt>
          <dd>{teksRupiah(k.dpSyaratRp)}</dd>
          <dt>Sudah terverifikasi</dt>
          <dd className={gp.uangMasuk}>{teksRupiah(k.terverifikasiRp)}</dd>
          <dt>Menunggu verifikasi</dt>
          <dd className={gp.uangMenunggu}>{teksRupiah(k.menungguVerifikasiRp)}</dd>
          {k.direfundRp > 0 ? (
            <>
              <dt>Sudah direfund</dt>
              <dd>−{teksRupiah(k.direfundRp)}</dd>
            </>
          ) : null}
          {k.kelebihanRp > 0 ? (
            <>
              <dt>Kelebihan bayar</dt>
              <dd>{teksRupiah(k.kelebihanRp)}</dd>
            </>
          ) : null}
          <dt className={gp.sisa}>Sisa tagihan</dt>
          <dd className={gp.sisa} data-testid="sisa-tagihan">
            {teksRupiah(k.sisaRp)}
          </dd>
        </dl>
        <p className={gp.samar}>
          {k.dpTerverifikasi
            ? "DP terverifikasi. Pesanan boleh masuk produksi."
            : `DP ${teksRupiah(k.dpSyaratRp)} belum terverifikasi. Pesanan belum boleh masuk produksi.`}
          {k.menungguVerifikasiRp > 0 ? " Dana menunggu belum dihitung; bukti unggahan bukan bukti dana sudah diterima." : ""}
        </p>
      </Kartu>
    </section>
  );
}

function KartuRiwayat({ k }: { k: KeuanganPesanan }): ReactNode {
  return (
    <section aria-labelledby="judul-riwayat">
      <Kartu>
        <h2 id="judul-riwayat" className={gp.judulKartu}>
          Riwayat pembayaran
        </h2>
        {k.pembayaran.length === 0 ? (
          <p className={gp.samar}>Belum ada pembayaran tercatat.</p>
        ) : (
          <ul className={gp.riwayatBayar} aria-label="Riwayat pembayaran">
            {k.pembayaran.map((r) => (
              <li key={r.id}>
                <span>
                  <Link href={`/pembayaran/${encodeURIComponent(r.id)}`} className={gp.nomor}>
                    {LABEL_JENIS_BAYAR[r.jenis]} · {LABEL_METODE_BAYAR[r.metode]}
                  </Link>
                  <span className={gp.baris2}>
                    Dicatat {r.dicatatOleh.nama} · {waktuSingkat(r.dicatatPada)} · {r.jumlahBukti} bukti
                  </span>
                </span>
                <span className={gp.kananBayar}>
                  <strong className={gp.angka}>{teksRupiah(r.nominalRp)}</strong>
                  <span className={gp.baris2}>
                    <ChipWarna warna={r.dibalik ? "draf" : WARNA_STATUS_BAYAR[r.status]} label={r.dibalik ? LABEL_DIBALIK : LABEL_STATUS_BAYAR[r.status]} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Kartu>
    </section>
  );
}

function KartuRefund({ k }: { k: KeuanganPesanan }): ReactNode {
  return (
    <section aria-labelledby="judul-refund">
      <Kartu>
        <div className={gp.kepalaPekerjaan}>
          <h2 id="judul-refund" className={gp.judulKartu}>
            Refund
          </h2>
          <span className={gp.samar}>Batas refund {teksRupiah(k.batasRefundRp)}</span>
        </div>
        {k.refund.length === 0 ? (
          <p className={gp.samar}>Belum ada refund.</p>
        ) : (
          <ul className={gp.riwayatBayar} aria-label="Daftar refund">
            {k.refund.map((r) => (
              <li key={r.id}>
                <span>
                  <Link href={`/pembayaran/refund/${encodeURIComponent(r.id)}`} className={gaya.tautan}>
                    {r.alasan}
                  </Link>
                  <span className={gp.baris2}>
                    {r.diajukanOleh.nama} · diajukan {waktuSingkat(r.diajukanPada)}
                  </span>
                </span>
                <span className={gp.kananBayar}>
                  <strong className={gp.angka}>{teksRupiah(r.nominalDisetujuiRp ?? r.nominalUsulanRp)}</strong>
                  <span className={gp.baris2}>
                    <ChipWarna warna={WARNA_STATUS_REFUND[r.status]} label={LABEL_STATUS_REFUND[r.status]} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Kartu>
    </section>
  );
}

async function IsiKeuangan({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku, hariIni] = await Promise.all([params, wajibPelaku(), hariIniWib()]);
  const hasil = await repositoriPembayaran().keuangan(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Pembayaran pesanan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const k = hasil.data;
  const kunciData = `${String(k.pembayaran.length)}-${String(k.refund.length)}`;
  return (
    <>
      <header className={gp.kepalaDetail}>
        <KepalaHalaman judul={`Pembayaran ${k.pesanan.nomor}${k.demo ? " (DEMO)" : ""}`} keterangan={`${k.pesanan.judul} · ${k.pesanan.pelanggan.nama}`} />
        <div className={gp.barisLencana}>
          {k.demo ? <span className={gaya.lencanaDemo}>DEMO · data contoh, bukan rekening atau pembayaran sungguhan</span> : null}
        </div>
        <p>
          <Link href={`/pesanan/${encodeURIComponent(k.pesanan.id)}`} className={gp.nomor}>
            Detail pesanan {k.pesanan.nomor}
          </Link>
        </p>
      </header>
      <div className={gp.tataDetail}>
        <div className={gp.kolomUtama}>
          <KartuDana k={k} />
          <KartuRiwayat k={k} />
          <KartuRefund k={k} />
        </div>
        <aside className={gp.kolomSamping} aria-label="Catat pembayaran dan refund">
          <section aria-labelledby="judul-catat">
            <Kartu>
              <h2 id="judul-catat" className={gp.judulKartu}>
                Catat pembayaran
              </h2>
              <FormCatatPembayaran key={kunciData} k={k} hariIni={hariIni} />
            </Kartu>
          </section>
          <section aria-labelledby="judul-ajukan-refund">
            <Kartu>
              <h2 id="judul-ajukan-refund" className={gp.judulKartu}>
                Ajukan refund
              </h2>
              <FormAjukanRefund key={kunciData} k={k} />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/**
 * Pembayaran satu pesanan (F-036; BYR-03, BYR-04, BYR-10, BYR-11; TASK-042b), setara layar Android TASK-041:
 * ringkasan dana, riwayat pembayaran dan refund, formulir catat pembayaran, dan pengajuan refund.
 */
export default function HalamanKeuanganPesanan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pembayaran">
        <IsiKeuangan params={params} />
      </JagaAkses>
    </Suspense>
  );
}
