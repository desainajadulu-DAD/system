import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { denganTransaksi } from "@/db/transaksi";
import { DAFTAR_STATUS_PESANAN, type StatusPesanan } from "@/komponen/status-pesanan";
import {
  skemaPermintaanLacak,
  type ResponsTautanStatus,
  type StatusPublik,
  type TautanStatus,
} from "@/kontrak/status-pesanan/kontrak";
import { skemaNomorWhatsApp } from "@/kontrak/toko/kontrak";
import { z } from "zod";
import type { SesiAktif } from "@/modul/akses/sesi";
import { catatAudit } from "@/modul/audit/layanan";
import { buatUrlUnduh } from "@/modul/berkas/tanda";
import { bacaKop } from "@/modul/dokumen/penawaran-pdf";
import { danaPesanan, POLA_UUID, SYARAT_ITEM_BERLAKU } from "@/modul/pesanan/baca";
import { alamatTautan, bacaKunciTautan, buatKodeTautan, dekripsiKode, enkripsiKode, hashKode, kodeValid } from "@/modul/tautan/kode";
import type { KlienPelanggan } from "@/modul/tautan/penawaran";
import { CARA_PUBLIK } from "@/modul/serah-terima/aturan";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { akhiranCocok, PembatasLaju } from "./status-publik";

/**
 * Tautan status pesanan dari basis data (TASK-058 backend; TTS-01 sampai TTS-06; keputusan N73).
 *
 * - Satu tautan status aktif per pesanan Jalur Cetak, Jalur Proyek, atau gabungan (pesanan dari penawaran).
 *   Kode disimpan sebagai hash; salinan terenkripsi dipakai agar tautan yang sama bisa dikirim ulang.
 * - Kode salah atau dicabut selalu `TIDAK_DITEMUKAN` dan dihitung per IP; lacak dengan nomor pesanan dan 4 angka
 *   terakhir WhatsApp punya pembatas sendiri yang lebih ketat dan jawaban gagal yang selalu sama.
 * - Isi tanpa data sensitif (TTS-03): tanpa nama, alamat, atau nomor pelanggan. Uang hanya dari dana yang sudah
 *   diverifikasi staf; bukti yang belum dicocokkan hanya tampil sebagai "sedang dicocokkan".
 * - `serahTerima` dari penyerahan terakhir (cara dan resi) atau jadwal instalasi; kosong bila belum ada (TASK-054, N74).
 */

type Db = Kysely<Basisdata>;
type DbAtauTrx = Kysely<Basisdata> | Transaction<Basisdata>;

const JENDELA_MS = 15 * 60_000;
const BATAS_GAGAL_TAUTAN = 10;
const BATAS_GAGAL_LACAK = 5;
const PESAN_TIDAK_DITEMUKAN = "Tautan status tidak ditemukan atau sudah diganti. Minta tautan baru lewat WhatsApp DAD.";
const PESAN_LACAK_GAGAL = "Pesanan tidak ditemukan. Periksa nomor pesanan dan 4 angka terakhir WhatsApp Anda.";
const PESAN_TERLALU_BANYAK = "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
const STATUS_SAH = new Set<string>(DAFTAR_STATUS_PESANAN);
const angka = new Intl.NumberFormat("id-ID");

function pembatas(nama: "tautan" | "lacak"): PembatasLaju {
  const kunci = `dad:pembatas-status-${nama}` as const;
  const wadah = globalThis as unknown as Record<typeof kunci, PembatasLaju | undefined>;
  wadah[kunci] ??= new PembatasLaju(nama === "tautan" ? BATAS_GAGAL_TAUTAN : BATAS_GAGAL_LACAK, JENDELA_MS);
  return wadah[kunci];
}

// ---------------------------------------------------------------------------------------------
// Isi halaman status
// ---------------------------------------------------------------------------------------------

type StatusDesainPublik = NonNullable<StatusPublik["desain"]>["status"];

function statusDesainPublik(status: string): StatusDesainPublik {
  if (status === "MENUNGGU_PERSETUJUAN") return "MENUNGGU_PERSETUJUAN";
  if (status === "DISETUJUI" || status === "FINAL") return "DISETUJUI";
  return "BELUM_ADA";
}

/**
 * Ringkasan desain semua pekerjaan desain pesanan: menunggu bila salah satu draf menunggu pelanggan, disetujui bila
 * semuanya sudah disetujui. Sisa revisi diambil yang paling sedikit; kosong bila jatah belum diatur di penawaran.
 */
