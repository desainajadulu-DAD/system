"use client";
import { useState, type ReactNode, type SubmitEvent } from "react";
import Link from "next/link";
import { PackageCheck, ClipboardList, Gauge, ShoppingCart, Users, Wallet } from "lucide-react";
import type { DataAlur } from "@/modul/master/alur";
import { segmen } from "@/modul/master/simulasi";
import { useSimpan } from "./Master";
import s from "./master.module.css";

const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
const qty = (n: number) => (n / 1000).toLocaleString("id-ID");
const tabs = ["Produksi & stok", "Pembelian", "Laba aktual", "Segmen POS"];
export function Tabel({ judul, kolom, isi }: { judul: string; kolom: string[]; isi: ReactNode[][] }): ReactNode {
  return (
    <section className={s.box}>
      <strong>{judul}</strong>
      {isi.length ? (
        <div className={s.scroll}>
          <table className={s.alurTable}>
            <thead>
              <tr>
                {kolom.map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isi.map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <td data-label={kolom[j]} key={kolom[j]}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Belum ada data.</p>
      )}
    </section>
  );
}
function angka(label: string, name: string, n?: number, pecahan = false, nol = false): ReactNode {
  return (
    <label>
      {label}
      <input
        name={name}
        type="number"
        required
        min={nol ? 0 : pecahan ? 0.001 : 1}
        step={pecahan ? 0.001 : 1}
        defaultValue={n}
      />
    </label>
  );
}
export function Alur({ data: d }: { data: DataAlur }): ReactNode {
  const [tab, pilih] = useState(0);
  const [kode, bahan] = useState(d.stok.find((b) => b.rendah)?.kode ?? d.stok.at(0)?.kode);
  const [order, pesan] = useState("");
  const [id, ubah] = useState("");
  const [cari, filter] = useState("");
  const { simpan, status, sibuk } = useSimpan();
  const b = d.stok.find((x) => x.kode === kode) ?? d.stok.at(0);
  const p = d.laba.find((x) => x.id === order) ?? d.laba.at(0);
  const user = d.pelanggan.find((x) => x.id === id) ?? d.pelanggan.at(0);
  function kirim(jenis: string, extra: Record<string, string> = {}) {
    return (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const isi: Record<string, string | number> = { jenis, ...extra };
      for (const [k, v] of new FormData(e.currentTarget)) {
        if (typeof v !== "string") continue;
        isi[k] = ["id", "pemasok", "kode", "segmen"].includes(k)
          ? v
          : ["minimum", "target", "jumlah"].includes(k)
            ? Math.round(Number(v) * 1000)
            : Number(v);
      }
      simpan({ aksi: "ALUR", isi });
    };
  }
  const pilihBahan = (
    <label>
      Bahan
      <select name="kode" value={b?.kode} onChange={(e) => { bahan(e.target.value); }}>
        {d.stok.map((x) => (
          <option key={x.kode} value={x.kode}>
            {x.nama} · {x.satuan}
          </option>
        ))}
      </select>
    </label>
  );
  const lengkap = d.laba.filter((x) => x.tenaga !== null);
  const masuk = lengkap.reduce((n, x) => n + x.bersih, 0);
  const biaya = lengkap.reduce((n, x) => n + x.bahan + (x.tenaga ?? 0) + (x.lain ?? 0), 0);
  const cocok = (t: string) => t.toLowerCase().includes(cari.trim().toLowerCase());
  const cariData = (
    <label>
      Cari
      <input type="search" placeholder="Nama atau nomor" value={cari} onChange={(e) => { filter(e.target.value); }} />
    </label>
  );
  return (
    <div className={s.stack}>
      <div className={s.switcher}>
        {tabs.slice(0, d.owner ? 4 : 2).map((x, i) => (
          <button
            key={x}
            aria-pressed={tab === i}
            onClick={() => {
              pilih(i);
              filter("");
            }}
          >
            {x}
          </button>
        ))}
        {status}
      </div>
      {tab === 0 && (
        <>
          <div className={s.columns}>
            <section className={s.box}>
              <strong>
                <ClipboardList /> Pemakaian bahan SPK
              </strong>
              {!d.spk.length ? (
                <p>Belum ada SPK yang sedang dikerjakan. Mulai tahap produksi untuk mencatat pemakaian.</p>
              ) : (
                b && (
                  <form className={s.stack} onSubmit={kirim("PAKAI")}>
                    <div className={s.row}>
                      <label>
                        SPK aktif
                        <select name="id">
                          {d.spk.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.nomor} · {x.jalur}
                            </option>
                          ))}
                        </select>
                      </label>
                      {pilihBahan}
                    </div>
                    <div key={b.kode} className={s.row}>
                      {angka("Jumlah (" + b.satuan + ")", "jumlah", undefined, true)}
                      {angka("Biaya aktual per unit (Rp)", "harga", b.harga ?? undefined)}
                    </div>
                    <small>
                      Stok tersedia {qty(b.stok)} {b.satuan}. Periksa biaya satuan sebelum menyimpan.
                    </small>
                    <button className={s.primary} disabled={sibuk}>
                      Catat pemakaian
                    </button>
                  </form>
                )
              )}
            </section>
            <section className={s.box}>
              <strong>
                <Gauge /> Batas stok
              </strong>
              {b ? (
                <form className={s.stack} onSubmit={kirim("BATAS")}>
                  {pilihBahan}
                  <div key={b.kode} className={s.row}>
                    {angka("Minimum", "minimum", b.limit ? b.limit.minimum / 1000 : 0, true, true)}
                    {angka("Target", "target", b.limit ? b.limit.target / 1000 : undefined, true)}
                  </div>
                  <button className={s.wa} disabled={sibuk}>
                    Simpan batas
                  </button>
                </form>
              ) : (
                <p>Tambahkan bahan aktif dahulu.</p>
              )}
            </section>
          </div>
          <Tabel
            judul={"Pemantauan stok · " + String(d.stok.filter((x) => x.rendah).length) + " mencapai minimum"}
            kolom={["Bahan", "Stok", "Minimum", "Target", "PO masuk", "Saran beli"]}
            isi={[...d.stok]
              .sort((a, b) => Number(b.rendah) - Number(a.rendah))
              .map((x) => [
                x.nama,
                <span key="stok" className={x.rendah ? s.warn : ""}>
                  {qty(x.stok)} {x.satuan}
                </span>,
                x.limit ? qty(x.limit.minimum) : "Belum diatur",
                x.limit ? qty(x.limit.target) : "—",
                qty(x.masuk),
                x.beli ? (
                  <button
                    key="beli"
                    onClick={() => {
                      bahan(x.kode);
                      pilih(1);
                    }}
                  >
                    Beli {qty(x.beli)} {x.satuan}
                  </button>
                ) : (
                  "—"
                ),
              ])}
          />
          <Tabel
            judul="Pemakaian terbaru"
            kolom={["SPK", "Bahan", "Jumlah", "Biaya"]}
            isi={d.pakai.map((x) => [x.nomor, x.nama, qty(x.jumlah) + " " + x.satuan, rp(x.biaya)])}
          />
        </>
      )}
      {tab === 1 && (
        <>
          <section className={s.box}>
            <strong>
              <ShoppingCart /> Pesanan pembelian
            </strong>
            {b && d.pemasok.length ? (
              <form className={s.row} onSubmit={kirim("PO")}>
                <label>
                  Pemasok
                  <select required name="pemasok">
                    {d.pemasok.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nama}
                      </option>
                    ))}
                  </select>
                </label>
                {pilihBahan}
                <div className={s.row} key={b.kode}>
                  {angka("Jumlah (" + b.satuan + ")", "jumlah", b.beli ? b.beli / 1000 : undefined, true)}
                  {angka("Harga per unit (Rp)", "harga", b.harga ?? undefined)}
                </div>
                <button disabled={sibuk} className={s.primary}>
                  Buat PO
                </button>
              </form>
            ) : (
              <p>
                Lengkapi bahan dan <Link href="/katalog?panel=inventori">pemasok di Inventori</Link> terlebih dahulu.
              </p>
            )}
            <small>
              PO mengikuti batas <Link href="/persetujuan">persetujuan Owner</Link>. Catat hanya jumlah yang sudah
              diterima.
            </small>
          </section>
          <Tabel
            judul="Daftar pesanan pembelian"
            kolom={["Nomor", "Pemasok", "Bahan", "Jumlah", "Total", "Status", "Sisa", "Penerimaan"]}
            isi={d.po.map((x) => [
              x.nomor,
              x.mitra,
              x.nama,
              qty(x.jumlah) + " " + x.satuan,
              rp(Math.round((x.jumlah * x.harga) / 1000)),
              x.sisa ? x.status : "Diterima",
              qty(x.sisa),
              x.sisa && x.status === "DISETUJUI" ? (
                <form className={s.receive} key={x.id + String(x.sisa)} onSubmit={kirim("TERIMA", { id: x.id })}>
                  <input
                    aria-label={"Jumlah diterima " + x.nomor}
                    type="number"
                    name="jumlah"
                    min=".001"
                    max={x.sisa / 1000}
                    step=".001"
                    required
                    defaultValue={x.sisa / 1000}
                  />
                  <button disabled={sibuk}>
                    <PackageCheck size={16} /> Terima
                  </button>
                </form>
              ) : (
                "—"
              ),
            ])}
          />
        </>
      )}
      {tab === 2 && d.owner && (
        <>
          <div className={s.cards}>
            {[
              ["Pembayaran bersih", rp(masuk)],
              ["Biaya produksi", rp(biaya)],
              ["Laba aktual", rp(masuk - biaya)],
              ["Biaya belum lengkap", String(d.laba.length - lengkap.length) + " pesanan"],
            ].map(([k, v]) => (
              <div className={s.box} key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <small>
            Seluruh periode · Ringkasan hanya menghitung pesanan dengan biaya terkonfirmasi. Pembayaran terverifikasi
            dibatasi nilai pesanan dan dikurangi refund yang ditransfer.
          </small>
          <div className={s.columns}>
            <div className={s.stack}>
              {cariData}
              <Tabel
                judul="Laba per pesanan"
                kolom={["Nomor", "Bersih", "Bahan SPK", "Lain + tenaga", "Laba"]}
                isi={d.laba
                  .filter((x) => cocok(x.nomor + " " + (x.nama ?? "")))
                  .map((x) => [
                    <button key={x.id} onClick={() => { pesan(x.id); }}>
                      {x.nomor}
                    </button>,
                    rp(x.bersih),
                    rp(x.bahan),
                    x.tenaga === null ? "Belum lengkap" : rp(x.tenaga + (x.lain ?? 0)),
                    x.tenaga === null ? "—" : rp(x.bersih - x.bahan - x.tenaga - (x.lain ?? 0)),
                  ])}
              />
            </div>
            {p && (
              <form className={s.box} onSubmit={kirim("BIAYA")}>
                <strong>
                  <Wallet /> Biaya aktual
                </strong>
                <label>
                  Pesanan
                  <select name="id" value={p.id} onChange={(e) => { pesan(e.target.value); }}>
                    {d.laba.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nomor} · {x.nama ?? "Umum"}
                      </option>
                    ))}
                  </select>
                </label>
                <div className={s.calc}>
                  Bahan dari SPK <b>{rp(p.bahan)}</b>
                </div>
                <div className={s.stack} key={p.id}>
                  {angka("Tenaga kerja (Rp)", "tenaga", p.tenaga ?? undefined, false, true)}
                  {angka("Biaya lain di luar SPK (Rp)", "lain", p.lain ?? undefined, false, true)}
                </div>
                <small>Isi total terbaru. Masukkan 0 jika tidak ada biaya.</small>
                <button className={s.primary} disabled={sibuk}>
                  Konfirmasi biaya
                </button>
              </form>
            )}
          </div>
        </>
      )}
      {tab === 3 && d.owner && (
        <div className={s.columns}>
          <section className={s.box}>
            <strong>
              <Users /> Harga pelanggan
            </strong>
            {user ? (
              <form className={s.stack} onSubmit={kirim("SEGMEN")}>
                <label>
                  Pelanggan
                  <select name="id" value={user.id} onChange={(e) => { ubah(e.target.value); }}>
                    {d.pelanggan.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nama} · {x.nama_usaha ?? x.id.slice(0, 6)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Segmen
                  <select key={user.id + user.segmen_pos} name="segmen" defaultValue={user.segmen_pos}>
                    {segmen.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <small>Harga Retail berlaku jika tarif khusus belum tersedia atau jumlah belum memenuhi minimum.</small>
                <button className={s.primary} disabled={sibuk}>
                  Simpan segmen
                </button>
              </form>
            ) : (
              <p>Belum ada pelanggan aktif.</p>
            )}
          </section>
          <div className={s.stack}>
            {cariData}
            <Tabel
              judul="Pelanggan aktif"
              kolom={["Pelanggan", "Usaha", "Segmen"]}
              isi={d.pelanggan
                .filter((x) => cocok(x.nama + " " + (x.nama_usaha ?? "")))
                .map((x) => [
                  <button key={x.id} onClick={() => { ubah(x.id); }}>
                    {x.nama}
                  </button>,
                  x.nama_usaha ?? "—",
                  x.segmen_pos,
                ])}
            />
            <Tabel
              judul="Tarif khusus"
              kolom={["Varian", "Segmen", "Minimum", "Harga"]}
              isi={d.tarif.map((x) => [x.varian, x.segmen, x.minimum, rp(x.harga)])}
            />
          </div>
        </div>
      )}
    </div>
  );
}
