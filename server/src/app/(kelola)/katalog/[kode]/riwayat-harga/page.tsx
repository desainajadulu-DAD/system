import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import { LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { RiwayatHarga } from "@/kontrak/master-produk/kontrak";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { LABEL_PERAN, punyaAkses } from "../../../_umum/menu-peran";
import { bacaPelakuContoh, type Pelaku } from "../../../_umum/peran-contoh";
import { PERAN_RIWAYAT_HARGA } from "../../_data/aturan-produk";
import { produkMenurutKode } from "../../_data/cari-produk";
import { teksHarga } from "../../_data/format-harga";
import { LABEL_STATUS_RIWAYAT, WARNA_STATUS_RIWAYAT } from "../../_data/label-produk";
import { repositoriMasterProduk } from "../../_data/repositori-master-produk";
import gayaKelola from "../../../_umum/kelola.module.css";
import gaya from "../../../_umum/layar.module.css";

type PropsHalaman = { params: Promise<{ kode: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Riwayat harga · Sistem DAD" };
}

const KOLOM: KolomTabel[] = ["Diajukan", "Varian", "Harga lama", "Harga baru", "Status", "Pemohon dan keputusan"].map((judul) => ({
  kunci: judul,
  judul,
}));

function SelKeputusan({ r, pelaku }: { r: RiwayatHarga; pelaku: Pelaku }): ReactNode {
  const bolehBuka = punyaAkses(pelaku.peran, "persetujuan") && (pelaku.peran !== "ADMIN" || r.pemohon.id === pelaku.id);
  return (
    <>
      <div>
        {r.pemohon.nama} ({LABEL_PERAN[r.pemohon.peran]}): {r.alasan}
      </div>
      <div className={gaya.keteranganBaris}>
        {r.persetujuan === null ? (
          "Diubah langsung oleh Owner, tanpa antrean."
        ) : (
          <>
            {bolehBuka ? (
              <Link href={`/persetujuan/${r.persetujuan.id}`} className={gaya.tautanNama}>
                {r.persetujuan.nomor}
              </Link>
            ) : (
              r.persetujuan.nomor
            )}
            {r.diputuskan === null
              ? " · menunggu keputusan"
              : ` · ${r.diputuskan.oleh.nama}, ${waktuSingkat(r.diputuskan.waktu)}${r.diputuskan.alasan === null ? "" : `: ${r.diputuskan.alasan}`}`}
          </>
        )}
      </div>
    </>
  );
}

async function IsiRiwayat({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  if (!PERAN_RIWAYAT_HARGA.has(pelaku.peran)) {
    return (
      <LayarKosong
        ikon="katalog"
        judul="Riwayat harga tidak terbuka untuk peran ini"
        penjelasan={`Peran ${LABEL_PERAN[pelaku.peran]} melihat harga yang berlaku di halaman produk.`}
        aksi={
          <Link href={`/katalog/${encodeURIComponent(kode)}`} className={gayaKelola.tautanAksi}>
            Kembali ke produk
          </Link>
        }
      />
    );
  }
  const produk = await produkMenurutKode(pelaku, kode);
  if (!produk.ok) {
    if (produk.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Riwayat harga gagal dimuat" penjelasan={produk.galat.pesan} />;
  }
  const hasil = await repositoriMasterProduk().riwayatHarga(pelaku, produk.data.id);
  if (!hasil.ok) return <LayarGalat judul="Riwayat harga gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const satuan = produk.data.satuanJual;

  return (
    <>
      <KepalaHalaman
        judul={`Riwayat harga ${produk.data.kode} · ${produk.data.nama}`}
        keterangan="Setiap perubahan harga beserta pemohon, persetujuan, dan tanggal berlakunya (MST-05). Terbaru di atas."
      />
      <Tabel
        keterangan="Riwayat harga"
        kolom={KOLOM}
        keadaan={hasil.data.riwayat.length === 0 ? "kosong" : "normal"}
        kosong={{ judul: "Belum ada riwayat harga", penjelasan: "Produk ini belum pernah punya harga resmi." }}
      >
        {hasil.data.riwayat.map((r) => (
          <tr key={r.id} data-testid="baris-riwayat-harga">
            <td>{waktuSingkat(r.diajukan)}</td>
            <td>{r.varianNama}</td>
            <td>{teksHarga(r.hargaLama, satuan)}</td>
            <td>{teksHarga(r.hargaBaru, satuan)}</td>
            <td>
              <ChipWarna warna={WARNA_STATUS_RIWAYAT[r.status]} label={LABEL_STATUS_RIWAYAT[r.status]} />
              {r.berlakuSejak !== null ? <div className={gaya.keteranganBaris}>Sejak {waktuSingkat(r.berlakuSejak)}</div> : null}
            </td>
            <td>
              <SelKeputusan r={r} pelaku={pelaku} />
            </td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Riwayat harga satu produk (MST-05): Owner, Manager, dan Admin (keputusan N34). */
export default function HalamanRiwayatHarga({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<Tabel keterangan="Riwayat harga" kolom={KOLOM} keadaan="memuat" />}>
      <JagaAkses kode="katalog">
        <IsiRiwayat params={params} />
      </JagaAkses>
    </Suspense>
  );
}
