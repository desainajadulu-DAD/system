"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { DialogKonfirmasi } from "@/komponen/Dialog";
import { KolomRupiah } from "@/komponen/KolomRupiah";
import { KolomTeks } from "@/komponen/Kolom";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { programLengkap, skemaPermintaanSimpanProgram, type ProgramStaf } from "@/kontrak/member-crm/kontrak";
import { kelengkapanProgram } from "@/modul/member/crm";
import { aksiSimpanProgram } from "../aksi-member-crm";
import { RingkasanProgram } from "./RingkasanProgram";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

type Aturan = ProgramStaf["aturan"];
type Tier = ProgramStaf["tier"][number];
interface TierIsian {
  kode: string;
  nama: string;
  minimalBelanjaRp: number | null;
  benefit: string;
}

const LANGKAH = ["Perolehan poin", "Penukaran", "Tier", "Tinjau dan simpan"] as const;

/** Teks ke bilangan bulat ≥ 1; kosong berarti belum diatur (`null`); selain itu galat. */
function bacaBulat(teks: string): { ok: true; nilai: number | null } | { ok: false } {
  const t = teks.trim();
  if (t === "") return { ok: true, nilai: null };
  if (!/^\d+$/.test(t) || Number(t) < 1) return { ok: false };
  return { ok: true, nilai: Number(t) };
}

/** Persen (boleh desimal dua angka) ke basis poin. */
function bacaPersen(teks: string): { ok: true; nilai: number | null } | { ok: false } {
  const t = teks.trim().replace(",", ".");
  if (t === "") return { ok: true, nilai: null };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false };
  const bp = Math.round(Number(t) * 100);
  return bp >= 1 && bp <= 10_000 ? { ok: true, nilai: bp } : { ok: false };
}

const teksAngka = (n: number | null): string => (n === null ? "" : String(n));

/**
 * Wizard aturan program member (hanya Owner). Setiap kolom boleh dikosongkan: kosong berarti "Belum diatur",
 * tidak diisi nilai contoh. Program hanya bisa diaktifkan bila semua kolom wajib dan tanggal berlaku terisi.
 */
