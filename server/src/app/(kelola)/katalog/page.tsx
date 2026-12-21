import { rekapMaster, type RekapMaster } from "@/modul/master/rekap";
import { RingkasanMaster, RincianVarian } from "./Rekap";
import { Kendali } from "./Kendali";
import { dataKendali } from "@/modul/master/kendali";
import { Alur } from "./Alur";
import { bacaAlur } from "@/modul/master/alur";
import { Gudang, Laba, Navigasi } from "./Operasi";
import { inventori, daftarSimulasi } from "@/modul/master/inventori";
import Image from "next/image";
import { galeri } from "@/app/layanan/galeri";
import { ambilDb } from "@/db/koneksi";
import { bolehKelolaKatalog } from "@/modul/master/katalog";
import { referensi, bahanAktif } from "@/modul/master/operasional";
import { Master } from "./Master";
import m from "./master.module.css";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { JalurProduk, RingkasanProduk, UsulanHarga } from "@/kontrak/master/kontrak";
import { LABEL_STATUS_PRODUK, teksEstimasi } from "@/modul/master/katalog";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { bacaPelaku, PESAN_PERLU_MASUK } from "../_umum/pelaku";
import {
  BELUM_DIATUR,
  LABEL_KEADAAN_HARGA,
  ringkasMoq,
  WARNA_KEADAAN_HARGA,
  WARNA_STATUS_PRODUK,
} from "./_data/label-katalog";
import { repositoriKatalog } from "./_data/repositori-katalog";
import gaya from "../_umum/layar.module.css";
import gayaKatalog from "./katalog.module.css";

export const metadata: Metadata = { title: "Katalog dan harga · Sistem DAD" };

type PropsHalaman = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
type Saringan = "semua" | JalurProduk;

const SARINGAN: readonly { kode: Saringan; label: string }[] = [
  { kode: "semua", label: "Semua" },
  { kode: "CETAK", label: "Printshop · Jalur Cetak" },
  { kode: "PROYEK", label: "Workshop · Jalur Proyek" },
];

const KOLOM: KolomTabel[] = ["Produk", "Satuan jual", "MOQ per varian", "Estimasi", "Harga", "Checklist", "Status"].map(
  (judul) => ({ kunci: judul, judul }),
);

function bacaSaringan(nilai: string | string[] | undefined): Saringan {
  return nilai === "CETAK" || nilai === "PROYEK" ? nilai : "semua";
}

function Belum({ teks }: { teks: string }): ReactNode {
  return teks === BELUM_DIATUR ? <span className={gayaKatalog.belum}>{teks}</span> : teks;
}

function UsulanMenunggu({ usulan, owner }: { usulan: UsulanHarga[]; owner: boolean }): ReactNode {
  if (usulan.length === 0) return null;
  return (
    <Kartu>
      <div className={gayaKatalog.kepalaKartu}>
        <h2 className={gayaKatalog.judulBagian}>Usulan harga menunggu Owner ({usulan.length})</h2>
      </div>
      <ul className={gaya.daftarBaris}>
        {usulan.map((u) => (
          <li key={u.id}>
            <Link href={`/katalog/${u.kodeProduk}#harga`} className={gaya.tautanNama}>
              {u.kodeProduk} · {u.id}
            </Link>
            <span className={gayaKatalog.baris2}>
              Diajukan {u.diajukan.oleh.nama} {waktuSingkat(u.diajukan.pada)} · berlaku mulai {u.berlakuMulai}
              {owner ? " · buka untuk memutuskan" : ""}
            </span>
          </li>
        ))}
      </ul>
    </Kartu>
  );
}

function TabelProduk({ baris, rekap }: { baris: RingkasanProduk[]; rekap: RekapMaster | null }): ReactNode {
  const detail = new Map(rekap?.produk.map((x) => [x.p.kode, <RincianVarian key={x.p.kode} item={x} />]));
  return (
    <Tabel
      keterangan="Produk katalog DAD"
      kolom={KOLOM}
      keadaan={baris.length === 0 ? "kosong" : "normal"}
      kosong={{
        judul: "Tidak ada produk di jalur ini",
        penjelasan: "Pilih saringan lain untuk melihat produk.",
      }}
    >
      {baris.map(({ produk: p, checklist, harga }) => (
        <tr key={p.kode}>
          <td>
            {galeri(p.kode) && (
              <Image
                className={m.thumb}
                unoptimized
                width={52}
                height={52}
                src={"/produk/" + p.kode + "-0.webp"}
                alt="Ilustrasi konsep"
              />
            )}
            <Link href={`/katalog/${p.kode}`} className={gaya.tautanNama}>
              {p.kode} · {p.nama}
            </Link>
            <span className={gayaKatalog.baris2}>{p.kategori}</span>
          </td>
          <td>
            <Belum teks={p.satuanJual ?? BELUM_DIATUR} />
          </td>
          <td className={gayaKatalog.tanpaPatah}>
            <Belum teks={ringkasMoq(p.varian)} />
          </td>
          <td className={gayaKatalog.tanpaPatah}>
            <Belum teks={teksEstimasi(p.estimasi)} />
          </td>
          <td>
            <ChipWarna warna={WARNA_KEADAAN_HARGA[harga]} label={LABEL_KEADAAN_HARGA[harga]} />
            {detail.get(p.kode)}
          </td>
          <td
            className={gayaKatalog.kemajuan}
            aria-label={`${String(checklist.terpenuhi)} dari ${String(checklist.total)} butir terpenuhi`}
          >
            {checklist.terpenuhi}/{checklist.total}
          </td>
          <td>
            <ChipWarna warna={WARNA_STATUS_PRODUK[p.status]} label={LABEL_STATUS_PRODUK[p.status]} />
          </td>
        </tr>
      ))}
    </Tabel>
  );
}

