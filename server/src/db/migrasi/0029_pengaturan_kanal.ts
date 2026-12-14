import { sql, type Kysely } from "kysely";

/**
 * Pengaturan kanal resmi untuk kop dokumen (TASK-032; `docs/kanal-digital.md` bagian 1 dan 2).
 *
 * Kelompok baru "Kanal dan kontak" berisi alamat, WhatsApp, tautan Google Maps, dan akun media sosial. Nilai awal
 * diambil dari situs desainajadulu.com (6 Desember 2026) sesuai `docs/kanal-digital.md`; daftar ini menunggu
 * konfirmasi Owner (J1) dan bisa diubah lewat layar pengaturan tanpa rilis baru.
 */
const TANGGAL_SUMBER = "2026-12-06";
const SUMBER = "Situs desainajadulu.com (J1 terbuka)";
const KELOMPOK_LAMA = ["Pembayaran", "Persetujuan", "Penawaran dan desain", "Absensi"];
const KELOMPOK_BARU = [...KELOMPOK_LAMA, "Kanal dan kontak"];

const DATA = [
  {
    kunci: "kanal_alamat",
    label: "Alamat usaha",
    keterangan: "Alamat yang dicantumkan di kop penawaran, invoice, kuitansi, dan struk.",
    nilai: "Jl. P. Sumatera Lk 02, Kel. Tualang, Kec. Padang Hulu, Kota Tebing Tinggi 20624",
  },
  {
    kunci: "kanal_whatsapp",
    label: "WhatsApp usaha",
    keterangan: "Nomor WhatsApp resmi di kop dokumen.",
    nilai: "0812-3491-5936",
  },
  {
    kunci: "kanal_google_maps",
    label: "Tautan Google Maps",
    keterangan: "Tautan lokasi usaha; dicetak sebagai kode QR di kop dokumen.",
    nilai: "https://goo.gl/maps/xfe6G7URBT4vQNRB8",
  },
  {
    kunci: "kanal_media_sosial",
    label: "Akun media sosial",
    keterangan: "Nama akun media sosial yang dicantumkan di kop dokumen.",
    nilai: "Instagram @disainaja_dulu · TikTok @disainajadulu · Facebook desainajadulu · YouTube @disainajadulu196",
  },
] as const;

function daftarKelompok(kelompok: readonly string[]) {
  return sql.join(kelompok.map((k) => sql.lit(k)));
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE pengaturan DROP CONSTRAINT pengaturan_kelompok_valid`.execute(db);
  await sql`ALTER TABLE pengaturan ADD CONSTRAINT pengaturan_kelompok_valid CHECK (kelompok IN (${daftarKelompok(KELOMPOK_BARU)}))`.execute(db);
  await isiPengaturanKanal(db);
}

/** Isi nilai awal kanal; dipakai juga pembersih data tes. Kunci yang sudah ada tidak ditimpa. */
export async function isiPengaturanKanal(db: Kysely<unknown>): Promise<void> {
  for (const p of DATA) {
    await sql`
      INSERT INTO pengaturan (kunci, jenis, label, kelompok, keterangan, sumber, urutan, nilai_awal_teks, berlaku_sejak)
      VALUES (${p.kunci}, 'teks', ${p.label}, 'Kanal dan kontak', ${p.keterangan}, ${SUMBER},
              (SELECT coalesce(max(urutan), 0) + 1 FROM pengaturan), ${p.nilai}, ${TANGGAL_SUMBER})
      ON CONFLICT (kunci) DO NOTHING
    `.execute(db);
  }
}

/** Pengaturan kanal yang sudah punya riwayat ditahan foreign key, sehingga `down()` gagal dan tidak menghapus data. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DELETE FROM pengaturan WHERE kunci IN (${sql.join(DATA.map((p) => p.kunci))})`.execute(db);
  await sql`ALTER TABLE pengaturan DROP CONSTRAINT pengaturan_kelompok_valid`.execute(db);
  await sql`ALTER TABLE pengaturan ADD CONSTRAINT pengaturan_kelompok_valid CHECK (kelompok IN (${daftarKelompok(KELOMPOK_LAMA)}))`.execute(db);
}
