"use client";

import Link from "next/link";
import { useState, type SyntheticEvent, type ReactNode } from "react";
import { skemaPermintaanBukti, type PesananToko, type ProfilToko } from "@/kontrak/toko/kontrak";
import { bacaRupiah, teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama, TombolWhatsApp } from "@/komponen/Tombol";
import { pesanBuktiBayar, pesanTanyaPesanan } from "@/modul/komunikasi/whatsapp";
import { periksaBerkas, teksUkuran } from "@/modul/toko/berkas";
import { GalatToko } from "@/modul/toko/galat";
import {
  bolehMasukAntrean,
  bolehUnggahBukti,
  LABEL_ALASAN_DITOLAK,
  LABEL_STATUS_BAYAR,
  terapkanBukti,
} from "@/modul/toko/pembayaran";
import { simpanPesananDemo, usePesananDemo } from "../../_data/penyimpanan-lokal";
import { useLuring } from "../../_komponen/Luring";
import { BelumDiatur, LencanaDemo } from "../../_komponen/Umum";
import { teksForm } from "../../_komponen/form";
import gaya from "../../toko.module.css";

type Keadaan = "selesai" | "sekarang" | "nanti";

/** Garis waktu pelanggan dari status pesanan dan status bayar. */
function langkahPesanan(p: PesananToko): { judul: string; ket: string; keadaan: Keadaan }[] {
  const s = p.pembayaran.statusBayar;
  const terverifikasi = bolehMasukAntrean(p);
  const dikerjakan = ["PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI", "QC", "PERBAIKAN", "MENUNGGU_PELUNASAN"];
  const siap = p.status === "SIAP_DISERAHKAN" || p.status === "SELESAI";
  return [
    { judul: "Pesanan dibuat", ket: waktuSingkat(p.dibuatPada), keadaan: "selesai" },
    {
      judul: "Pembayaran",
      ket: s === "MENUNGGU_PEMBAYARAN" || s === "DITOLAK" ? "Menunggu pembayaran dan bukti" : "Bukti sudah diunggah",
      keadaan: s === "MENUNGGU_PEMBAYARAN" || s === "DITOLAK" ? "sekarang" : "selesai",
    },
    {
      judul: "Verifikasi manual staf",
      ket: terverifikasi ? "Dana masuk sudah dicocokkan" : "Staf mencocokkan dengan mutasi rekening atau dasbor QRIS",
      keadaan: terverifikasi ? "selesai" : s === "MENUNGGU_VERIFIKASI" ? "sekarang" : "nanti",
    },
    {
      judul: "Dikerjakan",
      ket: "Desain, produksi, dan pemeriksaan kualitas",
      keadaan: siap ? "selesai" : terverifikasi && dikerjakan.includes(p.status) ? "sekarang" : "nanti",
    },
    {
      judul: p.caraAmbil === "KIRIM" ? "Siap dikirim" : "Siap diambil",
      ket: "Diserahkan setelah sisa pembayaran nol",
      keadaan: p.status === "SELESAI" ? "selesai" : siap ? "sekarang" : "nanti",
    },
  ];
}

