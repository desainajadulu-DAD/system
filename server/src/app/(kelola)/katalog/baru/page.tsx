import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { FormProduk } from "../FormProduk";
import { JagaKelolaProduk } from "../JagaKelolaProduk";

export const metadata: Metadata = { title: "Produk baru · Sistem DAD" };

/** Produk baru berstatus Draf tanpa harga (MST-02); hanya Owner (keputusan N18a). */
export default function HalamanProdukBaru(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Produk baru"
        keterangan="Produk dibuat sebagai Draf tanpa harga. Harga dan checklist aktivasi diisi di halaman produk."
      />
      <Suspense fallback={<KerangkaMemuat />}>
        <JagaAkses kode="katalog">
          <JagaKelolaProduk hrefKembali="/katalog">
            <FormProduk produk={null} />
          </JagaKelolaProduk>
        </JagaAkses>
      </Suspense>
    </>
  );
}
