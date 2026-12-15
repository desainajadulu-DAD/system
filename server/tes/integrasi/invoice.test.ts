import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getPdf } from "@/app/api/v1/invoice/[id]/pdf/route";
import { GET as getDetail } from "@/app/api/v1/invoice/[id]/route";
import { POST as postTerbit } from "@/app/api/v1/invoice/[id]/terbit/route";
import { POST as postVoid } from "@/app/api/v1/invoice/[id]/void/route";
import { GET as getDaftar, POST as postBuat } from "@/app/api/v1/penawaran/[id]/invoice/route";
import { buatDb } from "@/db/koneksi";
import { denganTransaksi } from "@/db/transaksi";
import { skemaResponsDaftarInvoice, skemaResponsInvoice, type Invoice } from "@/kontrak/invoice/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { buatInvoiceDpOtomatis, terbitkanInvoice } from "@/modul/keuangan/invoice/simpan";
import { ubahPengaturan } from "@/modul/pengaturan/ubah";
import { putuskanPersetujuan } from "@/modul/persetujuan/putuskan";
import { tanggalWib } from "@/umum/waktu";
import {
  bacaAuditSetelah,
  buatDbAplikasiTes,
  buatDbMigrasiTes,
  kosongkanDataAkses,
  kosongkanDataPersetujuan,
  kosongkanRiwayatPengaturan,
  pastikanBasisDataTes,
  urutanAuditTerakhir,
} from "../bantuan";
import { buatPenawaranUji } from "../bantuan-pesanan";

/**
 * TASK-035: invoice dan penomoran lewat API (F-035; BYR-01, BYR-02, BYR-03; R13; keputusan N58).
 * Kriteria: penerbitan bersamaan tidak menghasilkan nomor ganda; invoice terbit tidak bisa diubah; void tanpa
 * persetujuan ditolak. Setiap respons diperiksa dengan skema kontrak `invoice`. Angka uang di sini angka uji.
 */

const bersama = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/db/koneksi", async (asli) => ({
  ...(await asli<object>()),
  ambilDb: () => bersama.db,
}));
vi.spyOn(process.stdout, "write").mockImplementation(() => true);

const dbMigrasi = buatDbMigrasiTes();
const db = buatDbAplikasiTes();
bersama.db = db;
const token = new Map<string, string>();
const idAkun = new Map<string, string>();
const REKENING = "Rekening uji (bukan rekening asli)";

beforeAll(async () => {
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000001", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 60;
  for (const peran of ["MANAGER", "ADMIN", "DESAINER"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`0812000000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

beforeEach(async () => {
  await kosongkanDataPersetujuan(dbMigrasi);
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await sql`TRUNCATE kunci_idempotensi`.execute(dbMigrasi);
});

afterAll(async () => {
  await kosongkanRiwayatPengaturan(dbMigrasi);
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";

function minta(peran: string, alamat: string, metode = "GET", isi?: unknown): Request {
  return new Request(`http://localhost/api/v1${alamat}`, {
    method: metode,
    headers: { Authorization: `Bearer ${token.get(peran) ?? ""}`, "Content-Type": "application/json" },
    body: isi === undefined ? undefined : JSON.stringify(isi),
  });
}
const konteks = (x: string) => ({ params: Promise.resolve({ id: x }) });

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

async function invoiceDari(res: Response, status = 200): Promise<Invoice> {
  if (res.status !== status) throw new Error(`${String(res.status)} ${await res.text()}`);
  return skemaResponsInvoice.parse(await res.json()).invoice;
}

async function aturRekening(): Promise<void> {
  await ubahPengaturan(db, { id: id("OWNER") }, "rekening_resmi", { nilai: REKENING, berlakuMulai: tanggalWib(new Date()), alasan: "Uji invoice" });
}

const penawaran = (terminBp: readonly number[] = [5000, 5000], status: "DISETUJUI" | "TERKIRIM" = "DISETUJUI") =>
  buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 2, satuan: "lembar", hargaSatuanRp: 150_000 }],
    terminBp,
    status,
  });

async function buatDraf(penawaranId: string, terminUrutan: number, peran = "ADMIN"): Promise<Invoice> {
  return invoiceDari(
    await postBuat(
      minta(peran, `/penawaran/${penawaranId}/invoice`, "POST", { kunciIdempotensi: randomUUID(), terminUrutan, jatuhTempo: null, catatan: null }),
      konteks(penawaranId),
    ),
    201,
  );
}