export function ringkasDesain(
  desain: readonly { status: string; revisiDipakai: number }[],
  jatahRevisi: number | null,
): StatusPublik["desain"] {
  if (desain.length === 0) return null;
  const status = desain.map((d) => statusDesainPublik(d.status));
  const gabungan: StatusDesainPublik = status.includes("MENUNGGU_PERSETUJUAN")
    ? "MENUNGGU_PERSETUJUAN"
    : status.every((s) => s === "DISETUJUI")
      ? "DISETUJUI"
      : "BELUM_ADA";
  const sisaRevisi = jatahRevisi === null ? null : Math.min(...desain.map((d) => Math.max(0, jatahRevisi - d.revisiDipakai)));
  return { status: gabungan, sisaRevisi };
}

/** Riwayat status pesanan tanpa ulangan berturut-turut; status sekarang selalu menjadi baris terakhir. */
export function rapikanRiwayat(
  baris: readonly { status: string; pada: Date }[],
  sekarang: { status: StatusPesanan; pada: Date },
): StatusPublik["riwayat"] {
  const hasil: { status: StatusPesanan; pada: Date }[] = [];
  for (const b of baris) {
    if (!STATUS_SAH.has(b.status) || hasil.at(-1)?.status === b.status) continue;
    hasil.push({ status: b.status as StatusPesanan, pada: b.pada });
  }
  if (hasil.at(-1)?.status !== sekarang.status) hasil.push(sekarang);
  return hasil.map((h) => ({ status: h.status, pada: waktuWib(h.pada) }));
}

/** Nomor WhatsApp DAD dari pengaturan kanal; spasi, tanda hubung, dan `+` dibuang. Format tak dikenal tidak ditampilkan. */
export function nomorWhatsAppKanal(teks: string | null): string | null {
  if (teks === null) return null;
  const hasil = skemaNomorWhatsApp.safeParse(teks.replace(/\D/g, ""));
  return hasil.success ? hasil.data : null;
}

export interface BarisSerahPublik {
  jadwal_instalasi: Date | null;
  cara: "AMBIL_DI_TOKO" | "EKSPEDISI" | "INSTALASI" | null;
  nomor_resi: string | null;
  pada: Date | null;
}

/**
 * Ringkasan serah terima untuk pelanggan: penyerahan terakhir (cara dan resi, jadwal bila instalasi), atau jadwal
 * instalasi yang sudah ditetapkan bila belum ada penyerahan. Tanpa nama penerima, alamat, atau tanda tangan (TTS-03).
 */
export function ringkasSerahTerima(baris: readonly BarisSerahPublik[]): StatusPublik["serahTerima"] {
  const terakhir = baris
    .filter((b): b is BarisSerahPublik & { cara: NonNullable<BarisSerahPublik["cara"]>; pada: Date } => b.cara !== null && b.pada !== null)
    .sort((a, b) => b.pada.getTime() - a.pada.getTime())
    .at(0);
  if (terakhir !== undefined) {
    const jadwal = terakhir.cara === "INSTALASI" && terakhir.jadwal_instalasi !== null ? waktuWib(terakhir.jadwal_instalasi) : null;
    return { cara: CARA_PUBLIK[terakhir.cara], jadwal, resi: terakhir.nomor_resi };
  }
  const terjadwal = baris.find((b) => b.jadwal_instalasi !== null);
  return terjadwal?.jadwal_instalasi ? { cara: "PASANG", jadwal: waktuWib(terjadwal.jadwal_instalasi), resi: null } : null;
}

function tautanPetaKanal(teks: string | null): string | null {
  if (teks === null) return null;
  const hasil = z.url({ protocol: /^https?$/ }).safeParse(teks.trim());
  return hasil.success ? hasil.data : null;
}

async function bacaKepala(db: DbAtauTrx, pesananId: string) {
  return db
    .selectFrom("pesanan as p")
    .leftJoin("versi_penawaran as v", "v.id", "p.versi_penawaran_id")
    .select(["p.id", "p.nomor", "p.jalur", "p.judul", "p.status", "p.total_rp", "p.dp_syarat_rp", "p.dibuat_pada", "p.diubah_pada", "v.jatah_revisi"])
    .select(sql<string | null>`to_char(p.tenggat, 'YYYY-MM-DD')`.as("tenggat_teks"))
    .where("p.id", "=", pesananId)
    .where("p.sumber", "=", "PENAWARAN")
    .executeTakeFirst();
}