function InstruksiBayar({ p }: { p: PesananToko }): ReactNode {
  const i = p.instruksi;
  if (i.metode === "TRANSFER") {
    if (i.rekening === null) {
      return (
        <div className={gaya.gagal}>
          <span aria-hidden="true">!</span>
          <div>
            Rekening resmi DAD <BelumDiatur />. {p.demo ? "Ini pesanan DEMO: jangan mentransfer uang." : "Hubungi DAD sebelum membayar."}
          </div>
        </div>
      );
    }
    return (
      <dl className={gaya.daftarFakta}>
        <dt>Bank</dt>
        <dd>{i.rekening.bank}</dd>
        <dt>Nomor rekening</dt>
        <dd className={gaya.nomorPesanan}>{i.rekening.nomorRekening}</dd>
        <dt>Atas nama</dt>
        <dd>{i.rekening.atasNama}</dd>
        <dt>Berita transfer</dt>
        <dd className={gaya.nomorPesanan}>{p.nomor}</dd>
      </dl>
    );
  }
  if (i.qris === null) {
    return (
      <div className={gaya.gagal}>
        <span aria-hidden="true">!</span>
        <div>
          QRIS resmi DAD <BelumDiatur />. {p.demo ? "Ini pesanan DEMO: jangan membayar." : "Hubungi DAD sebelum membayar."}
        </div>
      </div>
    );
  }
  return (
    <div className={gaya.daftarFakta}>
      {/* eslint-disable-next-line @next/next/no-img-element -- gambar QRIS dari pengaturan admin */}
      <img src={i.qris.gambarUrl} alt={`QRIS ${i.qris.namaMerchant}`} width={240} height={240} />
      <p>
        {i.qris.namaMerchant} · NMID {i.qris.nmid}. Pastikan nama merchant sama sebelum membayar.
      </p>
    </div>
  );
}

/** Alamat halaman status ini untuk ditulis di pesan WhatsApp; komponen hanya tampil di browser. */
function tautanStatusIni(nomor: string): string {
  return `${window.location.origin}/toko/pesanan/${encodeURIComponent(nomor)}`;
}

/** Kirim bukti lewat WhatsApp resmi DAD dengan pesan yang sudah berisi rincian pesanan (TASK-142). */
function BuktiLewatWhatsApp({ p, profil }: { p: PesananToko; profil: ProfilToko }): ReactNode {
  const { tampilkan } = useSnackbar();
  const nomorWa = profil.kontak.whatsapp;
  const pesan = pesanBuktiBayar(p, { tautanStatus: tautanStatusIni(p.nomor) });
  return (
    <section className={gaya.kotak} aria-labelledby="judul-bukti-wa">
      <h2 id="judul-bukti-wa">Kirim bukti lewat WhatsApp</h2>
      {nomorWa === null ? (
        <p className={gaya.keterangan}>
          WhatsApp resmi DAD <BelumDiatur />. Unggah bukti di bawah.
        </p>
      ) : (
        <>
          <ol className={gaya.langkahWa}>
            <li>Tekan tombol di bawah. WhatsApp terbuka dengan rincian pesanan sudah terisi.</li>
            <li>Isi jam bayar dan nama pengirim bila berbeda.</li>
            <li>Lampirkan foto atau tangkapan layar bukti, lalu kirim.</li>
          </ol>
          <div className={gaya.barisTombol}>
            <TombolWhatsApp nomor={nomorWa} pesan={pesan} label="Kirim bukti lewat WhatsApp" />
            <TombolKedua
              onClick={() => {
                void navigator.clipboard.writeText(pesan).then(
                  () => { tampilkan({ pesan: "Isi pesan disalin." }); },
                  () => { tampilkan({ pesan: "Gagal menyalin. Pilih teks pesan lalu salin manual." }); },
                );
              }}
            >
              Salin pesan
            </TombolKedua>
          </div>
          <details className={gaya.pratinjauPesan}>
            <summary>Lihat isi pesan</summary>
            <pre>{pesan}</pre>
          </details>
          <p className={gaya.keterangan}>
            Nomor WhatsApp resmi: {nomorWa}. Bukti lewat WhatsApp juga dicocokkan staf dengan mutasi rekening; status
            berubah setelah dana ditemukan.
          </p>
        </>
      )}
    </section>
  );
}

/** Pertanyaan apa pun tentang pesanan ini, lewat WhatsApp resmi DAD. */
function TanyaLewatWhatsApp({ p, profil }: { p: PesananToko; profil: ProfilToko }): ReactNode {
  const nomorWa = profil.kontak.whatsapp;
  if (nomorWa === null) return null;
  return (
    <section className={gaya.kotak} aria-labelledby="judul-tanya">
      <h2 id="judul-tanya">Ada pertanyaan?</h2>
      <p className={gaya.keterangan}>Nomor pesanan dan tautan status ikut terkirim, jadi tim langsung tahu pesanan Anda.</p>
      <TombolWhatsApp
        nomor={nomorWa}
        pesan={pesanTanyaPesanan({ nomor: p.nomor, demo: p.demo, tautanStatus: tautanStatusIni(p.nomor) })}
        label="Tanya lewat WhatsApp"
      />
    </section>
  );
}

