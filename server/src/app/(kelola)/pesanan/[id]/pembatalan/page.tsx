import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { Pembatalan, ResponsPembatalan, StatusPembatalan } from "@/kontrak/pembatalan-pesanan/kontrak";
import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import { LABEL_JALUR } from "../../_data/pesanan-contoh";
import { repositoriPesanan } from "../../_data/repositori-pesanan";
import { FormPembatalan } from "./FormPembatalan";
import gp from "../../pesanan.module.css";
import gaya from "../../../pembayaran/pembayaran.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Batalkan pesanan · Sistem DAD" };
}

const LABEL_STATUS_PEMBATALAN: Record<StatusPembatalan, string> = {
  MENUNGGU_PERSETUJUAN: "Menunggu Owner",
  DISETUJUI: "Disetujui Owner",
  DITOLAK: "Ditolak Owner",
  SELESAI: "Sudah dijalankan",
};

const WARNA_STATUS_PEMBATALAN: Record<StatusPembatalan, KelompokWarnaStatus> = {
  MENUNGGU_PERSETUJUAN: "menunggu",
  DISETUJUI: "dikerjakan",
  DITOLAK: "bermasalah",
  SELESAI: "selesai",
};

/** Ringkasan pekerjaan dan dana yang menjadi dasar keputusan (aturan G2: DP tidak dikembalikan). */
function KartuSudahBerjalan({ r }: { r: ResponsPembatalan }): ReactNode {
  const ring = r.ringkasan;
  return (
    <section aria-labelledby="judul-berjalan">
      <Kartu>
        <h2 id="judul-berjalan" className={gp.judulKartu}>
          Yang sudah berjalan
        </h2>
        <ul className={gp.riwayatBayar} aria-label="Pekerjaan pesanan">
          {ring.pekerjaan.map((p) => (
            <li key={p.jalur}>
              <span>Pekerjaan {LABEL_JALUR[p.jalur]}</span>
              <span className={gp.kananBayar}>
                <ChipStatus status={p.status} />
              </span>
            </li>
          ))}
        </ul>
        <dl className={gp.angkaBayar}>
          <dt>Total pesanan</dt>
          <dd>{teksRupiah(ring.totalRp)}</dd>
          <dt>Syarat DP</dt>
          <dd>{teksRupiah(ring.dpSyaratRp)}</dd>
          <dt>Dana terverifikasi</dt>
          <dd className={gp.uangMasuk}>{teksRupiah(ring.terverifikasiRp)}</dd>
          {ring.menungguVerifikasiRp > 0 ? (
            <>
              <dt>Menunggu verifikasi</dt>
              <dd className={gp.uangMenunggu}>{teksRupiah(ring.menungguVerifikasiRp)}</dd>
            </>
          ) : null}
          <dt className={gp.sisa}>DP tidak dikembalikan</dt>
          <dd className={`${gp.sisa} ${gp.uangMenunggu}`} data-testid="dp-tidak-kembali">
            {teksRupiah(ring.dpTidakDikembalikanRp)}
          </dd>
          {ring.kelebihanDpRp > 0 ? (
            <>
              <dt>Kelebihan di atas DP</dt>
              <dd>{teksRupiah(ring.kelebihanDpRp)}</dd>
            </>
          ) : null}
        </dl>
        <p className={gp.samar}>
          Aturan pembatalan: DP tidak dikembalikan. Pembatalan tidak membuat refund otomatis.
          {ring.kelebihanDpRp > 0 ? " Kelebihan di atas DP bisa diajukan refund dari halaman pembayaran setelah pesanan dibatalkan." : ""}
        </p>
      </Kartu>
    </section>
  );
}

const JUDUL_KEPUTUSAN = { MENUNGGU: "Keputusan Owner", DISETUJUI: "Disetujui Owner", DITOLAK: "Ditolak Owner" } as const;

type KeadaanTahap = "selesai" | "sekarang" | "nanti";

function tahapan(b: Pembatalan): { judul: string; keadaan: KeadaanTahap }[] {
  if (b.persetujuan === null) {
    return [
      { judul: "Diajukan", keadaan: "selesai" },
      { judul: "Dijalankan", keadaan: b.dijalankan === null ? "sekarang" : "selesai" },
    ];
  }
  const disetujui = b.persetujuan.status === "DISETUJUI";
  return [
    { judul: "Diajukan", keadaan: "selesai" },
    { judul: JUDUL_KEPUTUSAN[b.persetujuan.status], keadaan: disetujui ? "selesai" : "sekarang" },
    { judul: "Dijalankan", keadaan: b.dijalankan !== null ? "selesai" : disetujui ? "sekarang" : "nanti" },
  ];
}

