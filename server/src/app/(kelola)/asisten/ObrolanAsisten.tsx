"use client";

import "@openuidev/react-ui/layered/styles/index.css";
import { createTheme, ThemeProvider } from "@openuidev/react-ui";
import { BuiltinActionType, Renderer, type ActionEvent } from "@openuidev/react-lang";
import { useEffect, useId, useRef, useState, type SyntheticEvent, type KeyboardEvent, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { TombolKedua, TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { library } from "@/modul/asisten/pustaka-openui";
import { bacaAliranAsisten, type PesanObrolan } from "./aliran-asisten";
import gaya from "./asisten.module.css";

/** Tema OpenUI memakai token merek DAD (`docs/desain/arah-visual.md`); dibuat sekali di tingkat modul. */
const TEMA_DAD = createTheme({
  background: "var(--dad-warna-surface)",
  foreground: "var(--dad-warna-surface-container-lowest)",
  textNeutralPrimary: "var(--dad-warna-on-surface)",
  textNeutralSecondary: "var(--dad-warna-on-surface-variant)",
  textBrand: "var(--dad-warna-primary)",
  textAccentPrimary: "var(--dad-warna-on-primary)",
  interactiveAccentDefault: "var(--dad-warna-primary)",
  interactiveAccentHover: "var(--dad-warna-primary)",
  interactiveAccentPressed: "var(--dad-warna-primary)",
  borderDefault: "var(--dad-warna-outline-variant)",
  borderAccent: "var(--dad-warna-primary)",
  fontBody: "var(--dad-huruf-keluarga)",
  fontHeading: "var(--dad-huruf-keluarga)",
  fontLabel: "var(--dad-huruf-keluarga)",
  fontNumbers: "var(--dad-huruf-keluarga)",
});

/** Tiga pertanyaan awal, satu untuk tiap kegunaan: dasbor kasir, tanya-jawab, dan demo. */
const PERTANYAAN_AWAL = [
  { judul: "Dasbor kasir", isi: "Buatkan dasbor tutup kasir hari ini: saldo awal, tunai masuk, non-tunai, selisih, dan alasannya." },
  { judul: "Tanya pesanan", isi: "Pesanan mana saja yang siap diserahkan, dan mana yang sudah melewati tenggat?" },
  { judul: "Demo", isi: "Tunjukkan contoh kartu, tabel, dan grafik dari data contoh DAD." },
] as const;

function keTeksModel(aksi: ActionEvent): string {
  const baris = [`Pengguna mengetuk: ${aksi.humanFriendlyMessage}`];
  if (aksi.formState) baris.push(`Isian formulir: ${JSON.stringify(aksi.formState)}`);
  return baris.join("\n");
}

/** Obrolan asisten. Riwayat hanya di memori browser; hilang saat halaman ditutup (tidak disimpan di server). */
export function ObrolanAsisten(): ReactNode {
  const [daftar, setDaftar] = useState<PesanObrolan[]>([]);
  const [draf, setDraf] = useState("");
  const [mengalir, setMengalir] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const pembatal = useRef<AbortController | null>(null);
  const ujung = useRef<HTMLDivElement>(null);
  const idKolom = useId();

  useEffect(() => {
    ujung.current?.scrollIntoView({ block: "end" });
  }, [daftar]);
  useEffect(
    () => () => {
      pembatal.current?.abort();
    },
    [],
  );

  async function kirim(teks: string, tampil = teks): Promise<void> {
    const isi = teks.trim();
    if (isi === "" || mengalir) return;
    const riwayat: PesanObrolan[] = [...daftar, { peran: "pengguna", isi, tampil }];
    setDaftar([...riwayat, { peran: "asisten", isi: "" }]);
    setDraf("");
    setGalat(null);
    setStatus(null);
    setMengalir(true);
    const pengendali = new AbortController();
    pembatal.current = pengendali;
    try {
      await bacaAliranAsisten(
        riwayat,
        pengendali.signal,
        (jawaban) => {
          setStatus(null);
          setDaftar([...riwayat, { peran: "asisten", isi: jawaban }]);
        },
        fetch,
        setStatus,
      );
    } catch (alasan) {
      if (!pengendali.signal.aborted) setGalat(alasan instanceof Error ? alasan.message : String(alasan));
      // Jawaban kosong dibuang agar riwayat yang dikirim ulang tetap sah.
      setDaftar((sekarang) => sekarang.filter((p, i) => !(i === sekarang.length - 1 && p.peran === "asisten" && p.isi === "")));
    } finally {
      setMengalir(false);
      setStatus(null);
      pembatal.current = null;
    }
  }

  function tanganiAksi(aksi: ActionEvent): void {
    if (aksi.type === BuiltinActionType.ContinueConversation) {
      void kirim(keTeksModel(aksi), aksi.humanFriendlyMessage);
    } else if (aksi.type === BuiltinActionType.OpenUrl) {
      const alamat = String(aksi.params.url);
      // Tautan internal (mis. /pesanan/DAD-…) dibuka di tab yang sama; tautan luar di tab baru.
      if (alamat.startsWith("/") && !alamat.startsWith("//")) window.location.assign(alamat);
      else window.open(alamat, "_blank", "noopener,noreferrer");
    }
  }

  function kirimFormulir(e: SyntheticEvent): void {
    e.preventDefault();
    void kirim(draf);
  }

  function tombolKetik(e: KeyboardEvent<HTMLTextAreaElement>): void {
    // Enter mengirim; Shift+Enter membuat baris baru.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void kirim(draf);
    }
  }

  return (
    <ThemeProvider mode="light" lightTheme={TEMA_DAD} cssSelector={`.${gaya.wadah}`}>
      <section className={gaya.wadah} aria-label="Obrolan asisten AI">
        <p className={gaya.labelContoh}>Data contoh · bukan data dan harga resmi</p>

        <div className={gaya.daftarPesan} aria-live="polite" aria-busy={mengalir}>
          {daftar.length === 0 ? (
            <div className={gaya.sambutan}>
              <span className={gaya.ikonSambutan}>
                <Ikon nama="asisten" ukuran={28} />
              </span>
              <h2 className={gaya.judulSambutan}>Mau lihat apa hari ini?</h2>
              <p className={gaya.teksSambutan}>Pilih salah satu atau ketik pertanyaan sendiri.</p>
              <div className={gaya.pilihanAwal}>
                {PERTANYAAN_AWAL.map((p) => (
                  <button key={p.judul} type="button" className={gaya.kartuAwal} onClick={() => void kirim(p.isi)}>
                    <strong>{p.judul}</strong>
                    <span>{p.isi}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            daftar.map((p, i) =>
              p.peran === "pengguna" ? (
                <div key={i} className={gaya.pesanPengguna}>
                  {p.tampil ?? p.isi}
                </div>
              ) : (
                <div key={i} className={gaya.pesanAsisten} data-testid="jawaban-asisten">
                  {p.isi === "" ? (
                    <p className={gaya.memuat} role="status">
                      {status ?? "Asisten sedang menyusun jawaban…"}
                    </p>
                  ) : (
                    <Renderer
                      response={p.isi}
                      library={library}
                      isStreaming={mengalir && i === daftar.length - 1}
                      onAction={tanganiAksi}
                    />
                  )}
                </div>
              ),
            )
          )}
          {galat !== null ? (
            <div className={gaya.galat} role="alert">
              <Ikon nama="galat" ukuran={20} />
              <span>{galat}</span>
            </div>
          ) : null}
          <div ref={ujung} />
        </div>

        <form className={gaya.penyusun} onSubmit={kirimFormulir}>
          <label htmlFor={idKolom} className={gaya.labelKolom}>
            Pesan untuk asisten
          </label>
          <textarea
            id={idKolom}
            className={gaya.kolom}
            rows={2}
            value={draf}
            maxLength={2000}
            placeholder="Contoh: berapa selisih tutup kasir hari ini?"
            onChange={(e) => {
              setDraf(e.target.value);
            }}
            onKeyDown={tombolKetik}
          />
          <div className={gaya.barisTombol}>
            {daftar.length > 0 && !mengalir ? (
              <TombolTeks type="button" onClick={() => { setDaftar([]); setGalat(null); }}>
                Obrolan baru
              </TombolTeks>
            ) : null}
            {mengalir ? (
              <TombolKedua
                type="button"
                onClick={() => {
                  pembatal.current?.abort();
                }}
              >
                Hentikan
              </TombolKedua>
            ) : null}
            <TombolUtama
              type="submit"
              memuat={mengalir}
              nonaktif={draf.trim() === ""}
              alasanNonaktif={mengalir ? undefined : "Tulis pesan dulu"}
            >
              Kirim
            </TombolUtama>
          </div>
        </form>
      </section>
    </ThemeProvider>
  );
}