function FormBukti({ p, profil }: { p: PesananToko; profil: ProfilToko }): ReactNode {
  const { tampilkan } = useSnackbar();
  const luring = useLuring();
  const [kunci] = useState(() => crypto.randomUUID());
  const [berkas, setBerkas] = useState<File | null>(null);
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [mengirim, setMengirim] = useState(false);

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const baru: Partial<Record<string, string>> = {};
    const nominal = bacaRupiah(teksForm(data, "nominal"));
    if (!nominal.diterima || nominal.nilai === null || nominal.nilai < 1) baru.nominal = "Isi nominal yang Anda bayar, angka bulat rupiah.";
    const waktuTeks = teksForm(data, "waktu");
    const waktu = waktuTeks === "" ? null : new Date(waktuTeks);
    if (waktu === null || Number.isNaN(waktu.getTime())) baru.waktu = "Isi tanggal dan jam pembayaran.";
    else if (waktu.getTime() > Date.now() + 5 * 60_000) baru.waktu = "Waktu bayar tidak boleh di masa depan.";
    if (berkas === null) baru.berkas = "Pilih foto atau PDF bukti pembayaran.";
    else {
      const masalah = periksaBerkas([{ nama: berkas.name, tipe: berkas.type, ukuranByte: berkas.size }], {
        ...profil.batasUnggah,
        jumlahMaksimal: 1,
      });
      const pertama = masalah.at(0);
      if (pertama !== undefined) baru.berkas = pertama.pesan;
    }
    setGalat(baru);
    if (Object.keys(baru).length > 0 || waktu === null || !nominal.diterima || nominal.nilai === null) return;
    const permintaan = skemaPermintaanBukti.safeParse({
      kunciIdempotensi: kunci,
      metode: p.pembayaran.metode,
      nominalDibayarRp: nominal.nilai,
      waktuBayar: waktu.toISOString(),
      namaPengirim: teksForm(data, "pengirim") || null,
      // Tahap DEMO: berkas tidak dikirim ke server; unggahan asli lewat TASK-050.
      idBerkas: `DEMO-BERKAS-${kunci.slice(0, 8)}`,
    });
    if (!permintaan.success) {
      setGalat({ umum: "Data bukti tidak valid. Periksa kembali." });
      return;
    }
    setMengirim(true);
    try {
      simpanPesananDemo(
        terapkanBukti(p, { metode: permintaan.data.metode, nominalDibayarRp: permintaan.data.nominalDibayarRp, waktu: new Date() }),
      );
      tampilkan({ pesan: "Bukti terkirim. Menunggu verifikasi manual staf." });
    } catch (err) {
      setGalat({ umum: err instanceof GalatToko ? err.message : "Bukti gagal dikirim. Coba lagi." });
    } finally {
      setMengirim(false);
    }
  }

  return (
    <section className={gaya.kotak} aria-labelledby="judul-bukti">
      <h2 id="judul-bukti">{p.pembayaran.statusBayar === "MENUNGGU_VERIFIKASI" ? "Ganti bukti pembayaran" : "Atau unggah bukti di sini"}</h2>
      <form className={gaya.form} onSubmit={kirim} noValidate>
        <div>
          <label className={gaya.zonaUnggah}>
            <Ikon nama="unggah" ukuran={28} />
            <strong>{berkas === null ? "Pilih foto atau PDF" : "Ganti berkas"}</strong>
            <span className={gaya.keterangan}>
              JPG, PNG, WEBP, atau PDF
              {profil.batasUnggah.ukuranMaksimalByte !== null ? `, maks. ${teksUkuran(profil.batasUnggah.ukuranMaksimalByte)}` : ""}
            </span>
            <input
              type="file"
              name="berkas"
              accept={profil.batasUnggah.tipeDiizinkan.join(",")}
              aria-invalid={galat.berkas !== undefined || undefined}
              onChange={(e) => { setBerkas(e.target.files?.[0] ?? null); }}
            />
          </label>
          {berkas !== null ? (
            <ul className={gaya.daftarBerkas}>
              <li>
                <span>{berkas.name}</span>
                <span>{teksUkuran(berkas.size)}</span>
              </li>
            </ul>
          ) : null}
          {galat.berkas !== undefined ? (
            <p className={gaya.pesanGalat} role="alert">
              {galat.berkas}
            </p>
          ) : null}
        </div>
        <div className={gaya.duaKolom}>
          <KolomTeks label="Nominal yang dibayar" name="nominal" awalan="Rp" inputMode="numeric" pesanGalat={galat.nominal} />
          <KolomTeks label="Tanggal dan jam bayar" name="waktu" type="datetime-local" pesanGalat={galat.waktu} />
        </div>
        <KolomTeks label="Nama pengirim (opsional)" name="pengirim" keterangan="Bila berbeda dari nama pemesan." />
        <p className={gaya.keterangan}>
          Bukti membantu staf mencari dana Anda, tetapi pesanan baru diproses setelah dana terverifikasi di rekening atau
          dasbor QRIS resmi.
        </p>
        {galat.umum !== undefined ? (
          <div className={gaya.gagal} role="alert">
            <span aria-hidden="true">!</span>
            <div>{galat.umum}</div>
          </div>
        ) : null}
        <TombolUtama type="submit" ikon="unggah" memuat={mengirim} nonaktif={luring} alasanNonaktif="Sambungkan internet untuk mengirim bukti.">
          Kirim bukti
        </TombolUtama>
      </form>
    </section>
  );
}

