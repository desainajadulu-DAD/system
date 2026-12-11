"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SyntheticEvent, type ReactNode } from "react";
import { skemaPermintaanCheckout, type MetodeBayarToko, type ProdukToko, type ProfilToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { KerangkaMemuat, LayarKosong } from "@/komponen/KeadaanLayar";
import { KolomTeks } from "@/komponen/Kolom";
import { TombolUtama } from "@/komponen/Tombol";
import { GalatToko } from "@/modul/toko/galat";
import { hitungKeranjang, metodeTersedia, syaratCheckout } from "@/modul/toko/keranjang";
import { buatPesanan } from "@/modul/toko/pesanan";
import {
  cariNomorDariKunci,
  hapusBanyakBaris,
  nomorPesananBerikut,
  simpanPesananDemo,
  useKeranjang,
} from "../_data/penyimpanan-lokal";
import { useLuring } from "../_komponen/Luring";
import { BelumDiatur } from "../_komponen/Umum";
import { teksForm } from "../_komponen/form";
import gaya from "../toko.module.css";

type Galat = Partial<Record<string, string>>;

const LABEL_METODE: Record<MetodeBayarToko, string> = { TRANSFER: "Transfer bank", QRIS: "QRIS" };

function InfoMetode({ metode, profil }: { metode: MetodeBayarToko; profil: ProfilToko }): ReactNode {
  if (metode === "TRANSFER") {
    return profil.transfer === null ? (
      <BelumDiatur teks="Rekening resmi belum diatur" />
    ) : (
      <span className={gaya.keterangan}>
        {profil.transfer.bank} a.n. {profil.transfer.atasNama}
      </span>
    );
  }
  return profil.qris === null ? (
    <BelumDiatur teks="QRIS resmi belum diatur" />
  ) : (
    <span className={gaya.keterangan}>QRIS {profil.qris.namaMerchant}</span>
  );
}

/** Form checkout (TASK-130). Hanya transfer dan QRIS resmi; persetujuan promosi terpisah dan tidak dicentang otomatis. */
export function FormCheckout({ katalog, profil }: { katalog: ProdukToko[]; profil: ProfilToko }): ReactNode {
  const router = useRouter();
  const luring = useLuring();
  const { baris, siap } = useKeranjang();
  const [kunci] = useState(() => crypto.randomUUID());
  const [galat, setGalat] = useState<Galat>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [caraAmbil, setCaraAmbil] = useState<"AMBIL_DI_TEMPAT" | "KIRIM">("AMBIL_DI_TEMPAT");
  const metode = metodeTersedia(profil);

  if (!siap) return <KerangkaMemuat baris={5} label="Memuat checkout" />;
  const r = hitungKeranjang(baris, katalog);
  const alasan = syaratCheckout(profil, r);
  if (alasan.length > 0) {
    return (
      <LayarKosong
        judul="Checkout belum bisa dilanjutkan"
        penjelasan={alasan.join(" ")}
        ikon="keranjang"
        aksi={
          <Link href="/toko/keranjang" className={gaya.tautanUtama}>
            Kembali ke keranjang
          </Link>
        }
      />
    );
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    if (mengirim) return;
    const data = new FormData(e.currentTarget);
    const teks = (nama: string): string => teksForm(data, nama);
    const permintaan = {
      kunciIdempotensi: kunci,
      pelanggan: { nama: teks("nama"), whatsapp: teks("whatsapp").replace(/[\s-]/g, ""), email: teks("email") || null },
      caraAmbil,
      alamat: caraAmbil === "KIRIM" ? teks("alamat") || null : null,
      metodeBayar: teks("metode"),
      baris: r.siapBeli.map((b) => ({
        kodeProduk: b.baris.kodeProduk,
        jumlah: b.baris.jumlah,
        opsi: Object.entries(b.baris.opsi).map(([kodeOpsi, kodePilihan]) => ({ kodeOpsi, kodePilihan })),
        catatan: b.baris.catatan,
      })),
      setujuSyarat: data.get("setuju") === "ya",
      setujuPromosi: data.get("promosi") === "ya",
    };
    const hasil = skemaPermintaanCheckout.safeParse(permintaan);
    if (!hasil.success) {
      const baru: Galat = {};
      for (const isu of hasil.error.issues) {
        const kunciGalat = isu.path.join(".");
        baru[kunciGalat] ??= kunciGalat === "metodeBayar" ? "Pilih metode pembayaran." : isu.message;
      }
      setGalat(baru);
      setGalatUmum("Periksa kembali isian yang ditandai.");
      return;
    }
    setGalat({});
    setGalatUmum(null);
    setMengirim(true);
    try {
      // Kirim ulang dengan kunci yang sama tidak membuat pesanan kedua.
      const nomorLama = cariNomorDariKunci(kunci);
      const nomor =
        nomorLama ??
        (() => {
          const pesanan = buatPesanan(hasil.data, {
            katalog,
            profil,
            nomor: nomorPesananBerikut("DEMO-TK"),
            waktu: new Date(),
          });
          simpanPesananDemo(pesanan, kunci);
          return pesanan.nomor;
        })();
      hapusBanyakBaris(r.siapBeli.map((b) => b.baris.id));
      router.replace(`/toko/pesanan/${encodeURIComponent(nomor)}?baru=1`);
    } catch (err) {
      setGalatUmum(err instanceof GalatToko ? err.message : "Pesanan gagal dibuat. Coba lagi.");
      setMengirim(false);
    }
  }

  return (
    <form className={gaya.tataCheckout} onSubmit={kirim} noValidate>
      <div>
        <section className={gaya.kotak} aria-labelledby="judul-data">
          <h2 id="judul-data">Data pemesan</h2>
          <div className={gaya.form}>
            <KolomTeks label="Nama lengkap" name="nama" autoComplete="name" required pesanGalat={galat["pelanggan.nama"]} />
            <div className={gaya.duaKolom}>
              <KolomTeks
                label="Nomor WhatsApp"
                name="whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                petunjuk="08…"
                keterangan="Untuk info status pesanan, bukan promosi."
                pesanGalat={galat["pelanggan.whatsapp"]}
              />
              <KolomTeks
                label="Email (opsional)"
                name="email"
                type="email"
                autoComplete="email"
                pesanGalat={galat["pelanggan.email"]}
              />
            </div>
          </div>
        </section>

        <section className={gaya.kotak} aria-labelledby="judul-ambil">
          <h2 id="judul-ambil">Pengambilan</h2>
          <div className={gaya.pilihanRadio}>
            <label className={gaya.opsiRadio}>
              <input
                type="radio"
                name="caraAmbil"
                checked={caraAmbil === "AMBIL_DI_TEMPAT"}
                disabled={!profil.pengambilan.ambilDiTempat}
                onChange={() => { setCaraAmbil("AMBIL_DI_TEMPAT"); }}
              />
              <span>
                <strong>Ambil di tempat</strong>
                <span className={gaya.keterangan}>
                  {profil.kontak.alamat ?? <BelumDiatur teks="Alamat belum diatur" />}
                </span>
              </span>
            </label>
            <label className={gaya.opsiRadio}>
              <input
                type="radio"
                name="caraAmbil"
                checked={caraAmbil === "KIRIM"}
                disabled={!profil.pengambilan.kirim}
                onChange={() => { setCaraAmbil("KIRIM"); }}
              />
              <span>
                <strong>Dikirim</strong>
                <span className={gaya.keterangan}>
                  {profil.pengambilan.kirim ? "Biaya kirim dikonfirmasi staf." : "Belum tersedia: area dan biaya kirim belum diatur."}
                </span>
              </span>
            </label>
          </div>
          {caraAmbil === "KIRIM" ? (
            <div className={gaya.jarakAtas}>
              <label htmlFor="alamat" className={gaya.labelKolom}>
                Alamat lengkap
              </label>
              <textarea id="alamat" name="alamat" className={gaya.areaTeks} autoComplete="street-address" />
              {galat.alamat !== undefined ? <p className={gaya.pesanGalat}>{galat.alamat}</p> : null}
            </div>
          ) : null}
        </section>

        <section className={gaya.kotak} aria-labelledby="judul-bayar">
          <h2 id="judul-bayar">Metode pembayaran</h2>
          <div className={gaya.pilihanRadio} role="radiogroup" aria-labelledby="judul-bayar">
            {(["TRANSFER", "QRIS"] as const).map((m) => (
              <label key={m} className={gaya.opsiRadio}>
                <input type="radio" name="metode" value={m} disabled={!metode.includes(m)} />
                <span>
                  <strong>{LABEL_METODE[m]}</strong>
                  <InfoMetode metode={m} profil={profil} />
                </span>
              </label>
            ))}
          </div>
          {galat.metodeBayar !== undefined ? (
            <p className={gaya.pesanGalat} role="alert">
              {galat.metodeBayar}
            </p>
          ) : null}
          <p className={gaya.keterangan}>
            Setelah membayar, unggah bukti. Bukti bukan tanda lunas: staf mencocokkan dana masuk di rekening atau dasbor
            QRIS resmi sebelum pesanan diproses.
          </p>
        </section>
      </div>

      <aside className={gaya.kotak} aria-labelledby="judul-ringkasan-checkout">
        <h2 id="judul-ringkasan-checkout">Ringkasan pesanan</h2>
        <dl className={gaya.ringkasan}>
          {r.siapBeli.map((b) => (
            <div key={b.baris.id}>
              <dt>
                {b.produk?.nama} × {b.baris.jumlah}
                {b.labelOpsi.length > 0 ? <span className={gaya.opsiKecil}> ({b.labelOpsi.map((o) => o.pilihan).join(", ")})</span> : null}
              </dt>
              <dd>{teksRupiah(b.subtotalRp ?? 0)}</dd>
            </div>
          ))}
          <div className={gaya.total}>
            <dt>Total</dt>
            <dd>{teksRupiah(r.subtotalRp)}</dd>
          </div>
        </dl>
        <div className={`${gaya.form} ${gaya.jarakAtas}`}>
          <label className={gaya.centang}>
            <input type="checkbox" name="setuju" value="ya" aria-invalid={galat.setujuSyarat !== undefined || undefined} />
            <span>
              Saya menyetujui <Link href="/toko/bantuan">syarat, pembatalan, dan refund</Link>
              {profil.kebijakanTersedia ? null : <> (<BelumDiatur />)</>}.
            </span>
          </label>
          {galat.setujuSyarat !== undefined ? <p className={gaya.pesanGalat}>{galat.setujuSyarat}</p> : null}
          <label className={gaya.centang}>
            <input type="checkbox" name="promosi" value="ya" />
            <span className={gaya.keterangan}>
              Saya mau menerima info promo dari DAD. Tidak wajib, bisa berhenti kapan saja.
            </span>
          </label>
          {galatUmum !== null ? (
            <div className={gaya.gagal} role="alert">
              <span aria-hidden="true">!</span>
              <div>{galatUmum}</div>
            </div>
          ) : null}
          <TombolUtama
            type="submit"
            memuat={mengirim}
            nonaktif={luring}
            alasanNonaktif="Sambungkan internet untuk membuat pesanan."
          >
            Buat pesanan
          </TombolUtama>
        </div>
      </aside>
    </form>
  );
}
