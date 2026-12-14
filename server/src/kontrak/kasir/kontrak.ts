import { z } from "zod";
import { skemaWaktu } from "@/kontrak/akses/kontrak";
import type { KontrakEndpoint, KontrakModul } from "@/kontrak/jenis";
import contohAksesDitolak from "./contoh/akses-ditolak.json";
import contohBukaBerhasil from "./contoh/buka-berhasil.json";
import contohBukaPermintaan from "./contoh/buka-permintaan.json";
import contohBukaSudahDibuka from "./contoh/buka-sudah-dibuka.json";
import contohIndikatorBerhasil from "./contoh/indikator-berhasil.json";
import contohProdukBerhasil from "./contoh/produk-berhasil.json";
import contohProdukKosong from "./contoh/produk-kosong.json";
import contohSesiAktifBuka from "./contoh/sesi-aktif-buka.json";
import contohSesiAktifKosong from "./contoh/sesi-aktif-kosong.json";
import contohTransaksiBerhasilQris from "./contoh/transaksi-berhasil-qris.json";
import contohTransaksiBerhasilTunai from "./contoh/transaksi-berhasil-tunai.json";
import contohTransaksiKasirBelumDibuka from "./contoh/transaksi-kasir-belum-dibuka.json";
import contohTransaksiPermintaanQris from "./contoh/transaksi-permintaan-qris.json";
import contohTransaksiPermintaanTunai from "./contoh/transaksi-permintaan-tunai.json";
import contohTransaksiUangKurang from "./contoh/transaksi-uang-kurang.json";
import contohTutupBerhasil from "./contoh/tutup-berhasil.json";
import contohTutupPermintaan from "./contoh/tutup-permintaan.json";
import contohTutupSudahDitutup from "./contoh/tutup-sudah-ditutup.json";
import contohTutupTanpaAlasan from "./contoh/tutup-tanpa-alasan.json";
import contohVerifikasiBerhasil from "./contoh/verifikasi-berhasil.json";
import contohVerifikasiDiriSendiri from "./contoh/verifikasi-diri-sendiri.json";
import contohVerifikasiPermintaan from "./contoh/verifikasi-permintaan.json";

/**
 * Kontrak kasir (F-070; KSR-01 sampai KSR-03, KSR-05, KSR-06; TASK-071b). Dipakai layar kasir Android
 * dengan data contoh lebih dulu, lalu dipenuhi server di TASK-070.
 *
 * Aturan yang dikunci kontrak ini:
 * - Uang dalam bilangan bulat rupiah. Selisih tutup kasir boleh negatif (kurang) atau positif (lebih).
 * - Harga tidak dikirim HP. HP hanya mengirim kode produk dan jumlah; server menghitung harga dari katalog
 *   dan menyimpan salinan (snapshot) nama, varian, satuan, dan harga di transaksi.
 * - Setiap permintaan yang mencatat uang membawa `kunciIdempotensi` agar ketukan ganda atau kirim ulang
 *   saat sinyal buruk hanya membuat satu catatan.
 * - Tunai tercatat `LUNAS`. QRIS dan transfer tercatat `MENUNGGU_VERIFIKASI` sampai Manager mencocokkan
 *   dengan mutasi (`docs/alur-pembayaran.md`); bukti tangkapan layar bukan bukti dana masuk.
 * - Status sesi kasir mengikuti PRD 5.3: `DIBUKA → DITUTUP → TERVERIFIKASI`. Selisih wajib beralasan dan
 *   tidak bisa diubah setelah ditutup. Pencatat tidak boleh memverifikasi tutup kasirnya sendiri.
 */

/** Uang dalam bilangan bulat rupiah, tidak pernah pecahan. */
export const skemaRupiah = z.int().min(0);

/** Pecahan uang rupiah yang dihitung saat tutup kasir (kertas dan koin 1.000 digabung). */
export const DAFTAR_PECAHAN_RUPIAH = [100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000, 500, 200, 100] as const;

export const skemaMetodeBayar = z.enum(["TUNAI", "QRIS", "TRANSFER"]);
export const skemaStatusSesiKasir = z.enum(["DIBUKA", "DITUTUP", "TERVERIFIKASI"]);
export const skemaStatusTransaksiKasir = z.enum(["LUNAS", "MENUNGGU_VERIFIKASI"]);

