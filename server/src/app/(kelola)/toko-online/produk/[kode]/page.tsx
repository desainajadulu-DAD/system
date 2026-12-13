import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { LABEL_STATUS_PRODUK } from "@/modul/master/katalog";
import { teksTambahan } from "@/modul/toko/pengaturan-toko";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../../_umum/peran-contoh";
import { LABEL_KEADAAN_HARGA, WARNA_STATUS_PRODUK } from "../../../katalog/_data/label-katalog";
import { BELUM_DIATUR, LABEL_JENIS_JUAL, PENJELASAN_KHUSUS_OWNER, teksAturanBayar } from "../../_data/label-pengaturan-toko";
import { repositoriPengaturanToko } from "../../_data/repositori-pengaturan-toko";
import { FormIsiProduk } from "./FormIsiProduk";
import { FormPenjualanProduk } from "./FormPenjualanProduk";
import gaya from "../../../_umum/layar.module.css";
import gayaToko from "../../toko-online.module.css";

type PropsHalaman = { params: Promise<{ kode: string }> };

/** DP minimal dari pengaturan sistem `dp_persen` (50%); dipakai sebagai petunjuk isian, aturannya di server. */
const DP_MINIMAL_PERSEN = 50;

export function generateMetadata(): { title: string } {
  return { title: "Produk toko online · Sistem DAD" };
}

function Belum({ isi }: { isi: string | null }): ReactNode {
  return isi === null ? <span className={gayaToko.belum}>{BELUM_DIATUR}</span> : isi;
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await repositoriPengaturanToko().detailProduk(pelaku, kode);
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Produk toko tidak bisa dibuka" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;
  return (
    <div className={gayaToko.daftarKartu}>
      <Kartu>
        <div className={gayaToko.kepalaKartu}>
          <h2 className={gayaToko.judulKartu}>Keadaan di toko</h2>
          {p.alasanTidakBisaDibeli.length === 0 ? (
            <ChipWarna warna="selesai" label="Bisa dibeli" />
          ) : (
            <ChipWarna warna="draf" label="Belum bisa dibeli" />
          )}
        </div>
        <dl className={gaya.rincian}>
          <dt>Status katalog</dt>
          <dd>
            <ChipWarna warna={WARNA_STATUS_PRODUK[p.statusKatalog]} label={LABEL_STATUS_PRODUK[p.statusKatalog]} />{" "}
            <Link href={`/katalog/${p.kode}`}>Buka di Katalog dan harga</Link>
          </dd>
          <dt>Harga katalog</dt>
          <dd>{LABEL_KEADAAN_HARGA[p.hargaKatalog]}</dd>
          <dt>Tampil di toko</dt>
          <dd>{p.tampilDiToko ? "Ya" : "Tidak"}</dd>
          <dt>Cara jual</dt>
          <dd>{LABEL_JENIS_JUAL[p.jenisJual]}</dd>
          <dt>Aturan bayar</dt>
          <dd>
            <Belum isi={p.aturanBayar === null ? null : teksAturanBayar(p.aturanBayar)} />
          </dd>
          <dt>Terakhir diubah</dt>
          <dd>
            {p.diubah === null ? (
              <span className={gaya.samar}>Belum pernah</span>
            ) : (
              `${waktuSingkat(p.diubah.pada)} oleh ${p.diubah.oleh.nama}`
            )}
          </dd>
        </dl>
        {p.alasanTidakBisaDibeli.length > 0 ? (
          <>
            <p className={gaya.samar}>Belum bisa dibeli lewat checkout karena:</p>
            <ul className={gayaToko.daftarAlasan}>
              {p.alasanTidakBisaDibeli.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </>
        ) : null}
      </Kartu>

      <Kartu>
        <section aria-labelledby="judul-isi">
          <h2 id="judul-isi" className={gayaToko.judulBagian}>
            Isi produk
          </h2>
          <dl className={gaya.rincian}>
            <dt>Ringkasan</dt>
            <dd>
              <Belum isi={p.ringkasan} />
            </dd>
            <dt>Deskripsi</dt>
            <dd>
              <Belum isi={p.deskripsi} />
            </dd>
            <dt>Kebutuhan berkas</dt>
            <dd>
              <Belum isi={p.kebutuhanBerkas} />
            </dd>
            <dt>Foto</dt>
            <dd>
              {p.foto.length === 0 ? <span className={gaya.samar}>Belum ada foto berizin</span> : `${String(p.foto.length)} foto`}
            </dd>
            <dt>Opsi</dt>
            <dd>
              {p.opsi.length === 0 ? (
                <span className={gaya.samar}>Tanpa opsi</span>
              ) : (
                <ul className={gayaToko.daftarAlasan}>
                  {p.opsi.map((o) => (
                    <li key={o.kode}>
                      {o.nama}
                      {o.wajib ? " (wajib)" : ""}:{" "}
                      {o.pilihan.map((x, i) => (
                        <span key={x.kode}>
                          {i > 0 ? ", " : ""}
                          {x.nama}{" "}
                          <span className={x.tambahanRp === null ? gayaToko.belum : gaya.samar}>
                            ({teksTambahan(x.tambahanRp)})
                          </span>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </dl>
          <details className={gayaToko.lipat}>
            <summary>Ubah isi produk</summary>
            <FormIsiProduk produk={p} />
          </details>
        </section>
      </Kartu>

      <Kartu>
        <section aria-labelledby="judul-jual">
          <div className={gayaToko.kepalaKartu}>
            <h2 id="judul-jual" className={gayaToko.judulKartu}>
              Cara jual dan harga opsi
            </h2>
            <ChipWarna warna="draf" label="Khusus Owner" />
          </div>
          {pelaku.peran === "OWNER" ? (
            <details className={gayaToko.lipat}>
              <summary>Ubah cara jual</summary>
              <FormPenjualanProduk produk={p} dpMinimalPersen={DP_MINIMAL_PERSEN} />
            </details>
          ) : (
            <p className={gayaToko.kunciOwner}>{PENJELASAN_KHUSUS_OWNER}</p>
          )}
        </section>
      </Kartu>
    </div>
  );
}

async function Judul({ params }: PropsHalaman): Promise<ReactNode> {
  const { kode } = await params;
  return <KepalaHalaman judul={`Produk toko ${kode}`} keterangan="Isi produk, cara jual, dan aturan bayar di toko online." />;
}

/** Detail produk toko (TASK-134). */
export default function HalamanDetailProdukToko(props: PropsHalaman): ReactNode {
  return (
    <>
      <Suspense fallback={<KepalaHalaman judul="Produk toko" />}>
        <Judul {...props} />
      </Suspense>
      <p>
        <Link href="/toko-online/produk" className={gayaToko.tautanTombol}>
          Kembali ke produk toko
        </Link>
      </p>
      <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat produk toko" />}>
        <JagaAkses kode="toko-online">
          <IsiDetail {...props} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
