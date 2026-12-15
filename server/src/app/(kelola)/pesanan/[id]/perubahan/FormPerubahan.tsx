"use client";

import Link from "next/link";
import { useId, useState, useTransition, type ReactNode, type SyntheticEvent } from "react";
import { DialogBerbahaya, DialogKonfirmasi } from "@/komponen/Dialog";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolUtama } from "@/komponen/Tombol";
import type { NamaIkon } from "@/komponen/ikon";
import type { PenilaianDampak, PerubahanOrder, ResponsPerubahanOrder, TindakanPerubahan } from "@/kontrak/perubahan-order/kontrak";
import { aksiCatatPerubahan, aksiTindakanPerubahan } from "../../aksi-pesanan";
import { LABEL_STATUS_PERUBAHAN, LABEL_TINDAKAN_PERUBAHAN } from "../../_data/label-perubahan";
import gp from "../../pesanan.module.css";
import gaya from "../../../pembayaran/pembayaran.module.css";
import gr from "./perubahan.module.css";

/** Pemeriksaan sisi layar untuk permintaan baru; server memeriksa ulang dengan kontrak yang sama. */
export function periksaPermintaan(teks: string): string | null {
  const t = teks.trim();
  if (t.length < 5) return "Tulis permintaan pelanggan minimal 5 huruf.";
  if (t.length > 1000) return "Permintaan paling banyak 1.000 huruf.";
  return null;
}

type KolomDampak = keyof PenilaianDampak;

/** Setiap kolom penilaian wajib diisi, paling banyak 500 huruf. */
export function periksaDampak(d: PenilaianDampak): Partial<Record<KolomDampak, string>> {
  const galat: Partial<Record<KolomDampak, string>> = {};
  for (const k of ["bahan", "jadwal", "pekerjaanBerjalan"] as const) {
    const t = d[k].trim();
    if (t === "") galat[k] = "Isi penilaian ini.";
    else if (t.length > 500) galat[k] = "Paling banyak 500 huruf.";
  }
  return galat;
}

function AreaTeks({
  label,
  nilai,
  onUbah,
  galat,
  keterangan,
  maks,
  baris = 3,
}: {
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
  galat: string | undefined;
  keterangan: string;
  maks: number;
  baris?: number;
}): ReactNode {
  const id = useId();
  return (
    <div className={gp.formCatatan}>
      <label htmlFor={id} className={gp.labelArea}>
        {label}
      </label>
      <textarea
        id={id}
        className={gaya.areaTeks}
        rows={baris}
        maxLength={maks}
        value={nilai}
        aria-invalid={galat !== undefined || undefined}
        aria-describedby={`${id}-bawah`}
        onChange={(e) => {
          onUbah(e.currentTarget.value);
        }}
      />
      <span id={`${id}-bawah`} className={galat === undefined ? gp.samar : gp.pesanGalat}>
        {galat ?? keterangan}
      </span>
    </div>
  );
}

function GalatServer({ pesan }: { pesan: string | null }): ReactNode {
  return pesan === null ? null : (
    <p role="alert" className={gp.pesanGalat}>
      {pesan}
    </p>
  );
}

/** Mencatat permintaan baru dari pelanggan. */
function Catat({ r }: { r: ResponsPerubahanOrder }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [teks, setTeks] = useState("");
  const [galat, setGalat] = useState<string | undefined>(undefined);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const g = periksaPermintaan(teks);
    setGalat(g ?? undefined);
    if (g !== null) return;
    mulai(async () => {
      const hasil = await aksiCatatPerubahan(r.pesanan.id, { kunciIdempotensi: kunci, versiData: r.pesanan.versiData, permintaan: teks.trim() });
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: `${r.pesanan.nomor}: permintaan ${hasil.data.aktif?.nomor ?? ""} dicatat.` });
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={kirim} noValidate aria-busy={memproses || undefined}>
      <GalatServer pesan={galatServer} />
      <AreaTeks
        label="Permintaan pelanggan"
        nilai={teks}
        onUbah={setTeks}
        galat={galat}
        maks={1000}
        baris={4}
        keterangan="Tulis apa yang ingin diubah pelanggan. Tercatat di jejak audit."
      />
      <TombolUtama type="submit" memuat={memproses}>
        Catat permintaan
      </TombolUtama>
    </form>
  );
}

