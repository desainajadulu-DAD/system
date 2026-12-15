"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolIkon, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { teksRupiah } from "@/komponen/format-rupiah";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { aksiBuatPenawaran, aksiUbahPenawaran } from "./aksi-penawaran";
import {
  barisKosong,
  buangGalat,
  bpKePersen,
  isianPenawaranDari,
  isianPenawaranDariInquiry,
  kunciBaris,
  periksaPenawaran,
  pratinjauHitung,
  terminKosong,
  totalPersenBp,
  type GalatIsian,
  type Inquiry,
  type IsianBaris,
  type IsianPenawaran,
  type IsianTermin,
  type JenisDiskonIsian,
  type Jalur,
  type Penawaran,
} from "./_data/formulir-penawaran";
import { LABEL_JALUR } from "./_data/label-penawaran";
import { BagianFormulir, KolomArea } from "./KolomArea";
import gaya from "./formulir.module.css";

const OPSI_JALUR = [
  { nilai: "CETAK", label: LABEL_JALUR.CETAK },
  { nilai: "PROYEK", label: LABEL_JALUR.PROYEK },
];
const OPSI_DISKON: { nilai: JenisDiskonIsian; label: string }[] = [
  { nilai: "TIDAK", label: "Tidak ada" },
  { nilai: "PERSEN", label: "Persen" },
  { nilai: "NOMINAL", label: "Nominal" },
];

/** Sumber formulir: susun dari inquiry (versi 1) atau ubah versi draf penawaran. */
export type SumberFormPenawaran = { jenis: "susun"; inquiry: Inquiry } | { jenis: "ubah"; penawaran: Penawaran };

function BarisHarga({
  baris,
  indeks,
  galat,
  bolehHapus,
  onUbah,
  onHapus,
}: {
  baris: IsianBaris;
  indeks: number;
  galat: GalatIsian;
  bolehHapus: boolean;
  onUbah: (ubahan: Partial<IsianBaris>) => void;
  onHapus: () => void;
}): ReactNode {
  const g = (kolom: string): string | undefined => galat[`baris.${String(indeks)}.${kolom}`];
  const nomor = String(indeks + 1);
  const jumlah = Number(baris.jumlah);
  const subtotal = baris.harga !== null && Number.isInteger(jumlah) ? baris.harga * jumlah : null;
  return (
    <li className={gaya.barisKartu} data-testid="baris-harga">
      <div className={gaya.kepalaBaris}>
        <strong>Baris {nomor}</strong>
        {baris.itemInquiryId === null ? <span className={gaya.lencana}>Tambahan</span> : <span className={gaya.lencana}>Dari inquiry</span>}
        {baris.kodeProduk === null ? null : <span className={gaya.lencana}>Katalog {baris.kodeProduk}</span>}
        <span className={gaya.subtotalBaris} aria-label={`Subtotal baris ${nomor}`}>
          {subtotal === null ? "—" : teksRupiah(subtotal)}
        </span>
        <TombolIkon ikon="tutup" label={`Hapus baris ${nomor}`} nonaktif={!bolehHapus} onClick={onHapus} />
      </div>
      <div className={gaya.kisiBaris}>
        <KolomPilihan
          label="Jalur"
          opsi={OPSI_JALUR}
          value={baris.jalur}
          nonaktif={baris.itemInquiryId !== null || baris.kodeProduk !== null}
          alasanNonaktif="Dari inquiry."
          onChange={(e) => {
            onUbah({ jalur: e.target.value as Jalur });
          }}
        />
        <KolomTeks
          label="Deskripsi"
          maxLength={300}
          value={baris.deskripsi}
          pesanGalat={g("deskripsi")}
          onChange={(e) => {
            onUbah({ deskripsi: e.target.value });
          }}
        />
        <KolomTeks
          label="Spesifikasi (opsional)"
          maxLength={500}
          value={baris.spesifikasi}
          pesanGalat={g("spesifikasi")}
          onChange={(e) => {
            onUbah({ spesifikasi: e.target.value });
          }}
        />
      </div>
      <div className={gaya.kisiAngka}>
        <KolomTeks
          label="Lebar (cm)"
          inputMode="numeric"
          value={baris.lebar}
          pesanGalat={g("ukuran.lebarCm")}
          onChange={(e) => {
            onUbah({ lebar: e.target.value });
          }}
        />
        <KolomTeks
          label="Tinggi (cm)"
          inputMode="numeric"
          value={baris.tinggi}
          pesanGalat={g("ukuran.tinggiCm")}
          onChange={(e) => {
            onUbah({ tinggi: e.target.value });
          }}
        />
        <KolomTeks
          label="Jumlah"
          inputMode="numeric"
          value={baris.jumlah}
          pesanGalat={g("jumlah")}
          onChange={(e) => {
            onUbah({ jumlah: e.target.value });
          }}
        />
        <KolomTeks
          label="Satuan"
          maxLength={30}
          value={baris.satuan}
          pesanGalat={g("satuan")}
          onChange={(e) => {
            onUbah({ satuan: e.target.value });
          }}
        />
        <KolomRupiah
          label="Harga satuan"
          nilai={baris.harga}
          pesanGalat={g("hargaSatuanRp")}
          keterangan={baris.harga !== null && baris.harga === baris.hargaAwal && baris.sumberAwal === "KATALOG" ? "Harga katalog" : undefined}
          onNilaiBerubah={(harga) => {
            onUbah({ harga });
          }}
        />
      </div>
    </li>
  );
}