export function WizardProgram({ program }: { program: ProgramStaf }): ReactNode {
  const { tampilkan } = useSnackbar();
  const id = useId();
  const [langkah, setLangkah] = useState(0);
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const a = program.aturan;
  const [setiapBelanjaRp, setSetiapBelanjaRp] = useState(a.setiapBelanjaRp);
  const [poinPerKelipatan, setPoinPerKelipatan] = useState(teksAngka(a.poinPerKelipatan));
  const [minimumTransaksiRp, setMinimumTransaksiRp] = useState(a.minimumTransaksiRp);
  const [syaratTerbit, setSyaratTerbit] = useState(a.syaratTerbit ?? "");
  const [kategori, setKategori] = useState(a.kategoriDikecualikan.join(", "));
  const [nilaiTukarPoinRp, setNilaiTukarPoinRp] = useState(a.nilaiTukarPoinRp);
  const [plafon, setPlafon] = useState(a.plafonPemakaianBp === null ? "" : String(a.plafonPemakaianBp / 100));
  const [masaBerlaku, setMasaBerlaku] = useState(teksAngka(a.masaBerlakuPoinBulan));
  const [gabung, setGabung] = useState<"" | "ya" | "tidak">(a.bolehGabungVoucher === null ? "" : a.bolehGabungVoucher ? "ya" : "tidak");
  const [tier, setTier] = useState<TierIsian[]>(
    program.tier.map((t) => ({ ...t, benefit: t.benefit.join("\n") })),
  );
  const [urutTier, setUrutTier] = useState(program.tier.length);
  const [berlakuMulai, setBerlakuMulai] = useState(program.berlakuMulai ?? "");
  const [galat, setGalat] = useState<Partial<Record<string, string>>>({});
  const [konfirmasiAktif, setKonfirmasiAktif] = useState(false);
  const [memproses, mulai] = useTransition();

  /** Rakit aturan dari isian; galat per kolom bila angka tidak sah. */
  function rakit(): { aturan: Aturan; tier: Tier[]; galat: Partial<Record<string, string>> } {
    const g: Partial<Record<string, string>> = {};
    const poin = bacaBulat(poinPerKelipatan);
    if (!poin.ok) g.poinPerKelipatan = "Isi bilangan bulat 1 atau lebih, atau kosongkan.";
    const persen = bacaPersen(plafon);
    if (!persen.ok) g.plafonPemakaianBp = "Isi persen 0,01 sampai 100, atau kosongkan.";
    const bulan = bacaBulat(masaBerlaku);
    if (!bulan.ok || (bulan.nilai !== null && bulan.nilai > 120)) g.masaBerlakuPoinBulan = "Isi 1 sampai 120 bulan, atau kosongkan.";
    return {
      aturan: {
        setiapBelanjaRp: setiapBelanjaRp === 0 ? null : setiapBelanjaRp,
        poinPerKelipatan: poin.ok ? poin.nilai : null,
        nilaiTukarPoinRp: nilaiTukarPoinRp === 0 ? null : nilaiTukarPoinRp,
        minimumTransaksiRp,
        plafonPemakaianBp: persen.ok ? persen.nilai : null,
        masaBerlakuPoinBulan: bulan.ok ? bulan.nilai : null,
        syaratTerbit: syaratTerbit.trim() === "" ? null : syaratTerbit.trim(),
        kategoriDikecualikan: kategori
          .split(",")
          .map((k) => k.trim())
          .filter((k) => k !== ""),
        bolehGabungVoucher: gabung === "" ? null : gabung === "ya",
      },
      tier: tier.map((t) => ({
        kode: t.kode,
        nama: t.nama.trim(),
        minimalBelanjaRp: t.minimalBelanjaRp,
        benefit: t.benefit
          .split("\n")
          .map((b) => b.trim())
          .filter((b) => b !== ""),
      })),
      galat: g,
    };
  }

  const rakitan = rakit();
  const kurang = kelengkapanProgram(rakitan.aturan, berlakuMulai === "" ? null : berlakuMulai)
    .filter((b) => !b.terisi)
    .map((b) => b.label.toLowerCase());
  const lengkap = Object.keys(rakitan.galat).length === 0 && programLengkap(rakitan.aturan, berlakuMulai === "" ? null : berlakuMulai);

  function simpan(aktifkan: boolean): void {
    const r = rakit();
    if (Object.keys(r.galat).length > 0) {
      setGalat(r.galat);
      return;
    }
    const cek = skemaPermintaanSimpanProgram.safeParse({
      kunciIdempotensi: kunci,
      aturan: r.aturan,
      tier: r.tier,
      berlakuMulai: berlakuMulai === "" ? null : berlakuMulai,
      aktifkan,
    });
    if (!cek.success) {
      setGalat({ umum: cek.error.issues.at(0)?.message ?? "Data belum valid." });
      return;
    }
    mulai(async () => {
      const jawaban = await aksiSimpanProgram(cek.data);
      setKonfirmasiAktif(false);
      if (jawaban.ok) {
        setGalat({});
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: jawaban.data.aktif ? "Program member aktif." : "Aturan tersimpan sebagai draf. Program tetap nonaktif." });
      } else {
        setGalat({ umum: jawaban.galat.pesan });
      }
    });
  }

  function pindah(ke: number): void {
    const r = rakit();
    setGalat(r.galat);
    if (Object.keys(r.galat).length === 0) setLangkah(ke);
  }

  return (
    <div className={gaya.formulir}>
      <ol className={gayaCrm.langkah} aria-label="Langkah wizard">
        {LANGKAH.map((l, i) => (
          <li key={l} aria-current={i === langkah ? "step" : undefined}>
            {i + 1}. {l}
          </li>
        ))}
      </ol>
      <p className={gaya.samar}>Kosongkan isian yang belum diputuskan; isian kosong tampil sebagai &quot;Belum diatur&quot;.</p>

      {langkah === 0 ? (
        <>
          <KolomRupiah
            label="Kelipatan belanja yang mendapat poin"
            nilai={setiapBelanjaRp}
            onNilaiBerubah={setSetiapBelanjaRp}
            keterangan="Setiap kelipatan belanja ini mendapat poin sebanyak isian berikutnya."
          />
          <KolomTeks
            label="Poin per kelipatan"
            inputMode="numeric"
            value={poinPerKelipatan}
            pesanGalat={galat.poinPerKelipatan}
            onChange={(e) => {
              setPoinPerKelipatan(e.target.value);
            }}
          />
          <KolomRupiah
            label="Minimum transaksi"
            nilai={minimumTransaksiRp}
            onNilaiBerubah={setMinimumTransaksiRp}
            keterangan="Isi 0 bila tidak ada minimum."
          />
          <KolomTeks
            label="Syarat poin terbit"
            value={syaratTerbit}
            maxLength={500}
            keterangan="Misalnya kapan poin masuk ke akun pelanggan."
            onChange={(e) => {
              setSyaratTerbit(e.target.value);
            }}
          />
          <KolomTeks
            label="Kategori yang tidak mendapat poin (pisahkan dengan koma)"
            value={kategori}
            onChange={(e) => {
              setKategori(e.target.value);
            }}
          />
        </>
      ) : null}

      {langkah === 1 ? (
        <>
          <KolomRupiah label="Nilai tukar satu poin" nilai={nilaiTukarPoinRp} onNilaiBerubah={setNilaiTukarPoinRp} />
          <KolomTeks
            label="Batas pemakaian poin per transaksi (%)"
            inputMode="decimal"
            value={plafon}
            pesanGalat={galat.plafonPemakaianBp}
            onChange={(e) => {
              setPlafon(e.target.value);
            }}
          />
          <KolomTeks
            label="Masa berlaku poin (bulan)"
            inputMode="numeric"
            value={masaBerlaku}
            pesanGalat={galat.masaBerlakuPoinBulan}
            onChange={(e) => {
              setMasaBerlaku(e.target.value);
            }}
          />
          <fieldset className={gaya.formulir}>
            <legend className={gayaCrm.labelKolom}>Poin boleh digabung dengan voucher?</legend>
            {(
              [
                ["", "Belum diatur"],
                ["ya", "Boleh"],
                ["tidak", "Tidak boleh"],
              ] as const
            ).map(([nilai, label]) => (
              <label key={nilai} className={gayaCrm.isianKotak}>
                <input
                  type="radio"
                  name={`${id}-gabung`}
                  checked={gabung === nilai}
                  onChange={() => {
                    setGabung(nilai);
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </>
      ) : null}

      {langkah === 2 ? (
        <>
          {tier.length === 0 ? <p className={gaya.samar}>Belum ada tier. Program boleh berjalan tanpa tier.</p> : null}
          {tier.map((t, i) => (
            <div key={t.kode} className={gayaCrm.kartuTier}>
              <KolomTeks
                label={`Nama tier ${String(i + 1)}`}
                value={t.nama}
                maxLength={60}
                onChange={(e) => {
                  setTier(tier.map((x) => (x.kode === t.kode ? { ...x, nama: e.target.value } : x)));
                }}
              />
              <KolomRupiah
                label="Minimal belanja"
                nilai={t.minimalBelanjaRp}
                onNilaiBerubah={(n) => {
                  setTier(tier.map((x) => (x.kode === t.kode ? { ...x, minimalBelanjaRp: n } : x)));
                }}
              />
              <label htmlFor={`${id}-benefit-${t.kode}`} className={gayaCrm.labelKolom}>
                Benefit (satu per baris)
              </label>
              <textarea
                id={`${id}-benefit-${t.kode}`}
                className={gayaCrm.areaTeks}
                value={t.benefit}
                onChange={(e) => {
                  setTier(tier.map((x) => (x.kode === t.kode ? { ...x, benefit: e.target.value } : x)));
                }}
              />
              <TombolTeks
                onClick={() => {
                  setTier(tier.filter((x) => x.kode !== t.kode));
                }}
              >
                Hapus tier ini
              </TombolTeks>
            </div>
          ))}
          <div className={gaya.aksiBaris}>
            <TombolKedua
              nonaktif={tier.length >= 10}
              alasanNonaktif="Paling banyak 10 tier."
              onClick={() => {
                const urut = urutTier + 1;
                setUrutTier(urut);
                setTier([...tier, { kode: `TIER-${String(urut)}`, nama: "", minimalBelanjaRp: null, benefit: "" }]);
              }}
            >
              Tambah tier
            </TombolKedua>
          </div>
        </>
      ) : null}

      {langkah === 3 ? (
        <>
          <KolomTeks
            label="Berlaku mulai"
            type="date"
            value={berlakuMulai}
            keterangan="Aturan lama tetap dipakai untuk transaksi sebelum tanggal ini."
            onChange={(e) => {
              setBerlakuMulai(e.target.value);
            }}
          />
          <RingkasanProgram aturan={rakitan.aturan} tier={rakitan.tier} berlakuMulai={berlakuMulai === "" ? null : berlakuMulai} />
          <p className={lengkap ? gaya.samar : gaya.pesanInfo} role="status" data-testid="kelengkapan">
            {kurang.length === 0
              ? "Semua isian wajib terisi. Program siap diaktifkan."
              : `Belum diatur (${String(kurang.length)}): ${kurang.join(", ")}.`}
          </p>
        </>
      ) : null}

      {galat.umum !== undefined ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat.umum}
        </p>
      ) : null}

      <div className={gaya.aksiBaris}>
        {langkah > 0 ? (
          <TombolKedua
            onClick={() => {
              pindah(langkah - 1);
            }}
          >
            Kembali
          </TombolKedua>
        ) : null}
        {langkah < LANGKAH.length - 1 ? (
          <TombolUtama
            onClick={() => {
              pindah(langkah + 1);
            }}
          >
            Lanjut
          </TombolUtama>
        ) : (
          <>
            <TombolKedua
              memuat={memproses}
              onClick={() => {
                simpan(false);
              }}
            >
              Simpan sebagai draf
            </TombolKedua>
            <TombolUtama
              nonaktif={!lengkap}
              alasanNonaktif="Lengkapi semua isian wajib dan tanggal berlaku dulu."
              onClick={() => {
                setKonfirmasiAktif(true);
              }}
            >
              Simpan dan aktifkan
            </TombolUtama>
          </>
        )}
      </div>

      <DialogKonfirmasi
        terbuka={konfirmasiAktif}
        judul="Aktifkan program member?"
        isi={`Poin mulai dihitung untuk transaksi sejak ${berlakuMulai}. Perubahan berikutnya dicatat dengan tanggal berlaku baru.`}
        labelKonfirmasi="Ya, aktifkan"
        memuat={memproses}
        onBatal={() => {
          setKonfirmasiAktif(false);
        }}
        onKonfirmasi={() => {
          simpan(true);
        }}
      />
    </div>
  );
}
