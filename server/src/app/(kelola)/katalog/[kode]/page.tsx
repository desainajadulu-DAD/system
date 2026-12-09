import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { LembarSamping, TautanLembar } from "@/komponen/LembarSamping";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { ProdukKelola, VarianKelola } from "@/kontrak/master-produk/kontrak";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { punyaAkses } from "../../_umum/menu-peran";
import { bacaPelakuContoh, type Pelaku } from "../../_umum/peran-contoh";
import { checklistLengkap, PERAN_AJUKAN_HARGA, PERAN_KELOLA_PRODUK, PERAN_RIWAYAT_HARGA } from "../_data/aturan-produk";
import { produkMenurutKode } from "../_data/cari-produk";
import { teksHarga } from "../_data/format-harga";
import { LABEL_JALUR, LABEL_STATUS_PRODUK, WARNA_STATUS_PRODUK } from "../_data/label-produk";
import { AksiProduk } from "./AksiProduk";
import { ChecklistAktivasi } from "./ChecklistAktivasi";
import { FormHarga } from "./FormHarga";
import { FormVarian } from "./FormVarian";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";

type PropsHalaman = {
  params: Promise<{ kode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export function generateMetadata(): { title: string } {
  return { title: "Rincian produk · Sistem DAD" };
}

function kolomVarian(alurHarga: boolean): KolomTabel[] {
  const judul = ["Varian", "MOQ", "Kelipatan", "Harga berlaku", ...(alurHarga ? ["Usulan harga", "Aksi"] : [])];
  return judul.map((j) => ({ kunci: j, judul: j }));
}

function teksEstimasi(p: ProdukKelola): string {
  if (p.estimasi === null) return "Belum ditetapkan";
  const satuan = p.estimasi.satuan === "MINGGU" ? "minggu" : "hari kerja";
  return p.estimasi.min === p.estimasi.maks ? `${String(p.estimasi.min)} ${satuan}` : `${String(p.estimasi.min)}–${String(p.estimasi.maks)} ${satuan}`;
}

function SelUsulan({ v, satuan, pelaku }: { v: VarianKelola; satuan: string; pelaku: Pelaku }): ReactNode {
  if (v.hargaMenunggu === null) return <span className={gaya.samar}>Tidak ada</span>;
  const m = v.hargaMenunggu;
  // Admin hanya membuka permintaan yang ia ajukan sendiri (keputusan N16).
  const bolehBuka = punyaAkses(pelaku.peran, "persetujuan") && (pelaku.peran !== "ADMIN" || m.pemohon.id === pelaku.id);
  return (
    <div data-testid="usulan-harga">
      <Lencana warna="menunggu">Menunggu persetujuan Owner</Lencana>
      <div>{teksHarga(m.harga, satuan)}</div>
      <div className={gaya.keteranganBaris}>
        {bolehBuka ? (
          <Link href={`/persetujuan/${m.persetujuan.id}`} className={gaya.tautanNama}>
            {m.persetujuan.nomor}
          </Link>
        ) : (
          m.persetujuan.nomor
        )}{" "}
        · {m.pemohon.nama}, {waktuSingkat(m.diajukan)}
      </div>
    </div>
  );
}

function SelAksiVarian({ v, kelola, ajukan, href }: { v: VarianKelola; kelola: boolean; ajukan: boolean; href: string }): ReactNode {
  const labelHarga = kelola ? "Ubah harga" : "Usulkan harga";
  return (
    <div className={gaya.aksiBaris}>
      {kelola ? (
        <TautanLembar href={`${href}?varian=${v.id}`} className={gaya.chipSaring} aria-label={`Ubah varian ${v.nama}`}>
          Ubah varian
        </TautanLembar>
      ) : null}
      {ajukan && v.hargaMenunggu === null ? (
        <TautanLembar href={`${href}?harga=${v.id}`} className={gaya.chipSaring} aria-label={`${labelHarga} ${v.nama}`}>
          {labelHarga}
        </TautanLembar>
      ) : null}
    </div>
  );
}

function TabelVarian({ p, pelaku, href }: { p: ProdukKelola; pelaku: Pelaku; href: string }): ReactNode {
  const kelola = PERAN_KELOLA_PRODUK.has(pelaku.peran);
  const ajukan = PERAN_AJUKAN_HARGA.has(pelaku.peran) && p.status !== "NONAKTIF";
  // Peran di luar alur harga (Periklanan) hanya melihat harga yang berlaku, tanpa usulan (keputusan N34d).
  const alurHarga = PERAN_RIWAYAT_HARGA.has(pelaku.peran);
  return (
    <Tabel keterangan="Varian dan harga" kolom={kolomVarian(alurHarga)}>
      {p.varian.map((v) => (
        <tr key={v.id} data-testid={`varian-${v.id}`}>
          <td>
            <span className={gaya.judulBaris}>{v.nama}</span>
            {v.catatan !== null ? <div className={gaya.keteranganBaris}>{v.catatan}</div> : null}
          </td>
          <td className={gaya.jumlah}>{v.moq === null ? <span className={gaya.samar}>Belum ditetapkan</span> : `${String(v.moq)} ${p.satuanJual}`}</td>
          <td className={gaya.jumlah}>
            {v.kelipatan === null ? <span className={gaya.samar}>Bebas</span> : `${String(v.kelipatan)} ${p.satuanJual}`}
          </td>
          <td data-testid="harga-berlaku">{teksHarga(v.harga, p.satuanJual)}</td>
          {alurHarga ? (
            <>
              <td>
                <SelUsulan v={v} satuan={p.satuanJual} pelaku={pelaku} />
              </td>
              <td>
                <SelAksiVarian v={v} kelola={kelola} ajukan={ajukan} href={href} />
              </td>
            </>
          ) : null}
        </tr>
      ))}
    </Tabel>
  );
}

async function IsiDetail({ params, searchParams }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, parameter, pelaku] = await Promise.all([params, searchParams, bacaPelakuContoh()]);
  const hasil = await produkMenurutKode(pelaku, kode);
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Produk gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const p = hasil.data;
  const href = `/katalog/${p.kode}`;
  const kelola = PERAN_KELOLA_PRODUK.has(pelaku.peran);
  const lengkap = checklistLengkap(p.checklist);

  const idVarian = typeof parameter.varian === "string" ? parameter.varian : null;
  const varianDiubah = idVarian === null ? undefined : p.varian.find((v) => v.id === idVarian);
  const lembarVarian = kelola && (idVarian === "baru" || varianDiubah !== undefined);
  const idHarga = typeof parameter.harga === "string" ? parameter.harga : null;
  const varianHarga = idHarga === null ? undefined : p.varian.find((v) => v.id === idHarga);
  const lembarHarga =
    varianHarga !== undefined && PERAN_AJUKAN_HARGA.has(pelaku.peran) && p.status !== "NONAKTIF" && varianHarga.hargaMenunggu === null;

  return (
    <>
      <KepalaHalaman
        judul={`${p.kode} · ${p.nama}`}
        keterangan={`Jalur ${LABEL_JALUR[p.jalur]} · ${p.kategori}${p.subkategori === null ? "" : ` · ${p.subkategori}`}`}
        aksi={
          kelola ? (
            <Link href={`${href}/ubah`} className={gayaKelola.tautanAksi}>
              Ubah data produk
            </Link>
          ) : undefined
        }
      />
      {p.status === "AKTIF" && !lengkap ? (
        <p className={gaya.pesanInfo} role="status" data-testid="peringatan-checklist">
          Produk ini aktif tetapi checklist aktivasinya belum lengkap. Lengkapi butir yang belum terpenuhi di bawah.
        </p>
      ) : null}
      {p.status === "NONAKTIF" && p.alasanNonaktif !== null ? (
        <p className={gaya.pesanInfo} role="status">
          Nonaktif: {p.alasanNonaktif}
        </p>
      ) : null}

      <Kartu>
        <dl className={gaya.rincian}>
          <dt>Status</dt>
          <dd>
            <ChipWarna warna={WARNA_STATUS_PRODUK[p.status]} label={LABEL_STATUS_PRODUK[p.status]} />
          </dd>
          <dt>Satuan jual</dt>
          <dd>{p.satuanJual}</dd>
          <dt>Satuan produksi</dt>
          <dd>{p.satuanProduksi ?? "Belum ditetapkan"}</dd>
          <dt>Estimasi pengerjaan</dt>
          <dd>{teksEstimasi(p)}</dd>
          <dt>Boleh dijual di kasir</dt>
          <dd>{p.bolehKasir ? "Ya" : "Tidak"}</dd>
          <dt>Dipakai transaksi</dt>
          <dd>{p.dipakaiTransaksi ? "Ya, tidak bisa dihapus (MST-09)" : "Belum"}</dd>
        </dl>
      </Kartu>

      {kelola ? (
        <section className={gayaKelola.bagian} aria-labelledby="judul-status">
          <h2 id="judul-status" className={gayaKelola.judulBagian}>
            Status produk
          </h2>
          <AksiProduk key={`${p.status}-${String(lengkap)}`} produk={p} />
        </section>
      ) : null}

      <section className={gayaKelola.bagian} aria-labelledby="judul-varian">
        <div className={gaya.bilahAlat}>
          <h2 id="judul-varian" className={gayaKelola.judulBagian}>
            Varian dan harga
          </h2>
          <div className={gaya.aksiBaris}>
            {PERAN_RIWAYAT_HARGA.has(pelaku.peran) ? (
              <Link href={`${href}/riwayat-harga`} className={gaya.chipSaring}>
                Riwayat harga
              </Link>
            ) : null}
            {kelola ? (
              <TautanLembar href={`${href}?varian=baru`} className={gaya.chipSaring}>
                Tambah varian
              </TautanLembar>
            ) : null}
          </div>
        </div>
        {!kelola && PERAN_AJUKAN_HARGA.has(pelaku.peran) ? (
          <p className={gaya.samar}>Usulan harga Anda masuk antrean Persetujuan; harga lama tetap berlaku sampai Owner menyetujui.</p>
        ) : null}
        <TabelVarian p={p} pelaku={pelaku} href={href} />
      </section>

      <section className={gayaKelola.bagian} aria-labelledby="judul-checklist">
        <h2 id="judul-checklist" className={gayaKelola.judulBagian}>
          Checklist aktivasi
        </h2>
        <Kartu>
          <ChecklistAktivasi produkId={p.id} checklist={p.checklist} bolehMencentang={kelola} />
        </Kartu>
      </section>

      {lembarVarian ? (
        <LembarSamping
          key={`varian-${idVarian ?? ""}`}
          judul={varianDiubah === undefined ? "Tambah varian" : `Ubah varian ${varianDiubah.nama}`}
          hrefTutup={href}
        >
          <FormVarian produkId={p.id} satuan={p.satuanJual} varian={varianDiubah ?? null} hrefTutup={href} />
        </LembarSamping>
      ) : null}
      {lembarHarga ? (
        <LembarSamping key={`harga-${varianHarga.id}`} judul={`Harga ${varianHarga.nama}`} hrefTutup={href}>
          <FormHarga
            produkId={p.id}
            satuan={p.satuanJual}
            varian={varianHarga}
            langsungBerlaku={pelaku.peran === "OWNER"}
            hrefTutup={href}
          />
        </LembarSamping>
      ) : null}
    </>
  );
}

/**
 * Rincian satu produk (MST-02, MST-03, MST-05): data produk, varian dan harga, usulan harga yang menunggu, dan
 * checklist aktivasi. Lembar varian dan harga tersimpan di URL sehingga tombol kembali menutupnya.
 */
export default function HalamanDetailProduk(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <JagaAkses kode="katalog">
        <IsiDetail {...props} />
      </JagaAkses>
    </Suspense>
  );
}