const skemaOrang = z.object({ id: z.string().min(1), nama: z.string().min(1) }).strict();
const skemaKunciIdempotensi = z.uuid();
const skemaAlasan = z.string().trim().min(1, "Alasan selisih wajib diisi.").max(500);
/** Catatan per baris (TASK-115), misalnya teks stempel, ukuran huruf, dan warna tinta. */
const skemaCatatanBaris = z.string().trim().min(1, "Catatan tidak boleh kosong.").max(500, "Catatan maksimal 500 huruf.");

export const skemaRincianPecahan = z
  .object({
    pecahanRp: z.union(DAFTAR_PECAHAN_RUPIAH.map((p) => z.literal(p))),
    jumlah: z.int().min(0).max(100_000),
  })
  .strict();

/** Ringkasan uang satu sesi kasir. `seharusnyaDiLaciRp` = saldo awal + tunai masuk. */
export const skemaRingkasanSesi = z
  .object({
    jumlahTransaksi: z.int().min(0),
    tunaiMasukRp: skemaRupiah,
    nonTunaiMenungguRp: skemaRupiah,
    seharusnyaDiLaciRp: skemaRupiah,
  })
  .strict();

export const skemaPenutupanSesi = z
  .object({
    rincianPecahan: z.array(skemaRincianPecahan),
    uangFisikRp: skemaRupiah,
    /** Uang fisik dikurangi jumlah seharusnya; negatif berarti kurang. */
    selisihRp: z.int(),
    alasanSelisih: skemaAlasan.nullable(),
    ditutupOleh: skemaOrang,
    ditutupPada: skemaWaktu,
  })
  .strict()
  .refine((p) => p.selisihRp === 0 || p.alasanSelisih !== null, {
    error: "Selisih yang tidak nol wajib beralasan.",
    path: ["alasanSelisih"],
  });

export const skemaSesiKasir = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    status: skemaStatusSesiKasir,
    kasir: skemaOrang,
    dibukaPada: skemaWaktu,
    saldoAwalRp: skemaRupiah,
    ringkasan: skemaRingkasanSesi,
    penutupan: skemaPenutupanSesi.nullable(),
    verifikasi: z
      .object({ oleh: skemaOrang, pada: skemaWaktu, catatan: z.string().trim().min(1).max(500).nullable() })
      .strict()
      .nullable(),
  })
  .strict()
  .refine((s) => (s.status === "DIBUKA") === (s.penutupan === null), {
    error: "Sesi yang sudah ditutup wajib punya data penutupan, dan sebaliknya.",
    path: ["penutupan"],
  })
  .refine((s) => (s.status === "TERVERIFIKASI") === (s.verifikasi !== null), {
    error: "Data verifikasi hanya ada pada sesi terverifikasi.",
    path: ["verifikasi"],
  });

export const skemaPermintaanBukaKasir = z
  .object({ kunciIdempotensi: skemaKunciIdempotensi, saldoAwalRp: skemaRupiah })
  .strict();

export const skemaPermintaanTransaksiKasir = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    sesiId: z.string().min(1),
    /** Pelanggan terdaftar; `null` atau tidak dikirim = "Pelanggan umum" (TASK-114). */
    pelangganId: z.string().min(1).nullable().optional(),
    baris: z
      .array(
        z
          .object({
            kodeProduk: z.string().min(1),
            jumlah: z.int().min(1).max(100_000),
            /** Wajib untuk produk `wajibCatatan`; `null` atau tidak dikirim = tanpa catatan. */
            catatan: skemaCatatanBaris.nullable().optional(),
          })
          .strict(),
      )
      .min(1, "Keranjang masih kosong."),
    metode: skemaMetodeBayar,
    /** Wajib untuk tunai; `null` untuk QRIS dan transfer. */
    diterimaRp: skemaRupiah.nullable(),
  })
  .strict()
  .refine((t) => (t.metode === "TUNAI") === (t.diterimaRp !== null), {
    error: "Uang diterima wajib diisi untuk tunai dan kosong untuk non-tunai.",
    path: ["diterimaRp"],
  });

export const skemaBarisTransaksi = z
  .object({
    kodeProduk: z.string().min(1),
    nama: z.string().min(1),
    varian: z.string().min(1),
    satuan: z.string().min(1),
    hargaSatuanRp: skemaRupiah,
    jumlah: z.int().min(1),
    subtotalRp: skemaRupiah,
    catatan: skemaCatatanBaris.nullable(),
  })
  .strict()
  .refine((b) => b.subtotalRp === b.hargaSatuanRp * b.jumlah, {
    error: "Subtotal harus harga satuan × jumlah.",
    path: ["subtotalRp"],
  });

