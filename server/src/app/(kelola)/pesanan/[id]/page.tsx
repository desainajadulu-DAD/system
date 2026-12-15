import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { labelStatus } from "@/komponen/status-pesanan";
import type { DetailPesanan } from "@/kontrak/pesanan/kontrak";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../_umum/pelaku";
import { LABEL_JALUR_PESANAN, LABEL_JENIS_BAYAR, LABEL_METODE_BAYAR, LABEL_STATUS_BAYAR } from "../_data/label-pesanan";
import { repositoriPesanan } from "../_data/repositori-pesanan";
import { FormCatatanPesanan } from "../FormCatatanPesanan";
import { PanelTindakan } from "../PanelTindakan";
import { hariIniWib, Tenggat } from "../RincianPesanan";
import gaya from "../pesanan.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

/** Judul tetap: membaca parameter URL di metadata membuat halaman menunggu di luar Suspense. */
export function generateMetadata(): { title: string } {
  return { title: "Detail pesanan · Sistem DAD" };
}

function Kepala({ p, hariIni }: { p: DetailPesanan; hariIni: string }): ReactNode {
  return (
    <header className={gaya.kepalaDetail}>
      <KepalaHalaman judul={`Pesanan ${p.nomor}${p.demo ? " (DEMO)" : ""}`} keterangan={`${p.judul} · ${p.pelanggan.nama}`} />
      <div className={gaya.barisLencana}>
        <ChipStatus status={p.status} />
        <span className={gaya.lencanaJalur}>{LABEL_JALUR_PESANAN[p.jalur]}</span>
      </div>
      <dl className={gaya.faktaKepala}>
        <div>
          <dt>Tenggat</dt>
          <dd>
            <Tenggat tenggat={p.tenggat} terlambat={p.terlambat} hariIni={hariIni} />
          </dd>
        </div>
        <div>
          <dt>Penanggung jawab</dt>
          <dd>{p.penanggungJawab?.nama ?? "Belum ditentukan"}</dd>
        </div>
        <div>
          <dt>Asal</dt>
          <dd>{p.penawaran === null ? "Kasir" : `Penawaran ${p.penawaran.nomor} versi ${String(p.penawaran.versi)}`}</dd>
        </div>
        <div>
          <dt>Dibuat</dt>
          <dd>{waktuSingkat(p.dibuatPada)}</dd>
        </div>
      </dl>
    </header>
  );
}

