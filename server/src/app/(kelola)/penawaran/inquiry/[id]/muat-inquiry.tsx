import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { wajibPelaku } from "../../../_umum/pelaku";
import { repositoriPenawaran, type DetailInquiryWeb } from "../../_data/repositori-penawaran";

/** Baca inquiry untuk halaman di bawah `/penawaran/inquiry/[id]`; tidak ditemukan menjadi halaman 404. */
export async function muatInquiry(params: Promise<{ id: string }>): Promise<{ ok: true; data: DetailInquiryWeb } | { ok: false; layar: ReactNode }> {
  const [{ id }, pelaku] = await Promise.all([params, wajibPelaku()]);
  const hasil = await repositoriPenawaran().detailInquiry(pelaku, decodeURIComponent(id));
  if (hasil.ok) return { ok: true, data: hasil.data };
  if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
  return { ok: false, layar: <LayarGalat judul="Inquiry gagal dimuat" penjelasan={hasil.galat.pesan} /> };
}

/** Dipakai halaman ubah dan susun bila inquiry sudah tidak terbuka atau peran hanya melihat. */
export function InquiryTerkunci({ id, pesan }: { id: string; pesan: string }): ReactNode {
  return (
    <LayarKosong
      ikon="penawaran"
      judul="Inquiry tidak bisa diubah"
      penjelasan={pesan}
      aksi={<Link href={`/penawaran/inquiry/${encodeURIComponent(id)}`}>Kembali ke inquiry</Link>}
    />
  );
}
