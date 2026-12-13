import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { LABEL_STATUS_PRODUK } from "@/modul/master/katalog";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { WARNA_STATUS_PRODUK } from "../../katalog/_data/label-katalog";
import { LABEL_JENIS_JUAL, teksAturanBayar } from "../_data/label-pengaturan-toko";
import { repositoriPengaturanToko } from "../_data/repositori-pengaturan-toko";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

export function generateMetadata(): { title: string } {
  return { title: "Produk toko online · Sistem DAD" };
}

const KOLOM: KolomTabel[] = ["Produk", "Katalog", "Di toko", "Cara jual", "Aturan bayar", "Bisa dibeli"].map((judul) => ({
  kunci: judul,
  judul,
}));

async function IsiProduk(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const hasil = await repositoriPengaturanToko().daftarProduk(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Produk toko tidak bisa dibuka" penjelasan={hasil.galat.pesan} />;
  const tampil = hasil.data.filter((p) => p.tampilDiToko).length;
  const bisaDibeli = hasil.data.filter((p) => p.alasanTidakBisaDibeli.length === 0).length;
  return (
    <>
      <p className={gaya.pesanInfo} role="note">
        Data DEMO. Produk hanya bisa tampil bila aktif di katalog, dan hanya bisa dibeli lewat checkout bila harga katalog sudah
        disetujui Owner, aturan bayar diatur, dan checkout terbuka. {tampil} dari {hasil.data.length} produk tampil di toko;{" "}
        {bisaDibeli} bisa dibeli langsung.
      </p>
      <Tabel
        keterangan="Produk toko online"
        kolom={KOLOM}
        keadaan={hasil.data.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: "Belum ada produk katalog",
          penjelasan: "Produk toko diambil dari katalog dan harga.",
        }}
      >
        {hasil.data.map((p) => (
          <tr key={p.kode}>
            <td>
              <Link href={`/toko-online/produk/${p.kode}`} className={gaya.tautanNama}>
                {p.kode} · {p.nama}
              </Link>
              <span className={gayaToko.baris2}>{p.kategori}</span>
            </td>
            <td>
              <ChipWarna warna={WARNA_STATUS_PRODUK[p.statusKatalog]} label={LABEL_STATUS_PRODUK[p.statusKatalog]} />
            </td>
            <td>{p.tampilDiToko ? "Tampil" : <span className={gaya.samar}>Tidak tampil</span>}</td>
            <td>{LABEL_JENIS_JUAL[p.jenisJual]}</td>
            <td>
              {p.aturanBayar === null ? (
                <span className={gayaToko.belum}>{teksAturanBayar(null)}</span>
              ) : (
                teksAturanBayar(p.aturanBayar)
              )}
            </td>
            <td>
              {p.alasanTidakBisaDibeli.length === 0 ? (
                <ChipWarna warna="selesai" label="Bisa dibeli" />
              ) : (
                <>
                  <ChipWarna warna="draf" label="Belum" />
                  <span className={gayaToko.baris2}>{p.alasanTidakBisaDibeli[0]}</span>
                </>
              )}
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Daftar produk toko online (TASK-134): isi produk, cara jual, dan alasan belum bisa dibeli. */
export default function HalamanProdukToko(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Produk toko"
        keterangan="Isi produk di toko online, cara jual, dan aturan bayar."
        aksi={
          <Link href="/toko-online/pengaturan" className={gayaToko.tautanTombol}>
            Pengaturan toko
          </Link>
        }
      />
      <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat produk toko" />}>
        <JagaAkses kode="toko-online">
          <IsiProduk />
        </JagaAkses>
      </Suspense>
    </>
  );
}