const terbit = (inv: Invoice, peran = "ADMIN", versiData = inv.versiData) =>
  postTerbit(minta(peran, `/invoice/${inv.id}/terbit`, "POST", { kunciIdempotensi: randomUUID(), versiData }), konteks(inv.id));

const batalkan = (inv: Invoice, peran: string, alasan = "Salah termin, diganti invoice baru.") =>
  postVoid(minta(peran, `/invoice/${inv.id}/void`, "POST", { kunciIdempotensi: randomUUID(), versiData: inv.versiData, alasan }), konteks(inv.id));

async function detail(invoiceId: string, peran = "ADMIN"): Promise<Invoice> {
  return invoiceDari(await getDetail(minta(peran, `/invoice/${invoiceId}`), konteks(invoiceId)));
}

describe("invoice DP otomatis saat pelanggan menyetujui penawaran", () => {
  it("tetap draf dengan alasan bila rekening resmi belum diatur", async () => {
    const pw = await penawaran();
    const hasil = await denganTransaksi(db, (trx) => buatInvoiceDpOtomatis(trx, pw.penawaranId, new Date()));
    expect(hasil?.nomor).toBeNull();
    const inv = await detail(hasil?.id ?? "");
    expect(inv).toMatchObject({ jenis: "DP", status: "DRAF", nomor: null, nominalRp: pw.terminRp[0], bolehTerbit: false });
    expect(inv.alasanTidakBisaTerbit).toContain("Rekening resmi belum diatur");
    expect(inv.ringkasan).toEqual({ totalPekerjaanRp: pw.totalRp, terminSebelumnyaRp: 0, sisaSetelahIniRp: pw.totalRp - pw.terminRp[0] });
  });

  it("langsung terbit dengan nomor berurutan dan salinan rekening resmi bila rekening sudah diatur", async () => {
    await aturRekening();
    const pw = await penawaran();
    const hasil = await denganTransaksi(db, (trx) => buatInvoiceDpOtomatis(trx, pw.penawaranId, new Date()));
    const tahun = tanggalWib(new Date()).slice(0, 4);
    expect(hasil?.nomor).toBe(`INV-${tahun}-0001`);
    const inv = await detail(hasil?.id ?? "");
    expect(inv).toMatchObject({ status: "TERBIT", rekeningResmi: REKENING, terbit: { oleh: null } });
  });
});

describe("draf invoice termin (BYR-01)", () => {
  it("nominal dan ringkasan disalin dari termin; termin terakhir menjadi pelunasan", async () => {
    const pw = await penawaran([3000, 4000, 3000]);
    const termin = await buatDraf(pw.penawaranId, 2);
    expect(termin).toMatchObject({ jenis: "TERMIN", nominalRp: pw.terminRp[1], ketentuanPembatalan: null });
    expect(termin.ringkasan.terminSebelumnyaRp).toBe(pw.terminRp[0]);
    const lunas = await buatDraf(pw.penawaranId, 3);
    expect(lunas).toMatchObject({ jenis: "PELUNASAN", ringkasan: { sisaSetelahIniRp: 0 } });
    expect(lunas.rincian).toEqual([{ urutan: 1, deskripsi: expect.stringContaining("Termin 3") as string, nominalRp: pw.terminRp[2] }]);
    const daftar = skemaResponsDaftarInvoice.parse(await (await getDaftar(minta("MANAGER", `/penawaran/${pw.penawaranId}/invoice`), konteks(pw.penawaranId))).json());
    expect(daftar.invoice.map((i) => i.termin.urutan)).toEqual([2, 3]);
  });

  it("satu invoice aktif per termin; penawaran belum disetujui ditolak; desainer tidak boleh", async () => {
    const pw = await penawaran();
    await buatDraf(pw.penawaranId, 2);
    const isi = { kunciIdempotensi: randomUUID(), terminUrutan: 2, jatuhTempo: null, catatan: null };
    await galat(await postBuat(minta("ADMIN", `/penawaran/${pw.penawaranId}/invoice`, "POST", isi), konteks(pw.penawaranId)), 409, "INVOICE_SUDAH_ADA");
    const terkirim = await penawaran([5000, 5000], "TERKIRIM");
    await galat(
      await postBuat(minta("ADMIN", `/penawaran/${terkirim.penawaranId}/invoice`, "POST", { ...isi, kunciIdempotensi: randomUUID() }), konteks(terkirim.penawaranId)),
      409,
      "PENAWARAN_BELUM_DISETUJUI",
    );
    await galat(
      await postBuat(minta("DESAINER", `/penawaran/${pw.penawaranId}/invoice`, "POST", { ...isi, kunciIdempotensi: randomUUID() }), konteks(pw.penawaranId)),
      403,
      "AKSES_DITOLAK",
    );
  });

  it("ketukan ganda dengan kunci yang sama tidak membuat dua draf", async () => {
    const pw = await penawaran();
    const isi = { kunciIdempotensi: randomUUID(), terminUrutan: 1, jatuhTempo: null, catatan: "Ditagih setelah setuju." };
    const a = await invoiceDari(await postBuat(minta("ADMIN", `/penawaran/${pw.penawaranId}/invoice`, "POST", isi), konteks(pw.penawaranId)), 201);
    const b = await invoiceDari(await postBuat(minta("ADMIN", `/penawaran/${pw.penawaranId}/invoice`, "POST", isi), konteks(pw.penawaranId)), 201);
    expect(b.id).toBe(a.id);
  });
});

