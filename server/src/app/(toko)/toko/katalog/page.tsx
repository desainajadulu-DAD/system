import { situs } from "@/app/layanan/data";
import { penawaran } from "@/modul/toko/publik";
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

export const metadata = {
  title: "Katalog",
  alternates: { canonical: situs + "toko/katalog" },
};

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Katalog dan pencarian (TASK-130). Saringan disimpan di alamat agar tombol kembali memulihkannya. */
async function IsiHalamanKatalog({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ kategori, produk }, parameter] = await Promise.all([bacaKatalogToko(), searchParams]);
  const s = bacaSaringanKatalog(parameter);
  const hasil = saringKatalog(produk, s);
  const kategoriJalur = kategori.filter((item) => s.jalur === null || item.jalur === s.jalur);
  const jumlahFilter = [
    s.kategori !== null,
    s.jenis !== "SEMUA",
    s.urut !== "RELEVAN",
    s.hargaMinRp !== null || s.hargaMaksRp !== null,
  ].filter(Boolean).length;
  const adaSaringan = tulisSaringanKatalog(s) !== "";
  return (
    <>
      <h1 className={gaya.judulHalaman}>Katalog</h1>

      <div className={gaya.alatKatalog}>
        <form action="/toko/katalog" role="search" className={gaya.cari}>
          <Ikon nama="cari" ukuran={20} />
          <label htmlFor="cari-katalog" className="sr-only">
            Cari produk atau layanan
          </label>
          <input id="cari-katalog" name="q" type="search" defaultValue={s.q} placeholder="Cari produk" />
          {s.kategori !== null ? <input type="hidden" name="kategori" value={s.kategori} /> : null}
          {s.jalur !== null ? <input type="hidden" name="jalur" value={s.jalur} /> : null}
          {s.jenis !== "SEMUA" ? <input type="hidden" name="jenis" value={s.jenis} /> : null}
          {s.hargaMinRp !== null ? <input type="hidden" name="min" value={s.hargaMinRp} /> : null}
          {s.hargaMaksRp !== null ? <input type="hidden" name="maks" value={s.hargaMaksRp} /> : null}
          {s.urut !== "RELEVAN" ? <input type="hidden" name="urut" value={s.urut} /> : null}
          <button type="submit" aria-label="Cari">
            <Ikon nama="kanan" ukuran={20} />
          </button>
        </form>
        <details className={gaya.filterKatalog}>
          <summary aria-label="Filter dan urutkan">
            Filter{jumlahFilter > 0 ? ` (${String(jumlahFilter)})` : ""}
          </summary>
          <form action="/toko/katalog" className={gaya.form}>
            {s.q !== "" ? <input type="hidden" name="q" value={s.q} /> : null}
            {s.jalur !== null ? <input type="hidden" name="jalur" value={s.jalur} /> : null}
            <div className={gaya.barisSaring}>
              <KolomPilihan
                label="Kategori"
                name="kategori"
                defaultValue={s.kategori ?? ""}
                opsi={[{ nilai: "", label: "Semua" }, ...kategoriJalur.map((k) => ({ nilai: k.kode, label: k.nama }))]}
              />
              <KolomPilihan
                label="Cara pesan"
                name="jenis"
                defaultValue={s.jenis}
                opsi={[
                  { nilai: "SEMUA", label: "Semua" },
                  { nilai: "SIAP_BELI", label: "Siap beli" },
                  { nilai: "PENAWARAN", label: "Penawaran" },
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
      </div>

      <nav aria-label="Divisi produk" className={gaya.pilihJalur}>
        {([
          { jalur: null, label: "Semua" },
          { jalur: "CETAK", label: "Printshop" },
          { jalur: "PROYEK", label: "Workshop" },
        ] as const).map(({ jalur, label }) => (
          <Link
            key={label}
            href={`/toko/katalog${tulisSaringanKatalog({ ...s, jalur, kategori: jalur === s.jalur ? s.kategori : null })}`}
            className={gaya.chip}
            aria-current={s.jalur === jalur ? "true" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      <p className={gaya.jumlahHasil} role="status">
        {hasil.length} produk{s.q !== "" ? ` untuk "${s.q}"` : ""}
        {s.jenis === "SIAP_BELI" ? " · Siap beli" : s.jenis === "PENAWARAN" ? " · Lewat penawaran" : ""}
      </p>
      {hasil.length === 0 ? (
        <LayarKosong
          judul="Produk tidak ditemukan"
          penjelasan={
            produk.length === 0
              ? "Hubungi tim DAD untuk memeriksa ketersediaan produk."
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
              <Link href={penawaran()} className={gaya.chip}>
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
