import { entriGalat, type KodeGalat } from "@/umum/galat";

/** Galat aturan toko; kodenya sama dengan katalog galat server. */
export class GalatToko extends Error {
  constructor(
    readonly kode: KodeGalat,
    pesan?: string,
  ) {
    super(pesan ?? entriGalat(kode).pesan);
    this.name = "GalatToko";
  }
}
