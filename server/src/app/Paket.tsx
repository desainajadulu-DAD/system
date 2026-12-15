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
  const [tahap, aturTahap] = useState("");
  const [waktu, aturWaktu] = useState("");
  const [catatan, aturCatatan] = useState("");
  function bersihkan(): void {
    aturTahap("");
    aturWaktu("");
    aturCatatan("");
  }
  const item = semua.filter((p) => ids.includes(p.id));
  const paketAktif = contoh.find((p) => ids.length === p.isi.length && p.isi.every((i) => ids.includes(i)));
  const pesan =
    "saya ingin konsultasi Paket Bangun Usaha" +
    (paketAktif ? " untuk " + paketAktif.nama : "") +
    ".\n" +
    item.map((p) => "• " + p.nama).join("\n") +
    (tahap ? "\nTahap usaha: " + tahap : "") +
    (waktu ? "\nTarget: " + waktu : "") +
    (catatan.trim() ? "\nKebutuhan: " + catatan.trim().replace(/[\uD800-\uDFFF]/gu, "�") : "") +
    "\nMohon informasi bahan, estimasi biaya dan waktu pengerjaan.";
  function ubah(id: string): void {
    if (ids.length === 1 && ids.includes(id)) bersihkan();
    pilih((lama) => (lama.includes(id) ? lama.filter((i) => i !== id) : [...lama, id]));
  }
  return (
    <section id="paket" className={s.wrap}>
      <div className={s.tag}>Paket Bangun Usaha</div>
      <h2>Susun kebutuhan usaha Anda</h2>
      <p>Mulai dari contoh paket atau pilih sendiri. Memilih contoh akan mengganti daftar Anda.</p>
      <div className={s.paket}>
        <div>
          <div role="group" data-contoh="" aria-label="Contoh paket" className={s.opsi}>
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
                  bersihkan();
                }}
              >
                Kosongkan daftar
              </button>
              <details className={s.brief}>
                <summary>Detail kebutuhan (opsional) <ChevronDown size={18} /></summary>
                <label>Tahap usaha
                  <select value={tahap} onChange={(e) => { aturTahap(e.target.value); }}>
                    <option value="">Pilih tahap</option>
                    <option>Baru akan buka</option>
                    <option>Sudah berjalan</option>
                    <option>Membuka cabang</option>
                  </select>
                </label>
                <label>Target selesai
                  <select value={waktu} onChange={(e) => { aturWaktu(e.target.value); }}>
                    <option value="">Belum ditentukan</option>
                    <option>Minggu ini</option>
                    <option>Bulan ini</option>
                    <option>Bulan depan</option>
                    <option>Lebih dari sebulan lagi</option>
                  </select>
                </label>
                <label>Ukuran, jumlah atau kebutuhan khusus
                  <textarea rows={3} maxLength={180} placeholder="Misalnya, lebar lokasi 2 meter dan perlu ruang untuk mesin kopi"
                    value={catatan} onChange={(e) => { aturCatatan(e.target.value); }} />
                </label>
                <p>Hindari data pribadi. Detail ini diteruskan saat Anda membuka WhatsApp.</p>
              </details>
              <p>Periksa pesan di WhatsApp sebelum mengirim. Jadwal perlu dikonfirmasi tim DAD.</p>
            </>
          )}
          {item.length && (tahap || waktu || catatan.trim()) ? (
            <button type="button" className={s.cta} data-konsultasi="paket"
              onClick={() => { window.location.assign(whatsapp(pesan)); }}>
              <MessageCircle size={19} />
              Bahas paket di WhatsApp
            </button>
          ) : item.length ? (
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
