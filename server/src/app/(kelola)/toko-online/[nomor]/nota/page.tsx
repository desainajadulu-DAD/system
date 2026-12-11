import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import { skemaProfilToko } from "@/kontrak/toko/kontrak";
import { LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../../../_umum/peran-contoh";
import { repositoriTokoOnline } from "../../_data/repositori-toko-online";
import { TombolCetak } from "./TombolCetak";
import gaya from "../../../_umum/layar.module.css";
import gayaToko from "../../toko-online.module.css";

type PropsHalaman = { params: Promise<{ nomor: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Nota pesanan online · Sistem DAD" };
}

const BELUM_DIATUR = "Belum diatur";

async function IsiNota({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ nomor }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await repositoriTokoOnline().detail(pelaku, decodeURIComponent(nomor));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Nota gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const { pesanan: p, pelanggan } = hasil.data;
  // Profil toko diisi admin; selama kosong, nota menulis "Belum diatur", tidak mengarang alamat.
  const profil = skemaProfilToko.parse(contohProfil.profil);

  return (
    <>
      <KepalaHalaman
        judul={`Nota ${p.nomor}`}
        keterangan="Rincian pesanan untuk pelanggan"
        aksi={
          <span className={gayaToko.tidakDicetak}>
            <TombolCetak />
          </span>
        }
      />
      <Kartu className={gayaToko.nota}>
        {p.demo ? (
          <p className={gaya.pesanInfo} role="note">
            DEMO. Nota ini dari data contoh dan bukan dokumen transaksi.
          </p>
        ) : null}
        <dl className={gaya.rincian}>
          <dt>Toko</dt>
          <dd>{profil.nama}</dd>
          <dt>Alamat toko</dt>
          <dd>{profil.kontak.alamat ?? <span className={gaya.samar}>{BELUM_DIATUR}</span>}</dd>
          <dt>WhatsApp toko</dt>
          <dd>{profil.kontak.whatsapp ?? <span className={gaya.samar}>{BELUM_DIATUR}</span>}</dd>
          <dt>Nomor pesanan</dt>
          <dd>{p.nomor}</dd>
          <dt>Tanggal</dt>
          <dd>{waktuSingkat(p.dibuatPada)}</dd>
          <dt>Pelanggan</dt>
          <dd>{pelanggan.nama}</dd>
        </dl>
        <table className={gayaToko.tabelNota}>
          <caption className={gaya.samar}>Rincian barang</caption>
          <thead>
            <tr>
              <th scope="col">Barang</th>
              <th scope="col">Jumlah</th>
              <th scope="col">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {p.baris.map((b) => (
              <tr key={`${b.kodeProduk}-${b.nama}-${b.opsi.map((o) => o.pilihan).join()}`}>
                <td>
                  {b.nama}
                  {b.opsi.length > 0 ? (
                    <span className={gayaToko.baris2}>{b.opsi.map((o) => `${o.nama}: ${o.pilihan}`).join(" · ")}</span>
                  ) : null}
                </td>
                <td>{b.jumlah}</td>
                <td className={gaya.jumlah}>{teksRupiah(b.subtotalRp)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                Total
              </th>
              <td className={gaya.jumlah}>{teksRupiah(p.totalRp)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={2}>
                Dibayar (terverifikasi)
              </th>
              <td className={gaya.jumlah}>{teksRupiah(p.tagihan.terverifikasiRp)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={2}>
                Sisa
              </th>
              <td className={gaya.jumlah}>{teksRupiah(p.tagihan.sisaRp)}</td>
            </tr>
          </tfoot>
        </table>
        <p>Status pembayaran: {LABEL_STATUS_BAYAR[p.pembayaran.statusBayar]}</p>
        {p.tagihan.sisaRp > 0 ? (
          <p className={gaya.samar} data-testid="nota-belum-lunas">
            Masih ada sisa {teksRupiah(p.tagihan.sisaRp)}. Nota ini bukan tanda lunas; barang diserahkan setelah saldo nol.
          </p>
        ) : null}
      </Kartu>
    </>
  );
}

/** Nota pesanan online yang bisa dicetak (TASK-132). */
export default function HalamanNotaTokoOnline(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat nota" />}>
      <JagaAkses kode="toko-online">
        <IsiNota {...props} />
      </JagaAkses>
    </Suspense>
  );
}
