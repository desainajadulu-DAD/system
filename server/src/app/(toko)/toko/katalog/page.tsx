import Link from "next/link";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { LayarKosong } from "@/komponen/KeadaanLayar";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolUtama } from "@/komponen/Tombol";
import { bacaSaringanKatalog, saringKatalog, SARINGAN_AWAL, tulisSaringanKatalog } from "@/modul/toko/katalog";
import { bacaKatalogToko } from "../_data/repositori-toko";
import { GridProduk } from "../_komponen/KartuProduk";
import gaya from "../toko.module.css";

export const metadata = { title: "Katalog" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Katalog dan pencarian (TASK-130). Saringan disimpan di alamat agar tombol kembali memulihkannya. */
async function IsiHalamanKatalog({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ kategori, produk }, parameter] = await Promise.all([bacaKatalogToko(), searchParams]);
  const s = bacaSaringanKatalog(parameter);
  const hasil = saringKatalog(produk, s);
  const pakaiHarga = s.hargaMinRp !== null || s.hargaMaksRp !== null;
  const adaSaringan = tulisSaringanKatalog(s) !== "";
  return (
    <>
      <h1 className={gaya.judulHalaman}>Katalog</h1>
      <p className={gaya.subjudul}>Produk siap beli dan layanan custom DAD.</p>

      <form action="/toko/katalog" role="search" className={gaya.cari}>
        <Ikon nama="cari" ukuran={20} />
        <label htmlFor="cari-katalog" className="sr-only">
          Cari produk atau layanan
        </label>
        <input id="cari-katalog" name="q" type="search" defaultValue={s.q} placeholder="Cari produk atau layanan" />
        {s.kategori !== null ? <input type="hidden" name="kategori" value={s.kategori} /> : null}
        {s.jenis !== "SEMUA" ? <input type="hidden" name="jenis" value={s.jenis} /> : null}
        <button type="submit" aria-label="Cari">
          <Ikon nama="kanan" ukuran={20} />
        </button>
      </form>

      <nav aria-label="Saring kategori" className={gaya.barisChip}>
        <Link
          href={`/toko/katalog${tulisSaringanKatalog({ ...s, kategori: null })}`}
          className={gaya.chip}
          aria-current={s.kategori === null ? "true" : undefined}
        >
          Semua
        </Link>
        {kategori.map((k) => (
          <Link
            key={k.kode}
            href={`/toko/katalog${tulisSaringanKatalog({ ...s, kategori: k.kode })}`}
            className={gaya.chip}
            aria-current={s.kategori === k.kode ? "true" : undefined}
          >
            {k.nama}
          </Link>
        ))}
      </nav>

      <details className={gaya.formSaring} open={s.jenis !== "SEMUA" || pakaiHarga || s.urut !== "RELEVAN"}>
        <summary>Saring dan urutkan</summary>
        <form action="/toko/katalog" className={gaya.form}>
          {s.q !== "" ? <input type="hidden" name="q" value={s.q} /> : null}
          {s.kategori !== null ? <input type="hidden" name="kategori" value={s.kategori} /> : null}
          <div className={gaya.barisSaring}>
            <KolomPilihan
              label="Cara pesan"
              name="jenis"
              defaultValue={s.jenis}
              opsi={[
                { nilai: "SEMUA", label: "Semua" },
                { nilai: "SIAP_BELI", label: "Siap beli" },
                { nilai: "PENAWARAN", label: "Minta penawaran" },
              ]}
            />
            <KolomPilihan
              label="Urutkan"
              name="urut"
              defaultValue={s.urut}
              opsi={[
                { nilai: "RELEVAN", label: "Paling sesuai" },
                { nilai: "NAMA", label: "Nama A–Z" },
                { nilai: "HARGA_NAIK", label: "Harga terendah" },
                { nilai: "HARGA_TURUN", label: "Harga tertinggi" },
              ]}
            />
            <KolomTeks
              label="Harga dari"
              name="min"
              awalan="Rp"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={s.hargaMinRp ?? ""}
            />
            <KolomTeks
              label="Harga sampai"
              name="maks"
              awalan="Rp"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={s.hargaMaksRp ?? ""}
            />
          </div>
          <p className={gaya.keterangan}>Filter harga hanya untuk produk yang harganya sudah diatur.</p>
          <div className={gaya.aksiSaring}>
            {adaSaringan ? (
              <Link href="/toko/katalog" className={gaya.chip}>
                Hapus saringan
              </Link>
            ) : null}
            <TombolUtama type="submit">Terapkan</TombolUtama>
          </div>
        </form>
      </details>

      <p className={gaya.jumlahHasil} role="status">
        {hasil.length} produk{s.q !== "" ? ` untuk "${s.q}"` : ""}
      </p>
      {hasil.length === 0 ? (
        <LayarKosong
          judul="Produk tidak ditemukan"
          penjelasan={
            produk.length === 0
              ? "Katalog belum diisi admin."
              : "Coba kata lain atau hapus saringan. Kebutuhan khusus bisa langsung diminta penawaran."
          }
          ikon="cari"
          aksi={
            <div className={gaya.barisAksi}>
              {tulisSaringanKatalog(s) !== tulisSaringanKatalog(SARINGAN_AWAL) ? (
                <Link href="/toko/katalog" className={gaya.chip}>
                  Hapus saringan
                </Link>
              ) : null}
              <Link href="/toko/penawaran" className={gaya.chip}>
                Minta penawaran
              </Link>
            </div>
          }
        />
      ) : (
        <GridProduk produk={hasil} label="Hasil katalog" />
      )}
    </>
  );
}

export default function HalamanKatalog(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat katalog" />}>
      <IsiHalamanKatalog {...props} />
    </Suspense>
  );
}
