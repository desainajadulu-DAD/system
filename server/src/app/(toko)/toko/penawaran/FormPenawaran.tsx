"use client";

import Link from "next/link";
import { useState, type SyntheticEvent, type ReactNode } from "react";
import { skemaPermintaanPenawaran, type ProdukToko, type ProfilToko } from "@/kontrak/toko/kontrak";
import { Ikon } from "@/komponen/ikon";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { TombolUtama } from "@/komponen/Tombol";
import { periksaBerkas, teksUkuran } from "@/modul/toko/berkas";
import { nomorPesananBerikut } from "../_data/penyimpanan-lokal";
import { useLuring } from "@/komponen/Luring";
import { BelumDiatur } from "../_komponen/Umum";
import { teksForm } from "../_komponen/form";
import gaya from "../toko.module.css";
import desain from "./penawaran.module.css";

/** Form permintaan proyek custom (TASK-130). Berkas divalidasi jenis dan ukurannya sebelum dikirim. */
export function FormPenawaran({
  profil,
  produk,
  terpilih,
}: {
  profil: ProfilToko;
  produk: ProdukToko[];
  terpilih: ProdukToko | null;
}): ReactNode {
  const luring = useLuring();
  const [kunci] = useState(() => crypto.randomUUID());
  const [berkas, setBerkas] = useState<File[]>([]);
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [galatBerkas, setGalatBerkas] = useState<string[]>([]);
  const [terkirim, setTerkirim] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [kodePilihan, setKodePilihan] = useState(terpilih?.kode ?? "");
  const layanan = produk.find((item) => item.kode === kodePilihan);
  const [caraAmbil, setCaraAmbil] = useState<"AMBIL_DI_TEMPAT" | "KIRIM">("AMBIL_DI_TEMPAT");

  if (terkirim !== null) {
    return (
      <div className={gaya.kotak}>
        <div className={gaya.sukses} role="status">
          <Ikon nama="centang" ukuran={22} />
          <div>
            Permintaan <strong className={gaya.nomorPesanan}>{terkirim}</strong> terkirim dengan status <strong>Menunggu Penawaran</strong>.
            {profil.mode === "DEMO" ? " (DEMO: tidak diteruskan ke staf.)" : ""}
          </div>
        </div>
        <ol className={`${gaya.langkah} ${gaya.jarakAtas}`}>
          <li>
            <div>
              <strong>Ditinjau staf</strong>
              <span className={gaya.keterangan}>Staf mungkin menghubungi Anda lewat WhatsApp untuk detail atau survei.</span>
            </div>
          </li>
          <li>
            <div>
              <strong>Penawaran dikirim</strong>
              <span className={gaya.keterangan}>Berisi rincian, harga, DP, sisa, revisi, dan masa berlaku.</span>
            </div>
          </li>
          <li>
            <div>
              <strong>Anda menyetujui</strong>
              <span className={gaya.keterangan}>Setelah setuju dan DP terverifikasi, pekerjaan masuk antrean.</span>
            </div>
          </li>
        </ol>
        <Link href="/toko/katalog" className={gaya.tautanUtama}>
          Kembali ke katalog
        </Link>
      </div>
    );
  }

  function pilihBerkas(daftar: FileList | null): void {
    const baru = [...berkas, ...Array.from(daftar ?? [])];
    const masalah = periksaBerkas(
      baru.map((b) => ({ nama: b.name, tipe: b.type, ukuranByte: b.size })),
      profil.batasUnggah,
    );
    setGalatBerkas(masalah.map((m) => m.pesan));
    if (masalah.length === 0) setBerkas(baru);
  }

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const teks = (n: string): string | null => teksForm(data, n) || null;
    const jumlahTeks = teks("jumlah");
    const permintaan = {
      kunciIdempotensi: kunci,
      pelanggan: { nama: teks("nama") ?? "", whatsapp: (teks("whatsapp") ?? "").replace(/[\s-]/g, ""), email: teks("email") },
      kodeProduk: teks("produk"),
      jenisKebutuhan: teks("jenis") ?? "",
      ukuran: teks("ukuran"),
      jumlah: jumlahTeks === null ? null : Number(jumlahTeks),
      bahanFinishing: teks("bahan"),
      catatan: teks("catatan") ?? "",
      tanggalDibutuhkan: teks("tanggal"),
      caraAmbil,
      // Tahap DEMO: berkas belum dikirim ke server; unggahan asli lewat TASK-050.
      idBerkasReferensi: berkas.map((_, i) => `DEMO-BERKAS-${String(i + 1)}`),
      setujuSyarat: data.get("setuju") === "ya",
      setujuPromosi: data.get("promosi") === "ya",
    };
    const hasil = skemaPermintaanPenawaran.safeParse(permintaan);
    if (!hasil.success) {
      const baru: Partial<Record<string, string>> = {};
      for (const isu of hasil.error.issues) {
        const k = isu.path.join(".");
        baru[k] ??= k === "jumlah" ? "Jumlah harus angka bulat minimal 1." : k === "jenisKebutuhan" ? "Isi jenis kebutuhan." : isu.message;
      }
      setGalat(baru);
      return;
    }
    setGalat({});
    setMengirim(true);
    setTerkirim(nomorPesananBerikut("DEMO-INQ"));
    setMengirim(false);
  }

  return (
    <form className={desain.formulir} onSubmit={kirim} noValidate>
      <div className={desain.ringkasan}>
        <span className={desain.ikon}><Ikon nama="toko" ukuran={24} /></span>
        <div>
          <span>{layanan ? "Layanan pilihan" : "Permintaan proyek custom"}</span>
          {layanan && <strong>{layanan.nama}</strong>}
          <p>Belum ada pembayaran saat mengajukan penawaran.</p>
        </div>
      </div>
      <section className={desain.kartu} aria-labelledby="judul-kebutuhan">
        <h2 id="judul-kebutuhan">Detail proyek</h2>
        <div className={gaya.form}>
          <KolomPilihan
            label="Layanan"
            name="produk"
            value={kodePilihan}
            onChange={(e) => { setKodePilihan(e.target.value); }}
            opsi={[{ nilai: "", label: "Lainnya / belum tahu" }, ...produk.map((p) => ({ nilai: p.kode, label: p.nama }))]}
          />
          <KolomTeks
            label="Jenis kebutuhan"
            name="jenis"
            required
            petunjuk="mis. gerobak kopi, neon box toko"
            defaultValue={terpilih?.nama.replace(/^\[DEMO\]\s*/, "") ?? ""}
            pesanGalat={galat.jenisKebutuhan}
          />
          <div>
            <label htmlFor="catatan" className={gaya.labelKolom}>
              Ceritakan kebutuhan Anda
            </label>
            <textarea
              id="catatan"
              name="catatan"
              className={gaya.areaTeks}
              required
              aria-invalid={galat.catatan !== undefined || undefined}
              aria-describedby={galat.catatan !== undefined ? "galat-catatan" : "bantuan-catatan"}
              placeholder="Untuk apa, di mana dipasang, gaya yang diinginkan…"
            />
            <p id="bantuan-catatan" className={desain.keterangan}>
              {kodePilihan === "W02"
                ? "Misalnya, gerobak kopi untuk depan toko dengan laci, tempat galon, dan ruang untuk mesin kopi."
                : "Sebutkan penggunaan, lokasi, dan fitur yang Anda perlukan."}
            </p>
            {galat.catatan !== undefined ? <p id="galat-catatan" className={gaya.pesanGalat}>{galat.catatan}</p> : null}
          </div>
          <fieldset className={desain.spesifikasi}>
            <legend>Spesifikasi <span>(opsional)</span></legend>
            <div className={gaya.duaKolom}>
              <KolomTeks label="Ukuran" name="ukuran" petunjuk="mis. 120 × 60 cm" pesanGalat={galat.ukuran} />
              <KolomTeks label="Jumlah" name="jumlah" inputMode="numeric" pesanGalat={galat.jumlah} />
            </div>
            <KolomTeks label="Bahan atau finishing" name="bahan" pesanGalat={galat.bahanFinishing} />
            <KolomTeks label="Tanggal dibutuhkan" name="tanggal" type="date" pesanGalat={galat.tanggalDibutuhkan} />
          </fieldset>
        </div>
      </section>

      <section className={desain.kartu} aria-labelledby="judul-referensi">
        <h2 id="judul-referensi">Referensi <span>(opsional)</span></h2>
        <p className={desain.keterangan}>Tambahkan foto, sketsa, atau logo yang membantu tim memahami kebutuhan Anda.</p>
        <label className={gaya.zonaUnggah}>
          <Ikon nama="unggah" ukuran={28} />
          <strong>Pilih berkas</strong>
          <span className={gaya.keterangan}>
            JPG, PNG, WEBP, atau PDF · maks. {profil.batasUnggah.jumlahMaksimal} berkas
            {profil.batasUnggah.ukuranMaksimalByte !== null ? `, ${teksUkuran(profil.batasUnggah.ukuranMaksimalByte)} per berkas` : ""}
          </span>
          <input
            type="file"
            multiple
            accept={profil.batasUnggah.tipeDiizinkan.join(",")}
            onChange={(e) => {
              pilihBerkas(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {galatBerkas.map((g) => (
          <p key={g} className={gaya.pesanGalat} role="alert">
            {g}
          </p>
        ))}
        {berkas.length > 0 ? (
          <ul className={gaya.daftarBerkas}>
            {berkas.map((b, i) => (
              <li key={`${b.name}-${String(i)}`}>
                <span>{b.name}</span>
                <button type="button" className={gaya.chip} onClick={() => { setBerkas(berkas.filter((_, j) => j !== i)); }}>
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className={desain.kartu} aria-labelledby="judul-kontak-penawaran">
        <h2 id="judul-kontak-penawaran">Kontak dan pengambilan</h2>
        <div className={gaya.form}>
          <KolomTeks label="Nama lengkap" name="nama" autoComplete="name" required pesanGalat={galat["pelanggan.nama"]} />
          <div className={gaya.duaKolom}>
            <KolomTeks label="Nomor WhatsApp" name="whatsapp" type="tel" inputMode="tel" required pesanGalat={galat["pelanggan.whatsapp"]} />
            <KolomTeks label="Email (opsional)" name="email" type="email" pesanGalat={galat["pelanggan.email"]} />
          </div>
          <div className={gaya.pilihanRadio}>
            <label className={gaya.opsiRadio}>
              <input type="radio" name="ambil" checked={caraAmbil === "AMBIL_DI_TEMPAT"} onChange={() => { setCaraAmbil("AMBIL_DI_TEMPAT"); }} />
              <span>
                <strong>Ambil di tempat</strong>
              </span>
            </label>
            <label className={gaya.opsiRadio}>
              <input
                type="radio"
                name="ambil"
                checked={caraAmbil === "KIRIM"}
                disabled={!profil.pengambilan.kirim}
                onChange={() => { setCaraAmbil("KIRIM"); }}
              />
              <span>
                <strong>Dikirim atau dipasang di lokasi</strong>
                {profil.pengambilan.kirim ? null : (
                  <span className={gaya.keterangan}>
                    {" "}
                    <BelumDiatur teks="Area kirim belum diatur" /> — bisa dibahas di penawaran.
                  </span>
                )}
              </span>
            </label>
          </div>
        </div>
      </section>

      <section className={desain.kartu} aria-labelledby="judul-kirim">
        <h2 id="judul-kirim">Tinjau dan kirim</h2>
        <div className={gaya.form}>
          <label className={gaya.centang}>
            <input
              type="checkbox"
              name="setuju"
              value="ya"
              required
              aria-invalid={galat.setujuSyarat !== undefined || undefined}
              aria-describedby={galat.setujuSyarat !== undefined ? "galat-setuju" : undefined}
            />
            <span>
              Saya menyetujui <Link href="/toko/bantuan">syarat dan kebijakan privasi</Link>.
            </span>
          </label>
          {galat.setujuSyarat !== undefined ? <p id="galat-setuju" className={gaya.pesanGalat}>{galat.setujuSyarat}</p> : null}
          <label className={gaya.centang}>
            <input type="checkbox" name="promosi" value="ya" />
            <span className={gaya.keterangan}>Saya mau menerima info promo dari DAD. Tidak wajib.</span>
          </label>
          {Object.keys(galat).length > 0 ? (
            <div className={gaya.gagal} role="alert">
              <span aria-hidden="true">!</span>
              <div>Periksa kembali isian yang ditandai.</div>
            </div>
          ) : null}
          <TombolUtama className={desain.kirim} type="submit" memuat={mengirim} nonaktif={luring} alasanNonaktif="Sambungkan internet untuk mengirim.">
            Kirim permintaan
          </TombolUtama>
        </div>
      </section>
    </form>
  );
}
