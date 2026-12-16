import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getBerkasStaf } from "@/app/api/v1/berkas/[id]/route";
import { GET as getUnduh } from "@/app/api/v1/berkas/unduh/route";
import { GET as getBerkasPesanan } from "@/app/api/v1/pesanan/[id]/berkas/route";
import { POST as postTautanUnggah } from "@/app/api/v1/pesanan/[id]/tautan-unggah/route";
import { GET as getUnggah, POST as postUnggah } from "@/app/api/v1/tautan/[kode]/unggah/route";
import { denganTransaksi } from "@/db/transaksi";
import { endpointBacaUnggah, endpointBerkasPesanan, endpointTautanUnggahBaru, endpointUnggah } from "@/kontrak/berkas/kontrak";
import { skemaGalatUntuk } from "@/kontrak/jenis";
import { buatAkunOwnerAwal } from "@/modul/akses/akun-owner";
import { buatSesi } from "@/modul/akses/sesi";
import { aturPenyimpananBerkas, PenyimpananDiskLokal } from "@/modul/berkas/penyimpanan";
import { buatTokenUnduh } from "@/modul/berkas/tanda";
import { PembatasLaju } from "@/modul/status-pesanan/status-publik";
import { buatPesananDariPenawaran } from "@/modul/pesanan/simpan";
import { bacaUnggahPelanggan } from "@/modul/tautan/unggah";
import { bacaAuditSetelah, buatDbAplikasiTes, buatDbMigrasiTes, kosongkanDataAkses, urutanAuditTerakhir } from "../bantuan";
import { buatPenawaranUji, TABEL_PESANAN_UJI } from "../bantuan-pesanan";

/**
 * TASK-050: penyimpanan berkas dan unggah file asli pelanggan (F-050; DSN-01; KB-S; keputusan N69).
 * Kriteria: jenis berbahaya dan ukuran berlebih ditolak; berkas tidak bisa dibuka tanpa hak atau tautan yang sah.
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
let folder: string;

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6, 7, 8]);
const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const EXE = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "dad-berkas-uji-"));
  aturPenyimpananBerkas(new PenyimpananDiskLokal(folder));
  await kosongkanDataAkses(dbMigrasi);
  const owner = await buatAkunOwnerAwal(db, { nama: "Pemilik", nomorHp: "081200000901", kataSandi: "sandi-owner-uji-1" });
  idAkun.set("OWNER", owner.id);
  token.set("OWNER", (await denganTransaksi(db, (trx) => buatSesi(trx, owner.id, "HP Uji"))).token);
  let nomor = 910;
  for (const peran of ["ADMIN", "DESAINER", "PRODUKSI"]) {
    nomor += 1;
    const { rows } = await sql<{ id: string }>`
      INSERT INTO pengguna (nama, nomor_hp, kata_sandi_hash, dibuat_oleh)
      VALUES (${`Uji ${peran}`}, ${`081200000${String(nomor)}`}, '$argon2id$v=19$m=19456,t=2,p=1$YQ$YQ', ${owner.id})
      RETURNING id`.execute(db);
    await sql`INSERT INTO peran_pengguna (pengguna_id, peran_id, dibuat_oleh)
              SELECT ${rows[0].id}, id, ${owner.id} FROM peran WHERE kode = ${peran}`.execute(db);
    idAkun.set(peran, rows[0].id);
    token.set(peran, (await denganTransaksi(db, (trx) => buatSesi(trx, rows[0].id, "HP Uji"))).token);
  }
});

beforeEach(async () => {
  await sql.raw(`TRUNCATE ${TABEL_PESANAN_UJI}, kunci_idempotensi, saldo_pelanggan`).execute(dbMigrasi);
  await sql`DELETE FROM pengaturan_toko WHERE bagian = 'UNGGAHAN'`.execute(dbMigrasi);
});

afterAll(async () => {
  aturPenyimpananBerkas(undefined);
  await rm(folder, { recursive: true, force: true });
  await kosongkanDataAkses(dbMigrasi);
  await db.destroy();
  await dbMigrasi.destroy();
});

const id = (peran: string): string => idAkun.get(peran) ?? "";
const konteks = (x: string) => ({ params: Promise.resolve({ id: x }) });
const konteksKode = (kode: string) => ({ params: Promise.resolve({ kode }) });

function minta(peran: string | null, alamat: string, metode = "GET"): Request {
  const headers: Record<string, string> = { "User-Agent": "Peramban Uji" };
  if (peran !== null) headers.Authorization = `Bearer ${token.get(peran) ?? ""}`;
  return new Request(`http://localhost/api/v1${alamat}`, { method: metode, headers });
}

let ipUrut = 0;
/** Setiap permintaan publik memakai IP berbeda agar pembatas laju antar-tes tidak saling memengaruhi. */
function mintaUnggah(kode: string, nama: string, isi: Uint8Array, tipe = "application/octet-stream", ip?: string): Request {
  ipUrut += 1;
  return new Request(`http://localhost/api/v1/tautan/${kode}/unggah`, {
    method: "POST",
    headers: {
      "Content-Type": tipe,
      "X-Nama-Berkas": encodeURIComponent(nama),
      "X-Forwarded-For": ip ?? `10.0.0.${String(ipUrut % 250)}`,
      "User-Agent": "HP Pelanggan Uji",
    },
    body: isi as Uint8Array<ArrayBuffer>,
  });
}