/** Isi status publik satu pesanan; `kode` adalah kode tautan yang dipakai pelanggan. */
export async function susunStatusPublik(db: Db, pesananId: string, kode: string, sekarang: Date = new Date()): Promise<StatusPublik> {
  const p = await bacaKepala(db, pesananId);
  if (p === undefined) throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  const totalRp = Number(p.total_rp);
  const [pekerjaan, item, riwayat, desain, foto, dana, kop, serah] = await Promise.all([
    db.selectFrom("pekerjaan").select(["id", "jalur", "status"]).where("pesanan_id", "=", p.id).execute(),
    db
      .selectFrom("item_pesanan as i")
      .select(["i.nama_produk", "i.jumlah", "i.satuan", "i.pekerjaan_id"])
      .where("i.pesanan_id", "=", p.id)
      .where(SYARAT_ITEM_BERLAKU)
      .orderBy("i.urutan")
      .execute(),
    db
      .selectFrom("riwayat_status_pesanan")
      .select(["ke_status", "pada"])
      .where("pesanan_id", "=", p.id)
      .where("pekerjaan_id", "is", null)
      .orderBy("pada")
      .orderBy("id")
      .execute(),
    db
      .selectFrom("pekerjaan_desain as d")
      .select(["d.status"])
      .select((eb) =>
        eb
          .selectFrom("versi_desain as vd")
          .select(sql<number>`count(*)::int`.as("n"))
          .whereRef("vd.desain_id", "=", "d.id")
          .where("vd.status", "=", "REVISI_DIMINTA")
          .as("revisi_dipakai"),
      )
      .where("d.pesanan_id", "=", p.id)
      .execute(),
    db
      .selectFrom("foto_progres as f")
      .innerJoin("spk as s", "s.id", "f.spk_id")
      .leftJoin("tahap_spk as t", "t.id", "f.tahap_id")
      .select(["f.id", "f.berkas_id", "f.dibuat_pada", "t.nama as tahap"])
      .where("s.pesanan_id", "=", p.id)
      .orderBy("f.dibuat_pada")
      .orderBy("f.id")
      .execute(),
    danaPesanan(db, p.id, totalRp, Number(p.dp_syarat_rp ?? 0)),
    bacaKop(db, sekarang),
    db
      .selectFrom("serah_terima as st")
      .leftJoin("penyerahan as y", "y.serah_terima_id", "st.id")
      .select(["st.jadwal_instalasi", "y.cara", "y.nomor_resi", "y.pada"])
      .where("st.pesanan_id", "=", p.id)
      .execute(),
  ]);
  const status = p.status as StatusPesanan;
  const kerja = new Map(pekerjaan.map((k) => [k.id, k]));
  const jalurCadangan = p.jalur === "PROYEK" ? "PROYEK" : "CETAK";
  return {
    kode,
    nomor: p.nomor,
    demo: false,
    jalur: p.jalur,
    judul: (p.judul ?? p.nomor).slice(0, 200),
    dibuatPada: waktuWib(p.dibuat_pada),
    perkiraanSelesai: p.tenggat_teks,
    status,
    riwayat: rapikanRiwayat(
      riwayat.map((r) => ({ status: r.ke_status, pada: r.pada })),
      { status, pada: p.diubah_pada },
    ),
    item: item.map((i) => {
      const k = i.pekerjaan_id === null ? undefined : kerja.get(i.pekerjaan_id);
      return {
        nama: i.nama_produk,
        jumlah: `${angka.format(i.jumlah)} ${i.satuan}`,
        jalur: k?.jalur ?? jalurCadangan,
        status: (k?.status ?? status) as StatusPesanan,
      };
    }),
    desain: ringkasDesain(
      desain.map((d) => ({ status: d.status, revisiDipakai: d.revisi_dipakai ?? 0 })),
      p.jatah_revisi,
    ),
    fotoProgres: foto.map((f) => ({
      url: buatUrlUnduh(f.berkas_id, sekarang),
      keterangan: f.tahap === null ? "Foto progres" : `Foto progres: ${f.tahap}`,
      pada: waktuWib(f.dibuat_pada),
    })),
    pembayaran: {
      totalRp,
      // Dana bersih yang sudah diverifikasi (dikurangi refund), sehingga sisa = total - diterima.
      terverifikasiRp: totalRp - dana.sisaRp,
      sisaRp: dana.sisaRp,
      menungguVerifikasi: dana.menungguVerifikasiRp > 0,
    },
    serahTerima: ringkasSerahTerima(serah),
    kontak: { whatsapp: nomorWhatsAppKanal(kop.whatsapp), tautanPeta: tautanPetaKanal(kop.tautanMaps) },
  };
}