async function IsiKatalog({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelaku()]);
  if (pelaku === null) return <LayarGalat judul="Perlu masuk" penjelasan={PESAN_PERLU_MASUK} />;
  const saring = bacaSaringan(parameter.jalur);
  await connection();
  const hasil = await repositoriKatalog().daftar(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Katalog gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const { produk, usulanMenunggu } = hasil.data;
  const q = typeof parameter.q === "string" ? parameter.q.trim() : "";
  const baris = produk.filter(
    ({ produk: p }) =>
      (saring === "semua" || p.jalur === saring) &&
      [p.kode, p.nama, p.kategori, p.subkategori].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const refs =
    konfigurasiDariEnv().sumber === "api" && bolehKelolaKatalog(pelaku.peran) ? await referensi(ambilDb()) : null;
  const owner = pelaku.peran === "OWNER";
  const panel = parameter.panel;
  const akses = refs || (pelaku.peran === "ADMIN" && konfigurasiDariEnv().sumber === "api");
  if (refs && owner && panel === "kendali")
    return (
      <>
        <Navigasi aktif="kendali" owner />
        <Kendali data={await dataKendali(ambilDb())} />
      </>
    );
  if (refs && panel === "alur")
    return (
      <>
        <Navigasi aktif="alur" owner={owner} />
        <Alur data={await bacaAlur(ambilDb(), owner)} />
      </>
    );
  if (refs && panel === "inventori")
    return (
      <>
        <Navigasi aktif="inventori" owner={owner} />
        <Gudang data={await inventori(ambilDb())} owner={owner} />
      </>
    );
  if (refs && owner && panel === "laba")
    return (
      <>
        <Navigasi aktif="laba" owner />
        <Laba items={await daftarSimulasi(ambilDb())} />
      </>
    );
  if (akses && panel === "pdf")
    return (
      <>
        <Navigasi kelola={!!refs} aktif="pdf" owner={owner} />
        <section className={m.box}>
          <strong>Pilih produk untuk katalog PDF</strong>
          <div className={m.cards}>
            {produk.map(({ produk: p }) => (
              <Link key={p.kode} href={"/katalog/" + p.kode + "?panel=pdf"}>
                {galeri(p.kode) && (
                  <Image unoptimized width={60} height={60} alt="" src={"/produk/" + p.kode + "-0.webp"} />
                )}
                {p.kode} · {p.nama}
              </Link>
            ))}
          </div>
        </section>
      </>
    );
  const rekap = refs && owner ? await rekapMaster(ambilDb(), new Date()) : null;
  const aktif = produk.filter((r) => r.produk.status === "AKTIF").length;

  return (
    <>
      {akses && <Navigasi kelola={!!refs} aktif="produk" owner={owner} />}
      {refs && (
        <Master
          key={saring}
          jalur={saring}
          refData={refs}
          bahan={await bahanAktif(ambilDb())}
          satuan={(
            await ambilDb().selectFrom("satuan").select("kode").where("status", "=", "AKTIF").orderBy("kode").execute()
          ).map((s) => s.kode)}
          daftar={produk.map(({ produk: { kode, nama, kategori, subkategori, jalur } }) => ({
            kode,
            nama,
            kategori,
            subkategori,
            jalur,
            sumber: null,
          }))}
        />
      )}
      <p className={gaya.pesanInfo} role="note">
        {konfigurasiDariEnv().sumber === "contoh" ? "Data DEMO dari dokumen bisnis" : "Katalog dari server"}:{" "}
        {produk.length} produk, {aktif} aktif. Isian yang belum diberikan Owner tampil &ldquo;Belum diatur&rdquo;.
        Produk tanpa harga disetujui dijual lewat penawaran, tidak lewat kasir atau checkout.
      </p>
      {rekap && <RingkasanMaster data={rekap} />}
      <UsulanMenunggu usulan={usulanMenunggu} owner={pelaku.peran === "OWNER"} />
      <div className={gaya.bilahAlat}>
        <nav aria-label="Saring jalur produk">
          <ul className={gaya.saringan}>
            {SARINGAN.map((s) => (
              <li key={s.kode}>
                <Link
                  href={s.kode === "semua" ? "/katalog" : `/katalog?jalur=${s.kode}`}
                  scroll={false}
                  className={gaya.chipSaring}
                  aria-current={s.kode === saring ? "page" : undefined}
                >
                  {s.label}{" "}
                  <span className={gaya.jumlah}>
                    ({s.kode === "semua" ? produk.length : produk.filter((r) => r.produk.jalur === s.kode).length})
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form className={m.row} action="/katalog">
          <input type="hidden" name="jalur" value={saring} />
          <input name="q" defaultValue={q} aria-label="Cari produk" placeholder="Nama, kategori atau kode" />
          <button>Cari</button>
        </form>
      </div>
      <TabelProduk baris={baris} rekap={rekap} />
    </>
  );
}

/** Katalog dan harga (TASK-023): produk dua jalur, checklist aktivasi, dan usulan harga. */
export default function HalamanKatalog(props: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Katalog dan harga"
        keterangan="Produk Jalur Cetak dan Jalur Proyek, varian, MOQ, checklist aktivasi, dan harga yang disetujui Owner."
        aksi={
          <Link href="/katalog/satuan" className={gayaKatalog.tautanTombol}>
            Satuan resmi
          </Link>
        }
      />
      <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat katalog" />}>
        <JagaAkses kode="katalog">
          <IsiKatalog {...props} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
