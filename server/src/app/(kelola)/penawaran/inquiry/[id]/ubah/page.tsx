import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../../../_umum/JagaAkses";
import { KepalaHalaman } from "../../../../_umum/KepalaHalaman";
import { FormInquiry } from "../../../FormInquiry";
import { InquiryTerkunci, muatInquiry } from "../muat-inquiry";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Ubah inquiry · Sistem DAD" };
}

async function IsiUbah({ params }: PropsHalaman): Promise<ReactNode> {
  const hasil = await muatInquiry(params);
  if (!hasil.ok) return hasil.layar;
  const { inquiry, hak } = hasil.data;
  if (!hak.kelola) return <InquiryTerkunci id={inquiry.id} pesan="Peran Anda hanya bisa melihat inquiry." />;
  if (inquiry.status !== "INQUIRY") return <InquiryTerkunci id={inquiry.id} pesan="Inquiry yang sudah ditawarkan atau dibatalkan tidak bisa diubah." />;
  return (
    <>
      <KepalaHalaman judul={`Ubah inquiry ${inquiry.nomor}`} keterangan="Pelanggan tetap; brief, item, dan survei bisa diubah sebelum ditawarkan." />
      <FormInquiry inquiry={inquiry} />
    </>
  );
}

/** Ubah inquiry yang belum ditawarkan (TASK-042c; kontrak `ubahInquiry`, penguncian optimis `versiData`). */
export default function HalamanUbahInquiry({ params }: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="penawaran">
        <IsiUbah params={params} />
      </JagaAkses>
    </Suspense>
  );
}
