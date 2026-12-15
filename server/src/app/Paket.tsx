"use client";
import { useState, type ReactNode } from "react";
import { MessageCircle, X, ChevronDown } from "lucide-react";
import { whatsapp } from "@/modul/toko/publik";
import { daftar, divisi } from "./layanan/pilihan";
import s from "./landing.module.css";

const contoh = [
  { nama: "Kedai kopi", isi: ["gerobak", "neon-box", "logo", "paper-cup", "brosur", "kasir"] },
  { nama: "Toko retail", isi: ["interior", "neon-box", "paper-bag", "stiker", "website"] },
  { nama: "Usaha kuliner", isi: ["container", "kemasan", "stiker", "kaos", "kasir"] },
];
const opsi: Record<string, { id: string; nama: string }[]> = {
  ...daftar,
  printshop: [{ id: "logo", nama: "Logo & identitas merek" }, ...daftar.printshop],
};
const semua = Object.values(opsi).flat();
export function Paket(): ReactNode {
  const [ids, pilih] = useState<string[]>([]);
  const item = semua.filter((p) => ids.includes(p.id));
  const paketAktif = contoh.find((p) => ids.length === p.isi.length && p.isi.every((i) => ids.includes(i)));
  const pesan =
    "saya ingin konsultasi Paket Bangun Usaha" +
    (paketAktif ? " untuk " + paketAktif.nama : "") +
    ".\n" +
    item.map((p) => "• " + p.nama).join("\n") +
    "\nMohon informasi bahan, estimasi biaya dan waktu pengerjaan.";
  function ubah(id: string): void {
    pilih((lama) => (lama.includes(id) ? lama.filter((i) => i !== id) : [...lama, id]));
  }
  return (
    <section id="paket" className={s.wrap}>
      <div className={s.tag}>Paket Bangun Usaha</div>
      <h2>Susun kebutuhan usaha Anda</h2>
      <p>Mulai dari contoh paket atau pilih sendiri. Memilih contoh akan mengganti daftar Anda.</p>
      <div className={s.paket}>
        <div>
          <div role="group" aria-label="Contoh paket" className={s.opsi}>
            {contoh.map((p) => (
              <button
                key={p.nama}
                type="button"
                aria-pressed={paketAktif === p}
                onClick={() => {
                  pilih(p.isi);
                }}
              >
                {p.nama}
              </button>
            ))}
          </div>
          {divisi.map(({ slug, nama }) => (
            <details key={slug}>
              <summary>
                {nama} <small>{opsi[slug].filter((p) => ids.includes(p.id)).length} dipilih</small>
                <ChevronDown size={18} />
              </summary>
              <div className={s.centang}>
                {opsi[slug].map((p) => (
                  <label key={p.id}>
                    <input
                      type="checkbox"
                      checked={ids.includes(p.id)}
                      onChange={() => {
                        ubah(p.id);
                      }}
                    />
                    {p.nama}
                  </label>
                ))}
              </div>
            </details>
          ))}
        </div>
        <aside aria-label="Ringkasan paket">
          <h3 aria-live="polite">Pilihan Anda ({item.length})</h3>
          {item.length === 0 ? (
            <p>
              Pilih layanan untuk membuat daftar konsultasi. Harga dan jadwal akan dibahas bersama tim DAD.
            </p>
          ) : (
            <>
              <ul>
                {item.map((p) => (
                  <li key={p.id}>
                    {p.nama}
                    <button
                      aria-label={"Hapus " + p.nama}
                      onClick={() => {
                        ubah(p.id);
                      }}
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <button
                className={s.reset}
                onClick={() => {
                  pilih([]);
                }}
              >
                Kosongkan daftar
              </button>
              <p>Periksa dan edit pesan di WhatsApp sebelum mengirim. Belum ada pesanan yang dibuat.</p>
            </>
          )}
          {item.length ? (
            <a data-layanan="paket" href={whatsapp(pesan)} className={s.cta}>
              <MessageCircle size={19} />
              Bahas paket di WhatsApp
            </a>
          ) : (
            <button className={s.cta} disabled>
              <MessageCircle size={19} />
              Bahas paket di WhatsApp
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}