function BarisTermin({
  termin,
  indeks,
  nominal,
  galat,
  bolehHapus,
  onUbah,
  onHapus,
}: {
  termin: IsianTermin;
  indeks: number;
  nominal: number | undefined;
  galat: GalatIsian;
  bolehHapus: boolean;
  onUbah: (ubahan: Partial<IsianTermin>) => void;
  onHapus: () => void;
}): ReactNode {
  const g = (kolom: string): string | undefined => galat[`termin.${String(indeks)}.${kolom}`];
  const nomor = String(indeks + 1);
  return (
    <li className={gaya.barisTermin} data-testid="baris-termin">
      <KolomTeks
        label={`Termin ${nomor}`}
        maxLength={60}
        value={termin.nama}
        pesanGalat={g("nama")}
        onChange={(e) => {
          onUbah({ nama: e.target.value });
        }}
      />
      <KolomTeks
        label="Persen (%)"
        inputMode="decimal"
        value={termin.persen}
        pesanGalat={g("persenBp")}
        keterangan={nominal === undefined ? undefined : teksRupiah(nominal)}
        onChange={(e) => {
          onUbah({ persen: e.target.value });
        }}
      />
      <KolomTeks
        label="Syarat (opsional)"
        maxLength={500}
        value={termin.syarat}
        pesanGalat={g("syarat")}
        onChange={(e) => {
          onUbah({ syarat: e.target.value });
        }}
      />
      <label className={gaya.centang}>
        <input
          type="checkbox"
          checked={termin.wajibFotoBukti}
          onChange={(e) => {
            onUbah({ wajibFotoBukti: e.target.checked });
          }}
        />
        Wajib foto bukti
      </label>
      <TombolIkon ikon="tutup" label={`Hapus termin ${nomor}`} nonaktif={!bolehHapus} onClick={onHapus} />
    </li>
  );
}

/**
 * Formulir susun dan ubah penawaran web (TASK-042c; PNW-02 sampai PNW-05). Ringkasan di samping memakai rumus
 * hitung server (`hitungPenawaran`), jadi angka yang terlihat sama dengan yang tersimpan. Diskon diajukan ke
 * persetujuan oleh server menurut batas yang ditetapkan Owner; layar tidak menebak batasnya.
 */