describe("penerbitan dan penomoran (BYR-02, BYR-03, R13)", () => {
  it("tidak bisa terbit tanpa rekening resmi, dan nomor tidak terpakai", async () => {
    const pw = await penawaran();
    const draf = await buatDraf(pw.penawaranId, 1);
    expect(await galat(await terbit(draf), 409, "INVOICE_TIDAK_BISA_TERBIT")).toContain("Rekening resmi");
    const { rows } = await sql<{ n: number }>`SELECT count(*)::int AS n FROM penghitung_dokumen WHERE jenis = 'INV'`.execute(db);
    expect(rows[0].n).toBe(0);
  });

  it("penerbitan bersamaan tidak menghasilkan nomor ganda", async () => {
    await aturRekening();
    const draf: Invoice[] = [];
    for (let i = 0; i < 4; i++) {
      const pw = await penawaran();
      draf.push(await buatDraf(pw.penawaranId, 1), await buatDraf(pw.penawaranId, 2));
    }
    const dbLebar = buatDb(pastikanBasisDataTes(process.env.DATABASE_URL, "DATABASE_URL"), 8);
    try {
      const hasil = await Promise.all(
        draf.map((d) => terbitkanInvoice(dbLebar, { id: id("ADMIN"), peran: "ADMIN" }, d.id, { kunciIdempotensi: randomUUID(), versiData: d.versiData })),
      );
      const nomor = hasil.map((h) => h.invoice.nomor ?? "");
      expect(new Set(nomor).size).toBe(draf.length);
      expect(nomor.map((n) => Number(n.slice(-4))).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    } finally {
      await dbLebar.destroy();
    }
  });

  it("invoice terbit tidak bisa diterbitkan ulang; versi lama ditolak", async () => {
    await aturRekening();
    const pw = await penawaran();
    const draf = await buatDraf(pw.penawaranId, 1);
    const jadi = await invoiceDari(await terbit(draf));
    expect(jadi).toMatchObject({ status: "TERBIT", rekeningResmi: REKENING, terbit: { oleh: { id: id("ADMIN") } } });
    await galat(await terbit(draf), 409, "INVOICE_SUDAH_DIUBAH");
    await galat(await terbit(jadi), 409, "INVOICE_TERKUNCI");
    await expect(sql`UPDATE invoice SET catatan = 'ubah' WHERE id = ${jadi.id}`.execute(db)).rejects.toThrow(/tidak boleh diubah/);
  });

  it("PDF memuat rekening resmi hanya setelah terbit", async () => {
    await aturRekening();
    const pw = await penawaran();
    const draf = await buatDraf(pw.penawaranId, 1);
    const pdfDraf = await getPdf(minta("ADMIN", `/invoice/${draf.id}/pdf`), konteks(draf.id));
    expect(pdfDraf.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdfDraf.headers.get("Content-Disposition")).toContain("Invoice-draf-");
    const jadi = await invoiceDari(await terbit(draf));
    const pdf = await getPdf(minta("MANAGER", `/invoice/${jadi.id}/pdf`), konteks(jadi.id));
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("Content-Disposition")).toContain(`Invoice-${jadi.nomor ?? ""}.pdf`);
    expect(new TextDecoder().decode((await pdf.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
    await galat(await getPdf(minta("DESAINER", `/invoice/${jadi.id}/pdf`), konteks(jadi.id)), 403, "AKSES_DITOLAK");
  });
});

describe("void (BYR-02)", () => {
  async function invoiceTerbit(): Promise<Invoice> {
    await aturRekening();
    const pw = await penawaran();
    return invoiceDari(await terbit(await buatDraf(pw.penawaranId, 1)));
  }

  it("draf dibatalkan langsung tanpa memakai nomor, lalu termin bisa dibuatkan invoice lagi", async () => {
    const pw = await penawaran();
    const draf = await buatDraf(pw.penawaranId, 2);
    const batal = await invoiceDari(await batalkan(draf, "ADMIN"));
    expect(batal).toMatchObject({ status: "VOID", nomor: null, void: { dasar: "DRAF", oleh: { id: id("ADMIN") } } });
    await buatDraf(pw.penawaranId, 2);
  });

  it("void invoice terbit tanpa persetujuan ditolak: Admin hanya bisa mengajukan", async () => {
    const inv = await invoiceTerbit();
    const penanda = await urutanAuditTerakhir(dbMigrasi);
    const ajukan = await invoiceDari(await batalkan(inv, "ADMIN"));
    expect(ajukan.status).toBe("TERBIT");
    expect(ajukan.void).toMatchObject({ pada: null, dasar: null, persetujuan: { status: "MENUNGGU" } });
    expect(ajukan.bolehVoid).toBe(false);
    expect(await galat(await batalkan(ajukan, "ADMIN"), 409, "PERSETUJUAN_BELUM_DISETUJUI")).toContain("menunggu");
    // Owner pun tidak melompati permintaan yang masih menunggu; keputusannya lewat antrean persetujuan.
    await galat(await batalkan(ajukan, "OWNER"), 409, "PERSETUJUAN_BELUM_DISETUJUI");
    // Langsung lewat basis data pun ditolak tanpa persetujuan yang disetujui.
    await expect(
      sql`UPDATE invoice SET status = 'VOID', void_dasar = 'PERSETUJUAN', void_pada = now() WHERE id = ${inv.id}`.execute(db),
    ).rejects.toThrow(/belum disetujui/);
    const audit = await bacaAuditSetelah(dbMigrasi, penanda);
    expect(audit.map((a) => a.tindakan)).toContain("INVOICE_VOID_DIAJUKAN");
  });

  it("setelah disetujui Manager dan Owner, void berhasil dan nomor tetap tercatat", async () => {
    const inv = await invoiceTerbit();
    const ajukan = await invoiceDari(await batalkan(inv, "ADMIN"));
    const apvId = ajukan.void?.persetujuan?.id ?? "";
    await putuskanPersetujuan(db, { id: id("MANAGER"), peran: "MANAGER" }, apvId, { keputusan: "SETUJU", alasan: null });
    await putuskanPersetujuan(db, { id: id("OWNER"), peran: "OWNER" }, apvId, { keputusan: "SETUJU", alasan: null });
    const batal = await invoiceDari(await batalkan(ajukan, "ADMIN", "Alasan lain diabaikan."));
    expect(batal).toMatchObject({
      status: "VOID",
      nomor: inv.nomor,
      void: { dasar: "PERSETUJUAN", alasan: "Salah termin, diganti invoice baru.", persetujuan: { status: "DISETUJUI" } },
    });
    await galat(await batalkan(batal, "OWNER"), 409, "INVOICE_TERKUNCI");
  });

  it("permintaan yang ditolak bisa diajukan ulang", async () => {
    const inv = await invoiceTerbit();
    const ajukan = await invoiceDari(await batalkan(inv, "MANAGER"));
    await putuskanPersetujuan(db, { id: id("OWNER"), peran: "OWNER" }, ajukan.void?.persetujuan?.id ?? "", { keputusan: "TOLAK", alasan: "Invoice masih benar." });
    const ulang = await invoiceDari(await batalkan(await detail(inv.id), "MANAGER"));
    expect(ulang.void?.persetujuan?.status).toBe("MENUNGGU");
    expect(ulang.void?.persetujuan?.id).not.toBe(ajukan.void?.persetujuan?.id);
  });

  it("Owner membatalkan langsung; invoice yang sudah ada pembayarannya tidak bisa di-void", async () => {
    const inv = await invoiceTerbit();
    const batal = await invoiceDari(await batalkan(inv, "OWNER"));
    expect(batal).toMatchObject({ status: "VOID", nomor: inv.nomor, void: { dasar: "OWNER", persetujuan: null } });

    const lunas = await invoiceTerbit();
    await sql`UPDATE invoice SET status = 'LUNAS' WHERE id = ${lunas.id}`.execute(dbMigrasi);
    expect(await galat(await batalkan(await detail(lunas.id), "OWNER"), 409, "INVOICE_TERKUNCI")).toContain("refund");
  });
});
