import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { DetailRefund } from "@/kontrak/pembayaran/kontrak";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import { hariIniWib } from "../../../pesanan/RincianPesanan";
import { LABEL_STATUS_REFUND, tanggalIndonesia, ukuranBerkas, WARNA_STATUS_REFUND } from "../../_data/label-pembayaran";
import { repositoriPembayaran } from "../../_data/repositori-pembayaran";
import { FormCatatTransferRefund } from "./FormCatatTransferRefund";
import gp from "../../../pesanan/pesanan.module.css";
import gaya from "../../pembayaran.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Rincian refund · Sistem DAD" };
}

type KeadaanLangkah = "selesai" | "sekarang" | "nanti";

/** Keadaan tiap langkah per status refund: diajukan, keputusan Owner, transfer dicatat. */
const LANGKAH: Record<DetailRefund["refund"]["status"], readonly [KeadaanLangkah, KeadaanLangkah, KeadaanLangkah]> = {
  MENUNGGU_PERSETUJUAN: ["selesai", "sekarang", "nanti"],
  DISETUJUI: ["selesai", "selesai", "sekarang"],
  DITRANSFER: ["selesai", "selesai", "selesai"],
  DITOLAK: ["selesai", "sekarang", "nanti"],
};

/** Tahapan refund (BYR-10): diajukan, disetujui Owner, transfer dicatat. */
function Tahapan({ r }: { r: DetailRefund }): ReactNode {
  const status = r.refund.status;
  const judul = ["Diajukan", status === "DITOLAK" ? "Ditolak Owner" : "Disetujui Owner", "Transfer dicatat"];
  return (
    <ol className={gaya.tahapan} aria-label="Tahapan refund">
      {LANGKAH[status].map((keadaan, i) => (
        <li
          key={judul[i]}
          data-selesai={keadaan === "selesai" || undefined}
          data-sekarang={keadaan === "sekarang" || undefined}
          aria-current={keadaan === "sekarang" ? "step" : undefined}
        >
          {judul[i]}
        </li>
      ))}
    </ol>
  );
}

async function IsiRefund({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku, hariIni] = await Promise.all([params, wajibPelaku(), hariIniWib()]);
  const hasil = await repositoriPembayaran().detailRefund(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Refund gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const r = hasil.data;
  // Satu-satunya tindakan refund adalah CATAT_TRANSFER (kontrak).
  const catat = r.tindakan.at(0);
  return (
    <>
      <header className={gp.kepalaDetail}>
        <KepalaHalaman judul={`Refund ${r.pesanan.nomor}${r.refund.demo ? " (DEMO)" : ""}`} keterangan={`${r.pesanan.judul} · ${r.pesanan.pelanggan.nama}`} />
        <div className={gp.barisLencana}>
          <ChipWarna warna={WARNA_STATUS_REFUND[r.refund.status]} label={LABEL_STATUS_REFUND[r.refund.status]} />
          {r.refund.demo ? <span className={gaya.lencanaDemo}>DEMO · data contoh</span> : null}
        </div>
        <p>
          <Link href={`/pesanan/${encodeURIComponent(r.pesanan.id)}/pembayaran`} className={gp.nomor}>
            Pembayaran pesanan {r.pesanan.nomor}
          </Link>
        </p>
      </header>
      <Tahapan r={r} />
      <div className={gp.tataDetail}>
        <div className={gp.kolomUtama}>
          <section aria-labelledby="judul-rincian-refund">
            <Kartu>
              <h2 id="judul-rincian-refund" className={gp.judulKartu}>
                Rincian refund
              </h2>
              <dl className={gp.rincian}>
                <dt>Nominal diajukan</dt>
                <dd>{teksRupiah(r.refund.nominalUsulanRp)}</dd>
                <dt>Nominal disetujui</dt>
                <dd className={r.refund.nominalDisetujuiRp === null ? gp.samar : undefined}>
                  {r.refund.nominalDisetujuiRp === null ? "Belum diputuskan" : teksRupiah(r.refund.nominalDisetujuiRp)}
                </dd>
                <dt>Alasan</dt>
                <dd>{r.refund.alasan}</dd>
                <dt>Diajukan oleh</dt>
                <dd>
                  {r.refund.diajukanOleh.nama} · {waktuSingkat(r.refund.diajukanPada)}
                </dd>
                {r.alasanDitolak === null ? null : (
                  <>
                    <dt>Alasan ditolak</dt>
                    <dd>{r.alasanDitolak}</dd>
                  </>
                )}
              </dl>
            </Kartu>
          </section>
          {r.transfer === null ? null : (
            <section aria-labelledby="judul-transfer">
              <Kartu>
                <h2 id="judul-transfer" className={gp.judulKartu}>
                  Transfer refund
                </h2>
                <dl className={gp.rincian}>
                  <dt>Tanggal transfer</dt>
                  <dd>{tanggalIndonesia(r.transfer.tanggalTransfer)}</dd>
                  <dt>Dicatat oleh</dt>
                  <dd>
                    {r.transfer.oleh.nama} · {waktuSingkat(r.transfer.pada)}
                  </dd>
                  <dt>Catatan</dt>
                  <dd className={r.transfer.catatan === null ? gp.samar : undefined}>{r.transfer.catatan ?? "Tidak diisi"}</dd>
                  <dt>Foto bukti</dt>
                  <dd>
                    {r.bukti.length === 0
                      ? "Belum ada foto bukti."
                      : r.bukti.map((b, i) => `Foto ${String(i + 1)} (${ukuranBerkas(b.ukuranByte)})`).join(", ")}
                  </dd>
                </dl>
                {r.refund.demo ? null : (
                  <p>
                    {/* Nota kredit terbit bersama pencatatan transfer dan merujuk invoice asal (N62). */}
                    <a
                      href={`/api/v1/refund/${encodeURIComponent(r.refund.id)}/nota-kredit/pdf`}
                      target="_blank"
                      rel="noopener"
                      className={gaya.tautanDokumen}
                    >
                      Unduh nota kredit (PDF)
                    </a>
                  </p>
                )}
              </Kartu>
            </section>
          )}
        </div>
        <aside className={gp.kolomSamping} aria-label="Tindakan refund">
          <section aria-labelledby="judul-tindakan-refund">
            <Kartu>
              <h2 id="judul-tindakan-refund" className={gp.judulKartu}>
                Catat transfer refund
              </h2>
              {catat?.boleh === true ? (
                <FormCatatTransferRefund key={r.versiData} r={r} hariIni={hariIni} />
              ) : (
                <p className={gp.samar}>
                  {r.refund.status === "DISETUJUI"
                    ? "Transfer refund dicatat oleh Owner atau Manager."
                    : r.refund.status === "DITRANSFER"
                      ? "Transfer refund sudah dicatat."
                      : "Transfer dicatat setelah refund disetujui Owner."}
                </p>
              )}
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/** Rincian refund (F-036; BYR-10; TASK-042b), setara layar Android TASK-041. */
export default function HalamanRefund({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pembayaran">
        <IsiRefund params={params} />
      </JagaAkses>
    </Suspense>
  );
}
