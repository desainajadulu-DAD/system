import { hargaSegmen, saldoBahan } from "@/modul/master/inventori";
import { AlatProduk } from "../AlatProduk";
import { ambilDb } from "@/db/koneksi";
import { biayaProduk } from "@/modul/master/operasional";
import { bacaProdukToko } from "@/modul/toko/layanan-pengaturan-toko";
import { tampilUntukPelanggan } from "@/modul/toko/katalog-publik";
import { konfigurasiDariEnv as konfigurasiMaster } from "@/contoh/penyedia";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import {
  BUTIR_KONFIRMASI,
  type ButirKonfirmasi,
  type DetailProduk,
  type UsulanHarga,
  type Varian,
} from "@/kontrak/master/kontrak";
import {
  bolehKelolaKatalog,
  keteranganUsulan,
  LABEL_STATUS_PRODUK,
  statusTujuan,
  teksEstimasi,
} from "@/modul/master/katalog";
import { WAKTU_DATA_AWAL } from "@/modul/master/data-awal";
import { tanggalWib } from "@/umum/waktu";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { bacaPelaku, PESAN_PERLU_MASUK } from "../../_umum/pelaku";
import type { Pelaku } from "../../_umum/peran-contoh";
import {
  BELUM_DIATUR,
  LABEL_STATUS_USULAN,
  teksAtauBelum,
  teksRentang,
  WARNA_STATUS_PRODUK,
  WARNA_STATUS_USULAN,
} from "../_data/label-katalog";
import { repositoriKatalog } from "../_data/repositori-katalog";
import { AksiChecklist } from "./AksiChecklist";
import { FormHarga } from "./FormHarga";
import { FormStatus } from "./FormStatus";
import { KeputusanHarga } from "./KeputusanHarga";
import gaya from "../../_umum/layar.module.css";
import gayaKatalog from "../katalog.module.css";

