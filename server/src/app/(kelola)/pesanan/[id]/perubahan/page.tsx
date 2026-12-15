import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { Ikon, type NamaIkon } from "@/komponen/ikon";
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

/** Kepala kartu ala rancangan Stitch: kotak ikon, judul, keterangan, dan lencana di kanan. */
function KepalaKartu({ id, ikon, judul, keterangan, kanan }: { id: string; ikon: NamaIkon; judul: string; keterangan?: ReactNode; kanan?: ReactNode }): ReactNode {
  return (
    <div className={gr.kepalaKartu}>
      <span className={gr.kotakIkon} aria-hidden="true">
        <Ikon nama={ikon} ukuran={20} />
      </span>
      <div className={gr.judulKepala}>
        <h2 id={id}>{judul}</h2>
        {keterangan === undefined ? null : <p className={gp.samar}>{keterangan}</p>}
      </div>
      {kanan}
    </div>
  );
}

const KETERANGAN_TAHAP = { sekarang: "Sedang berjalan", gagal: "Berhenti di sini", nanti: "Menunggu" } as const;

/** Lima tahapan sebagai langkah bernomor: yang selesai bercentang, yang aktif berlatar ungu. */
function Tahapan({ o }: { o: PerubahanOrder }): ReactNode {
  const waktu = [o.dicatat.pada, o.penilaian?.pada ?? null, null, null, o.diterapkan?.pada ?? null];
  return (
    <section aria-label="Tahapan" className={gr.kartuTahapan}>
      <ol className={gr.tahapan} aria-label="Tahapan perubahan">
        {tahapanPerubahan(o).map((t, i) => (
          <li key={t.judul} data-keadaan={t.keadaan} aria-current={t.keadaan === "sekarang" ? "step" : undefined}>
            <span className={gr.titikTahap} aria-hidden="true">
              {t.keadaan === "selesai" ? <Ikon nama="centang" ukuran={18} /> : t.keadaan === "gagal" ? <Ikon nama="tutup" ukuran={18} /> : i + 1}
            </span>
            <span className={gr.judulTahap}>{t.judul}</span>
            <span className={gr.ketTahap}>{t.keadaan === "selesai" ? (waktu[i] === null ? "Selesai" : waktuSingkat(waktu[i])) : KETERANGAN_TAHAP[t.keadaan]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Permintaan pelanggan beserta pencatat dan jejak keputusan. */
function KartuPermintaan({ o }: { o: PerubahanOrder }): ReactNode {
  return (
    <section aria-labelledby="judul-permintaan">
      <Kartu>
        <KepalaKartu
          id="judul-permintaan"
          ikon="desain"
          judul={`Permintaan ${o.nomor}`}
          keterangan={
            <>
              Diajukan oleh <strong>{o.dicatat.oleh.nama}</strong> · {waktuSingkat(o.dicatat.pada)}
            </>
          }
          kanan={<ChipWarna warna={WARNA_STATUS_PERUBAHAN[o.status]} label={LABEL_STATUS_PERUBAHAN[o.status]} />}
        />
        <blockquote className={gr.permintaan}>{o.permintaan}</blockquote>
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

/** Penilaian dampak per baris berikon; tanpa lencana keadaan karena kontrak hanya menyimpan teks penilaian. */
function KartuDampak({ o }: { o: PerubahanOrder }): ReactNode {
  const n = o.penilaian;
  return (
    <section aria-labelledby="judul-dampak">
      <Kartu>
        <KepalaKartu
          id="judul-dampak"
          ikon="laporan"
          judul="Analisis dampak produksi"
          keterangan={n === null ? undefined : `Dinilai ${n.oleh.nama} · ${waktuSingkat(n.pada)}`}
        />
        {n === null ? (
          <p className={gp.samar}>Belum dinilai. Desainer (Jalur Cetak), tim produksi (Jalur Proyek), atau Admin menilai dampaknya dulu.</p>
        ) : (
          <dl className={gr.dampak}>
            {(
              [
                ["stok", "Bahan", n.bahan],
                ["jam", "Jadwal", n.jadwal],
                ["produksi", "Pekerjaan yang sudah berjalan", n.pekerjaanBerjalan],
              ] as const
            ).map(([ikon, label, isi]) => (
              <div key={label} className={gr.barisDampak}>
                <span className={gr.ikonDampak} aria-hidden="true">
                  <Ikon nama={ikon} ukuran={20} />
                </span>
                <dt>{label}</dt>
                <dd>{isi}</dd>
              </div>
            ))}
          </dl>
        )}
      </Kartu>
    </section>
  );
}

const LABEL_VERSI = { DRAF: "Draf", TERKIRIM: "Terkirim ke pelanggan", DISETUJUI: "Disetujui pelanggan", DITOLAK: "Ditolak pelanggan", KEDALUWARSA: "Kedaluwarsa" } as const;
const WARNA_VERSI = { DRAF: "draf", TERKIRIM: "menunggu", DISETUJUI: "selesai", DITOLAK: "bermasalah", KEDALUWARSA: "bermasalah" } as const;

/** Revisi penawaran dengan tabel komponen biaya; tabel disembunyikan untuk peran tanpa hak lihat uang. */
function KartuRevisi({ o }: { o: PerubahanOrder }): ReactNode {
  const v = o.revisi;
  if (v === null) return null;
  const u = v.uang;
  return (
    <section aria-labelledby="judul-revisi">
      <Kartu>
        <KepalaKartu
          id="judul-revisi"
          ikon="penawaran"
          judul={`Revisi penawaran ${v.nomorPenawaran}`}
          keterangan={`Versi ${String(v.nomorVersi)}`}
          kanan={<ChipWarna warna={WARNA_VERSI[v.statusVersi]} label={LABEL_VERSI[v.statusVersi]} />}
        />
        {u === null ? (
          <p className={gp.samar}>Rincian harga hanya untuk peran yang boleh melihat pembayaran.</p>
        ) : (
          <>
            <table className={gr.tabelUang} aria-label="Perbandingan harga">
              <thead>
                <tr>
                  <th scope="col">Komponen biaya</th>
                  <th scope="col">Nilai</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Total lama</th>
                  <td>{teksRupiah(u.totalLamaRp)}</td>
                </tr>
                <tr>
                  <th scope="row">Total baru</th>
                  <td className={gr.angkaUtama}>{teksRupiah(u.totalBaruRp)}</td>
                </tr>
                <tr>
                  <th scope="row">Selisih</th>
                  <td className={u.selisihRp > 0 ? gr.selisihNaik : undefined} data-testid="selisih-perubahan">
                    {teksSelisih(u.selisihRp, teksRupiah)}
                  </td>
                </tr>
                <tr className={gr.barisDp}>
                  <th scope="row">Syarat DP lama</th>
                  <td>{teksRupiah(u.dpSyaratLamaRp)}</td>
                </tr>
                <tr className={gr.barisDp}>
                  <th scope="row">Syarat DP baru</th>
                  <td className={gr.angkaUtama}>{teksRupiah(u.dpSyaratBaruRp)}</td>
                </tr>
              </tbody>
            </table>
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

/** Riwayat sebagai tabel: nomor, deskripsi ringkas, status, tanggal. */
function KartuRiwayat({ r }: { r: ResponsPerubahanOrder }): ReactNode {
  if (r.riwayat.length === 0) return null;
  return (
    <section aria-labelledby="judul-riwayat-perubahan">
      <Kartu>
        <KepalaKartu id="judul-riwayat-perubahan" ikon="riwayat" judul="Riwayat perubahan" keterangan={`${String(r.riwayat.length)} permintaan terakhir`} />
        <div className={gr.gulirTabel}>
          <table className={gr.tabelRiwayat} aria-label="Riwayat perubahan">
            <thead>
              <tr>
                <th scope="col">Nomor</th>
                <th scope="col">Deskripsi ringkas</th>
                <th scope="col">Status</th>
                <th scope="col">Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {r.riwayat.map((o) => (
                <tr key={o.id}>
                  <td className={gp.nomor}>{o.nomor}</td>
                  <td className={gr.ringkasRiwayat} title={o.permintaan}>
                    {o.permintaan}
                  </td>
                  <td>
                    <ChipWarna warna={WARNA_STATUS_PERUBAHAN[o.status]} label={LABEL_STATUS_PERUBAHAN[o.status]} />
                  </td>
                  <td className={gr.tanggal}>{waktuSingkat((o.diterapkan ?? o.dibatalkan ?? o.dicatat).pada)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
      {o === null ? null : <Tahapan o={o} />}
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
            <Ikon nama="info" ukuran={20} />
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
