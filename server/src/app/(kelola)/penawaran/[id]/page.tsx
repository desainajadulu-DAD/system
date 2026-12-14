import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { wajibPelaku } from "../../_umum/pelaku";
import { tanggalIndonesia } from "../../pesanan/_data/label-pesanan";
import { LABEL_JALUR, LABEL_STATUS_PENAWARAN, teksJalur, WARNA_STATUS_PENAWARAN } from "../_data/label-penawaran";
import { bolehUbahDraf } from "../_data/formulir-penawaran";
import { repositoriPenawaran, type DetailPenawaranWeb, type Penawaran } from "../_data/repositori-penawaran";
import gayaFormulir from "../formulir.module.css";
import { PanelTindakanPenawaran } from "../PanelTindakanPenawaran";
import gaya from "../penawaran.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

/** Judul tetap: membaca parameter URL di metadata membuat halaman menunggu di luar Suspense. */
export function generateMetadata(): { title: string } {
  return { title: "Detail penawaran · Sistem DAD" };
}

const LABEL_PERSETUJUAN = { MENUNGGU: "Menunggu", DISETUJUI: "Disetujui", DITOLAK: "Ditolak" } as const;

function Kepala({ d }: { d: DetailPenawaranWeb }): ReactNode {
  const p = d.penawaran;
  const pelanggan = p.pelanggan.namaUsaha === null ? p.pelanggan.nama : `${p.pelanggan.namaUsaha} · ${p.pelanggan.nama}`;
  return (
    <header className={gaya.kepalaDetail}>
      <KepalaHalaman
        judul={`Penawaran ${p.nomor}${d.demo ? " (DEMO)" : ""}`}
        keterangan={`${pelanggan} · Inquiry ${p.inquiry.nomor}`}
        aksi={
          <div className={gayaFormulir.tindakanKepala}>
            <Link href={`/penawaran/inquiry/${encodeURIComponent(p.inquiry.id)}`} className={gayaFormulir.tautanBatal}>
              Lihat inquiry
            </Link>
            {d.hak.kelola && bolehUbahDraf(p.status) && d.konteks.versi.at(0)?.id === p.id ? (
              <Link href={`/penawaran/${encodeURIComponent(p.id)}/ubah`} className={gayaFormulir.tautanBatal} data-utama="ya">
                Ubah draf
              </Link>
            ) : null}
          </div>
        }
      />
      <div className={gaya.barisLencana}>
        <ChipWarna warna={WARNA_STATUS_PENAWARAN[p.status]} label={LABEL_STATUS_PENAWARAN[p.status]} />
        <span className={gaya.lencanaJalur}>{teksJalur([...new Set(p.baris.map((b) => b.jalur))].toSorted())}</span>
      </div>
      {d.konteks.versi.length > 1 ? (
        <nav aria-label="Versi penawaran" className={gaya.pemilihVersi}>
          {d.konteks.versi.map((v) => (
            <Link
              key={v.id}
              href={`/penawaran/${encodeURIComponent(v.id)}`}
              aria-current={v.id === p.id ? "page" : undefined}
              className={gaya.tabVersi}
            >
              Versi {v.versi} · {LABEL_STATUS_PENAWARAN[v.status]}
            </Link>
          ))}
        </nav>
      ) : null}
      <dl className={gaya.faktaKepala}>
        <div>
          <dt>Versi</dt>
          <dd>{p.versi}</dd>
        </div>
        <div>
          <dt>Berlaku sampai</dt>
          <dd>{p.berlakuSampai === null ? "Belum diisi" : tanggalIndonesia(p.berlakuSampai)}</dd>
        </div>
        <div>
          <dt>Dibuat</dt>
          <dd>{waktuSingkat(p.dibuatPada)}</dd>
        </div>
        <div>
          <dt>Diubah</dt>
          <dd>{waktuSingkat(p.diubahPada)}</dd>
        </div>
      </dl>
    </header>
  );
}

