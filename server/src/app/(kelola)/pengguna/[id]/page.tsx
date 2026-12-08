import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../../_umum/menu-peran";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { LABEL_STATUS_AKUN, WARNA_STATUS_AKUN } from "../_data/label-pengguna";
import { repositoriPengguna } from "../_data/repositori-pengguna";
import { AksiAkun, TombolCabutSesi } from "./AksiAkun";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Rincian pengguna · Sistem DAD" };
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await repositoriPengguna().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Akun gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const akun = hasil.data;
  const akunSendiri = akun.id === pelaku.id;

  return (
    <>
      <KepalaHalaman judul={akun.nama} keterangan={`${LABEL_PERAN[akun.peran]} · ${akun.nomorHp}`} />
      <Kartu>
        <dl className={gaya.rincian}>
          <dt>Status</dt>
          <dd>
            <ChipWarna warna={WARNA_STATUS_AKUN[akun.status]} label={LABEL_STATUS_AKUN[akun.status]} />{" "}
            {akunSendiri ? <Lencana warna="menunggu">Akun Anda</Lencana> : null}
          </dd>
          {akun.alasanStatus !== null ? (
            <>
              <dt>Alasan</dt>
              <dd>{akun.alasanStatus}</dd>
            </>
          ) : null}
          <dt>Peran</dt>
          <dd>{LABEL_PERAN[akun.peran]}</dd>
          <dt>Nomor HP</dt>
          <dd>{akun.nomorHp}</dd>
          <dt>Dibuat</dt>
          <dd>{waktuSingkat(akun.dibuat)}</dd>
          <dt>Terakhir aktif</dt>
          <dd>{akun.terakhirAktif === null ? "Belum pernah masuk" : waktuSingkat(akun.terakhirAktif)}</dd>
        </dl>
      </Kartu>

      <section className={gayaKelola.bagian} aria-labelledby="judul-perangkat">
        <div className={gaya.bilahAlat}>
          <h2 id="judul-perangkat" className={gayaKelola.judulBagian}>
            Perangkat yang sedang masuk ({akun.sesiAktif})
          </h2>
          <TombolCabutSesi akun={akun} />
        </div>
        <Kartu>
          {akun.sesi.length === 0 ? (
            <LayarKosong
              tingkatJudul={3}
              ikon="pengguna"
              judul="Tidak ada perangkat yang masuk"
              penjelasan={
                akun.status === "AKTIF"
                  ? "Perangkat muncul di sini setelah karyawan masuk di HP-nya."
                  : "Akun yang diblokir atau nonaktif tidak punya perangkat yang masuk."
              }
            />
          ) : (
            <ul className={gaya.daftarBaris} aria-label="Daftar perangkat">
              {akun.sesi.map((s) => (
                <li key={s.id}>
                  <span className={gaya.judulBaris}>{s.namaPerangkat}</span>
                  <span className={gaya.keteranganBaris}>
                    Masuk {waktuSingkat(s.dibuat)} · terakhir dipakai {waktuSingkat(s.terakhirDipakai)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Kartu>
      </section>

      <section className={gayaKelola.bagian} aria-labelledby="judul-tindakan">
        <h2 id="judul-tindakan" className={gayaKelola.judulBagian}>
          Tindakan
        </h2>
        <AksiAkun key={`${akun.status}-${akun.peran}-${akun.nama}`} akun={akun} akunSendiri={akunSendiri} />
      </section>
    </>
  );
}

/** Rincian satu akun (AKS-04, AKS-07): status, perangkat yang masuk, dan tindakan Owner. */
export default function HalamanDetailPengguna({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pengguna">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