/** Pengajuan pembatalan terakhir beserta tahapannya. */
function KartuPengajuan({ b }: { b: Pembatalan }): ReactNode {
  return (
    <section aria-labelledby="judul-pengajuan">
      <Kartu>
        <div className={gp.kepalaPekerjaan}>
          <h2 id="judul-pengajuan" className={gp.judulKartu}>
            Pengajuan terakhir{b.persetujuan === null ? "" : ` · ${b.persetujuan.nomor}`}
          </h2>
          <ChipWarna warna={WARNA_STATUS_PEMBATALAN[b.status]} label={LABEL_STATUS_PEMBATALAN[b.status]} />
        </div>
        <ol className={gaya.tahapan} aria-label="Tahapan pembatalan">
          {tahapan(b).map((t) => (
            <li
              key={t.judul}
              data-selesai={t.keadaan === "selesai" || undefined}
              data-sekarang={t.keadaan === "sekarang" || undefined}
              aria-current={t.keadaan === "sekarang" ? "step" : undefined}
            >
              {t.judul}
            </li>
          ))}
        </ol>
        <dl className={gp.angkaBayar}>
          <dt>Alasan</dt>
          <dd>{b.alasan}</dd>
          <dt>Biaya yang sudah keluar</dt>
          <dd>{b.biayaKeluarRp === null ? "Tidak diisi" : teksRupiah(b.biayaKeluarRp)}</dd>
          {b.catatanBiaya === null ? null : (
            <>
              <dt>Catatan biaya</dt>
              <dd>{b.catatanBiaya}</dd>
            </>
          )}
          <dt>Diajukan</dt>
          <dd>
            {b.diajukan.oleh.nama} · {waktuSingkat(b.diajukan.pada)}
          </dd>
          {b.dijalankan === null ? null : (
            <>
              <dt>Dijalankan</dt>
              <dd>
                {b.dijalankan.oleh.nama} · {waktuSingkat(b.dijalankan.pada)}
              </dd>
            </>
          )}
        </dl>
        {b.persetujuan === null || b.persetujuan.alasanDitolak === null ? null : (
          <p role="note" className={gp.pesanGalat}>
            Alasan Owner menolak: {b.persetujuan.alasanDitolak}
          </p>
        )}
      </Kartu>
    </section>
  );
}

async function IsiPembatalan({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPesanan().pratinjauPembatalan(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Pembatalan pesanan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const r = hasil.data;
  return (
    <>
      <header className={gp.kepalaDetail}>
        <KepalaHalaman judul={`Batalkan pesanan ${r.pesanan.nomor}${r.demo ? " (DEMO)" : ""}`} keterangan={`${r.pesanan.judul} · ${r.pesanan.pelanggan.nama}`} />
        <div className={gp.barisLencana}>
          <ChipStatus status={r.pesanan.status} />
          {r.demo ? <span className={gaya.lencanaDemo}>DEMO · data contoh, bukan pesanan sungguhan</span> : null}
        </div>
        <p>
          <Link href={`/pesanan/${encodeURIComponent(r.pesanan.id)}`} className={gp.nomor}>
            Detail pesanan {r.pesanan.nomor}
          </Link>
        </p>
      </header>
      <div className={gp.tataDetail}>
        <div className={gp.kolomUtama}>
          <KartuSudahBerjalan r={r} />
          {r.terakhir === null ? null : <KartuPengajuan b={r.terakhir} />}
        </div>
        <aside className={gp.kolomSamping} aria-label="Tindakan pembatalan">
          <section aria-labelledby="judul-tindakan-batal">
            <Kartu>
              <h2 id="judul-tindakan-batal" className={gp.judulKartu}>
                {r.langkah === "SUDAH_DIBATALKAN" ? "Pesanan dibatalkan" : "Batalkan pesanan"}
              </h2>
              <FormPembatalan key={`${String(r.pesanan.versiData)}-${r.terakhir?.id ?? "baru"}`} r={r} />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/** Formulir pembatalan pesanan (PSN-07, U13): alasan dan biaya tercatat, Owner memutuskan. */
export default function HalamanPembatalan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pesanan">
        <IsiPembatalan {...props} />
      </JagaAkses>
    </Suspense>
  );
}