/**
 * Salinan pelanggan saat transaksi dibuat (TASK-114). Semua peran kasir (Owner, Manager, Admin) berhak melihat data
 * pelanggan (`docs/workflow-tim.md` bagian 2), jadi nomor dikirim utuh untuk struk WhatsApp. `whatsapp` `null`
 * setelah pelanggan dianonimkan.
 */
export const skemaPelangganTransaksi = z
  .object({ id: z.string().min(1), nama: z.string().min(1).max(100), whatsapp: z.string().regex(/^628\d{8,13}$/).nullable() })
  .strict();

export const skemaTransaksiKasir = z
  .object({
    id: z.string().min(1),
    nomor: z.string().min(1),
    sesiId: z.string().min(1),
    kasir: skemaOrang,
    /** `null` = "Pelanggan umum". */
    pelanggan: skemaPelangganTransaksi.nullable(),
    dibuatPada: skemaWaktu,
    baris: z.array(skemaBarisTransaksi).min(1),
    totalRp: skemaRupiah,
    metode: skemaMetodeBayar,
    diterimaRp: skemaRupiah.nullable(),
    kembalianRp: skemaRupiah.nullable(),
    status: skemaStatusTransaksiKasir,
  })
  .strict()
  .refine((t) => t.totalRp === t.baris.reduce((jumlah, b) => jumlah + b.subtotalRp, 0), {
    error: "Total harus jumlah semua subtotal.",
    path: ["totalRp"],
  })
  .refine((t) => (t.metode === "TUNAI" ? t.status === "LUNAS" : t.status === "MENUNGGU_VERIFIKASI"), {
    error: "Tunai langsung lunas; non-tunai menunggu verifikasi mutasi.",
    path: ["status"],
  })
  .refine(
    (t) =>
      t.metode === "TUNAI"
        ? t.diterimaRp !== null && t.kembalianRp === t.diterimaRp - t.totalRp && t.kembalianRp >= 0
        : t.diterimaRp === null && t.kembalianRp === null,
    { error: "Kembalian harus uang diterima dikurangi total.", path: ["kembalianRp"] },
  );

export const skemaPermintaanTutupKasir = z
  .object({
    kunciIdempotensi: skemaKunciIdempotensi,
    rincianPecahan: z.array(skemaRincianPecahan),
    uangFisikRp: skemaRupiah,
    /** Wajib bila hasil hitung berbeda dengan jumlah seharusnya; server yang memeriksa. */
    alasanSelisih: skemaAlasan.nullable(),
  })
  .strict()
  .refine((t) => t.uangFisikRp === t.rincianPecahan.reduce((j, r) => j + r.pecahanRp * r.jumlah, 0), {
    error: "Uang fisik harus sama dengan jumlah rincian pecahan.",
    path: ["uangFisikRp"],
  });

export const skemaPermintaanVerifikasiTutupKasir = z
  .object({ catatan: z.string().trim().min(1).max(500).nullable() })
  .strict();

/** Indikator dasar KSR-05. Saldo pelanggan yang dilayani menyusul di TASK-114; isi tambahan menunggu D4. */
export const skemaIndikatorKasir = z
  .object({
    siapDiambil: z.int().min(0),
    jatuhTempoHariIni: z.int().min(0),
    pesananSiap: z
      .array(
        z.object({ nomor: z.string().min(1), pelanggan: z.string().min(1), ringkasan: z.string().min(1) }).strict(),
      )
      .max(5),
  })
  .strict();

/**
 * Produk yang boleh dijual di kasir (KSR-02, KSR-03; keputusan N38). `kode` adalah kode varian master (`P06-V1`)
 * dan dipakai sebagai `kodeProduk` saat transaksi. Hanya varian dengan satu harga rata (tanpa rentang jumlah) yang
 * muncul, agar total di HP selalu sama dengan hitungan server.
 */
