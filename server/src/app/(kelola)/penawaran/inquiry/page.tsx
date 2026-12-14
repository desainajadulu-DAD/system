import { redirect } from "next/navigation";

/** Inquiry tidak punya daftar sendiri; jejak lokasi "Inquiry" kembali ke daftar penawaran. */
export default function HalamanInquiry(): never {
  redirect("/penawaran");
}
