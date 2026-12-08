import { redirect } from "next/navigation";

// Alamat akar membuka Beranda web manajemen (TASK-008).
export default function Akar(): never {
  redirect("/beranda");
}