/** Penilaian dampak bahan, jadwal, dan pekerjaan berjalan. */
function NilaiDampak({ r, o }: { r: ResponsPerubahanOrder; o: PerubahanOrder }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [isi, setIsi] = useState<PenilaianDampak>({ bahan: "", jadwal: "", pekerjaanBerjalan: "" });
  const [galat, setGalat] = useState<Partial<Record<KolomDampak, string>>>({});
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [kunci] = useState(() => crypto.randomUUID());
  const [memproses, mulai] = useTransition();
  const ubah = (k: KolomDampak) => (v: string) => {
    setIsi((lama) => ({ ...lama, [k]: v }));
  };

  function kirim(e: SyntheticEvent<HTMLFormElement>): void {
    e.preventDefault();
    const g = periksaDampak(isi);
    setGalat(g);
    if (Object.keys(g).length > 0) return;
    mulai(async () => {
      const hasil = await aksiTindakanPerubahan(r.pesanan.id, {
        kunciIdempotensi: kunci,
        perubahanId: o.id,
        versiData: o.versiData,
        tindakan: "NILAI_DAMPAK",
        penilaian: { bahan: isi.bahan.trim(), jadwal: isi.jadwal.trim(), pekerjaanBerjalan: isi.pekerjaanBerjalan.trim() },
      });
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: `${o.nomor}: dampak dinilai.` });
    });
  }

  return (
    <form className={gaya.formulir} onSubmit={kirim} noValidate aria-busy={memproses || undefined} aria-label="Penilaian dampak">
      <GalatServer pesan={galatServer} />
      <AreaTeks label="Bahan" nilai={isi.bahan} onUbah={ubah("bahan")} galat={galat.bahan} maks={500} keterangan="Bahan yang bertambah, berkurang, atau sudah terpakai." />
      <AreaTeks label="Jadwal" nilai={isi.jadwal} onUbah={ubah("jadwal")} galat={galat.jadwal} maks={500} keterangan="Pengaruh ke tenggat dan antrean." />
      <AreaTeks
        label="Pekerjaan yang sudah berjalan"
        nilai={isi.pekerjaanBerjalan}
        onUbah={ubah("pekerjaanBerjalan")}
        galat={galat.pekerjaanBerjalan}
        maks={500}
        keterangan="Yang perlu diulang atau dibuang."
      />
      <TombolUtama type="submit" memuat={memproses}>
        {LABEL_TINDAKAN_PERUBAHAN.NILAI_DAMPAK}
      </TombolUtama>
    </form>
  );
}

type TindakanTombol = Exclude<TindakanPerubahan, "NILAI_DAMPAK">;

/** Ikon tombol mengikuti rancangan Stitch TASK-043b: kirim untuk ajukan, silang untuk batalkan. */
const IKON_TINDAKAN: Record<TindakanTombol, NamaIkon> = {
  BUAT_REVISI: "penawaran",
  AJUKAN_OWNER: "kirim",
  TERAPKAN: "centang",
  BATALKAN: "tutup",
};

function teksKonfirmasi(t: Exclude<TindakanTombol, "BATALKAN">, o: PerubahanOrder): { judul: string; isi: string } {
  switch (t) {
    case "BUAT_REVISI":
      return {
        judul: `Buat revisi penawaran untuk ${o.nomor}?`,
        isi: "Draf versi baru dibuat dari versi yang berlaku. Ubah isinya lalu kirim ke pelanggan dari halaman penawaran.",
      };
    case "AJUKAN_OWNER":
      return { judul: `Ajukan ${o.nomor} ke Owner?`, isi: "Masuk antrean persetujuan. Setiap perubahan order butuh persetujuan Owner." };
    case "TERAPKAN": {
      const naik = (o.revisi?.uang?.selisihRp ?? 0) > 0;
      return {
        judul: `Terapkan perubahan ${o.nomor}?`,
        isi: `Pesanan memakai spesifikasi dan harga revisi. Produksi berganti ke spesifikasi baru.${naik ? " Kekurangan DP ditagih lewat invoice selisih." : ""}`,
      };
    }
  }
}

const PESAN_BERHASIL: Record<TindakanTombol, string> = {
  BUAT_REVISI: "draf revisi dibuat. Ubah lalu kirim di halaman penawaran.",
  AJUKAN_OWNER: "diajukan, menunggu Owner.",
  TERAPKAN: "perubahan diterapkan.",
  BATALKAN: "permintaan dibatalkan.",
};