export const skemaProdukKasir = z
  .object({
    kode: z.string().min(1),
    nama: z.string().min(1),
    varian: z.string().min(1),
    kategori: z.string().min(1),
    satuan: z.string().min(1),
    hargaRp: skemaRupiah,
    moq: z.int().min(1),
    /** Kelipatan jumlah sesudah MOQ; `null` berarti bebas. */
    kelipatan: z.int().min(1).nullable(),
    /** Tidak bisa dibayar sebelum catatan baris terisi (TASK-115, keputusan N41). */
    wajibCatatan: z.boolean(),
  })
  .strict();

export const skemaResponsProdukKasir = z.object({ produk: z.array(skemaProdukKasir) }).strict();
export type ProdukKasir = z.infer<typeof skemaProdukKasir>;

export const skemaResponsSesiAktif = z.object({ sesi: skemaSesiKasir.nullable() }).strict();
export const skemaResponsSesi = z.object({ sesi: skemaSesiKasir }).strict();
export const skemaResponsTransaksi = z.object({ transaksi: skemaTransaksiKasir }).strict();
export const skemaResponsIndikator = z.object({ indikator: skemaIndikatorKasir }).strict();

export type SesiKasir = z.infer<typeof skemaSesiKasir>;
export type TransaksiKasir = z.infer<typeof skemaTransaksiKasir>;
export type PermintaanTransaksiKasir = z.infer<typeof skemaPermintaanTransaksiKasir>;
export type PermintaanTutupKasir = z.infer<typeof skemaPermintaanTutupKasir>;
export type IndikatorKasir = z.infer<typeof skemaIndikatorKasir>;

const contohAkses = { nama: "akses-ditolak", jenis: "galat", berkas: "akses-ditolak.json", data: contohAksesDitolak } as const;

/** GET /api/v1/kasir/sesi-aktif — sesi kasir yang sedang dibuka pengguna ini, atau `null`. */
export const endpointSesiAktif = {
  id: "sesiKasirAktif",
  metode: "GET",
  jalur: "/api/v1/kasir/sesi-aktif",
  ringkasan: "Sesi kasir yang sedang dibuka",
  respons: { status: 200, deskripsi: "Sesi aktif atau null", skema: skemaResponsSesiAktif },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "buka", jenis: "berhasil", berkas: "sesi-aktif-buka.json", data: contohSesiAktifBuka },
    { nama: "kosong", jenis: "berhasil", berkas: "sesi-aktif-kosong.json", data: contohSesiAktifKosong },
    contohAkses,
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesiAktif>;