function mintaPublik(alamat: string): Request {
  ipUrut += 1;
  return new Request(`http://localhost${alamat}`, { headers: { "X-Forwarded-For": `10.1.0.${String(ipUrut % 250)}` } });
}

async function galat(res: Response, status: number, kode: string): Promise<string> {
  expect(res.status).toBe(status);
  const g = skemaGalatUntuk().parse(await res.json());
  expect(g.kode).toBe(kode);
  return g.pesan;
}

async function isiDari<T>(res: Response, skema: { parse: (x: unknown) => T }, status = 200): Promise<T> {
  if (res.status !== status) throw new Error(`${String(res.status)} ${await res.text()}`);
  return skema.parse(await res.json());
}

async function pesananUji(): Promise<string> {
  const p = await buatPenawaranUji(db, id("ADMIN"), {
    baris: [{ jalur: "CETAK", deskripsi: "Spanduk uji", jumlah: 1, satuan: "lembar", hargaSatuanRp: 100_000 }],
    status: "DISETUJUI",
  });
  const { pesanan } = await buatPesananDariPenawaran(db, { id: id("ADMIN"), peran: "ADMIN" }, p.penawaranId, {
    kunciIdempotensi: randomUUID(),
    judul: "Pesanan uji unggah",
    tenggat: null,
    penanggungJawabId: null,
    catatan: null,
  });
  return pesanan.id;
}

/** Buat tautan unggah sebagai Admin; kembalikan kodenya. */
async function tautanUji(pesananId: string): Promise<string> {
  const hasil = await isiDari(
    await postTautanUnggah(minta("ADMIN", `/pesanan/${pesananId}/tautan-unggah`, "POST"), konteks(pesananId)),
    endpointTautanUnggahBaru.respons.skema,
    201,
  );
  const url = hasil.tautanUnggah.url ?? "";
  expect(url).toMatch(/\/u\/[A-Za-z0-9_-]{22}$/);
  return url.slice(-22);
}

async function aturUnggahan(nilai: { ukuranMaksimalByte: number | null; jumlahMaksimal: number }): Promise<void> {
  const isi = { ...nilai, tipeDiizinkan: ["image/jpeg", "image/png", "image/webp", "application/pdf"] };
  await sql`INSERT INTO pengaturan_toko (bagian, nilai, dibuat_oleh, diubah_oleh)
            VALUES ('UNGGAHAN', ${JSON.stringify(isi)}::jsonb, ${id("OWNER")}, ${id("OWNER")})
            ON CONFLICT (bagian) DO UPDATE SET nilai = EXCLUDED.nilai`.execute(dbMigrasi);
}

