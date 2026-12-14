import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { AlamatPelanggan, DetailPelanggan, Izin } from "@/kontrak/pelanggan/kontrak";
import { tautanBukaTitik } from "@/umum/titik-maps";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../_umum/pelaku";
import {
  LABEL_ALAMAT,
  LABEL_JENIS_PELANGGAN,
  LABEL_RIWAYAT,
  LABEL_SUMBER_PELANGGAN,
  tampilanWhatsapp,
} from "../_data/label-pelanggan";
import { bolehKelolaPelanggan, repositoriPelanggan } from "../_data/repositori-pelanggan";
import gayaPelanggan from "../pelanggan.module.css";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Rincian pelanggan · Sistem DAD" };
}

function TeksIzin({ izin, ya, tidak }: { izin: Izin; ya: string; tidak: string }): ReactNode {
  if (izin.diubahPada === null) return <span className={gaya.samar}>Belum ditanyakan</span>;
  return (
    <>
      {izin.aktif ? ya : tidak}
      <span className={gaya.samar}> · dicatat {waktuSingkat(izin.diubahPada)}</span>
    </>
  );
}

function KartuAlamat({ alamat }: { alamat: AlamatPelanggan }): ReactNode {
  return (
    <Kartu>
      <h3 className={gaya.judulBaris}>{LABEL_ALAMAT[alamat.label]}</h3>
      <p>{alamat.alamat}</p>
      {alamat.titik !== null ? (
        <p>
          <span className={`${gaya.samar} ${gayaPelanggan.titik}`}>
            Titik {alamat.titik.lintang}, {alamat.titik.bujur}
          </span>{" "}
          <a href={tautanBukaTitik(alamat.titik)} target="_blank" rel="noopener noreferrer" className={gaya.tautanNama}>
            Buka di Google Maps
          </a>
        </p>
      ) : alamat.tautanMaps !== null ? (
        <p className={gaya.samar}>
          Titik belum terbaca dari tautan pendek.{" "}
          <a href={alamat.tautanMaps} target="_blank" rel="noopener noreferrer" className={gaya.tautanNama}>
            Buka tautan
          </a>
        </p>
      ) : (
        <p className={gaya.samar}>Belum ada titik lokasi.</p>
      )}
    </Kartu>
  );
}

function BagianRiwayat({ pelanggan }: { pelanggan: DetailPelanggan }): ReactNode {
  return (
    <section className={gayaKelola.bagian} aria-labelledby="judul-riwayat">
      <h2 id="judul-riwayat" className={gayaKelola.judulBagian}>
        Riwayat ({pelanggan.riwayat.length})
      </h2>
      <Kartu>
        {pelanggan.riwayat.length === 0 ? (
          <LayarKosong
            tingkatJudul={3}
            ikon="pelanggan"
            judul="Belum ada riwayat"
            penjelasan="Penawaran, pesanan, pembayaran, dan komplain pelanggan ini muncul di sini."
          />
        ) : (
          <ul className={gayaPelanggan.riwayat} aria-label="Riwayat pelanggan">
            {pelanggan.riwayat.map((r) => (
              <li key={`${r.jenis}-${r.nomor}`}>
                <span className={gaya.judulBaris}>
                  {LABEL_RIWAYAT[r.jenis]} {r.nomor}
                </span>
                <span className={gayaPelanggan.nilai}>{r.nilaiRp === null ? "" : teksRupiah(r.nilaiRp)}</span>
                <span className={gaya.keteranganBaris}>
                  {r.ringkasan} · {waktuSingkat(r.waktu)}
                </span>
                <span className={`${gaya.keteranganBaris} ${gayaPelanggan.nilai}`}>{r.status}</span>
              </li>
            ))}
          </ul>
        )}
      </Kartu>
    </section>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPelanggan().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Data pelanggan gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;

  return (
    <>
      <KepalaHalaman
        judul={p.nama}
        keterangan={`${p.namaUsaha === null ? "" : `${p.namaUsaha} · `}${LABEL_JENIS_PELANGGAN[p.jenis]}`}
      />
      {bolehKelolaPelanggan(pelaku.peran) ? (
        <div className={gaya.aksiBaris}>
          <Link href={`/pelanggan/${encodeURIComponent(p.id)}/ubah`} className={gayaKelola.tautanAksi}>
            Ubah data pelanggan
          </Link>
        </div>
      ) : null}
      <Kartu>
        <dl className={gaya.rincian}>
          <dt>WhatsApp</dt>
          <dd className={gaya.jumlah}>{tampilanWhatsapp(p.whatsapp)}</dd>
          <dt>Sumber pelanggan</dt>
          <dd>{LABEL_SUMBER_PELANGGAN[p.sumber]}</dd>
          <dt>Saldo pelanggan</dt>
          <dd className={gaya.jumlah}>
            {p.saldoRp > 0 ? `${teksRupiah(p.saldoRp)} (kelebihan bayar, bisa dipakai di pesanan berikutnya)` : teksRupiah(0)}
          </dd>
          <dt>Promosi lewat WhatsApp</dt>
          <dd>
            <TeksIzin izin={p.izin.promosiWhatsapp} ya="Setuju menerima" tidak="Tidak setuju" />
          </dd>
          <dt>Foto pesanan untuk portofolio</dt>
          <dd>
            <TeksIzin izin={p.izin.portofolio} ya="Boleh dipakai" tidak="Tidak boleh dipakai" />
          </dd>
          <dt>Tercatat sejak</dt>
          <dd>{waktuSingkat(p.dibuat)}</dd>
        </dl>
      </Kartu>

      <section className={gayaKelola.bagian} aria-labelledby="judul-alamat">
        <h2 id="judul-alamat" className={gayaKelola.judulBagian}>
          Alamat ({p.alamat.length})
        </h2>
        {p.alamat.length === 0 ? (
          <Kartu>
            <LayarKosong
              tingkatJudul={3}
              ikon="pelanggan"
              judul="Belum ada alamat"
              penjelasan="Alamat kirim atau pasang ditambahkan lewat Ubah data pelanggan."
            />
          </Kartu>
        ) : (
          <div className={gayaPelanggan.kisiKartu}>
            {p.alamat.map((a) => (
              <KartuAlamat key={a.id} alamat={a} />
            ))}
          </div>
        )}
      </section>

      <BagianRiwayat pelanggan={p} />
    </>
  );
}

/** Rincian satu pelanggan (PLG-01, PLG-03, PLG-04): data, izin, alamat dengan titik lokasi, dan riwayat. */
export default function HalamanDetailPelanggan({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="pelanggan">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
