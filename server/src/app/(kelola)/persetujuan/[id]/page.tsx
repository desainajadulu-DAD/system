import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../../_umum/menu-peran";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import {
  alasanTidakBisaMemutuskan,
  langkahAktif,
  LABEL_JENIS_PERSETUJUAN,
  LABEL_STATUS_LANGKAH,
  LABEL_STATUS_PERSETUJUAN,
  LABEL_TINDAKAN_LANGKAH,
  WARNA_STATUS_LANGKAH,
  WARNA_STATUS_PERSETUJUAN,
} from "../_data/label-persetujuan";
import { repositoriPersetujuan } from "../_data/repositori-persetujuan";
import { KeputusanPersetujuan } from "./KeputusanPersetujuan";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Rincian persetujuan · Sistem DAD" };
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await repositoriPersetujuan().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Permintaan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;
  const aktif = langkahAktif(p);
  const alasanTidakBisa = alasanTidakBisaMemutuskan(pelaku, p);

  return (
    <>
      <KepalaHalaman judul={`${p.nomor} · ${LABEL_JENIS_PERSETUJUAN[p.jenis]}`} keterangan={p.ringkasan} />
      <Kartu>
        <dl className={gaya.rincian}>
          <dt>Status</dt>
          <dd>
            <ChipWarna warna={WARNA_STATUS_PERSETUJUAN[p.status]} label={LABEL_STATUS_PERSETUJUAN[p.status]} />
          </dd>
          <dt>Nilai</dt>
          <dd>{p.nominalRp === null ? "Tidak ada nilai uang" : teksRupiah(p.nominalRp)}</dd>
          <dt>Pemohon</dt>
          <dd>
            {p.pemohon.nama} ({LABEL_PERAN[p.pemohon.peran]})
          </dd>
          <dt>Diajukan</dt>
          <dd>{waktuSingkat(p.diajukan)}</dd>
          {p.rujukan !== null ? (
            <>
              <dt>Rujukan</dt>
              <dd>
                {labelJenisRujukan(p.rujukan.jenis)} {p.rujukan.nomor}
              </dd>
            </>
          ) : null}
          {p.rincian.map((r) => (
            <RincianBaris key={r.label} label={r.label} nilai={r.nilai} />
          ))}
        </dl>
      </Kartu>

      {p.lampiran.length > 0 ? (
        <section className={gayaKelola.bagian} aria-labelledby="judul-lampiran">
          <h2 id="judul-lampiran" className={gayaKelola.judulBagian}>
            Lampiran
          </h2>
          <Kartu>
            <ul className={gaya.daftarBaris} aria-label="Daftar lampiran">
              {p.lampiran.map((l) => (
                <li key={l.url}>
                  <a href={l.url} className={gaya.tautanNama} target="_blank" rel="noreferrer">
                    {l.nama}
                  </a>
                </li>
              ))}
            </ul>
          </Kartu>
        </section>
      ) : null}

      <section className={gayaKelola.bagian} aria-labelledby="judul-langkah">
        <h2 id="judul-langkah" className={gayaKelola.judulBagian}>
          Langkah persetujuan
        </h2>
        <Kartu>
          <ol className={gaya.daftarBaris} aria-label="Langkah persetujuan">
            {p.langkah.map((l) => (
              <li key={l.urutan} aria-current={l === aktif ? "step" : undefined}>
                <span className={gaya.judulBaris}>
                  {l.urutan}. {l.peranPenyetuju === "OWNER" ? "Owner" : "Manager"} {LABEL_TINDAKAN_LANGKAH[l.tindakan].toLowerCase()}{" "}
                  <ChipWarna warna={WARNA_STATUS_LANGKAH[l.status]} label={LABEL_STATUS_LANGKAH[l.status]} />
                </span>
                {l.oleh !== null && l.waktu !== null ? (
                  <span className={gaya.keteranganBaris}>
                    {l.oleh.nama} · {waktuSingkat(l.waktu)}
                    {l.alasan !== null ? ` · ${l.alasan}` : ""}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </Kartu>
      </section>

      <section className={gayaKelola.bagian} aria-labelledby="judul-keputusan">
        <h2 id="judul-keputusan" className={gayaKelola.judulBagian}>
          Keputusan
        </h2>
        {alasanTidakBisa === null && aktif !== null ? (
          <KeputusanPersetujuan
            key={`${p.status}-${String(aktif.urutan)}`}
            id={p.id}
            nomor={p.nomor}
            labelSetuju={aktif.tindakan === "PERIKSA" ? "Teruskan ke Owner" : "Setujui"}
            pesanSetuju={aktif.tindakan === "PERIKSA" ? `${p.nomor} diteruskan ke Owner.` : `${p.nomor} disetujui.`}
          />
        ) : (
          <p className={gaya.samar} data-testid="alasan-tidak-bisa-memutuskan">
            {alasanTidakBisa}
          </p>
        )}
      </section>
    </>
  );
}

/** Kode jenis rujukan dari API (misalnya `PESANAN`, `PENAWARAN`) menjadi label biasa: "Pesanan". */
function labelJenisRujukan(jenis: string): string {
  const kata = jenis.replaceAll("_", " ").toLowerCase();
  return kata.charAt(0).toUpperCase() + kata.slice(1);
}

function RincianBaris({ label, nilai }: { label: string; nilai: string }): ReactNode {
  return (
    <>
      <dt>{label}</dt>
      <dd>{nilai}</dd>
    </>
  );
}

/** Rincian satu permintaan persetujuan (APV-01, APV-02): isi, langkah berurutan, dan tombol keputusan. */
export default function HalamanDetailPersetujuan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="persetujuan">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