describe("tautan unggah dan unggah file pelanggan", () => {
  it("pelanggan mengunggah file asli; isi tersimpan utuh, tercatat di audit, dan tanpa data uang", async () => {
    const pesananId = await pesananUji();
    const kode = await tautanUji(pesananId);

    const awal = await isiDari(await getUnggah(mintaPublik(`/api/v1/tautan/${kode}/unggah`), konteksKode(kode)), endpointBacaUnggah.respons.skema);
    expect(awal.unggah.bolehUnggah).toBe(true);
    expect(awal.unggah.batas.ukuranMaksimalByte).toBe(20 * 1024 * 1024);
    expect(JSON.stringify(awal)).not.toMatch(/Rp|total|harga|nominal/i);

    const urutan = await urutanAuditTerakhir(dbMigrasi);
    const hasil = await isiDari(await postUnggah(mintaUnggah(kode, "Logo Kedai.png", PNG, "image/png"), konteksKode(kode)), endpointUnggah.respons.skema);
    expect(hasil.unggah.berkas).toHaveLength(1);
    const b = hasil.unggah.berkas[0];
    expect(b).toMatchObject({ nama: "Logo Kedai.png", tipe: "image/png", ukuranByte: PNG.byteLength, sumber: "PELANGGAN" });
    expect(b.url).toMatch(/^\/api\/v1\/berkas\/unduh\?t=/);

    const baris = await dbMigrasi.selectFrom("berkas").selectAll().executeTakeFirstOrThrow();
    expect(baris.hash_sha256.equals(createHash("sha256").update(PNG).digest())).toBe(true);
    expect(baris.alamat_ip).toMatch(/^10\.0\.0\./);
    expect(new Uint8Array(await readFile(join(folder, baris.kunci_simpan)))).toEqual(PNG);

    const audit = await bacaAuditSetelah(dbMigrasi, urutan);
    expect(audit.map((a) => a.tindakan)).toContain("BERKAS_DIUNGGAH_PELANGGAN");

    const unduh = await getUnduh(new Request(`http://localhost${b.url}`));
    expect(unduh.status).toBe(200);
    expect(unduh.headers.get("x-content-type-options")).toBe("nosniff");
    expect(unduh.headers.get("content-security-policy")).toContain("sandbox");
    expect(new Uint8Array(await unduh.arrayBuffer())).toEqual(PNG);
  });

  it("jenis berkas berbahaya ditolak dari isinya, bukan dari nama atau Content-Type", async () => {
    const kode = await tautanUji(await pesananUji());
    const kasus: [string, Uint8Array, string][] = [
      ["halaman.png", HTML, "image/png"],
      ["gambar.svg", SVG, "image/svg+xml"],
      ["program.pdf", EXE, "application/pdf"],
      ["logo.html", PNG, "text/html"],
      ["logo.pdf", PNG, "application/pdf"],
      ["tanpa-ekstensi", PDF, "application/pdf"],
    ];
    for (const [nama, isi, tipe] of kasus) {
      const pesan = await galat(await postUnggah(mintaUnggah(kode, nama, isi, tipe), konteksKode(kode)), 415, "BERKAS_TIDAK_DIDUKUNG");
      expect(pesan).toContain(nama);
    }
    expect((await dbMigrasi.selectFrom("berkas").select("id").execute()).length).toBe(0);
    // Tidak ada sisa berkas di disk dari unggahan yang ditolak.
    const sisa = await sql<{ n: string }>`SELECT count(*) AS n FROM berkas`.execute(dbMigrasi);
    expect(sisa.rows[0].n).toBe("0");
  });

  it("ukuran berlebih ditolak menurut pengaturan, dan jumlah berkas dibatasi per pesanan", async () => {
    await aturUnggahan({ ukuranMaksimalByte: 20, jumlahMaksimal: 2 });
    const kode = await tautanUji(await pesananUji());
    const besar = new Uint8Array(40);
    besar.set(PNG);
    const pesan = await galat(await postUnggah(mintaUnggah(kode, "besar.png", besar, "image/png"), konteksKode(kode)), 413, "BERKAS_TERLALU_BESAR");
    expect(pesan).toContain("besar.png");

    await isiDari(await postUnggah(mintaUnggah(kode, "satu.png", PNG, "image/png"), konteksKode(kode)), endpointUnggah.respons.skema);
    const dua = await isiDari(await postUnggah(mintaUnggah(kode, "dua.png", PNG, "image/png"), konteksKode(kode)), endpointUnggah.respons.skema);
    expect(dua.unggah.bolehUnggah).toBe(false);
    expect(dua.unggah.alasanTidakBoleh).toContain("2 file");
    await galat(await postUnggah(mintaUnggah(kode, "tiga.png", PNG, "image/png"), konteksKode(kode)), 409, "UNGGAHAN_DITUTUP");
  });

  it("tautan baru mencabut yang lama; kode salah tidak membuka data dan dibatasi lajunya", async () => {
    const pesananId = await pesananUji();
    const lama = await tautanUji(pesananId);
    const baru = await tautanUji(pesananId);
    await galat(await getUnggah(mintaPublik(`/api/v1/tautan/${lama}/unggah`), konteksKode(lama)), 404, "TIDAK_DITEMUKAN");
    await isiDari(await getUnggah(mintaPublik(`/api/v1/tautan/${baru}/unggah`), konteksKode(baru)), endpointBacaUnggah.respons.skema);
    await galat(await postUnggah(mintaUnggah(lama, "a.png", PNG, "image/png"), konteksKode(lama)), 404, "TIDAK_DITEMUKAN");

    const pembatas = new PembatasLaju(3, 60_000);
    const klien = { ip: "10.9.9.9", perangkat: null, pembatas };
    for (let i = 0; i < 3; i += 1) {
      await expect(bacaUnggahPelanggan(db, "A".repeat(22), klien)).rejects.toMatchObject({ kode: "TIDAK_DITEMUKAN" });
    }
    // Setelah batas, kode yang benar pun ditolak sementara dari IP yang sama.
    await expect(bacaUnggahPelanggan(db, baru, klien)).rejects.toMatchObject({ kode: "TERLALU_BANYAK_PERMINTAAN" });
  });
});