/** Tombol tindakan sesuai daftar dari server; yang tertahan tampil nonaktif beserta alasannya. */
function Tindakan({ r, o }: { r: ResponsPerubahanOrder; o: PerubahanOrder }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [dipilih, setDipilih] = useState<{ t: TindakanTombol; kunci: string } | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  const tombol = o.tindakan.filter((t): t is TindakanTombol => t !== "NILAI_DAMPAK");
  const utama = tombol.find((t) => t !== "BATALKAN");

  function jalankan(t: TindakanTombol, kunci: string, alasan: string | null): void {
    mulai(async () => {
      const dasar = { kunciIdempotensi: kunci, perubahanId: o.id, versiData: o.versiData };
      const hasil = await aksiTindakanPerubahan(
        r.pesanan.id,
        t === "BATALKAN" ? { ...dasar, tindakan: t, alasan: alasan ?? "" } : { ...dasar, tindakan: t },
      );
      setDipilih(null);
      if (!hasil.ok) {
        setGalatServer(hasil.galat.pesan);
        return;
      }
      tampilkan({ pesan: `${o.nomor}: ${PESAN_BERHASIL[t]}` });
    });
  }

  const pilih = (t: TindakanTombol) => () => {
    setDipilih({ t, kunci: crypto.randomUUID() });
  };

  return (
    <div className={gr.tindakan}>
      <GalatServer pesan={galatServer} />
      {o.tindakan.includes("NILAI_DAMPAK") ? <NilaiDampak r={r} o={o} /> : null}
      {tombol.map((t) => {
        const Tombol = t === utama ? TombolUtama : TombolKedua;
        return (
          <Tombol key={t} type="button" onClick={pilih(t)} ikon={IKON_TINDAKAN[t]} className={t === "BATALKAN" ? gr.tombolBatal : undefined}>
            {LABEL_TINDAKAN_PERUBAHAN[t]}
          </Tombol>
        );
      })}
      {/* Tombol nonaktif menampilkan alasannya sendiri di bawah tombol. */}
      {o.tindakanTertahan.map((x) => (
        <TombolKedua key={x.tindakan} type="button" nonaktif alasanNonaktif={x.alasan} ikon="gembok">
          {LABEL_TINDAKAN_PERUBAHAN[x.tindakan]}
        </TombolKedua>
      ))}
      {o.status === "MENUNGGU_OWNER" ? (
        <p>
          Pengajuan <strong>{o.persetujuan?.nomor}</strong> menunggu keputusan Owner.{" "}
          <Link href="/persetujuan" className={gaya.tautan}>
            Buka antrean persetujuan
          </Link>
        </p>
      ) : null}
      {o.tindakan.length === 0 && o.tindakanTertahan.length === 0 ? (
        <p className={gp.samar}>
          {LABEL_STATUS_PERUBAHAN[o.status]}. Tidak ada tindakan untuk peran Anda pada tahap ini.
        </p>
      ) : null}
      {dipilih !== null && dipilih.t === "BATALKAN" ? (
        <DialogBerbahaya
          terbuka
          judul={`Batalkan permintaan ${o.nomor}?`}
          isi="Pesanan tidak berubah. Tulis alasannya; alasan tercatat di jejak audit."
          labelKonfirmasi={LABEL_TINDAKAN_PERUBAHAN.BATALKAN}
          labelBatal="Kembali"
          memuat={memproses}
          onKonfirmasi={(alasan) => {
            jalankan("BATALKAN", dipilih.kunci, alasan);
          }}
          onBatal={() => {
            setDipilih(null);
          }}
        />
      ) : null}
      {dipilih !== null && dipilih.t !== "BATALKAN" ? (
        <DialogKonfirmasi
          terbuka
          {...teksKonfirmasi(dipilih.t, o)}
          labelKonfirmasi={LABEL_TINDAKAN_PERUBAHAN[dipilih.t]}
          labelBatal="Kembali"
          memuat={memproses}
          onKonfirmasi={() => {
            jalankan(dipilih.t, dipilih.kunci, null);
          }}
          onBatal={() => {
            setDipilih(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** Isi kolom tindakan: catat permintaan baru, atau langkah berikutnya untuk permintaan yang terbuka. */
export function FormPerubahan({ r }: { r: ResponsPerubahanOrder }): ReactNode {
  if (r.aktif !== null) return <Tindakan r={r} o={r.aktif} />;
  if (r.bolehDicatat) return <Catat r={r} />;
  return (
    <p role="note" className={gp.samar}>
      {r.alasanTidakBoleh}
    </p>
  );
}
