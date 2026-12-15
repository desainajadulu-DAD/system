import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buatRepositoriPembayaranServer, PESAN_FOTO_BELUM_AKTIF } from "@/app/(kelola)/pembayaran/_data/repositori-pembayaran-server";
import type { Pelaku } from "@/app/(kelola)/_umum/peran-contoh";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatInvoice, terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { tanggalWib } from "@/umum/waktu";
import { buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, kosongkanDataPersetujuan, kosongkanRiwayatPengaturan } from "../bantuan";
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-038b KB-K: layar web pembayaran (TASK-042b) dengan sumber data `api` memakai layanan server yang sama dengan
 * `/api/v1/pembayaran/*` dan `/api/v1/refund/*`, dengan hak akses yang sama. Angka uang di sini data uji.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const pelaku = new Map<string, Pelaku>();
const repo = buatRepositoriPembayaranServer();
let pesananId = "";

const orang = (peran: string): Pelaku => {
  const p = pelaku.get(peran);
  if (p === undefined) throw new Error(peran);
  return p;
};

function data<T>(hasil: { ok: true; data: T } | { ok: false; galat: { kode: string; pesan: string } }): T {
  if (!hasil.ok) throw new Error(`${hasil.galat.kode}: ${hasil.galat.pesan}`);
  return hasil.data;
}

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000501", kataSandi: "sandi-owner-uji-1" });
  pelaku.set("OWNER", { id: owner.id, nama: "Pemilik", peran: "OWNER" });
  let nomor = 510;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"] as const) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`081200000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    pelaku.set(peran, { id: rows[0].id, nama: `Uji ${peran}`, peran });
  }
  const rekeningUji = { transfer: { bank: "Bank Uji", nomorRekening: "1234567890", atasNama: "Rekening Uji" }, qris: null, batasWaktuBayarJam: 24 };
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('PEMBAYARAN', ${JSON.stringify(rekeningUji)}::jsonb, ${owner.id}, ${owner.id})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
  await ubahPengaturan(db, { id: owner.id }, "rekening_resmi", {
    nilai: "Rekening uji (bukan rekening asli)",
    berlakuMulai: tanggalWib(new Date()),
    alasan: "Uji repositori pembayaran",
  });
  const p = await buatPenawaranUji(db, orang("ADMIN").id, {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, orang("ADMIN"), p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji web",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  pesananId = pesanan.id;
  for (const terminUrutan of [1, 2]) {
    const { invoice } = await buatInvoice(db, orang("OWNER"), p.penawaranId, { kunciIdempotensi: randomUUID(), terminUrutan, jatuhTempo: null, catatan: null });
    await terbitkanInvoice(db, orang("OWNER"), invoice.id, { kunciIdempotensi: randomUUID(), versiData: invoice.versiData });
  }
});

afterAll(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const isiCatat = (nominalRp: number) => ({
  kunciIdempotensi: randomUUID(),
  metode: "TRANSFER" as const,
  nominalRp,
  tanggalBayar: tanggalWib(new Date()),
  rekeningTujuanId: "TRANSFER",
  namaPengirim: null,
  catatan: null,
  jumlahBuktiDirencanakan: 1,
});

describe("repositori pembayaran sumber api", () => {
  it("catat, antrean, verifikasi dua orang, balik, refund, dan transfer lewat layanan server", async () => {
    const b = data(await repo.catat(orang("ADMIN"), pesananId, isiCatat(100_000)));
    expect(b).toMatchObject({ demo: false, status: "MENUNGGU_VERIFIKASI" });
    const foto = await repo.unggahBukti(orang("ADMIN"), "PEMBAYARAN", b.id, { tipe: "image/jpeg", ukuranByte: 1000 });
    expect(foto).toMatchObject({ ok: false, galat: { pesan: PESAN_FOTO_BELUM_AKTIF } });

    const antrean = data(await repo.daftar(orang("MANAGER"), {}));
    expect(antrean.pembayaran.map((x) => x.id)).toEqual([b.id]);
    expect(antrean.pembayaran[0]).toMatchObject({ bolehVerifikasi: true });
    const milikSendiri = data(await repo.daftar(orang("ADMIN"), {}));
    expect(milikSendiri.pembayaran[0].bolehVerifikasi).toBe(false);

    const sendiri = await repo.verifikasi(orang("ADMIN"), b.id, { kunciIdempotensi: randomUUID(), versiData: b.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null });
    expect(sendiri).toMatchObject({ ok: false, status: 403 });
    const sah = data(await repo.verifikasi(orang("MANAGER"), b.id, { kunciIdempotensi: randomUUID(), versiData: b.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null }));
    expect(sah.status).toBe("TERVERIFIKASI");
    expect(data(await repo.detail(orang("ADMIN"), b.id)).id).toBe(b.id);

    const kedua = data(await repo.catat(orang("ADMIN"), pesananId, isiCatat(150_000)));
    await repo.verifikasi(orang("MANAGER"), kedua.id, { kunciIdempotensi: randomUUID(), versiData: kedua.versiData, hasil: "TERVERIFIKASI", sumber: "MUTASI_REKENING", alasan: null });
    const k = data(await repo.keuangan(orang("ADMIN"), pesananId));
    expect(k).toMatchObject({ terverifikasiRp: 250_000, kelebihanRp: 50_000, bolehAjukanRefund: true });

    const r = data(await repo.ajukanRefund(orang("ADMIN"), pesananId, { kunciIdempotensi: randomUUID(), nominalUsulanRp: 50_000, alasan: "Pelanggan bayar lebih." }));
    expect(r.refund.status).toBe("MENUNGGU_PERSETUJUAN");
    await putuskanPersetujuan(db, orang("OWNER"), r.persetujuanId, { keputusan: "SETUJU", alasan: null });
    await putuskanPersetujuan(db, orang("OWNER"), r.persetujuanId, { keputusan: "SETUJU", alasan: null });
    const setuju = data(await repo.detailRefund(orang("MANAGER"), r.refund.id));
    expect(setuju.tindakan.map((t) => t.kode)).toEqual(["CATAT_TRANSFER"]);
    const selesai = data(
      await repo.catatTransferRefund(orang("MANAGER"), r.refund.id, {
        kunciIdempotensi: randomUUID(),
        versiData: setuju.versiData,
        tanggalTransfer: tanggalWib(new Date()),
        catatan: null,
        jumlahBuktiDirencanakan: 1,
      }),
    );
    expect(selesai.refund.status).toBe("DITRANSFER");

    const balik = data(await repo.balik(orang("OWNER"), b.id, { kunciIdempotensi: randomUUID(), versiData: sah.versiData, alasan: "Salah catat pesanan." }));
    expect(balik.pembalik).toMatchObject({ alasan: "Salah catat pesanan." });
    expect(data(await repo.keuangan(orang("MANAGER"), pesananId))).toMatchObject({ terverifikasiRp: 150_000, direfundRp: 50_000, sisaRp: 100_000 });
  });

  it("Desainer ditolak di semua pintu", async () => {
    const desainer = orang("DESAINER");
    expect(await repo.daftar(desainer, {})).toMatchObject({ ok: false, status: 403 });
    expect(await repo.keuangan(desainer, pesananId)).toMatchObject({ ok: false, status: 403 });
    expect(await repo.detailRefund(desainer, randomUUID())).toMatchObject({ ok: false, status: 403 });
  });
});