type PropsHalaman = { params: Promise<{ kode: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Produk katalog · Sistem DAD" };
}

const KOLOM_VARIAN: KolomTabel[] = ["Varian", "Spesifikasi", "MOQ", "Kelipatan", "Status"].map((judul) => ({
  kunci: judul,
  judul,
}));
const KOLOM_HARGA: KolomTabel[] = ["Varian", "Jumlah", "Harga per satuan"].map((judul) => ({ kunci: judul, judul }));

function Nilai({ teks }: { teks: string }): ReactNode {
  return teks === BELUM_DIATUR ? <span className={gayaKatalog.belum}>{teks}</span> : teks;
}

function adalahKonfirmasi(butir: string): butir is ButirKonfirmasi {
  return (BUTIR_KONFIRMASI as readonly string[]).includes(butir);
}

function TabelTingkat({ usulan, varian }: { usulan: UsulanHarga; varian: readonly Varian[] }): ReactNode {
  const nama = new Map(varian.map((v) => [v.id, v.nama]));
  return (
    <Tabel keterangan={`Rentang harga ${usulan.id}`} kolom={KOLOM_HARGA}>
      {usulan.tingkat.map((t) => (
        <tr key={`${t.idVarian}-${String(t.jumlahMin)}`}>
          <td>{nama.get(t.idVarian) ?? t.idVarian}</td>
          <td className={gayaKatalog.tanpaPatah}>{teksRentang(t.jumlahMin, t.jumlahMaks)}</td>
          <td className={`${gaya.jumlah} ${gayaKatalog.tanpaPatah}`}>{teksRupiah(t.hargaRp)}</td>
        </tr>
      ))}
    </Tabel>
  );
}

function BagianHarga({ d, pelaku, hariIni }: { d: DetailProduk; pelaku: Pelaku; hariIni: string }): ReactNode {
  const { produk: p } = d;
  const menunggu = d.riwayatHarga.some((u) => u.status === "MENUNGGU_PERSETUJUAN");
  const varianAktif = p.varian.filter((v) => v.aktif).map((v) => ({ id: v.id, nama: v.nama, moq: v.moq }));
  return (
    <Kartu>
      <div className={gayaKatalog.kepalaKartu}>
        <h2 className={gayaKatalog.judulBagian} id="harga">
          Harga
        </h2>
        {d.hargaBerlaku === null ? (
          <ChipWarna warna="draf" label="Harga lewat penawaran" />
        ) : (
          <ChipWarna warna="selesai" label={`Berlaku sejak ${d.hargaBerlaku.berlakuMulai}`} />
        )}
      </div>
      {d.hargaBerlaku === null ? (
        <p className={gaya.samar} data-testid="harga-kosong">
          Belum ada harga yang disetujui Owner. Produk ini dijual lewat penawaran dan tidak muncul di kasir atau
          checkout.
        </p>
      ) : (
        <TabelTingkat usulan={d.hargaBerlaku} varian={p.varian} />
      )}
      {bolehKelolaKatalog(pelaku.peran) ? (
        menunggu ? (
          <p className={gaya.samar}>
            Masih ada usulan yang menunggu keputusan Owner. Usulan baru bisa dikirim setelah diputuskan.
          </p>
        ) : varianAktif.length === 0 ? (
          <p className={gaya.samar}>Aktifkan minimal satu varian sebelum mengisi harga.</p>
        ) : (
          <FormHarga kode={p.kode} varian={varianAktif} hariIni={hariIni} owner={pelaku.peran === "OWNER"} />
        )
      ) : null}
      <h3 className={`${gayaKatalog.judulBagian} ${gayaKatalog.jarakAtas}`}>Riwayat harga</h3>
      {d.riwayatHarga.length === 0 ? (
        <p className={gaya.samar}>Belum ada usulan harga.</p>
      ) : (
        <ul className={gayaKatalog.daftarUsulan} aria-label="Riwayat harga">
          {d.riwayatHarga.map((u) => (
            <li key={u.id} className={gayaKatalog.kotakUsulan}>
              <div className={gayaKatalog.kepalaKartu}>
                <span className={gaya.judulBaris}>{u.id}</span>
                <ChipWarna warna={WARNA_STATUS_USULAN[u.status]} label={LABEL_STATUS_USULAN[u.status]} />
                {u.status === "DISETUJUI" ? (
                  <span className={gaya.samar}>{keteranganUsulan(u, d.riwayatHarga, hariIni)}</span>
                ) : null}
              </div>
              <dl className={gaya.rincian}>
                <dt>Berlaku mulai</dt>
                <dd>{u.berlakuMulai}</dd>
                <dt>Diajukan</dt>
                <dd>
                  {u.diajukan.oleh.nama}, {waktuSingkat(u.diajukan.pada)}
                </dd>
                <dt>Alasan</dt>
                <dd>{u.alasan}</dd>
                {u.keputusan !== null ? (
                  <>
                    <dt>Diputuskan</dt>
                    <dd>
                      {u.keputusan.oleh.nama}, {waktuSingkat(u.keputusan.pada)}
                    </dd>
                    {u.keputusan.catatan !== null ? (
                      <>
                        <dt>Catatan keputusan</dt>
                        <dd>{u.keputusan.catatan}</dd>
                      </>
                    ) : null}
                  </>
                ) : null}
              </dl>
              <TabelTingkat usulan={u} varian={p.varian} />
              {u.status === "MENUNGGU_PERSETUJUAN" && pelaku.peran === "OWNER" ? (
                u.diajukan.oleh.id === pelaku.id ? (
                  <p className={gaya.samar}>Anda mengajukan usulan ini, jadi tidak bisa memutuskannya sendiri.</p>
                ) : (
                  <KeputusanHarga id={u.id} />
                )
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Kartu>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, pelaku] = await Promise.all([params, bacaPelaku()]);
  if (pelaku === null) return <LayarGalat judul="Perlu masuk" penjelasan={PESAN_PERLU_MASUK} />;
  await connection();
  const hasil = await repositoriKatalog().detail(pelaku, decodeURIComponent(kode));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Produk gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const d = hasil.data;
  const p = d.produk;
  const hariIni = tanggalWib(new Date());
  const owner = pelaku.peran === "OWNER";
  const bolehUbah = bolehKelolaKatalog(pelaku.peran) && (p.status !== "AKTIF" || owner);
  const kelola = bolehKelolaKatalog(pelaku.peran) && konfigurasiMaster().sumber === "api";
  const bagikan = kelola || (pelaku.peran === "ADMIN" && konfigurasiMaster().sumber === "api");
  const dataToko = bagikan ? (await bacaProdukToko(ambilDb(), new Date(), p.kode))[0] : undefined;
  const toko = dataToko && (kelola || tampilUntukPelanggan(dataToko)) ? dataToko : undefined;
  const biaya = kelola && owner ? await biayaProduk(ambilDb(), p.kode) : null;
  const terpenuhi = d.checklist.filter((b) => b.terpenuhi).length;

  return (
    <>
      <KepalaHalaman
        judul={`${p.kode} · ${p.nama}`}
        keterangan={`${p.jalur === "CETAK" ? "Jalur Cetak" : "Jalur Proyek"} · ${p.kategori} · ${p.diubahPada === WAKTU_DATA_AWAL ? "data awal dari dokumen bisnis, belum pernah diubah" : `diubah ${waktuSingkat(p.diubahPada)}`}`}
        aksi={
          bolehUbah ? (
            <Link href={`/katalog/${p.kode}/ubah`} className={gayaKatalog.tautanTombol}>
              Ubah data produk
            </Link>
          ) : null
        }
      />
      {bagikan && (
        <AlatProduk
          kelola={kelola}
          key={p.kode}
          p={p}
          biaya={biaya}
          bahan={biaya ? await saldoBahan(ambilDb()) : []}
          khusus={await hargaSegmen(ambilDb(), p.kode)}
          harga={d.hargaBerlaku?.tingkat ?? []}
          deskripsi={toko?.deskripsi ?? ""}
          foto={toko?.foto.map(({ url }) => url) ?? []}
          publik={!!toko && tampilUntukPelanggan(toko)}
        />
      )}
      <div className={gayaKatalog.tataDetail}>
        <div className={gayaKatalog.tumpuk}>
          <Kartu>
            <div className={gayaKatalog.kepalaKartu}>
              <h2 className={gayaKatalog.judulBagian}>Data produk</h2>
              <ChipWarna warna={WARNA_STATUS_PRODUK[p.status]} label={LABEL_STATUS_PRODUK[p.status]} />
            </div>
            <dl className={gaya.rincian}>
              <dt>Kategori</dt>
              <dd>{p.kategori}</dd>
              <dt>Subkategori</dt>
              <dd>
                <Nilai teks={teksAtauBelum(p.subkategori)} />
              </dd>
              <dt>Satuan jual</dt>
              <dd>
                <Nilai teks={teksAtauBelum(p.satuanJual)} />
              </dd>
              <dt>Satuan produksi</dt>
              <dd>
                <Nilai teks={teksAtauBelum(p.satuanProduksi)} />
              </dd>
              <dt>Satuan pembelian bahan</dt>
              <dd>
                <Nilai teks={teksAtauBelum(p.satuanPembelian)} />
              </dd>
              <dt>Estimasi pengerjaan</dt>
              <dd>
                <Nilai teks={teksEstimasi(p.estimasi)} />
              </dd>
              <dt>Boleh dijual di kasir</dt>
              <dd>{p.bolehKasir ? "Ya, bila aktif dan berharga" : "Tidak"}</dd>
              <dt>Wajib catatan di kasir</dt>
              <dd>{p.wajibCatatanKasir ? "Ya, catatan diisi sebelum dibayar" : "Tidak"}</dd>
              <dt>Perlu dikerjakan dari kasir</dt>
              <dd>{p.perluDikerjakanKasir ? "Ya, masuk antrean dengan nomor ambil" : "Tidak"}</dd>
            </dl>
            {p.catatanSumber !== null ? (
              <p className={gaya.samar} data-testid="catatan-sumber">
                Catatan dari dokumen bisnis: {p.catatanSumber}
              </p>
            ) : null}
          </Kartu>
          <Kartu>
            <h2 className={gayaKatalog.judulBagian}>Varian</h2>
            <Tabel keterangan="Varian produk" kolom={KOLOM_VARIAN}>
              {p.varian.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className={gaya.judulBaris}>{v.nama}</span>
                    <span className={gayaKatalog.baris2}>{v.id}</span>
                  </td>
                  <td>
                    <Nilai teks={teksAtauBelum(v.spesifikasi)} />
                  </td>
                  <td className={gaya.jumlah}>
                    <Nilai
                      teks={
                        v.moq === null ? BELUM_DIATUR : `${v.moq.toLocaleString("id-ID")} ${p.satuanJual ?? ""}`.trim()
                      }
                    />
                  </td>
                  <td className={gaya.jumlah}>
                    <Nilai teks={teksAtauBelum(v.kelipatan === null ? null : v.kelipatan.toLocaleString("id-ID"))} />
                  </td>
                  <td>
                    {v.aktif ? (
                      <ChipWarna warna="selesai" label="Aktif" />
                    ) : (
                      <ChipWarna warna="draf" label="Nonaktif" />
                    )}
                  </td>
                </tr>
              ))}
            </Tabel>
          </Kartu>
          <BagianHarga d={d} pelaku={pelaku} hariIni={hariIni} />
        </div>
        <div className={gayaKatalog.tumpuk}>
          <Kartu>
            <div className={gayaKatalog.kepalaKartu}>
              <h2 className={gayaKatalog.judulBagian}>Checklist aktivasi</h2>
              <span className={gayaKatalog.kemajuan} data-testid="kemajuan-checklist">
                {terpenuhi}/{d.checklist.length}
              </span>
            </div>
            <ul className={gayaKatalog.checklist} aria-label="Checklist aktivasi">
              {d.checklist.map((b) => (
                <li key={b.butir} className={gayaKatalog.butir}>
                  <span
                    className={gayaKatalog.tandaButir}
                    data-terpenuhi={b.terpenuhi ? "ya" : "tidak"}
                    aria-hidden="true"
                  >
                    {b.terpenuhi ? "✓" : ""}
                  </span>
                  <span>
                    <span className={gaya.judulBaris}>{b.label}</span>
                    <span className={gayaKatalog.baris2}>
                      {b.terpenuhi ? "Terpenuhi" : "Belum terpenuhi"} · {b.keterangan}
                    </span>
                    {owner && adalahKonfirmasi(b.butir) ? (
                      <AksiChecklist kode={p.kode} butir={b.butir} label={b.label} terpenuhi={b.terpenuhi} />
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </Kartu>
          <Kartu>
            <h2 className={gayaKatalog.judulBagian}>Status produk</h2>
            {owner ? (
              <FormStatus
                kode={p.kode}
                tujuan={statusTujuan(p.status).map((s) => ({
                  status: s,
                  label: LABEL_STATUS_PRODUK[s],
                }))}
                butirKurang={d.checklist.length - terpenuhi}
              />
            ) : (
              <p className={gaya.samar}>Status dan aktivasi produk diubah Owner setelah checklist lengkap.</p>
            )}
          </Kartu>
        </div>
      </div>
    </>
  );
}

/** Detail produk katalog (TASK-023): data, varian, checklist aktivasi, status, dan harga. */
export default function HalamanProduk(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat produk" />}>
      <JagaAkses kode="katalog">
        <IsiDetail {...props} />
      </JagaAkses>
    </Suspense>
  );
}