export function FormPenawaran({ sumber }: { sumber: SumberFormPenawaran }): ReactNode {
  const [awal] = useState(() => (sumber.jenis === "susun" ? isianPenawaranDariInquiry(sumber.inquiry) : isianPenawaranDari(sumber.penawaran)));
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<GalatIsian>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  const [kunciIdempotensi] = useState(() => crypto.randomUUID());
  const { tampilkan } = useSnackbar();
  const kotor = !tersimpan && JSON.stringify(isian) !== JSON.stringify(awal);
  const { dialog, keluar } = useJagaPerubahan({ kotor });
  const kembaliKe =
    sumber.jenis === "susun" ? `/penawaran/inquiry/${encodeURIComponent(sumber.inquiry.id)}` : `/penawaran/${encodeURIComponent(sumber.penawaran.id)}`;
  const hitung = pratinjauHitung(isian);
  const persenTermin = totalPersenBp(isian.termin);
  const jalurInquiry = sumber.jenis === "susun" ? sumber.inquiry.jalur : [...new Set(sumber.penawaran.baris.map((b) => b.jalur))];

  function ubah(ubahan: Partial<IsianPenawaran>): void {
    setIsian((lama) => ({ ...lama, ...ubahan }));
    const kunciUbah = Object.keys(ubahan).map((u) => (u === "biaya" ? "biayaTambahan" : u));
    setGalat((lama) => buangGalat(lama, (k) => kunciUbah.some((u) => k === u || k.startsWith(`${u}.`))));
  }

  function ubahDaftar<K extends "baris" | "termin">(kunci: K, indeks: number, ubahan: Partial<IsianPenawaran[K][number]>): void {
    setIsian((lama) => ({ ...lama, [kunci]: lama[kunci].map((x, n) => (n === indeks ? { ...x, ...ubahan } : x)) }));
    setGalat((lama) => buangGalat(lama, (k) => k === kunci || k.startsWith(`${kunci}.${String(indeks)}.`)));
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const hasil = periksaPenawaran(isian);
    setGalatUmum(null);
    if (hasil.galat !== null) {
      setGalat(hasil.galat);
      setGalatUmum("Periksa kolom yang ditandai.");
      return;
    }
    setGalat({});
    mulai(async () => {
      const jawab =
        sumber.jenis === "susun"
          ? await aksiBuatPenawaran({ kunciIdempotensi, inquiryId: sumber.inquiry.id, isi: hasil.isi })
          : await aksiUbahPenawaran(sumber.penawaran.id, { versiData: sumber.penawaran.versiData, isi: hasil.isi });
      if (!jawab.ok) {
        setGalatUmum(jawab.galat.pesan);
        return;
      }
      setTersimpan(true);
      tampilkan({ pesan: sumber.jenis === "susun" ? `Draf ${jawab.data.nomor} tersimpan.` : "Perubahan draf tersimpan." });
      keluar(`/penawaran/${encodeURIComponent(jawab.data.id)}`);
    });
  }

  const d = isian.diskon;
  return (
    <form
      className={gaya.tataPenawaran}
      onSubmit={simpan}
      noValidate
      aria-label={sumber.jenis === "susun" ? `Susun penawaran untuk ${sumber.inquiry.nomor}` : `Ubah draf ${sumber.penawaran.nomor}`}
    >
      <div className={gaya.formulir}>
        <BagianFormulir judul="Item dan harga">
          {galat.baris === undefined ? null : (
            <p className={gaya.galatKolom} role="alert">
              {galat.baris}
            </p>
          )}
          <ol className={gaya.daftarBaris}>
            {isian.baris.map((b, i) => (
              <BarisHarga
                key={b.kunci}
                baris={b}
                indeks={i}
                galat={galat}
                bolehHapus={isian.baris.length > 1}
                onUbah={(ubahan) => {
                  ubahDaftar("baris", i, ubahan);
                }}
                onHapus={() => {
                  ubah({ baris: isian.baris.filter((_, n) => n !== i) });
                }}
              />
            ))}
          </ol>
          <TombolTeks
            type="button"
            ikon="tambah"
            nonaktif={isian.baris.length >= 50}
            alasanNonaktif="Paling banyak 50 baris."
            onClick={() => {
              ubah({ baris: [...isian.baris, barisKosong(jalurInquiry.at(0) ?? "CETAK")] });
            }}
          >
            Tambah baris
          </TombolTeks>
        </BagianFormulir>

        <BagianFormulir judul="Biaya tambahan">
          <p className={gaya.keterangan}>Misalnya ongkos pasang atau kirim. Masuk ke subtotal sebelum diskon.</p>
          {isian.biaya.length === 0 ? null : (
            <ol className={gaya.daftarBaris}>
              {isian.biaya.map((b, i) => (
                <li key={b.kunci} className={gaya.barisBiaya} data-testid="baris-biaya">
                  <KolomTeks
                    label={`Biaya ${String(i + 1)}`}
                    maxLength={150}
                    value={b.deskripsi}
                    pesanGalat={galat[`biayaTambahan.${String(i)}.deskripsi`] === undefined ? undefined : "Tulis deskripsi biaya minimal 2 huruf."}
                    onChange={(e) => {
                      ubah({ biaya: isian.biaya.map((x, n) => (n === i ? { ...x, deskripsi: e.target.value } : x)) });
                    }}
                  />
                  <KolomRupiah
                    label="Nominal"
                    nilai={b.nominal}
                    pesanGalat={galat[`biayaTambahan.${String(i)}.nominalRp`]}
                    onNilaiBerubah={(nominal) => {
                      ubah({ biaya: isian.biaya.map((x, n) => (n === i ? { ...x, nominal } : x)) });
                    }}
                  />
                  <TombolIkon
                    ikon="tutup"
                    label={`Hapus biaya ${String(i + 1)}`}
                    onClick={() => {
                      ubah({ biaya: isian.biaya.filter((_, n) => n !== i) });
                    }}
                  />
                </li>
              ))}
            </ol>
          )}
          <TombolTeks
            type="button"
            ikon="tambah"
            nonaktif={isian.biaya.length >= 10}
            alasanNonaktif="Paling banyak 10 biaya tambahan."
            onClick={() => {
              ubah({ biaya: [...isian.biaya, { kunci: kunciBaris(), deskripsi: "", nominal: null }] });
            }}
          >
            Tambah biaya
          </TombolTeks>
        </BagianFormulir>

        <BagianFormulir judul="Diskon">
          <fieldset className={gaya.kelompokCentang}>
            <legend>Jenis diskon</legend>
            {OPSI_DISKON.map((o) => (
              <label key={o.nilai} className={gaya.centang}>
                <input
                  type="radio"
                  name="jenis-diskon"
                  value={o.nilai}
                  checked={d.jenis === o.nilai}
                  onChange={() => {
                    ubah({ diskon: { ...d, jenis: o.nilai } });
                  }}
                />
                {o.label}
              </label>
            ))}
          </fieldset>
          {d.jenis === "TIDAK" ? null : (
            <>
              <div className={gaya.kisiDua}>
                {d.jenis === "PERSEN" ? (
                  <KolomTeks
                    label="Diskon (%)"
                    inputMode="decimal"
                    value={d.persen}
                    pesanGalat={galat["diskon.nilaiBp"] ?? galat.diskon}
                    onChange={(e) => {
                      ubah({ diskon: { ...d, persen: e.target.value } });
                    }}
                  />
                ) : (
                  <KolomRupiah
                    label="Diskon (Rp)"
                    nilai={d.nominal}
                    pesanGalat={galat["diskon.nominalRp"] ?? galat.diskon}
                    onNilaiBerubah={(nominal) => {
                      ubah({ diskon: { ...d, nominal } });
                    }}
                  />
                )}
                <KolomTeks
                  label="Alasan diskon"
                  maxLength={300}
                  value={d.alasan}
                  pesanGalat={galat["diskon.alasan"]}
                  onChange={(e) => {
                    ubah({ diskon: { ...d, alasan: e.target.value } });
                  }}
                />
              </div>
              <p className={gaya.catatanPeringatan}>Diskon di atas batas yang ditetapkan Owner diajukan ke persetujuan sebelum penawaran bisa dikirim.</p>
            </>
          )}
        </BagianFormulir>

        <BagianFormulir
          judul="Termin pembayaran"
          aksi={
            <span className={persenTermin === 10_000 ? gaya.lencanaBaik : gaya.lencanaBuruk} role="status" data-testid="total-termin">
              Total {bpKePersen(persenTermin)}%
            </span>
          }
        >
          {galat.termin === undefined ? null : (
            <p className={gaya.galatKolom} role="alert">
              {galat.termin}
            </p>
          )}
          <ol className={gaya.daftarBaris}>
            {isian.termin.map((t, i) => (
              <BarisTermin
                key={t.kunci}
                termin={t}
                indeks={i}
                nominal={persenTermin === 10_000 ? hitung.terminRp[i] : undefined}
                galat={galat}
                bolehHapus={isian.termin.length > 1}
                onUbah={(ubahan) => {
                  ubahDaftar("termin", i, ubahan);
                }}
                onHapus={() => {
                  ubah({ termin: isian.termin.filter((_, n) => n !== i) });
                }}
              />
            ))}
          </ol>
          <TombolTeks
            type="button"
            ikon="tambah"
            nonaktif={isian.termin.length >= 10}
            alasanNonaktif="Paling banyak 10 termin."
            onClick={() => {
              ubah({ termin: [...isian.termin, terminKosong()] });
            }}
          >
            Tambah termin
          </TombolTeks>
        </BagianFormulir>

        <BagianFormulir judul="Ketentuan">
          <div className={gaya.kisiDua}>
            <KolomTeks
              label="Berlaku sampai"
              type="date"
              value={isian.berlakuSampai}
              pesanGalat={galat.berlakuSampai}
              keterangan="Wajib diisi sebelum penawaran dikirim."
              onChange={(e) => {
                ubah({ berlakuSampai: e.target.value });
              }}
            />
            <KolomTeks
              label="Estimasi pengerjaan (opsional)"
              maxLength={500}
              value={isian.ketentuan.estimasi}
              onChange={(e) => {
                ubah({ ketentuan: { ...isian.ketentuan, estimasi: e.target.value } });
              }}
            />
            <KolomTeks
              label="Jatah revisi (opsional)"
              inputMode="numeric"
              value={isian.ketentuan.jatahRevisi}
              pesanGalat={galat["ketentuan.jatahRevisi"]}
              keterangan="Kosongkan untuk memakai jatah bawaan per jalur dari pengaturan."
              onChange={(e) => {
                ubah({ ketentuan: { ...isian.ketentuan, jatahRevisi: e.target.value } });
              }}
            />
            <KolomTeks
              label="Garansi (opsional)"
              maxLength={500}
              value={isian.ketentuan.garansi}
              onChange={(e) => {
                ubah({ ketentuan: { ...isian.ketentuan, garansi: e.target.value } });
              }}
            />
          </div>
          <KolomTeks
            label="Pengecualian (opsional)"
            maxLength={500}
            value={isian.ketentuan.pengecualian}
            onChange={(e) => {
              ubah({ ketentuan: { ...isian.ketentuan, pengecualian: e.target.value } });
            }}
          />
          <KolomTeks
            label="Ketentuan pembatalan (opsional)"
            maxLength={500}
            value={isian.ketentuan.pembatalan}
            keterangan="Kosongkan untuk memakai ketentuan bawaan: DP tidak dikembalikan bila pesanan dibatalkan pelanggan."
            onChange={(e) => {
              ubah({ ketentuan: { ...isian.ketentuan, pembatalan: e.target.value } });
            }}
          />
          <KolomArea
            label="Catatan untuk pelanggan (opsional)"
            rows={3}
            maxLength={500}
            value={isian.catatan}
            pesanGalat={galat.catatan}
            onChange={(e) => {
              ubah({ catatan: e.target.value });
            }}
          />
        </BagianFormulir>
      </div>

      <aside className={gaya.kolomRingkasan} aria-label="Ringkasan penawaran">
        <section className={gaya.bagian}>
          <h2 className={gaya.judulRingkasan}>Ringkasan</h2>
          <dl className={gaya.ringkasan}>
            <div>
              <dt>Item</dt>
              <dd>{teksRupiah(hitung.subtotalRp - hitung.biayaRp)}</dd>
            </div>
            <div>
              <dt>Biaya tambahan</dt>
              <dd>{teksRupiah(hitung.biayaRp)}</dd>
            </div>
            <div>
              <dt>Diskon</dt>
              <dd className={gaya.angkaDiskon}>{hitung.diskonRp === 0 ? teksRupiah(0) : `− ${teksRupiah(hitung.diskonRp)}`}</dd>
            </div>
            <div className={gaya.barisTotal}>
              <dt>Total</dt>
              <dd data-testid="total-penawaran">{teksRupiah(hitung.totalRp)}</dd>
            </div>
          </dl>
          {persenTermin === 10_000 ? (
            <ul className={gaya.daftarTerminRingkas} aria-label="Nominal termin">
              {isian.termin.map((t, i) => (
                <li key={t.kunci}>
                  <span>
                    {t.nama === "" ? `Termin ${String(i + 1)}` : t.nama} ({t.persen}%)
                  </span>
                  <span>{teksRupiah(hitung.terminRp[i] ?? 0)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={gaya.catatanPeringatan}>Nominal termin tampil setelah total persen 100%.</p>
          )}
          {galatUmum === null ? null : (
            <p className={gaya.galatKolom} role="alert">
              {galatUmum}
            </p>
          )}
          <div className={gaya.tindakanRingkasan}>
            <TombolUtama type="submit" memuat={menyimpan}>
              Simpan draf
            </TombolUtama>
            <Link href={kembaliKe} className={gaya.tautanBatal}>
              Batal
            </Link>
          </div>
          <p className={gaya.keterangan}>Draf belum terkirim ke pelanggan. Kirim dari halaman rincian penawaran.</p>
        </section>
      </aside>
      {dialog}
    </form>
  );
}
