"use client";

import { penawaran, tokoPublik, whatsapp } from "@/modul/toko/publik";
import { pilihanKeranjang, rangkaiPesan } from "@/modul/toko/etalase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { ProdukToko, ProfilToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { hitungKeranjang, PESAN_MASALAH, syaratCheckout, type BarisTerhitung } from "@/modul/toko/keranjang";
import { hapusBarisKeranjang, tambahKeKeranjang, ubahBarisKeranjang, useKeranjang } from "../_data/penyimpanan-lokal";
import { useLuring } from "../_komponen/Luring";
import { Ilustrasi, LencanaDemo } from "../_komponen/Umum";
import { Penghitung } from "../produk/[kode]/PemilihProduk";
import gaya from "../toko.module.css";

function TombolHapus({ baris }: { baris: BarisTerhitung }): ReactNode {
  const { tampilkan } = useSnackbar();
  const nama = baris.produk?.nama ?? baris.baris.kodeProduk;
  return (
    <TombolTeks
      onClick={() => {
        hapusBarisKeranjang(baris.baris.id);
        const sisa = {
          kodeProduk: baris.baris.kodeProduk,
          jumlah: baris.baris.jumlah,
          opsi: baris.baris.opsi,
          idVarian: baris.baris.idVarian,
          catatan: baris.baris.catatan,
        };
        tampilkan({
          pesan: `${nama} dihapus.`,
          labelAksi: "Batalkan",
          onAksi: () => {
            tambahKeKeranjang(sisa);
          },
        });
      }}
    >
      Hapus
    </TombolTeks>
  );
}

function BarisSiapBeli({ b }: { b: BarisTerhitung }): ReactNode {
  if (b.produk === null) return null;
  return (
    <li className={gaya.barisKeranjang}>
      <Ilustrasi produk={b.produk} />
      <div>
        <h3>
          <Link href={`/toko/produk/${encodeURIComponent(b.produk.kode)}`}>{b.produk.nama}</Link>{" "}
          {b.produk.demo ? <LencanaDemo /> : null}
        </h3>
        {b.labelOpsi.length > 0 ? (
          <p className={gaya.opsiKecil}>{b.labelOpsi.map((o) => `${o.nama}: ${o.pilihan}`).join(" · ")}</p>
        ) : null}
        {b.masalah.map((m) => (
          <p key={m} className={gaya.pesanGalat} role="alert">
            {PESAN_MASALAH[m]}
          </p>
        ))}
        <strong className={gaya.harga}>{b.subtotalRp === null ? "—" : teksRupiah(b.subtotalRp)}</strong>
        <div className={gaya.aksiBaris}>
          <Penghitung
            nilai={b.baris.jumlah}
            label={`Jumlah ${b.produk.nama}`}
            onUbah={(n) => {
              ubahBarisKeranjang(b.baris.id, { jumlah: n });
            }}
          />
          <TombolHapus baris={b} />
        </div>
      </div>
    </li>
  );
}

function BarisPenawaran({ b }: { b: BarisTerhitung }): ReactNode {
  const nama = b.produk?.nama ?? b.baris.kodeProduk;
  const pilihan = pilihanKeranjang(b);
  return (
    <li className={gaya.barisKeranjang}>
      {b.produk !== null ? <Ilustrasi produk={b.produk} /> : <span />}
      <div>
        <h3>
          {nama} {b.produk?.demo === true ? <LencanaDemo /> : null}
        </h3>
        <p className={gaya.opsiKecil}>
          {b.produk === null ? "Produk sudah tidak tersedia." : "Harga ditetapkan lewat penawaran."}
        </p>
        {tokoPublik && b.produk && (
          <>
            {pilihan.rincian && <p>{pilihan.rincian}</p>}
            {pilihan.masalah ? (
              <p className={gaya.pesanGalat} role="alert">
                {pilihan.masalah} <Link href={"/toko/produk/" + encodeURIComponent(b.produk.kode)}>Lihat produk</Link>
              </p>
            ) : (
              pilihan.total !== null && <p>Estimasi {teksRupiah(pilihan.total)}</p>
            )}
          </>
        )}
        {tokoPublik && b.produk && (
          <Penghitung
            nilai={b.baris.jumlah}
            label={"Jumlah " + nama}
            onUbah={(jumlah) => {
              ubahBarisKeranjang(b.baris.id, { jumlah });
            }}
          />
        )}
        <div className={gaya.aksiBaris}>
          {b.produk !== null && (!tokoPublik || !pilihan.masalah) ? (
            <Link
              href={
                tokoPublik ? whatsapp(rangkaiPesan(b.produk, b.baris.jumlah, pilihan.rincian, "")) : penawaran(b.produk)
              }
              className={gaya.chip}
            >
              Minta Penawaran
            </Link>
          ) : null}
          <TombolHapus baris={b} />
        </div>
      </div>
    </li>
  );
}

