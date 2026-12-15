import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { PerubahanOrder, ResponsPerubahanOrder } from "@/kontrak/perubahan-order/kontrak";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../../_umum/pelaku";
import { LABEL_STATUS_PERUBAHAN, WARNA_STATUS_PERUBAHAN, penjelasanUang, tahapanPerubahan, teksSelisih } from "../../_data/label-perubahan";
import { repositoriPesanan } from "../../_data/repositori-pesanan";
import { FormPerubahan } from "./FormPerubahan";
import gp from "../../pesanan.module.css";
import gaya from "../../../pembayaran/pembayaran.module.css";
import gr from "./perubahan.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Perubahan order · Sistem DAD" };
}

function Tahapan({ o }: { o: PerubahanOrder }): ReactNode {
  return (
    <ol className={gr.tahapan} aria-label="Tahapan perubahan">
      {tahapanPerubahan(o).map((t) => (
        <li key={t.judul} data-keadaan={t.keadaan} aria-current={t.keadaan === "sekarang" ? "step" : undefined}>
          {t.judul}
        </li>
      ))}
    </ol>
  );
}

/** Permintaan, penilaian dampak, dan revisi penawaran dari satu permintaan perubahan. */
function KartuPermintaan({ o }: { o: PerubahanOrder }): ReactNode {
  return (
    <section aria-labelledby="judul-permintaan">
      <Kartu>
        <div className={gp.kepalaPekerjaan}>
          <h2 id="judul-permintaan" className={gp.judulKartu}>
            Permintaan {o.nomor}
          </h2>
          <ChipWarna warna={WARNA_STATUS_PERUBAHAN[o.status]} label={LABEL_STATUS_PERUBAHAN[o.status]} />
        </div>
        <Tahapan o={o} />
        <p className={gr.permintaan}>{o.permintaan}</p>
        <p className={gp.samar}>
          Dicatat {o.dicatat.oleh.nama} · {waktuSingkat(o.dicatat.pada)}
        </p>
        {o.persetujuan === null || o.persetujuan.alasanDitolak === null ? null : (
          <p role="note" className={gp.pesanGalat}>
            Alasan Owner menolak: {o.persetujuan.alasanDitolak}
          </p>
        )}
        {o.dibatalkan === null ? null : (
          <p className={gp.samar}>
            Dibatalkan {o.dibatalkan.oleh.nama} · {waktuSingkat(o.dibatalkan.pada)}: {o.dibatalkan.alasan}
          </p>
        )}
        {o.diterapkan === null ? null : (
          <p className={gp.samar}>
            Diterapkan {o.diterapkan.oleh.nama} · {waktuSingkat(o.diterapkan.pada)}
          </p>
        )}
      </Kartu>
    </section>
  );
}

function KartuDampak({ o }: { o: PerubahanOrder }): ReactNode {
  return (
    <section aria-labelledby="judul-dampak">
      <Kartu>
        <h2 id="judul-dampak" className={gp.judulKartu}>
          Dampak
        </h2>
        {o.penilaian === null ? (
          <p className={gp.samar}>Belum dinilai. Desainer (Jalur Cetak), tim produksi (Jalur Proyek), atau Admin menilai dampaknya dulu.</p>
        ) : (
          <>
            <dl className={gr.dampak}>
              <dt>Bahan</dt>
              <dd>{o.penilaian.bahan}</dd>
              <dt>Jadwal</dt>
              <dd>{o.penilaian.jadwal}</dd>
              <dt>Pekerjaan yang sudah berjalan</dt>
              <dd>{o.penilaian.pekerjaanBerjalan}</dd>
            </dl>
            <p className={gp.samar}>
              Dinilai {o.penilaian.oleh.nama} · {waktuSingkat(o.penilaian.pada)}
            </p>
          </>
        )}
      </Kartu>
    </section>
  );
}

const LABEL_VERSI = { DRAF: "Draf", TERKIRIM: "Terkirim ke pelanggan", DISETUJUI: "Disetujui pelanggan", DITOLAK: "Ditolak pelanggan", KEDALUWARSA: "Kedaluwarsa" } as const;
const WARNA_VERSI = { DRAF: "draf", TERKIRIM: "menunggu", DISETUJUI: "selesai", DITOLAK: "bermasalah", KEDALUWARSA: "bermasalah" } as const;

