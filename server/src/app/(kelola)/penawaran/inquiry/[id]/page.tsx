import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { JagaAkses } from "../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../_umum/KepalaHalaman";
import { tanggalIndonesia } from "../../../pesanan/_data/label-pesanan";
import { LABEL_SUMBER_PELANGGAN } from "../../../pelanggan/_data/label-pelanggan";
import { LABEL_JALUR, teksJalur } from "../../_data/label-penawaran";
import { BagianFormulir } from "../../KolomArea";
import gaya from "../../formulir.module.css";
import { muatInquiry } from "./muat-inquiry";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Detail inquiry · Sistem DAD" };
}

const STATUS = {
  INQUIRY: { label: "Belum ditawarkan", warna: "menunggu" },
  DITAWARKAN: { label: "Sudah ditawarkan", warna: "selesai" },
  DIBATALKAN: { label: "Dibatalkan", warna: "draf" },
} as const;

const LABEL_SURVEI = { TERJADWAL: "Terjadwal, belum ada petugas", DITUGASKAN: "Petugas ditugaskan", SELESAI: "Selesai diukur" } as const;

async function IsiInquiry({ params }: PropsHalaman): Promise<ReactNode> {
  const hasil = await muatInquiry(params);
  if (!hasil.ok) return hasil.layar;
  const { inquiry: i, demo, hak } = hasil.data;
  const terbuka = i.status === "INQUIRY";
  const alamat = `/penawaran/inquiry/${encodeURIComponent(i.id)}`;
  const pelanggan = i.pelanggan.namaUsaha === null ? i.pelanggan.nama : `${i.pelanggan.namaUsaha} · ${i.pelanggan.nama}`;
  return (
    <div className={gaya.formulir}>
      <KepalaHalaman
        judul={`Inquiry ${i.nomor}${demo ? " (DEMO)" : ""}`}
        keterangan={`${pelanggan} · ${teksJalur(i.jalur)}`}
        aksi={
          <div className={gaya.tindakanKepala}>
            {hak.kelola && terbuka ? (
              <>
                <Link href={`${alamat}/ubah`} className={gaya.tautanBatal}>
                  Ubah inquiry
                </Link>
                <Link href={`${alamat}/susun`} className={gaya.tautanBatal} data-utama="ya">
                  Susun penawaran
                </Link>
              </>
            ) : null}
            {i.penawaranId === null ? null : (
              <Link href={`/penawaran/${encodeURIComponent(i.penawaranId)}`} className={gaya.tautanBatal}>
                Buka penawaran
              </Link>
            )}
          </div>
        }
      />
      <div>
        <ChipWarna warna={STATUS[i.status].warna} label={STATUS[i.status].label} />
      </div>
      <BagianFormulir judul="Kebutuhan">
        <dl className={gaya.rincian}>
          <dt>Kanal masuk</dt>
          <dd>{LABEL_SUMBER_PELANGGAN[i.kanal]}</dd>
          <dt>Tenggat</dt>
          <dd>{i.tenggat === null ? "Tidak ada" : tanggalIndonesia(i.tenggat)}</dd>
          <dt>Dicatat</dt>
          <dd>{waktuSingkat(i.dibuatPada)}</dd>
          <dt>Kebutuhan</dt>
          <dd>{i.kebutuhan}</dd>
        </dl>
      </BagianFormulir>
      <BagianFormulir judul={`Item kebutuhan (${String(i.item.length)})`}>
        <ol className={gaya.daftarBaris}>
          {i.item.map((t) => (
            <li key={t.id} className={gaya.barisKartu}>
              <div className={gaya.kepalaBaris}>
                <strong>{t.deskripsi}</strong>
                <span className={gaya.lencana}>{LABEL_JALUR[t.jalur]}</span>
                {t.kodeProduk === null ? null : <span className={gaya.lencana}>Katalog {t.kodeProduk}</span>}
              </div>
              <span className={gaya.keterangan}>
                {[t.ukuran === null ? null : `${String(t.ukuran.lebarCm)} × ${String(t.ukuran.tinggiCm)} cm`, `${String(t.jumlah)} ${t.satuan}`, t.catatan]
                  .filter((x) => x !== null)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ol>
      </BagianFormulir>
      {i.survei === null ? null : (
        <BagianFormulir judul="Survei lokasi">
          <dl className={gaya.rincian}>
            <dt>Status</dt>
            <dd>{LABEL_SURVEI[i.survei.status]}</dd>
            <dt>Jadwal</dt>
            <dd>{waktuSingkat(i.survei.jadwal)}</dd>
            <dt>Alamat</dt>
            <dd>{i.survei.alamat}</dd>
            {i.survei.petugas === null ? null : (
              <>
                <dt>Petugas</dt>
                <dd>{i.survei.petugas.nama}</dd>
              </>
            )}
            {i.survei.catatan === null ? null : (
              <>
                <dt>Catatan</dt>
                <dd>{i.survei.catatan}</dd>
              </>
            )}
          </dl>
        </BagianFormulir>
      )}
    </div>
  );
}

/** Rincian inquiry (TASK-042c): brief pelanggan, item tanpa harga, survei; pintu ke ubah dan susun penawaran. */
export default function HalamanDetailInquiry({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="penawaran">
        <IsiInquiry params={params} />
      </JagaAkses>
    </Suspense>
  );
}
