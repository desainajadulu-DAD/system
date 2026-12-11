/**
 * Membuat ulang contoh kontrak `toko-staf` yang merupakan hasil tindakan (TASK-132) dari data awal
 * `daftar-berhasil.json` memakai logika `src/modul/toko/staf.ts`, agar contoh dan logika selalu sama.
 * Jalankan: `npx tsx skrip/contoh-toko-staf.ts`, lalu `npm run kontrak:ekspor`.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import contohBantuan from "@/kontrak/toko/contoh/bantuan-berhasil.json";
import contohKatalog from "@/kontrak/toko/contoh/katalog-berhasil.json";
import contohPermintaanPenawaran from "@/kontrak/toko/contoh/penawaran-permintaan.json";
import contohProfil from "@/kontrak/toko/contoh/profil-demo.json";
import { skemaProdukToko, skemaProfilToko, skemaTopikBantuan } from "@/kontrak/toko/kontrak";
import contohDaftar from "@/kontrak/toko-staf/contoh/daftar-berhasil.json";
import contohBuktiWa from "@/kontrak/toko-staf/contoh/bukti-whatsapp-permintaan.json";
import contohCatatan from "@/kontrak/toko-staf/contoh/catatan-permintaan.json";
import contohKasus from "@/kontrak/toko-staf/contoh/kasus-permintaan.json";
import contohSelesai from "@/kontrak/toko-staf/contoh/selesai-kasus-permintaan.json";
import contohTidakCocok from "@/kontrak/toko-staf/contoh/verifikasi-tidak-cocok-permintaan.json";
import contohVerifikasi from "@/kontrak/toko-staf/contoh/verifikasi-permintaan.json";
import {
  skemaPermintaanBuktiWhatsapp,
  skemaPermintaanKasus,
  skemaPermintaanVerifikasi,
  skemaPesananStaf,
  type PesananStaf,
  type StafPelaku,
} from "@/kontrak/toko-staf/kontrak";
import {
  bukaKasus,
  buatChecklist,
  buatRekonsiliasi,
  catatBuktiWhatsapp,
  selesaikanKasus,
  tambahCatatan,
  verifikasiPembayaran,
} from "@/modul/toko/staf";

const WAKTU_CONTOH = new Date("2026-12-11T03:00:00.000Z");
const ANANDA: StafPelaku = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };
const AYURA: StafPelaku = { id: "usr-ayura", nama: "Ayura", peran: "ADMIN" };
const SURYA: StafPelaku = { id: "usr-surya", nama: "Surya", peran: "OWNER" };

const daftar = contohDaftar.pesanan.map((p) => skemaPesananStaf.parse(p));
const cari = (nomor: string): PesananStaf => {
  const s = daftar.find((x) => x.pesanan.nomor === nomor);
  if (!s) throw new Error(nomor);
  return s;
};

const folder = join(import.meta.dirname, "../src/kontrak/toko-staf/contoh");
const tulis = (nama: string, isi: unknown): void => {
  writeFileSync(join(folder, `${nama}.json`), `${JSON.stringify(isi, null, 2)}\n`);
};

const tk0101 = cari("DEMO-TK-0101");
tulis("verifikasi-berhasil", {
  pesanan: verifikasiPembayaran(tk0101, skemaPermintaanVerifikasi.parse(contohVerifikasi), ANANDA, WAKTU_CONTOH),
});
const tidakCocok = verifikasiPembayaran(tk0101, skemaPermintaanVerifikasi.parse(contohTidakCocok), ANANDA, WAKTU_CONTOH);
tulis("verifikasi-tidak-cocok-berhasil", { pesanan: tidakCocok });
tulis("bukti-whatsapp-berhasil", {
  pesanan: catatBuktiWhatsapp(cari("DEMO-TK-0102"), skemaPermintaanBuktiWhatsapp.parse(contohBuktiWa), AYURA, WAKTU_CONTOH),
});
tulis("catatan-berhasil", { pesanan: tambahCatatan(tk0101, contohCatatan.isi, AYURA, WAKTU_CONTOH) });
tulis("kasus-berhasil", {
  pesanan: bukaKasus(cari("DEMO-PR-0001"), skemaPermintaanKasus.parse(contohKasus), AYURA, WAKTU_CONTOH),
});
tulis("selesai-kasus-berhasil", {
  pesanan: selesaikanKasus(tidakCocok, "DEMO-TK-0101-K1", contohSelesai.penyelesaian, SURYA, WAKTU_CONTOH),
});
tulis("rekonsiliasi-berhasil", { rekonsiliasi: buatRekonsiliasi(daftar, "2026-12-10") });
tulis("checklist-berhasil", {
  checklist: buatChecklist(
    skemaProfilToko.parse(contohProfil.profil),
    contohKatalog.produk.map((p) => skemaProdukToko.parse(p)),
    contohBantuan.topik.map((t) => skemaTopikBantuan.parse(t)),
  ),
});
tulis("permintaan-penawaran-berhasil", {
  permintaan: [
    {
      nomor: "DEMO-INQ-0003",
      demo: true,
      dibuatPada: "2026-12-11T02:20:00.000Z",
      status: "INQUIRY",
      pelanggan: { nama: "Pelanggan DEMO G", whatsapp: "081200000107" },
      kodeProduk: null,
      jenisKebutuhan: "Neon box toko",
      ringkasan: "Neon box untuk depan toko kelontong, dua sisi, dipasang di dinding (DEMO).",
      tanggalDibutuhkan: null,
      jumlahBerkas: 2,
      nomorPenawaran: null,
    },
    {
      nomor: "DEMO-INQ-0001",
      demo: true,
      dibuatPada: "2026-12-10T03:20:00.000Z",
      status: "PENAWARAN_TERKIRIM",
      pelanggan: { nama: contohPermintaanPenawaran.pelanggan.nama, whatsapp: contohPermintaanPenawaran.pelanggan.whatsapp },
      kodeProduk: contohPermintaanPenawaran.kodeProduk,
      jenisKebutuhan: contohPermintaanPenawaran.jenisKebutuhan,
      ringkasan: contohPermintaanPenawaran.catatan,
      tanggalDibutuhkan: contohPermintaanPenawaran.tanggalDibutuhkan,
      jumlahBerkas: contohPermintaanPenawaran.idBerkasReferensi.length,
      nomorPenawaran: "DEMO-PNW-0001",
    },
  ],
});
process.stdout.write("[toko-staf] contoh hasil tindakan ditulis.\n");