/** POST /api/v1/kasir/sesi — buka kasir dengan saldo awal hasil hitung (KSR-01). */
export const endpointBukaKasir = {
  id: "bukaKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi",
  ringkasan: "Buka kasir dengan saldo awal",
  permintaan: skemaPermintaanBukaKasir,
  respons: { status: 201, deskripsi: "Sesi kasir dibuka", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "KASIR_SUDAH_DIBUKA"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "buka-permintaan.json", data: contohBukaPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "buka-berhasil.json", data: contohBukaBerhasil },
    { nama: "sudah-dibuka", jenis: "galat", berkas: "buka-sudah-dibuka.json", data: contohBukaSudahDibuka },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** POST /api/v1/kasir/transaksi — pesanan cepat lunas di depan (KSR-02, KSR-03; keputusan E3). */
export const endpointTransaksiKasir = {
  id: "buatTransaksiKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/transaksi",
  ringkasan: "Catat transaksi kasir",
  permintaan: skemaPermintaanTransaksiKasir,
  respons: { status: 201, deskripsi: "Transaksi tercatat dengan salinan harga", skema: skemaResponsTransaksi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "KASIR_BELUM_DIBUKA", "SESI_KASIR_SUDAH_DITUTUP"],
  contoh: [
    {
      nama: "permintaan-tunai",
      jenis: "permintaan",
      berkas: "transaksi-permintaan-tunai.json",
      data: contohTransaksiPermintaanTunai,
    },
    { nama: "tunai", jenis: "berhasil", berkas: "transaksi-berhasil-tunai.json", data: contohTransaksiBerhasilTunai },
    {
      nama: "permintaan-qris",
      jenis: "permintaan",
      berkas: "transaksi-permintaan-qris.json",
      data: contohTransaksiPermintaanQris,
    },
    { nama: "qris", jenis: "berhasil", berkas: "transaksi-berhasil-qris.json", data: contohTransaksiBerhasilQris },
    { nama: "uang-kurang", jenis: "galat", berkas: "transaksi-uang-kurang.json", data: contohTransaksiUangKurang },
    {
      nama: "kasir-belum-dibuka",
      jenis: "galat",
      berkas: "transaksi-kasir-belum-dibuka.json",
      data: contohTransaksiKasirBelumDibuka,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsTransaksi>;

/** POST /api/v1/kasir/sesi/{id}/tutup — tutup kasir dengan hasil hitung per pecahan (KSR-06). */
export const endpointTutupKasir = {
  id: "tutupKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi/{id}/tutup",
  ringkasan: "Tutup kasir dengan hasil hitung uang",
  permintaan: skemaPermintaanTutupKasir,
  respons: { status: 200, deskripsi: "Sesi ditutup, menunggu verifikasi Manager", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "SESI_KASIR_SUDAH_DITUTUP"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "tutup-permintaan.json", data: contohTutupPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "tutup-berhasil.json", data: contohTutupBerhasil },
    { nama: "tanpa-alasan", jenis: "galat", berkas: "tutup-tanpa-alasan.json", data: contohTutupTanpaAlasan },
    { nama: "sudah-ditutup", jenis: "galat", berkas: "tutup-sudah-ditutup.json", data: contohTutupSudahDitutup },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** POST /api/v1/kasir/sesi/{id}/verifikasi — Manager memverifikasi tutup kasir; bukan pencatatnya. */
export const endpointVerifikasiTutupKasir = {
  id: "verifikasiTutupKasir",
  metode: "POST",
  jalur: "/api/v1/kasir/sesi/{id}/verifikasi",
  ringkasan: "Verifikasi tutup kasir",
  permintaan: skemaPermintaanVerifikasiTutupKasir,
  respons: { status: 200, deskripsi: "Sesi terverifikasi", skema: skemaResponsSesi },
  galat: ["VALIDASI_GAGAL", "AKSES_DITOLAK", "TIDAK_DITEMUKAN", "TIDAK_BOLEH_MENYETUJUI_SENDIRI"],
  contoh: [
    { nama: "permintaan", jenis: "permintaan", berkas: "verifikasi-permintaan.json", data: contohVerifikasiPermintaan },
    { nama: "berhasil", jenis: "berhasil", berkas: "verifikasi-berhasil.json", data: contohVerifikasiBerhasil },
    {
      nama: "diri-sendiri",
      jenis: "galat",
      berkas: "verifikasi-diri-sendiri.json",
      data: contohVerifikasiDiriSendiri,
    },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsSesi>;

/** GET /api/v1/kasir/produk — produk boleh kasir dengan harga resmi yang berlaku hari ini (KSR-02, KSR-03). */
export const endpointProdukKasir = {
  id: "daftarProdukKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/produk",
  ringkasan: "Daftar produk kasir",
  respons: { status: 200, deskripsi: "Produk aktif boleh kasir dengan harga berlaku", skema: skemaResponsProdukKasir },
  galat: ["AKSES_DITOLAK"],
  contoh: [
    { nama: "berhasil", jenis: "berhasil", berkas: "produk-berhasil.json", data: contohProdukBerhasil },
    { nama: "kosong", jenis: "berhasil", berkas: "produk-kosong.json", data: contohProdukKosong },
  ],
} as const satisfies KontrakEndpoint<typeof skemaResponsProdukKasir>;

/** GET /api/v1/kasir/indikator — indikator dasar layar kasir (KSR-05). */
export const endpointIndikatorKasir = {
  id: "indikatorKasir",
  metode: "GET",
  jalur: "/api/v1/kasir/indikator",
  ringkasan: "Indikator layar kasir",
  respons: { status: 200, deskripsi: "Jumlah pesanan siap diambil dan jatuh tempo", skema: skemaResponsIndikator },
  galat: ["AKSES_DITOLAK"],
  contoh: [{ nama: "berhasil", jenis: "berhasil", berkas: "indikator-berhasil.json", data: contohIndikatorBerhasil }],
} as const satisfies KontrakEndpoint<typeof skemaResponsIndikator>;

export const kontrakKasir: KontrakModul = {
  modul: "kasir",
  endpoint: [
    endpointSesiAktif,
    endpointBukaKasir,
    endpointTransaksiKasir,
    endpointTutupKasir,
    endpointVerifikasiTutupKasir,
    endpointIndikatorKasir,
    endpointProdukKasir,
  ],
};
