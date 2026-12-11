/**
 * Membuat ulang contoh kontrak `member-crm` yang merupakan hasil logika (TASK-133) dari data dasar
 * (pelanggan, persetujuan, kampanye, program) memakai `src/modul/member/crm.ts`, agar contoh dan logika sama.
 * Jalankan: `npx tsx skrip/contoh-member-crm.ts`, lalu `npm run kontrak:ekspor`.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import contohKampanye from "@/kontrak/member-crm/contoh/kampanye-berhasil.json";
import contohBuat from "@/kontrak/member-crm/contoh/buat-kampanye-permintaan.json";
import contohPelanggan from "@/kontrak/member-crm/contoh/pelanggan-berhasil.json";
import contohPersetujuan from "@/kontrak/member-crm/contoh/persetujuan-berhasil.json";
import contohProgram from "@/kontrak/member-crm/contoh/program-belum-diatur.json";
import contohSaran from "@/kontrak/member-crm/contoh/saran-permintaan.json";
import contohSimpan from "@/kontrak/member-crm/contoh/simpan-program-permintaan.json";
import {
  skemaEntriPersetujuan,
  skemaKampanye,
  skemaPelangganCrm,
  skemaPermintaanBuatKampanye,
  skemaPermintaanSaran,
  skemaPermintaanSimpanProgram,
  skemaProgramStaf,
  type StafCrm,
} from "@/kontrak/member-crm/kontrak";
import {
  buatDrafKampanye,
  hitungSegmen,
  saranKampanye,
  segmenPelanggan,
  setujuiKampanye,
  simpanProgram,
} from "@/modul/member/crm";

const WAKTU = "2026-12-11T03:00:00Z";
const SURYA: StafCrm = { id: "usr-surya", nama: "Surya", peran: "OWNER" };
const ANANDA: StafCrm = { id: "usr-ananda", nama: "Ananda Syafira", peran: "MANAGER" };

const pelanggan = contohPelanggan.pelanggan.map((p) => skemaPelangganCrm.parse(p));
const riwayat = contohPersetujuan.persetujuan.riwayat.map((r) => skemaEntriPersetujuan.parse(r));
const kampanye = contohKampanye.kampanye.map((k) => skemaKampanye.parse(k));

function tulis(nama: string, data: unknown): void {
  writeFileSync(join("src/kontrak/member-crm/contoh", nama), `${JSON.stringify(data, null, 2)}\n`);
}

/** Pesanan contoh pelanggan B untuk profil terpadu; nomor sama dengan pola data contoh toko. */
const PESANAN_B = [
  { nomor: "DEMO-TK-0091", dibuatPada: "2026-12-04T02:00:00Z", status: "SELESAI", statusBayar: "LUNAS", totalRp: 450000 },
  { nomor: "DEMO-TK-0072", dibuatPada: "2026-11-12T03:00:00Z", status: "SELESAI", statusBayar: "LUNAS", totalRp: 560000 },
  { nomor: "DEMO-TK-0040", dibuatPada: "2026-10-02T03:00:00Z", status: "SELESAI", statusBayar: "LUNAS", totalRp: 240000 },
];

const b = pelanggan.find((p) => p.id === "DEMO-PLG-002");
if (b === undefined) throw new Error("Pelanggan DEMO B tidak ada di contoh.");

tulis("detail-pelanggan-berhasil.json", {
  pelanggan: b,
  segmen: segmenPelanggan(b),
  riwayatPersetujuan: riwayat.filter((r) => r.idPelanggan === b.id),
  pesanan: PESANAN_B,
});
tulis("segmen-berhasil.json", { segmen: hitungSegmen(pelanggan) });
tulis("buat-kampanye-berhasil.json", {
  kampanye: buatDrafKampanye(skemaPermintaanBuatKampanye.parse(contohBuat), ANANDA, WAKTU, "DEMO-KMP-003", pelanggan, true),
});
const kmp1 = kampanye.find((k) => k.id === "DEMO-KMP-001");
if (kmp1 === undefined) throw new Error("Kampanye DEMO-KMP-001 tidak ada di contoh.");
tulis("setujui-kampanye-berhasil.json", { kampanye: setujuiKampanye(kmp1, SURYA, WAKTU, pelanggan) });
tulis("simpan-program-berhasil.json", {
  program: simpanProgram(
    skemaProgramStaf.parse(contohProgram.program),
    skemaPermintaanSimpanProgram.parse(contohSimpan),
    SURYA,
    WAKTU,
  ),
});
tulis("saran-berhasil.json", { saran: saranKampanye(skemaPermintaanSaran.parse(contohSaran), ANANDA) });
process.stdout.write("Contoh member-crm diperbarui.\n");
