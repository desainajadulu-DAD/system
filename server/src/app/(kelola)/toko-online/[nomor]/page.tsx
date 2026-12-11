import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, ChipWarna, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { PembayaranOnline, PesananStaf } from "@/kontrak/toko-staf/kontrak";
import { bolehUnggahBukti, LABEL_ALASAN_DITOLAK, LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { LABEL_HASIL_VERIFIKASI, PERAN_VERIFIKASI } from "@/modul/toko/staf";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../../_umum/menu-peran";
import { bacaPelakuContoh, type Pelaku } from "../../_umum/peran-contoh";
import {
  LABEL_STATUS_PEMBAYARAN_ONLINE,
  LABEL_SUMBER,
  WARNA_STATUS_BAYAR,
  WARNA_STATUS_PEMBAYARAN_ONLINE,
} from "../_data/label-toko-online";
import { repositoriTokoOnline } from "../_data/repositori-toko-online";
import { BagianKasus } from "./BagianKasus";
import { FormBuktiWhatsapp } from "./FormBuktiWhatsapp";
import { FormCatatan } from "./FormCatatan";
import { FormVerifikasi } from "./FormVerifikasi";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

type PropsHalaman = { params: Promise<{ nomor: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Pesanan online · Sistem DAD" };
}

/** Alasan pelaku tidak bisa memverifikasi pembayaran ini; `null` bila boleh. */
function alasanTidakBisaVerifikasi(pelaku: Pelaku, p: PembayaranOnline): string | null {
  if (!PERAN_VERIFIKASI.includes(pelaku.peran)) return "Verifikasi pembayaran dilakukan Manager atau Owner.";
  if (p.dicatatOleh?.id === pelaku.id) return "Anda mencatat pembayaran ini, jadi verifikasi harus oleh orang lain.";
  return null;
}

function KartuPembayaran({ s, p, pelaku }: { s: PesananStaf; p: PembayaranOnline; pelaku: Pelaku }): ReactNode {
  const alasan = alasanTidakBisaVerifikasi(pelaku, p);
  const { tagihan } = s.pesanan;
  const diminta = tagihan.terverifikasiRp === 0 ? tagihan.nominalDimintaRp : tagihan.sisaRp;
  return (
    <Kartu className={gayaToko.kartuPembayaran}>
      <div className={gayaToko.kepalaKartu}>
        <span className={gaya.judulBaris}>{p.id}</span>
        <ChipWarna warna={WARNA_STATUS_PEMBAYARAN_ONLINE[p.status]} label={LABEL_STATUS_PEMBAYARAN_ONLINE[p.status]} />
        {p.perluPemeriksaan ? <Lencana>Perlu pemeriksaan</Lencana> : null}
      </div>
      <dl className={gaya.rincian}>
        <dt>Metode</dt>
        <dd>{p.metode === "TRANSFER" ? "Transfer bank" : "QRIS"}</dd>
        <dt>Klaim pelanggan</dt>
        <dd>
          {teksRupiah(p.nominalDiklaimRp)} · dibayar {waktuSingkat(p.waktuBayarDiklaim)}
          <span className={gayaToko.baris2}>Hanya petunjuk dari pelanggan, bukan bukti dana masuk.</span>
        </dd>
        <dt>Nama pengirim</dt>
        <dd>{p.namaPengirim ?? <span className={gaya.samar}>Tidak diisi</span>}</dd>
        <dt>Bukti</dt>
        <dd>
          {p.idBerkas}
          <span className={gayaToko.baris2}>Pratinjau berkas tersedia setelah penyimpanan berkas aktif (TASK-050).</span>
        </dd>
        <dt>Diunggah</dt>
        <dd>
          {waktuSingkat(p.diunggahPada)}
          {p.saluran === "WHATSAPP" ? " · dikirim lewat WhatsApp" : ""}
          {p.dicatatOleh !== null ? ` · dicatat ${p.dicatatOleh.nama} (${LABEL_PERAN[p.dicatatOleh.peran]})` : " · diunggah pelanggan"}
        </dd>
      </dl>
      {p.riwayatVerifikasi.length > 0 ? (
        <ol className={gaya.daftarBaris} aria-label={`Riwayat verifikasi ${p.id}`}>
          {p.riwayatVerifikasi.map((v) => (
            <li key={v.pada}>
              <span className={gaya.judulBaris}>
                {LABEL_HASIL_VERIFIKASI[v.hasil]}
                {v.nominalMasukRp !== null ? ` · dana masuk ${teksRupiah(v.nominalMasukRp)}` : ""}
              </span>
              <span className={gaya.keteranganBaris}>
                {v.oleh.nama} · {waktuSingkat(v.pada)}
                {v.referensi !== null ? ` · ${v.referensi}` : ""}
                {v.catatan !== null ? ` · ${v.catatan}` : ""}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {p.status === "MENUNGGU_VERIFIKASI" ? (
        alasan === null ? (
          <FormVerifikasi
            nomor={s.pesanan.nomor}
            idPembayaran={p.id}
            tagihanRp={diminta}
            klaimRp={p.nominalDiklaimRp}
            metode={p.metode}
          />
        ) : (
          <p className={gaya.samar} data-testid="alasan-tidak-bisa-verifikasi">
            {alasan}
          </p>
        )
      ) : null}
    </Kartu>
  );
}

async function IsiDetail({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ nomor: mentah }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const nomor = decodeURIComponent(mentah);
  const hasil = await repositoriTokoOnline().detail(pelaku, nomor);
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Pesanan online gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const s = hasil.data;
  const p = s.pesanan;
  const sb = p.pembayaran.statusBayar;

  return (
    <>
      <KepalaHalaman
        judul={p.nomor}
        keterangan={`${LABEL_SUMBER[s.sumber]} · dibuat ${waktuSingkat(p.dibuatPada)}${p.demo ? " · DEMO" : ""}`}
        aksi={
          <Link href={`/toko-online/${encodeURIComponent(p.nomor)}/nota`} className={gayaToko.tautanTombol}>
            Nota
          </Link>
        }
      />
      <div className={gayaToko.tataDetail}>
        <div>
          <Kartu>
            <dl className={gaya.rincian}>
              <dt>Status pesanan</dt>
              <dd>
                <ChipStatus status={p.status} />
              </dd>
              <dt>Pembayaran</dt>
              <dd>
                <ChipWarna warna={WARNA_STATUS_BAYAR[sb]} label={LABEL_STATUS_BAYAR[sb]} />
                {p.pembayaran.alasanDitolak !== null ? (
                  <span className={gayaToko.baris2}>Pesan ke pelanggan: {LABEL_ALASAN_DITOLAK[p.pembayaran.alasanDitolak]}</span>
                ) : null}
              </dd>
              <dt>Total</dt>
              <dd className={gaya.jumlah}>{teksRupiah(p.totalRp)}</dd>
              <dt>{p.tagihan.aturan.jenis === "DP" ? `DP ${String(p.tagihan.aturan.dpBp / 100)}%` : "Ditagih"}</dt>
              <dd className={gaya.jumlah}>{teksRupiah(p.tagihan.nominalDimintaRp)}</dd>
              <dt>Terverifikasi</dt>
              <dd className={gaya.jumlah}>{teksRupiah(p.tagihan.terverifikasiRp)}</dd>
              <dt>Sisa</dt>
              <dd className={gaya.jumlah}>{teksRupiah(p.tagihan.sisaRp)}</dd>
              <dt>Antrean kasir</dt>
              <dd>
                {s.antreanKasir.status === "MASUK" && s.antreanKasir.pada !== null ? (
                  `Masuk antrean kasir DAD ${waktuSingkat(s.antreanKasir.pada)}`
                ) : (
                  <span className={gaya.samar}>Belum. Masuk otomatis setelah pembayaran terverifikasi.</span>
                )}
              </dd>
              <dt>POS eksternal</dt>
              <dd className={gaya.samar}>Integrasi POS eksternal belum dikonfigurasi</dd>
            </dl>
          </Kartu>

          <section className={gayaKelola.bagian} aria-labelledby="judul-pembayaran">
            <h2 id="judul-pembayaran" className={gayaKelola.judulBagian}>
              Pembayaran dan verifikasi
            </h2>
            {s.pembayaran.length === 0 ? (
              <p className={gaya.samar}>Pelanggan belum mengunggah bukti pembayaran.</p>
            ) : (
              s.pembayaran.map((b) => <KartuPembayaran key={b.id} s={s} p={b} pelaku={pelaku} />)
            )}
            {bolehUnggahBukti(p) ? (
              <Kartu>
                <FormBuktiWhatsapp nomor={p.nomor} metodeAwal={p.pembayaran.metode} />
              </Kartu>
            ) : null}
          </section>

          <section className={gayaKelola.bagian} aria-labelledby="judul-kasus">
            <h2 id="judul-kasus" className={gayaKelola.judulBagian}>
              Kasus khusus
            </h2>
            <BagianKasus nomor={p.nomor} kasus={s.kasus} pelaku={pelaku} />
          </section>
        </div>

        <div>
          <section aria-labelledby="judul-pelanggan">
            <h2 id="judul-pelanggan" className={gayaKelola.judulBagian}>
              Pelanggan
            </h2>
            <Kartu>
              <dl className={gaya.rincian}>
                <dt>Nama</dt>
                <dd>{s.pelanggan.nama}</dd>
                <dt>WhatsApp</dt>
                <dd>{s.pelanggan.whatsapp}</dd>
                <dt>Email</dt>
                <dd>{s.pelanggan.email ?? <span className={gaya.samar}>Tidak diisi</span>}</dd>
                <dt>Pengambilan</dt>
                <dd>{p.caraAmbil === "KIRIM" ? "Dikirim" : "Ambil di tempat"}</dd>
              </dl>
            </Kartu>
          </section>

          <section className={gayaKelola.bagian} aria-labelledby="judul-barang">
            <h2 id="judul-barang" className={gayaKelola.judulBagian}>
              Rincian barang
            </h2>
            <Kartu>
              <ul className={gaya.daftarBaris} aria-label="Rincian barang">
                {p.baris.map((b) => (
                  <li key={`${b.kodeProduk}-${b.nama}-${b.opsi.map((o) => o.pilihan).join()}`}>
                    <span>
                      <span className={gaya.judulBaris}>
                        {b.nama} × {b.jumlah}
                      </span>
                      {b.opsi.length > 0 ? (
                        <span className={gayaToko.baris2}>{b.opsi.map((o) => `${o.nama}: ${o.pilihan}`).join(" · ")}</span>
                      ) : null}
                    </span>
                    <span className={gaya.jumlah}>{teksRupiah(b.subtotalRp)}</span>
                  </li>
                ))}
              </ul>
            </Kartu>
          </section>

          <section className={gayaKelola.bagian} aria-labelledby="judul-catatan">
            <h2 id="judul-catatan" className={gayaKelola.judulBagian}>
              Catatan internal
            </h2>
            <Kartu>
              <p className={gaya.samar}>Hanya terlihat staf, tidak pernah tampil ke pelanggan.</p>
              {s.catatanInternal.length > 0 ? (
                <ul className={gaya.daftarBaris} aria-label="Catatan internal">
                  {s.catatanInternal.map((c) => (
                    <li key={c.id}>
                      <span>
                        {c.isi}
                        <span className={gayaToko.baris2}>
                          {c.oleh.nama} · {waktuSingkat(c.waktu)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <FormCatatan nomor={p.nomor} />
            </Kartu>
          </section>

          <section className={gayaKelola.bagian} aria-labelledby="judul-riwayat">
            <h2 id="judul-riwayat" className={gayaKelola.judulBagian}>
              Riwayat
            </h2>
            <Kartu>
              <ol className={gaya.daftarBaris} aria-label="Riwayat pesanan">
                {[...s.riwayat].reverse().map((r, i) => (
                  <li key={`${r.waktu}-${String(i)}`}>
                    <span>
                      {r.peristiwa}
                      <span className={gayaToko.baris2}>
                        {waktuSingkat(r.waktu)} · {r.oleh?.nama ?? "Sistem atau pelanggan"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </Kartu>
          </section>
        </div>
      </div>
    </>
  );
}

/** Detail pesanan online untuk staf (TASK-132). */
export default function HalamanDetailTokoOnline(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat pesanan online" />}>
      <JagaAkses kode="toko-online">
        <IsiDetail {...props} />
      </JagaAkses>
    </Suspense>
  );
}
