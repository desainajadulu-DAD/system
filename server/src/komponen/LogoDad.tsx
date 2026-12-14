import Image from "next/image";
import type { ReactNode } from "react";
import gaya from "./tanggapan.module.css";

/** Untuk penggunaan bersama nama merek yang sudah tertera di halaman. */
export function LogoDad({ ukuran }: { ukuran: number }): ReactNode {
  return (
    <Image
      className={gaya.logo}
      src="/merek/logo-dad.webp"
      width={ukuran}
      height={ukuran}
      alt=""
      unoptimized
    />
  );
}
