import type { z } from "zod";
import { GalatKontrak, type HasilApi, type OpsiPanggil, type PenyediaData } from "@/contoh/jenis";
import { skemaGalatUntuk, type KontrakEndpoint } from "@/kontrak/jenis";
import { entriGalat } from "@/umum/galat";

function jawabDariContoh<S extends z.ZodType>(endpoint: KontrakEndpoint<S>, opsi: OpsiPanggil): HasilApi<z.output<S>> {
  if (opsi.isi !== undefined) {
    if (!endpoint.permintaan) {
      throw new GalatKontrak(`Endpoint ${endpoint.id} tidak menerima isi permintaan.`);
    }
    if (!endpoint.permintaan.safeParse(opsi.isi).success) {
      const { status, pesan } = entriGalat("VALIDASI_GAGAL");
      return { ok: false, status, galat: { kode: "VALIDASI_GAGAL", pesan } };
    }
  }

  const contoh = opsi.skenario
    ? endpoint.contoh.find((c) => c.nama === opsi.skenario && c.jenis !== "permintaan")
    : endpoint.contoh.find((c) => c.jenis === "berhasil");
  if (!contoh) {
    throw new GalatKontrak(`Skenario '${opsi.skenario ?? "berhasil"}' tidak ada di kontrak ${endpoint.id}.`);
  }

  if (contoh.jenis === "galat") {
    const galat = skemaGalatUntuk(endpoint.galat).parse(contoh.data);
    return { ok: false, status: entriGalat(galat.kode).status, galat };
  }
  return { ok: true, status: endpoint.respons.status, data: endpoint.respons.skema.parse(contoh.data) };
}

/**
 * Penyedia data contoh untuk tahap frontend: menjawab dari data contoh di kontrak, tanpa server.
 * Perilakunya meniru API: isi permintaan divalidasi, galat memakai status dari katalog galat,
 * dan setiap galat program dikembalikan sebagai janji yang ditolak.
 */
export function buatPenyediaContoh(): PenyediaData {
  return {
    sumber: "contoh",
    panggil(endpoint, opsi = {}) {
      return new Promise((selesai) => {
        selesai(jawabDariContoh(endpoint, opsi));
      });
    },
  };
}
