"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolIkon, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import type { SumberPelanggan } from "@/kontrak/pelanggan/kontrak";
import { LABEL_SUMBER_PELANGGAN, opsiDari } from "../pelanggan/_data/label-pelanggan";
import { aksiBuatInquiry, aksiCariPelanggan, aksiUbahInquiry, type PilihanPelanggan } from "./aksi-penawaran";
import {
  buangGalat,
  itemInquiryKosong,
  isianInquiryAwal,
  periksaInquiry,
  type GalatIsian,
  type Inquiry,
  type IsianInquiry,
  type IsianItemInquiry,
  type Jalur,
} from "./_data/formulir-penawaran";
import { LABEL_JALUR } from "./_data/label-penawaran";
import { BagianFormulir, KolomArea } from "./KolomArea";
import gaya from "./formulir.module.css";

const OPSI_KANAL = [{ nilai: "", label: "Pilih kanal masuk" }, ...opsiDari(LABEL_SUMBER_PELANGGAN)];
const OPSI_JALUR = [
  { nilai: "CETAK", label: LABEL_JALUR.CETAK },
  { nilai: "PROYEK", label: LABEL_JALUR.PROYEK },
];
const MAKS_ITEM = 50;

/** Pilih pelanggan dengan mencari nama, usaha, atau nomor WhatsApp; hasil dari repositori pelanggan. */
function PilihPelanggan({
  terpilih,
  bolehGanti,
  pesanGalat,
  onPilih,
}: {
  terpilih: IsianInquiry["pelanggan"];
  bolehGanti: boolean;
  pesanGalat?: string;
  onPilih: (p: IsianInquiry["pelanggan"]) => void;
}): ReactNode {
  const [kata, setKata] = useState("");
  const [hasil, setHasil] = useState<PilihanPelanggan[] | null>(null);
  const [galatCari, setGalatCari] = useState<string | null>(null);
  const [mencari, mulai] = useTransition();
  const kataTerakhir = useRef("");

  function cari(teks: string): void {
    setKata(teks);
    kataTerakhir.current = teks;
    if (teks.trim().length < 2) {
      setHasil(null);
      return;
    }
    mulai(async () => {
      const jawab = await aksiCariPelanggan(teks);
      if (kataTerakhir.current !== teks) return;
      setGalatCari(jawab.ok ? null : jawab.galat.pesan);
      setHasil(jawab.ok ? jawab.data : []);
    });
  }

  if (terpilih !== null) {
    return (
      <div className={gaya.pelangganTerpilih} data-testid="pelanggan-terpilih">
        <span className={gaya.inisial} aria-hidden="true">
          {terpilih.nama.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <strong>{terpilih.nama}</strong>
          {terpilih.namaUsaha === null ? null : <span className={gaya.keterangan}> · {terpilih.namaUsaha}</span>}
        </div>
        {bolehGanti ? (
          <TombolTeks
            type="button"
            onClick={() => {
              onPilih(null);
            }}
          >
            Ganti
          </TombolTeks>
        ) : (
          <span className={gaya.keterangan}>Pelanggan tidak bisa diganti setelah inquiry tercatat.</span>
        )}
      </div>
    );
  }

  return (
    <div className={gaya.cariPelanggan}>
      <KolomTeks
        label="Cari pelanggan"
        petunjuk="Nama, usaha, atau nomor WhatsApp"
        type="search"
        autoComplete="off"
        value={kata}
        memuat={mencari}
        pesanGalat={pesanGalat ?? galatCari ?? undefined}
        keterangan="Ketik minimal 2 huruf. Pelanggan baru ditambahkan di menu Pelanggan."
        onChange={(e) => {
          cari(e.target.value);
        }}
      />
      {hasil === null ? null : hasil.length === 0 ? (
        <p className={gaya.keterangan} role="status">
          Tidak ada pelanggan yang cocok. <Link href="/pelanggan/baru">Tambah pelanggan baru</Link>
        </p>
      ) : (
        <ul className={gaya.hasilCari} aria-label="Hasil pencarian pelanggan">
          {hasil.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onPilih({ id: p.id, nama: p.nama, namaUsaha: p.namaUsaha });
                }}
              >
                <strong>{p.nama}</strong>
                <span>{[p.namaUsaha, p.whatsapp].filter((x) => x !== null).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BarisItem({
  item,
  indeks,
  jalurInquiry,
  galat,
  bolehHapus,
  onUbah,
  onHapus,
}: {
  item: IsianItemInquiry;
  indeks: number;
  jalurInquiry: Jalur[];
  galat: GalatIsian;
  bolehHapus: boolean;
  onUbah: (ubahan: Partial<IsianItemInquiry>) => void;
  onHapus: () => void;
}): ReactNode {
  const g = (kolom: string): string | undefined => galat[`item.${String(indeks)}.${kolom}`];
  const nomor = String(indeks + 1);
  return (
    <li className={gaya.barisKartu} data-testid="baris-item">
      <div className={gaya.kepalaBaris}>
        <strong>Item {nomor}</strong>
        {item.kodeProduk === null ? null : <span className={gaya.lencana}>Katalog {item.kodeProduk}</span>}
        <TombolIkon ikon="tutup" label={`Hapus item ${nomor}`} nonaktif={!bolehHapus} onClick={onHapus} />
      </div>
      <div className={gaya.kisiItem}>
        <KolomPilihan
          label="Jalur"
          opsi={OPSI_JALUR.filter((o) => jalurInquiry.includes(o.nilai as Jalur) || o.nilai === item.jalur)}
          value={item.jalur}
          pesanGalat={g("jalur")}
          onChange={(e) => {
            onUbah({ jalur: e.target.value as Jalur });
          }}
        />
        <KolomTeks
          label="Deskripsi"
          maxLength={300}
          value={item.deskripsi}
          pesanGalat={g("deskripsi")}
          onChange={(e) => {
            onUbah({ deskripsi: e.target.value });
          }}
        />
        <KolomTeks
          label="Lebar (cm)"
          inputMode="numeric"
          value={item.lebar}
          pesanGalat={g("ukuran.lebarCm")}
          onChange={(e) => {
            onUbah({ lebar: e.target.value });
          }}
        />
        <KolomTeks
          label="Tinggi (cm)"
          inputMode="numeric"
          value={item.tinggi}
          pesanGalat={g("ukuran.tinggiCm")}
          onChange={(e) => {
            onUbah({ tinggi: e.target.value });
          }}
        />
        <KolomTeks
          label="Jumlah"
          inputMode="numeric"
          value={item.jumlah}
          pesanGalat={g("jumlah")}
          onChange={(e) => {
            onUbah({ jumlah: e.target.value });
          }}
        />
        <KolomTeks
          label="Satuan"
          petunjuk="lembar, unit, m²"
          maxLength={30}
          value={item.satuan}
          pesanGalat={g("satuan")}
          onChange={(e) => {
            onUbah({ satuan: e.target.value });
          }}
        />
      </div>
      <KolomTeks
        label="Catatan (opsional)"
        petunjuk="Bahan, finishing, warna"
        maxLength={500}
        value={item.catatan}
        pesanGalat={g("catatan")}
        onChange={(e) => {
          onUbah({ catatan: e.target.value });
        }}
      />
    </li>
  );
}

/**
 * Formulir inquiry web (TASK-042c; PSN-10, PNW-01): pelanggan, kanal, jalur, kebutuhan, item tanpa harga, dan
 * survei lokasi untuk Jalur Proyek. Diperiksa dengan skema kontrak yang sama dengan server sebelum dikirim.
 */
export function FormInquiry({ inquiry }: { inquiry: Inquiry | null }): ReactNode {
  const [awal] = useState(() => isianInquiryAwal(inquiry));
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<GalatIsian>({});
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const [menyimpan, mulai] = useTransition();
  // Satu kunci per formulir: tombol simpan yang tertekan dua kali tidak mencatat inquiry ganda.
  const [kunciIdempotensi] = useState(() => crypto.randomUUID());
  const { tampilkan } = useSnackbar();
  const kotor = !tersimpan && JSON.stringify(isian) !== JSON.stringify(awal);
  const { dialog, keluar } = useJagaPerubahan({ kotor });
  const kembaliKe = inquiry === null ? "/penawaran" : `/penawaran/inquiry/${encodeURIComponent(inquiry.id)}`;
  const proyek = isian.jalur.includes("PROYEK");

  function ubah(ubahan: Partial<IsianInquiry>): void {
    setIsian((lama) => ({ ...lama, ...ubahan }));
    setGalat((lama) => buangGalat(lama, (k) => k in ubahan));
  }

  function ubahItem(indeks: number, ubahan: Partial<IsianItemInquiry>): void {
    setIsian((lama) => ({ ...lama, item: lama.item.map((i, n) => (n === indeks ? { ...i, ...ubahan } : i)) }));
    setGalat((lama) => buangGalat(lama, (k) => k === "item" || k.startsWith(`item.${String(indeks)}.`)));
  }

  function aturJalur(jalur: Jalur, aktif: boolean): void {
    const baru = aktif ? [...new Set([...isian.jalur, jalur])].toSorted() : isian.jalur.filter((j) => j !== jalur);
    // Item yang jalurnya dilepas pindah ke jalur yang tersisa agar tidak tertolak "jalur item".
    const sisa = baru.at(0);
    ubah({ jalur: baru, item: sisa === undefined ? isian.item : isian.item.map((i) => (baru.includes(i.jalur) ? i : { ...i, jalur: sisa })) });
  }

  function simpan(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const hasil = periksaInquiry(isian);
    setGalatUmum(null);
    if (hasil.galat !== null) {
      setGalat(hasil.galat);
      setGalatUmum("Periksa kolom yang ditandai.");
      return;
    }
    setGalat({});
    const pelangganId = isian.pelanggan?.id ?? "";
    mulai(async () => {
      const jawab =
        inquiry === null
          ? await aksiBuatInquiry({ kunciIdempotensi, pelangganId, ...hasil.isi })
          : await aksiUbahInquiry(inquiry.id, { versiData: inquiry.versi, ...hasil.isi });
      if (!jawab.ok) {
        setGalatUmum(jawab.galat.pesan);
        return;
      }
      setTersimpan(true);
      tampilkan({ pesan: inquiry === null ? `Inquiry ${jawab.data.nomor} tercatat.` : "Perubahan inquiry tersimpan." });
      keluar(`/penawaran/inquiry/${encodeURIComponent(jawab.data.id)}`);
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={simpan} noValidate aria-label={inquiry === null ? "Inquiry baru" : `Ubah inquiry ${inquiry.nomor}`}>
      <BagianFormulir nomor={1} judul="Pelanggan">
        <PilihPelanggan
          terpilih={isian.pelanggan}
          bolehGanti={inquiry === null}
          pesanGalat={galat.pelanggan}
          onPilih={(pelanggan) => {
            ubah({ pelanggan });
          }}
        />
      </BagianFormulir>

      <BagianFormulir nomor={2} judul="Kebutuhan">
        <div className={gaya.kisiDua}>
          <KolomPilihan
            label="Kanal masuk"
            opsi={OPSI_KANAL}
            value={isian.kanal}
            pesanGalat={galat.kanal}
            onChange={(e) => {
              ubah({ kanal: e.target.value as SumberPelanggan | "" });
            }}
          />
          <KolomTeks
            label="Tenggat (opsional)"
            type="date"
            value={isian.tenggat}
            pesanGalat={galat.tenggat}
            onChange={(e) => {
              ubah({ tenggat: e.target.value });
            }}
          />
        </div>
        <fieldset className={gaya.kelompokCentang} aria-describedby={galat.jalur === undefined ? undefined : "galat-jalur"}>
          <legend>Jalur</legend>
          {OPSI_JALUR.map((o) => (
            <label key={o.nilai} className={gaya.centang}>
              <input
                type="checkbox"
                checked={isian.jalur.includes(o.nilai as Jalur)}
                onChange={(e) => {
                  aturJalur(o.nilai as Jalur, e.target.checked);
                }}
              />
              {o.label}
            </label>
          ))}
          {galat.jalur === undefined ? null : (
            <span id="galat-jalur" className={gaya.galatKolom}>
              {galat.jalur}
            </span>
          )}
        </fieldset>
        <KolomArea
          label="Kebutuhan pelanggan"
          rows={4}
          maxLength={2000}
          value={isian.kebutuhan}
          pesanGalat={galat.kebutuhan}
          keterangan="Tulis apa yang diminta pelanggan dengan kata-kata sendiri, minimal 10 huruf."
          onChange={(e) => {
            ubah({ kebutuhan: e.target.value });
          }}
        />
      </BagianFormulir>

      <BagianFormulir nomor={3} judul="Item kebutuhan tanpa harga">
        {galat.item === undefined ? null : (
          <p className={gaya.galatKolom} role="alert">
            {galat.item}
          </p>
        )}
        <ol className={gaya.daftarBaris}>
          {isian.item.map((item, i) => (
            <BarisItem
              key={item.kunci}
              item={item}
              indeks={i}
              jalurInquiry={isian.jalur}
              galat={galat}
              bolehHapus={isian.item.length > 1}
              onUbah={(ubahan) => {
                ubahItem(i, ubahan);
              }}
              onHapus={() => {
                ubah({ item: isian.item.filter((_, n) => n !== i) });
              }}
            />
          ))}
        </ol>
        <TombolTeks
          type="button"
          ikon="tambah"
          nonaktif={isian.item.length >= MAKS_ITEM}
          alasanNonaktif={`Paling banyak ${String(MAKS_ITEM)} item.`}
          onClick={() => {
            ubah({ item: [...isian.item, itemInquiryKosong(isian.jalur.at(-1) ?? "CETAK")] });
          }}
        >
          Tambah item
        </TombolTeks>
      </BagianFormulir>

      {proyek ? (
        <BagianFormulir nomor={4} judul="Survei lokasi (opsional)">
          <p className={gaya.keterangan}>Untuk Jalur Proyek. Kosongkan bila belum perlu survei; petugas ditugaskan dari aplikasi Android.</p>
          <KolomArea
            label="Alamat lokasi"
            rows={2}
            maxLength={300}
            value={isian.survei.alamat}
            pesanGalat={galat["survei.alamat"]}
            onChange={(e) => {
              ubah({ survei: { ...isian.survei, alamat: e.target.value } });
            }}
          />
          <div className={gaya.kisiDua}>
            <KolomTeks
              label="Tautan Google Maps (opsional)"
              type="url"
              maxLength={500}
              value={isian.survei.tautanMaps}
              pesanGalat={galat["survei.tautanMaps"]}
              onChange={(e) => {
                ubah({ survei: { ...isian.survei, tautanMaps: e.target.value } });
              }}
            />
            <KolomTeks
              label="Jadwal survei (WIB)"
              type="datetime-local"
              value={isian.survei.jadwal}
              pesanGalat={galat["survei.jadwal"]}
              onChange={(e) => {
                ubah({ survei: { ...isian.survei, jadwal: e.target.value } });
              }}
            />
          </div>
          <KolomTeks
            label="Catatan survei (opsional)"
            maxLength={500}
            value={isian.survei.catatan}
            pesanGalat={galat["survei.catatan"]}
            onChange={(e) => {
              ubah({ survei: { ...isian.survei, catatan: e.target.value } });
            }}
          />
          {galat.survei === undefined ? null : <p className={gaya.galatKolom}>{galat.survei}</p>}
        </BagianFormulir>
      ) : null}

      <div className={gaya.bilahAksi}>
        {galatUmum === null ? null : (
          <p className={gaya.galatKolom} role="alert">
            {galatUmum}
          </p>
        )}
        <Link href={kembaliKe} className={gaya.tautanBatal}>
          Batal
        </Link>
        <TombolUtama type="submit" memuat={menyimpan}>
          {inquiry === null ? "Simpan inquiry" : "Simpan perubahan"}
        </TombolUtama>
      </div>
      {dialog}
    </form>
  );
}