function KartuPekerjaan({ p }: { p: DetailPesanan }): ReactNode {
  return (
    <section aria-labelledby="judul-pekerjaan">
      <Kartu>
        <h2 id="judul-pekerjaan" className={gaya.judulKartu}>
          Pekerjaan per jalur
        </h2>
        {p.pekerjaan.map((k) => (
          <div key={k.id} className={gaya.pekerjaan}>
            <div className={gaya.kepalaPekerjaan}>
              <h3 className={gaya.judulPekerjaan}>Jalur {LABEL_JALUR_PESANAN[k.jalur]}</h3>
              <ChipStatus status={k.status} />
            </div>
            {k.penanggungJawab === null ? null : <p className={gaya.samar}>Penanggung jawab: {k.penanggungJawab.nama}</p>}
            <table className={gaya.tabelItem}>
              <caption className={gaya.tersembunyi}>Item jalur {LABEL_JALUR_PESANAN[k.jalur]}</caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Spesifikasi</th>
                  <th scope="col">Jumlah</th>
                  {k.item.some((i) => i.subtotalRp !== null) ? <th scope="col">Subtotal</th> : null}
                </tr>
              </thead>
              <tbody>
                {k.item.map((i) => (
                  <tr key={i.id}>
                    <td>{i.nama}</td>
                    <td className={i.spesifikasi === null ? gaya.samar : undefined}>{i.spesifikasi ?? "–"}</td>
                    <td>{i.jumlah}</td>
                    {i.subtotalRp === null ? null : <td className={gaya.angka}>{teksRupiah(i.subtotalRp)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </Kartu>
    </section>
  );
}

function KartuGarisWaktu({ p }: { p: DetailPesanan }): ReactNode {
  // Terbaru di atas: staf paling sering mencari perubahan terakhir.
  const riwayat = p.riwayat.toReversed();
  return (
    <section aria-labelledby="judul-garis-waktu">
      <Kartu>
        <h2 id="judul-garis-waktu" className={gaya.judulKartu}>
          Garis waktu status
        </h2>
        <ol className={gaya.garisWaktu}>
          {riwayat.map((r, i) => (
            <li key={`${r.pada}-${r.status}-${r.jalur ?? ""}`} data-terbaru={i === 0 || undefined}>
              <div className={gaya.barisWaktu}>
                <strong>
                  {labelStatus(r.status)}
                  {r.jalur === null ? "" : ` · Jalur ${LABEL_JALUR_PESANAN[r.jalur]}`}
                </strong>
                <time dateTime={r.pada} className={gaya.samar}>
                  {waktuSingkat(r.pada)}
                </time>
              </div>
              {r.catatan === null ? null : <p>{r.catatan}</p>}
              {r.oleh === null ? null : <p className={gaya.samar}>Oleh {r.oleh.nama}</p>}
            </li>
          ))}
        </ol>
      </Kartu>
    </section>
  );
}

function KartuPembayaran({ b, id }: { b: NonNullable<DetailPesanan["pembayaran"]>; id: string }): ReactNode {
  return (
    <section aria-labelledby="judul-pembayaran">
      <Kartu>
        <div className={gaya.kepalaPekerjaan}>
          <h2 id="judul-pembayaran" className={gaya.judulKartu}>
            Pembayaran
          </h2>
          {b.dpTerverifikasi ? <span className={gaya.lencanaBaik}>DP terverifikasi</span> : <Lencana warna="menunggu">DP belum terverifikasi</Lencana>}
        </div>
        <dl className={gaya.angkaBayar}>
          <dt>Total</dt>
          <dd>{teksRupiah(b.totalRp)}</dd>
          {b.biayaTambahanRp > 0 ? (
            <>
              <dt>Biaya tambahan</dt>
              <dd>{teksRupiah(b.biayaTambahanRp)}</dd>
            </>
          ) : null}
          {b.diskonRp > 0 ? (
            <>
              <dt>Diskon</dt>
              <dd>−{teksRupiah(b.diskonRp)}</dd>
            </>
          ) : null}
          <dt>Syarat DP</dt>
          <dd>{teksRupiah(b.dpSyaratRp)}</dd>
          <dt>Terverifikasi</dt>
          <dd className={gaya.uangMasuk}>{teksRupiah(b.terverifikasiRp)}</dd>
          {b.menungguVerifikasiRp > 0 ? (
            <>
              <dt>Menunggu verifikasi</dt>
              <dd className={gaya.uangMenunggu}>{teksRupiah(b.menungguVerifikasiRp)}</dd>
            </>
          ) : null}
          <dt className={gaya.sisa}>Sisa</dt>
          <dd className={gaya.sisa}>{teksRupiah(b.sisaRp)}</dd>
        </dl>
        {b.riwayat.length === 0 ? (
          <p className={gaya.samar}>Belum ada pembayaran tercatat.</p>
        ) : (
          <ul className={gaya.riwayatBayar} aria-label="Riwayat pembayaran">
            {b.riwayat.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{LABEL_JENIS_BAYAR[r.jenis]}</strong>
                  <span className={gaya.baris2}>
                    {LABEL_METODE_BAYAR[r.metode]} · {waktuSingkat(r.dicatatPada)}
                  </span>
                </span>
                <span className={gaya.kananBayar}>
                  <strong className={gaya.angka}>{teksRupiah(r.nominalRp)}</strong>
                  <span className={gaya.baris2} data-status={r.status}>
                    {LABEL_STATUS_BAYAR[r.status]}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className={gaya.aksiLembar}>
          <Link href={`/pesanan/${encodeURIComponent(id)}/pembayaran`} className={gaya.nomor}>
            Kelola pembayaran
          </Link>
        </p>
      </Kartu>
    </section>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku, hariIni] = await Promise.all([params, wajibPelaku(), hariIniWib()]);
  const hasil = await repositoriPesanan().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Pesanan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;
  return (
    <>
      <Kepala p={p} hariIni={hariIni} />
      <div className={gaya.tataDetail}>
        <div className={gaya.kolomUtama}>
          <KartuPekerjaan p={p} />
          <KartuGarisWaktu p={p} />
        </div>
        <aside className={gaya.kolomSamping} aria-label="Tindakan dan pembayaran">
          <section aria-labelledby="judul-tindakan">
            <Kartu>
              <h2 id="judul-tindakan" className={gaya.judulKartu}>
                Tindakan
              </h2>
              {/* Kunci dari versi data: setelah tindakan berhasil, panel dibuat ulang dengan daftar baru dari server. */}
              <PanelTindakan key={p.versiData} pesanan={p} />
              {/* Perubahan order (PSN-06, TASK-043b): halaman sendiri; boleh tidaknya dijelaskan di sana. */}
              <p>
                <Link href={`/pesanan/${encodeURIComponent(p.id)}/perubahan`} className={gaya.nomor}>
                  Perubahan order
                </Link>
              </p>
            </Kartu>
          </section>
          {p.pembayaran === null ? null : <KartuPembayaran b={p.pembayaran} id={p.id} />}
          <section aria-labelledby="judul-catatan">
            <Kartu>
              <h2 id="judul-catatan" className={gaya.judulKartu}>
                Catatan internal
              </h2>
              <FormCatatanPesanan
                key={p.versiData}
                id={p.id}
                nomor={p.nomor}
                versiData={p.versiData}
                catatan={p.catatan}
                bolehUbah={p.bolehUbahCatatan}
              />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/**
 * Detail pesanan (F-034; PSN-02 sampai PSN-05; TASK-042a), setara layar Android TASK-040: pekerjaan per jalur,
 * garis waktu status, tindakan sesuai peran, pembayaran (hanya peran BYR LIHAT), dan catatan internal.
 * Alamatnya bisa dibuka langsung dan dimuat ulang.
 */
export default function HalamanDetailPesanan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pesanan">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