// ---------------------------------------------------------------------------------------------
// Pelanggan: buka tautan dan lacak
// ---------------------------------------------------------------------------------------------

/** GET /api/v1/status/{kode} dan halaman `/toko/status/{kode}`. */
export async function bacaStatusPublik(db: Db, kode: string, klien: KlienPelanggan): Promise<{ status: StatusPublik }> {
  const batas = klien.pembatas ?? pembatas("tautan");
  if (!batas.boleh(klien.ip)) throw buatGalat("TERLALU_BANYAK_PERMINTAAN", PESAN_TERLALU_BANYAK);
  const t = kodeValid(kode)
    ? await db
        .selectFrom("tautan_pelanggan")
        .select(["pesanan_id"])
        .where("kode_hash", "=", hashKode(kode))
        .where("jenis", "=", "STATUS")
        .where("dicabut_pada", "is", null)
        .executeTakeFirst()
    : undefined;
  if (t === undefined || t.pesanan_id === null) {
    batas.catatGagal(klien.ip);
    throw buatGalat("TIDAK_DITEMUKAN", PESAN_TIDAK_DITEMUKAN);
  }
  return { status: await susunStatusPublik(db, t.pesanan_id, kode, klien.sekarang) };
}

/**
 * POST /api/v1/status/lacak: nomor pesanan + 4 angka terakhir WhatsApp pemesan. Bila tautan aktif bisa dibuka, kodenya
 * dikembalikan apa adanya agar tautan yang sudah dikirim tetap berlaku; bila belum ada atau tidak bisa dibuka (kunci
 * server tidak diatur), tautan baru dibuat oleh sistem dan tautan lama dicabut.
 */
export async function lacakStatus(db: Db, isi: unknown, klien: KlienPelanggan): Promise<{ kode: string }> {
  const permintaan = validasi(skemaPermintaanLacak, isi);
  const batas = klien.pembatas ?? pembatas("lacak");
  if (!batas.boleh(klien.ip)) throw buatGalat("TERLALU_BANYAK_PERMINTAAN", PESAN_TERLALU_BANYAK);
  const p = await db
    .selectFrom("pesanan as p")
    .leftJoin("pelanggan as pl", "pl.id", "p.pelanggan_id")
    .select(["p.id", sql<string | null>`coalesce(p.whatsapp_pelanggan, pl.whatsapp)`.as("whatsapp")])
    .where("p.nomor", "=", permintaan.nomor)
    .where("p.sumber", "=", "PENAWARAN")
    .executeTakeFirst();
  if (p === undefined || p.whatsapp === null || !akhiranCocok(p.whatsapp.replace(/\D/g, ""), permintaan.akhiranWhatsapp)) {
    batas.catatGagal(klien.ip);
    throw buatGalat("TIDAK_DITEMUKAN", PESAN_LACAK_GAGAL);
  }
  const sekarang = klien.sekarang ?? new Date();
  return denganTransaksi(db, async (trx) => {
    await trx.selectFrom("pesanan").select("id").where("id", "=", p.id).forUpdate().executeTakeFirstOrThrow();
    const aktif = await bacaAktif(trx, p.id);
    const kunci = bacaKunciTautan();
    const kodeLama = aktif === undefined || kunci === null || aktif.kode_terenkripsi === null ? null : dekripsiKode(kunci, aktif.kode_terenkripsi);
    if (kodeLama !== null) return { kode: kodeLama };
    const { kode } = await gantiTautan(trx, p.id, null, sekarang, {
      alasanCabut: "Diganti saat pelanggan melacak pesanan.",
      perangkat: klien.perangkat,
      sumber: "LACAK_PELANGGAN",
    });
    return { kode };
  });
}

// ---------------------------------------------------------------------------------------------
// Staf: lihat dan buat ulang tautan (TTS-01)
// ---------------------------------------------------------------------------------------------

