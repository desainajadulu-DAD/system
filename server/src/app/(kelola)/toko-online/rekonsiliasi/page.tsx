import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { tanggalWib } from "@/umum/waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriTokoOnline } from "../_data/repositori-toko-online";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Waktu", "Pesanan", "Pembayaran", "Metode", "Nominal", "Referensi", "Diverifikasi"].map(
  (judul) => ({ kunci: judul, judul }),
);

export function generateMetadata(): { title: string } {
  return { title: "Rekonsiliasi harian toko online · Sistem DAD" };
}

/** Tanggal dari URL bila sah; selain itu hari ini menurut WIB. */
function bacaTanggal(nilai: string | string[] | undefined): string {
  return typeof nilai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(nilai) ? nilai : tanggalWib(new Date());
}

async function IsiRekonsiliasi({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  // Hari ini dihitung saat diminta, bukan saat dibangun.
  await connection();
  const tanggal = bacaTanggal(parameter.tanggal);
  const hasil = await repositoriTokoOnline().rekonsiliasi(pelaku, tanggal);
  if (!hasil.ok) {
    return <LayarGalat judul="Rekonsiliasi tidak bisa dibuka" penjelasan={hasil.galat.pesan} />;
  }
  const r = hasil.data;
  return (
    <>
      <KepalaHalaman
        judul="Rekonsiliasi harian"
        keterangan={`Dana toko online yang terverifikasi pada ${tanggalPanjang(r.tanggal)} (WIB)`}
        aksi={
          <a
            className={gayaToko.tautanTombol}
            href={`/toko-online/rekonsiliasi/csv?tanggal=${r.tanggal}`}
            download={`rekonsiliasi-toko-online-${r.tanggal}.csv`}
          >
            Unduh CSV
          </a>
        }
      />
      {r.demo ? (
        <p className={gaya.pesanInfo} role="note">
          DEMO. Angka di bawah dari data contoh, bukan setoran sungguhan.
        </p>
      ) : null}
      <form className={gaya.saringan} method="get" action="/toko-online/rekonsiliasi">
        <label>
          Tanggal{" "}
          <input type="date" name="tanggal" defaultValue={r.tanggal} className={gayaToko.isianTanggal} />
        </label>
        <button type="submit" className={gayaToko.tautanTombol}>
          Tampilkan
        </button>
      </form>
      <div className={gayaToko.ringkasanAngka}>
        <Kartu>
          <span className={gaya.samar}>Transfer bank</span>
          <span className={gayaToko.angkaBesar}>{teksRupiah(r.totalPerMetode.TRANSFER)}</span>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>QRIS</span>
          <span className={gayaToko.angkaBesar}>{teksRupiah(r.totalPerMetode.QRIS)}</span>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>Masih menunggu verifikasi</span>
          <span className={gayaToko.angkaBesar}>{r.menungguVerifikasi.jumlah}</span>
          <span className={gayaToko.baris2}>Klaim {teksRupiah(r.menungguVerifikasi.nominalDiklaimRp)}, belum dihitung</span>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>Kasus terbuka</span>
          <span className={gayaToko.angkaBesar}>{r.kasusTerbuka}</span>
        </Kartu>
      </div>
      <p className={gaya.samar}>
        Cocokkan total ini dengan mutasi rekening dan laporan QRIS hari yang sama. Selisih dicatat sebagai kasus, tidak
        diubah di sini.
      </p>
      <Tabel
        keterangan={`Pembayaran terverifikasi ${r.tanggal}`}
        kolom={KOLOM}
        keadaan={r.baris.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: "Belum ada dana terverifikasi pada tanggal ini",
          penjelasan: "Pilih tanggal lain, atau verifikasi pembayaran yang masih menunggu.",
        }}
      >
        {r.baris.map((b) => (
          <tr key={`${b.idPembayaran}-${b.waktu}`}>
            <td>{waktuSingkat(b.waktu)}</td>
            <td>
              <Link href={`/toko-online/${encodeURIComponent(b.nomorPesanan)}`} className={gaya.tautanNama}>
                {b.nomorPesanan}
              </Link>
            </td>
            <td>{b.idPembayaran}</td>
            <td>{b.metode === "TRANSFER" ? "Transfer bank" : "QRIS"}</td>
            <td className={gaya.jumlah}>{teksRupiah(b.nominalRp)}</td>
            <td>{b.referensi}</td>
            <td>{b.oleh}</td>
          </tr>
        ))}
      </Tabel>
    </>
  );
}

/** Rekonsiliasi harian pembayaran toko online, khusus Owner dan Manager (TASK-132). */
export default function HalamanRekonsiliasi(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat rekonsiliasi" />}>
      <JagaAkses kode="toko-online">
        <IsiRekonsiliasi {...props} />
      </JagaAkses>
    </Suspense>
  );
}