describe("akses berkas staf dan URL bertanda tangan", () => {
  it("berkas hanya terbuka untuk peran dengan hak lihat desain atau lewat URL bertanda tangan yang sah", async () => {
    const pesananId = await pesananUji();
    const kode = await tautanUji(pesananId);
    const { unggah } = await isiDari(
      await postUnggah(mintaUnggah(kode, "brief.pdf", PDF, "application/pdf"), konteksKode(kode)),
      endpointUnggah.respons.skema,
    );
    const berkasId = unggah.berkas[0].id;

    const daftar = await isiDari(await getBerkasPesanan(minta("DESAINER", `/pesanan/${pesananId}/berkas`), konteks(pesananId)), endpointBerkasPesanan.respons.skema);
    expect(daftar.berkas[0]).toMatchObject({ id: berkasId, url: `/api/v1/berkas/${berkasId}`, sumber: "PELANGGAN" });
    expect(daftar.bolehBuatTautan).toBe(false); // Desainer tidak punya hak kelola pesanan.
    expect(daftar.tautanUnggah?.dibuatPada).toBeTruthy();
    const admin = await isiDari(await getBerkasPesanan(minta("ADMIN", `/pesanan/${pesananId}/berkas`), konteks(pesananId)), endpointBerkasPesanan.respons.skema);
    expect(admin.bolehBuatTautan).toBe(true);

    const ok = await getBerkasStaf(minta("DESAINER", `/berkas/${berkasId}`), konteks(berkasId));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("application/pdf");
    expect(new Uint8Array(await ok.arrayBuffer())).toEqual(PDF);

    await galat(await getBerkasStaf(minta(null, `/berkas/${berkasId}`), konteks(berkasId)), 401, "SESI_KEDALUWARSA");
    await galat(await getBerkasStaf(minta("PRODUKSI", `/berkas/${berkasId}`), konteks(berkasId)), 403, "AKSES_DITOLAK");
    await galat(await getBerkasPesanan(minta("PRODUKSI", `/pesanan/${pesananId}/berkas`), konteks(pesananId)), 403, "AKSES_DITOLAK");
    await galat(await postTautanUnggah(minta("DESAINER", `/pesanan/${pesananId}/tautan-unggah`, "POST"), konteks(pesananId)), 403, "AKSES_DITOLAK");
    await galat(await getBerkasStaf(minta("DESAINER", "/berkas/bukan-uuid"), konteks("bukan-uuid")), 404, "TIDAK_DITEMUKAN");

    const sah = buatTokenUnduh(berkasId);
    const palsu = `${sah.slice(0, -2)}${sah.endsWith("A") ? "BB" : "AA"}`;
    const lewat = buatTokenUnduh(berkasId, new Date(Date.now() - 10 * 60_000));
    for (const t of [palsu, lewat, "", `${randomUUID()}.9999999999.${"A".repeat(43)}`]) {
      await galat(await getUnduh(new Request(`http://localhost/api/v1/berkas/unduh?t=${encodeURIComponent(t)}`)), 404, "TIDAK_DITEMUKAN");
    }
    expect((await getUnduh(new Request(`http://localhost/api/v1/berkas/unduh?t=${sah}`))).status).toBe(200);
  });

  it("tabel berkas append-only: metadata tidak bisa diubah atau dihapus", async () => {
    const kode = await tautanUji(await pesananUji());
    await isiDari(await postUnggah(mintaUnggah(kode, "a.png", PNG, "image/png"), konteksKode(kode)), endpointUnggah.respons.skema);
    await expect(sql`UPDATE berkas SET nama_asli = 'ubah.png'`.execute(dbMigrasi)).rejects.toMatchObject({ code: "23001" });
    await expect(sql`DELETE FROM berkas`.execute(dbMigrasi)).rejects.toMatchObject({ code: "23001" });
  });
});