function KartuRevisi({ o }: { o: PerubahanOrder }): ReactNode {
  const v = o.revisi;
  if (v === null) return null;
  const u = v.uang;
  return (
    <section aria-labelledby="judul-revisi">
      <Kartu>
        <div className={gp.kepalaPekerjaan}>
          <h2 id="judul-revisi" className={gp.judulKartu}>
            Revisi penawaran {v.nomorPenawaran} · versi {v.nomorVersi}
          </h2>
          <ChipWarna warna={WARNA_VERSI[v.statusVersi]} label={LABEL_VERSI[v.statusVersi]} />
        </div>
        {u === null ? (
          <p className={gp.samar}>Rincian harga hanya untuk peran yang boleh melihat pembayaran.</p>
        ) : (
          <>
            <dl className={gp.angkaBayar} aria-label="Perbandingan harga">
              <dt>Total lama</dt>
              <dd>{teksRupiah(u.totalLamaRp)}</dd>
              <dt>Total baru</dt>
              <dd>{teksRupiah(u.totalBaruRp)}</dd>
              <dt className={gp.sisa}>Selisih</dt>
              <dd className={`${gp.sisa} ${u.selisihRp > 0 ? gr.selisihNaik : ""}`} data-testid="selisih-perubahan">
                {teksSelisih(u.selisihRp, teksRupiah)}
              </dd>
              <dt>Syarat DP lama</dt>
              <dd>{teksRupiah(u.dpSyaratLamaRp)}</dd>
              <dt>Syarat DP baru</dt>
              <dd>{teksRupiah(u.dpSyaratBaruRp)}</dd>
            </dl>
            <p className={gp.samar}>{penjelasanUang(u.selisihRp)}</p>
          </>
        )}
        {v.statusVersi === "DRAF" || v.statusVersi === "TERKIRIM" ? (
          <p>
            <Link href={`/penawaran/${encodeURIComponent(v.penawaranId)}`} className={gaya.tautan}>
              {v.statusVersi === "DRAF" ? `Ubah lalu kirim revisi di penawaran ${v.nomorPenawaran}` : `Buka penawaran ${v.nomorPenawaran}`}
            </Link>
          </p>
        ) : null}
      </Kartu>
    </section>
  );
}

function KartuRiwayat({ r }: { r: ResponsPerubahanOrder }): ReactNode {
  if (r.riwayat.length === 0) return null;
  return (
    <section aria-labelledby="judul-riwayat-perubahan">
      <Kartu>
        <h2 id="judul-riwayat-perubahan" className={gp.judulKartu}>
          Riwayat perubahan
        </h2>
        <ul className={gr.riwayat} aria-label="Riwayat perubahan">
          {r.riwayat.map((o) => (
            <li key={o.id}>
              <span className={gp.nomor}>{o.nomor}</span>
              <span className={gr.ringkasRiwayat} title={o.permintaan}>
                {o.permintaan}
              </span>
              <span>
                <ChipWarna warna={WARNA_STATUS_PERUBAHAN[o.status]} label={LABEL_STATUS_PERUBAHAN[o.status]} />{" "}
                <span className={gp.samar}>{waktuSingkat((o.diterapkan ?? o.dibatalkan ?? o.dicatat).pada)}</span>
              </span>
            </li>
          ))}
        </ul>
      </Kartu>
    </section>
  );
}

async function IsiPerubahan({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPesanan().bacaPerubahan(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Perubahan order gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const r = hasil.data;
  const o = r.aktif;
  return (
    <>
      <header className={gp.kepalaDetail}>
        <KepalaHalaman judul={`Perubahan order ${r.pesanan.nomor}${r.demo ? " (DEMO)" : ""}`} keterangan={`${r.pesanan.judul} · ${r.pesanan.pelanggan.nama}`} />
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
          {o === null ? null : (
            <>
              <KartuPermintaan o={o} />
              <KartuDampak o={o} />
              <KartuRevisi o={o} />
            </>
          )}
          <KartuRiwayat r={r} />
          {o === null && r.riwayat.length === 0 ? (
            <Kartu>
              <p className={gp.samar}>Belum ada permintaan perubahan untuk pesanan ini.</p>
            </Kartu>
          ) : null}
        </div>
        <aside className={gp.kolomSamping} aria-label="Tindakan perubahan">
          <p className={gr.info} role="note">
            Produksi tetap memakai spesifikasi lama sampai perubahan disetujui pelanggan dan Owner lalu diterapkan.
          </p>
          <section aria-labelledby="judul-tindakan-perubahan">
            <Kartu>
              <h2 id="judul-tindakan-perubahan" className={gp.judulKartu}>
                {o === null ? "Catat permintaan" : "Tindakan"}
              </h2>
              <FormPerubahan key={`${String(r.pesanan.versiData)}-${o?.id ?? "baru"}-${String(o?.versiData ?? 0)}`} r={r} />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/** Permintaan perubahan order (PSN-06; N67): dampak, revisi penawaran, keputusan Owner, lalu diterapkan. */
export default function HalamanPerubahan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pesanan">
        <IsiPerubahan {...props} />
      </JagaAkses>
    </Suspense>
  );
}