function KartuRincian({ p }: { p: Penawaran }): ReactNode {
  return (
    <section aria-labelledby="judul-rincian">
      <Kartu>
        <h2 id="judul-rincian" className={gaya.judulKartu}>
          Rincian pekerjaan
        </h2>
        <table className={gaya.tabelItem}>
          <caption className={gaya.tersembunyi}>Item penawaran {p.nomor}</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Jalur</th>
              <th scope="col">Jumlah</th>
              <th scope="col" className={gaya.angka}>
                Harga satuan
              </th>
              <th scope="col" className={gaya.angka}>
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            {p.baris.map((b) => (
              <tr key={b.id}>
                <td>
                  <span className={gaya.judulBaris}>{b.deskripsi}</span>
                  {b.spesifikasi === null && b.ukuran === null ? null : (
                    <span className={gaya.baris2}>
                      {[b.ukuran === null ? null : `${String(b.ukuran.lebarCm)} × ${String(b.ukuran.tinggiCm)} cm`, b.spesifikasi].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                <td>{LABEL_JALUR[b.jalur]}</td>
                <td>
                  {b.jumlah} {b.satuan}
                </td>
                <td className={gaya.angka}>{teksRupiah(b.hargaSatuanRp)}</td>
                <td className={gaya.angka}>{teksRupiah(b.subtotalRp)}</td>
              </tr>
            ))}
            {p.biayaTambahan.map((b) => (
              <tr key={b.deskripsi}>
                <td colSpan={4}>
                  <span className={gaya.judulBaris}>{b.deskripsi}</span>
                  <span className={gaya.baris2}>Biaya tambahan</span>
                </td>
                <td className={gaya.angka}>{teksRupiah(b.nominalRp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kartu>
    </section>
  );
}

function KartuTermin({ p }: { p: Penawaran }): ReactNode {
  return (
    <section aria-labelledby="judul-termin">
      <Kartu>
        <h2 id="judul-termin" className={gaya.judulKartu}>
          Termin pembayaran
        </h2>
        <ol className={gaya.daftarTermin}>
          {p.termin.map((t) => (
            <li key={t.urutan}>
              <span>
                <strong>{t.nama}</strong>
                {t.syarat === null ? null : <span className={gaya.baris2}>{t.syarat}</span>}
                {t.wajibFotoBukti ? <span className={gaya.baris2}>Wajib foto bukti</span> : null}
              </span>
              <span className={gaya.kananTermin}>
                <strong className={gaya.angka}>{teksRupiah(t.nominalRp)}</strong>
                <span className={gaya.baris2}>{t.persenBp / 100}%</span>
              </span>
            </li>
          ))}
        </ol>
      </Kartu>
    </section>
  );
}

function KartuKetentuan({ p }: { p: Penawaran }): ReactNode {
  const k = p.ketentuan;
  const butir: [string, string | null][] = [
    ["Estimasi pengerjaan", k.estimasiPengerjaan],
    ["Jatah revisi", k.jatahRevisi === null ? null : `${String(k.jatahRevisi)} kali`],
    ["Tidak termasuk", k.pengecualian],
    ["Garansi", k.garansi],
    ["Pembatalan", k.ketentuanPembatalan],
    ["Catatan", p.catatan],
  ];
  const terisi = butir.filter((b): b is [string, string] => b[1] !== null);
  return (
    <section aria-labelledby="judul-ketentuan">
      <Kartu>
        <h2 id="judul-ketentuan" className={gaya.judulKartu}>
          Ketentuan
        </h2>
        {terisi.length === 0 ? (
          <p className={gaya.samar}>Belum ada ketentuan khusus.</p>
        ) : (
          <dl className={gaya.ketentuan}>
            {terisi.map(([label, isi]) => (
              <div key={label}>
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

function KartuRingkasan({ p }: { p: Penawaran }): ReactNode {
  return (
    <section aria-labelledby="judul-ringkasan">
      <Kartu>
        <h2 id="judul-ringkasan" className={gaya.judulKartu}>
          Ringkasan
        </h2>
        <dl className={gaya.angkaRingkas}>
          <dt>Subtotal</dt>
          <dd>{teksRupiah(p.subtotalRp)}</dd>
          {p.diskon === null ? null : (
            <>
              <dt>
                Diskon
                <span className={gaya.baris2}>{p.diskon.alasan}</span>
              </dt>
              <dd className={gaya.diskon}>−{teksRupiah(p.diskon.nominalRp)}</dd>
            </>
          )}
          <dt className={gaya.total}>Total</dt>
          <dd className={gaya.total}>{teksRupiah(p.totalRp)}</dd>
        </dl>
        {p.persetujuan.map((s) => (
          <p key={s.id} className={gaya.samar}>
            Persetujuan {s.jenis === "DISKON" ? "diskon" : "perubahan harga"} {s.nomor}: {LABEL_PERSETUJUAN[s.status]}
            {s.alasanDitolak === null ? "" : ` (${s.alasanDitolak})`}
          </p>
        ))}
      </Kartu>
    </section>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPenawaran().detail(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Penawaran gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const d = hasil.data;
  return (
    <>
      <Kepala d={d} />
      <div className={gaya.tataDetail}>
        <div className={gaya.kolomUtama}>
          <KartuRincian p={d.penawaran} />
          <KartuTermin p={d.penawaran} />
          <KartuKetentuan p={d.penawaran} />
        </div>
        <aside className={gaya.kolomSamping} aria-label="Ringkasan dan tindakan">
          <KartuRingkasan p={d.penawaran} />
          <section aria-labelledby="judul-tindakan">
            <Kartu>
              <h2 id="judul-tindakan" className={gaya.judulKartu}>
                Tindakan
              </h2>
              {/* Kunci dari id dan versi data: setelah tindakan berhasil, panel dibuat ulang dengan data baru. */}
              <PanelTindakanPenawaran key={`${d.penawaran.id}-${String(d.penawaran.versiData)}`} detail={d} />
            </Kartu>
          </section>
        </aside>
      </div>
    </>
  );
}

/**
 * Rincian penawaran (F-031; PNW-01 sampai PNW-05, PNW-07; TASK-042a), setara layar Android TASK-039: item per
 * jalur, termin, ketentuan, ringkasan uang, pemilih versi, dan tindakan sesuai peran. Alamatnya bisa dibuka
 * langsung dan dimuat ulang.
 */
export default function HalamanDetailPenawaran({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="penawaran">
        <IsiDetail params={params} />
      </JagaAkses>
    </Suspense>
  );
}
