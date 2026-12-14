import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../../_umum/KepalaHalaman";
import { FormPenawaran } from "../../../FormPenawaran";
import { InquiryTerkunci, muatInquiry } from "../muat-inquiry";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Susun penawaran · Sistem DAD" };
}

async function IsiSusun({ params }: PropsHalaman): Promise<ReactNode> {
  const hasil = await muatInquiry(params);
  if (!hasil.ok) return hasil.layar;
  const { inquiry, hak, demo } = hasil.data;
  if (!hak.kelola) return <InquiryTerkunci id={inquiry.id} pesan="Peran Anda hanya bisa melihat inquiry." />;
  if (inquiry.status !== "INQUIRY") return <InquiryTerkunci id={inquiry.id} pesan="Inquiry ini sudah ditawarkan atau dibatalkan." />;
  const pelanggan = inquiry.pelanggan.namaUsaha ?? inquiry.pelanggan.nama;
  return (
    <>
      <KepalaHalaman judul="Susun penawaran" keterangan={`Inquiry ${inquiry.nomor}${demo ? " (DEMO)" : ""} · ${pelanggan}`} />
      <FormPenawaran sumber={{ jenis: "susun", inquiry }} />
    </>
  );
}

/** Susun penawaran versi 1 dari inquiry (TASK-042c; kontrak `buatPenawaran`). Hasilnya draf, belum terkirim. */
export default function HalamanSusunPenawaran({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="penawaran">
        <IsiSusun params={params} />
      </JagaAkses>
    </Suspense>
  );
}