/** Isi keranjang (TASK-130): siap beli dan permintaan penawaran dipisah jelas. */
export function IsiKeranjang({ katalog, profil }: { katalog: ProdukToko[]; profil: ProfilToko }): ReactNode {
  const router = useRouter();
  const luring = useLuring();
  const { baris, siap } = useKeranjang();
  if (!siap) return <KerangkaMemuat baris={3} label="Memuat keranjang" />;
  if (baris.length === 0) {
    return (
      <LayarKosong
        judul="Keranjang masih kosong"
        penjelasan="Pilih produk siap beli atau simpan layanan custom untuk diminta penawarannya."
        ikon="keranjang"
        aksi={
          <Link href="/toko/katalog" className={gaya.tautanUtama}>
            Lihat katalog
          </Link>
        }
      />
    );
  }
  const r = hitungKeranjang(baris, katalog);
  const alasan = syaratCheckout(profil, r);
  const masalah = luring
    ? "Sambungkan internet untuk membuka WhatsApp."
    : r.hilang.length ||
        r.penawaran.some((b) => pilihanKeranjang(b).masalah) ||
        r.siapBeli.some((b) => b.masalah.length)
      ? "Periksa pilihan atau hapus produk yang tidak tersedia."
      : null;
  const daftar = [...r.siapBeli, ...r.penawaran]
    .map((b) =>
      [String(b.baris.jumlah) + " × " + (b.produk?.nama ?? ""), pilihanKeranjang(b).rincian]
        .filter(Boolean)
        .join(" · "),
    )
    .join("\n");
  const bisaLanjut = alasan.length === 0 && !luring;
  return (
    <div className={gaya.tataCheckout}>
      <div>
        {r.siapBeli.length > 0 ? (
          <section className={gaya.kotak} aria-labelledby="judul-siap-beli">
            <h2 id="judul-siap-beli">Siap dibeli ({r.siapBeli.length})</h2>
            <ul className={gaya.daftarKeranjang}>
              {r.siapBeli.map((b) => (
                <BarisSiapBeli key={b.baris.id} b={b} />
              ))}
            </ul>
          </section>
        ) : null}
        {r.penawaran.length + r.hilang.length > 0 ? (
          <section className={gaya.kotak} aria-labelledby="judul-penawaran">
            <h2 id="judul-penawaran">Perlu penawaran ({r.penawaran.length + r.hilang.length})</h2>
            <p className={gaya.keterangan}>
              {tokoPublik
                ? "Harga item ini akan dikonfirmasi oleh tim DAD."
                : "Item ini tidak ikut checkout. Kirim permintaan penawaran untuk masing-masing."}
            </p>
            <ul className={gaya.daftarKeranjang}>
              {[...r.penawaran, ...r.hilang].map((b) => (
                <BarisPenawaran key={b.baris.id} b={b} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <aside className={gaya.kotak} aria-labelledby="judul-ringkasan">
        <h2 id="judul-ringkasan">Ringkasan</h2>
        {tokoPublik ? (
          <dl className={gaya.ringkasan} aria-live="polite">
            {r.siapBeli.length > 0 && (
              <div className={gaya.total}>
                <dt>Estimasi siap beli</dt>
                <dd>{r.siapBeli.some((b) => b.masalah.length) ? "Periksa pilihan" : teksRupiah(r.subtotalRp)}</dd>
              </div>
            )}
            {r.penawaran.length > 0 && (
              <div>
                <dt>{r.penawaran.length} produk custom</dt>
                <dd>Menunggu penawaran</dd>
              </div>
            )}
          </dl>
        ) : (
          <dl className={gaya.ringkasan}>
            <div>
              <dt>Subtotal siap beli</dt>
              <dd>{teksRupiah(r.subtotalRp)}</dd>
            </div>
            <div className={gaya.total}>
              <dt>Perkiraan total</dt>
              <dd>{teksRupiah(r.subtotalRp)}</dd>
            </div>
          </dl>
        )}
        {tokoPublik ? (
          <>
            <p className={gaya.keterangan}>
              Harga akhir dan ongkir dikonfirmasi melalui WhatsApp. Pesanan belum dibuat.
            </p>
            {masalah ? (
              <p role="status">{masalah}</p>
            ) : (
              <a className={gaya.tautanUtama} href={whatsapp("mohon konfirmasi harga dan ketersediaan:\n" + daftar)}>
                Lanjut via WhatsApp
              </a>
            )}
          </>
        ) : (
          <>
            <p className={gaya.keterangan}>Total akhir dihitung ulang sistem saat checkout.</p>
            {alasan.length > 0 ? (
              <div className={gaya.peringatan} role="status">
                <span aria-hidden="true">!</span>
                <ul>
                  {alasan.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <TombolUtama
              nonaktif={!bisaLanjut}
              alasanNonaktif={luring ? "Sambungkan internet untuk checkout." : alasan[0]}
              onClick={() => {
                router.push("/toko/checkout");
              }}
            >
              Lanjut ke checkout
            </TombolUtama>
          </>
        )}
      </aside>
    </div>
  );
}