/** Status pesanan dan pembayaran untuk pelanggan (TASK-130). */
export function StatusPesanan({ nomor, baru, profil }: { nomor: string; baru: boolean; profil: ProfilToko }): ReactNode {
  const { pesanan: p, siap } = usePesananDemo(nomor);
  if (!siap) return <KerangkaMemuat baris={5} label="Memuat pesanan" />;
  if (p === undefined) {
    return (
      <LayarKosong
        judul="Pesanan tidak ditemukan"
        penjelasan={`Nomor ${nomor} tidak ditemukan. Periksa kembali nomor pesanan Anda.`}
        ikon="pesanan"
        aksi={
          <Link href="/toko/pesanan" className={gaya.tautanUtama}>
            Cari pesanan lain
          </Link>
        }
      />
    );
  }
  const s = p.pembayaran.statusBayar;
  const nominalSekarang = s === "DP_TERVERIFIKASI" || s === "LUNAS" ? p.tagihan.sisaRp : p.tagihan.nominalDimintaRp;
  const labelNominal =
    s === "LUNAS" ? "Sisa pembayaran" : s === "DP_TERVERIFIKASI" ? "Sisa pelunasan" : p.tagihan.aturan.jenis === "DP" ? "DP yang harus dibayar" : "Yang harus dibayar";
  return (
    <>
      <Link href="/toko/pesanan" className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        Pesanan saya
      </Link>
      <h1 className={gaya.judulHalaman}>
        <span className={gaya.nomorPesanan}>{p.nomor}</span> {p.demo ? <LencanaDemo /> : null}
      </h1>
      <p className={gaya.subjudul}>
        <span className={gaya.chipBayar} data-status={s} role="status">
          {LABEL_STATUS_BAYAR[s]}
        </span>
      </p>

      {baru && s === "MENUNGGU_PEMBAYARAN" ? (
        <div className={gaya.sukses} role="status">
          <Ikon nama="centang" ukuran={22} />
          <div>
            Pesanan dibuat dengan status <strong>Menunggu Pembayaran</strong>. Simpan nomor pesanan ini untuk melacak status.
          </div>
        </div>
      ) : null}

      <div className={gaya.tataCheckout}>
        <div>
          <section className={gaya.kotak} aria-labelledby="judul-tagihan">
            <h2 id="judul-tagihan">{labelNominal}</h2>
            <p className={gaya.nominalBesar}>{teksRupiah(nominalSekarang)}</p>
            <p className={gaya.keterangan}>
              Metode: {p.pembayaran.metode === "TRANSFER" ? "Transfer bank" : "QRIS"}
              {p.pembayaran.batasWaktuBayar !== null ? ` · Bayar sebelum ${waktuSingkat(p.pembayaran.batasWaktuBayar)}` : ""}
            </p>
            {s === "DITOLAK" && p.pembayaran.alasanDitolak !== null ? (
              <div className={gaya.gagal} role="alert">
                <span aria-hidden="true">!</span>
                <div>{LABEL_ALASAN_DITOLAK[p.pembayaran.alasanDitolak]}</div>
              </div>
            ) : null}
            {s === "MENUNGGU_VERIFIKASI" ? (
              <div className={gaya.info} role="status">
                <span aria-hidden="true">ℹ</span>
                <div>
                  Bukti diterima {p.pembayaran.buktiDiunggahPada !== null ? waktuSingkat(p.pembayaran.buktiDiunggahPada) : ""}.
                  Pembayaran <strong>belum lunas</strong> sampai staf mencocokkan dana masuk.
                </div>
              </div>
            ) : null}
            {s === "MENUNGGU_PEMBAYARAN" || s === "DITOLAK" ? <InstruksiBayar p={p} /> : null}
          </section>
          {bolehUnggahBukti(p) ? (
            <>
              <BuktiLewatWhatsApp p={p} profil={profil} />
              <FormBukti p={p} profil={profil} />
            </>
          ) : null}
          <section className={gaya.kotak} aria-labelledby="judul-proses">
            <h2 id="judul-proses">Proses pesanan</h2>
            <ol className={gaya.garisWaktu}>
              {langkahPesanan(p).map((l) => (
                <li key={l.judul} aria-current={l.keadaan === "sekarang" ? "step" : undefined}>
                  <span className={gaya.titik} data-keadaan={l.keadaan}>
                    {l.keadaan === "selesai" ? <Ikon nama="centang" ukuran={16} /> : null}
                  </span>
                  <div>
                    <strong>{l.judul}</strong>
                    <p className={gaya.opsiKecil}>{l.ket}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <TanyaLewatWhatsApp p={p} profil={profil} />
        </div>
        <aside className={gaya.kotak} aria-labelledby="judul-rincian">
          <h2 id="judul-rincian">Rincian</h2>
          <dl className={gaya.ringkasan}>
            {p.baris.map((b) => (
              <div key={`${b.kodeProduk}-${b.nama}-${b.opsi.map((o) => o.pilihan).join()}`}>
                <dt>
                  {b.nama} × {b.jumlah}
                  {b.opsi.length > 0 ? <span className={gaya.opsiKecil}> ({b.opsi.map((o) => o.pilihan).join(", ")})</span> : null}
                </dt>
                <dd>{teksRupiah(b.subtotalRp)}</dd>
              </div>
            ))}
            <div className={gaya.total}>
              <dt>Total</dt>
              <dd>{teksRupiah(p.totalRp)}</dd>
            </div>
            <div>
              <dt>Terverifikasi</dt>
              <dd>{teksRupiah(p.tagihan.terverifikasiRp)}</dd>
            </div>
            <div>
              <dt>Sisa</dt>
              <dd>{teksRupiah(p.tagihan.sisaRp)}</dd>
            </div>
          </dl>
          <p className={gaya.keterangan}>
            Pemesan: {p.pelanggan.nama} ({p.pelanggan.whatsappTersamar}) · {p.caraAmbil === "KIRIM" ? "Dikirim" : "Ambil di tempat"}
          </p>
        </aside>
      </div>
    </>
  );
}