async function bacaAktif(db: DbAtauTrx, pesananId: string) {
  return db
    .selectFrom("tautan_pelanggan")
    .select(["id", "kode_terenkripsi", "dibuat_pada"])
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "STATUS")
    .where("dicabut_pada", "is", null)
    .executeTakeFirst();
}

/** Cabut tautan status aktif (bila ada) lalu buat yang baru, di dalam transaksi pemanggil. */
async function gantiTautan(
  trx: Transaction<Basisdata>,
  pesananId: string,
  pelakuId: string | null,
  sekarang: Date,
  opsi: { alasanCabut: string; perangkat: string | null; sumber: "STAF" | "LACAK_PELANGGAN" },
): Promise<{ kode: string; dibuatPada: Date }> {
  const lama = await trx
    .updateTable("tautan_pelanggan")
    .set({ dicabut_pada: sekarang, dicabut_oleh: pelakuId, alasan_cabut: opsi.alasanCabut, diubah_pada: sekarang, diubah_oleh: pelakuId })
    .where("pesanan_id", "=", pesananId)
    .where("jenis", "=", "STATUS")
    .where("dicabut_pada", "is", null)
    .returning("id")
    .execute();
  const kode = buatKodeTautan();
  const kunci = bacaKunciTautan();
  const baru = await trx
    .insertInto("tautan_pelanggan")
    .values({
      jenis: "STATUS",
      pesanan_id: pesananId,
      kode_hash: hashKode(kode),
      kode_terenkripsi: kunci === null ? null : enkripsiKode(kunci, kode),
      dibuat_pada: sekarang,
      diubah_pada: sekarang,
      dibuat_oleh: pelakuId,
      diubah_oleh: pelakuId,
    })
    .returning(["id", "dibuat_pada"])
    .executeTakeFirstOrThrow();
  await catatAudit(trx, {
    pelakuId,
    tindakan: "TAUTAN_STATUS_DIBUAT",
    jenisObjek: "PESANAN",
    objekId: pesananId,
    dataSebelum: lama.length === 0 ? null : { tautanDicabut: lama.map((t) => t.id) },
    dataSesudah: { tautanId: baru.id, sumber: opsi.sumber },
    perangkat: opsi.perangkat ?? undefined,
  });
  return { kode, dibuatPada: baru.dibuat_pada };
}

async function pastikanPesanan(db: DbAtauTrx, pesananId: string, kunci = false): Promise<void> {
  if (!POLA_UUID.test(pesananId)) throw buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
  let q = db.selectFrom("pesanan").select("id").where("id", "=", pesananId).where("sumber", "=", "PENAWARAN");
  if (kunci) q = q.forUpdate();
  if ((await q.executeTakeFirst()) === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Pesanan tidak ditemukan.");
}

/** GET /api/v1/pesanan/{id}/tautan-status (hak kelola pesanan). */
export async function tautanStatusStaf(db: Db, pesananId: string): Promise<ResponsTautanStatus> {
  await pastikanPesanan(db, pesananId);
  const t = await bacaAktif(db, pesananId);
  if (t === undefined) return { tautanStatus: null };
  const kunci = bacaKunciTautan();
  const kode = kunci === null || t.kode_terenkripsi === null ? null : dekripsiKode(kunci, t.kode_terenkripsi);
  return { tautanStatus: { url: kode === null ? null : alamatTautan(kode, "s"), dibuatPada: waktuWib(t.dibuat_pada) } };
}

/** POST /api/v1/pesanan/{id}/tautan-status: buat tautan baru dan cabut tautan status lama pesanan ini. */
export async function buatTautanStatusStaf(
  db: Db,
  sesi: SesiAktif,
  pesananId: string,
  sekarang: Date = new Date(),
): Promise<{ tautanStatus: TautanStatus & { url: string } }> {
  return denganTransaksi(db, async (trx) => {
    await pastikanPesanan(trx, pesananId, true);
    const { kode, dibuatPada } = await gantiTautan(trx, pesananId, sesi.penggunaId, sekarang, {
      alasanCabut: "Diganti tautan status baru.",
      perangkat: null,
      sumber: "STAF",
    });
    return { tautanStatus: { url: alamatTautan(kode, "s"), dibuatPada: waktuWib(dibuatPada) } };
  });
}
