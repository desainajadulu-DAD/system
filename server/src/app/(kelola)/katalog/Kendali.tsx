"use client";
import { Rilis } from "./Rilis";
import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { Printer, ClipboardCheck, ReceiptText, Calculator } from "lucide-react";
import type { KendaliData } from "@/modul/master/kendali";
import { useSimpan } from "./Master";
import { Tabel } from "./Alur";
import s from "./master.module.css";
const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
const qty = (n: number) => (n / 1000).toLocaleString("id-ID");
function Label({ kode, nama }: { kode: string; nama: string }): ReactNode {
  const bar = useRef<HTMLCanvasElement>(null),
    qr = useRef<HTMLCanvasElement>(null);
  const [state, ubah] = useState("Menyiapkan label…");
  useEffect(() => {
    let hidup = true;
    async function buat(): Promise<void> {
      try {
        JsBarcode(bar.current, kode, { format: "CODE128", width: 3, height: 100, margin: 30, displayValue: false });
        await QRCode.toCanvas(qr.current, kode, { width: 240, margin: 4 });
        // Pustaka QR menetapkan ukuran piksel inline. Ikuti lebar kolom di layar dan saat dicetak.
        qr.current?.style.removeProperty("width");
        qr.current?.style.removeProperty("height");
        if (hidup) ubah("");
      } catch {
        if (hidup) ubah("Label gagal dibuat. Periksa kode item.");
      }
    }
    void buat();
    return () => {
      hidup = false;
    };
  }, [kode]);
  return (
    <section className={s.box}>
      <strong>Pratinjau label</strong>
      <div className={s.labelPrint}>
        <b>{nama}</b>
        <div>
          <canvas ref={bar} aria-label="Barcode Code 128" />
          <canvas ref={qr} aria-label="Kode QR" />
        </div>
        {kode}
      </div>
      {state && <span role="status">{state}</span>}
      <button disabled={!!state} className={s.primary} onClick={() => { window.print(); }}>
        <Printer size={16} /> Cetak label
      </button>
    </section>
  );
}
export function Kendali({ data: d }: { data: KendaliData }): ReactNode {
  const { simpan, status, sibuk } = useSimpan();
  const [tab, pilih] = useState(0),
    [kode, setKode] = useState(""),
    [fisik, setFisik] = useState(""),
    [produk, setProduk] = useState(false),
    [id, setId] = useState(""),
    [order, setOrder] = useState(""),
    [balik, setBalik] = useState("");
  const bahan = d.stok.find((x) => x.kode === kode) ?? d.stok.at(0);
  const item = produk ? d.produk : d.stok;
  const label = item.find((x) => x.kode === kode) ?? item.at(0);
  const po = d.utang.find((x) => x.id === id) ?? d.utang.find((x) => x.sisa > 0) ?? d.utang.at(0);
  const pesanan = d.hpp.find((x) => x.id === order) ?? d.hpp.at(0);
  const lengkap = d.hpp.filter((x) => x.total !== null);
  const rendah = d.stok.filter((x) => x.rendah);
  const koreksi = d.riwayat.find((x) => x.id === balik && !x.dibalik);
  function kirim(jenis: string) {
    return (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const isi: Record<string, unknown> = { jenis };
      for (const [k, v] of form)
        isi[k] = ["tenaga", "lain", "nominal", "awal"].includes(k)
          ? Number(v)
          : k === "fisik"
            ? Math.round(Number(v) * 1000)
            : v;
      simpan({ aksi: jenis === "BIAYA" ? "ALUR" : "KENDALI", isi });
    };
  }
  const ref = (
    <label>
      Referensi atau alasan
      <input name="referensi" required maxLength={120} />
    </label>
  );
  const ringkas = [
    ["Saldo utang", rp(d.utang.reduce((n, x) => n + x.sisa, 0)), 3],
    ["Lewat jatuh tempo", rp(d.utang.filter((x) => x.terlambat).reduce((n, x) => n + x.sisa, 0)), 3],
    ["Stok minimum", String(rendah.length) + " bahan", 0],
    ["HPP terkonfirmasi", rp(lengkap.reduce((n, x) => n + (x.total ?? 0), 0)), 2],
  ] as const;
  return (
    <div className={s.stack}>
      {tab < 4 && <div className={[s.cards, s.ownerGrid].join(" ")}>
        {ringkas.map(([judul, n, i]) => (
          <button key={judul} className={s.summaryOwner} onClick={() => { pilih(i); }}>
            {judul}
            <strong>{n}</strong>
          </button>
        ))}
      </div>
      }
      <div className={s.switcher}>
        {["Opname", "Label", "HPP aktual", "Utang", "Gudang & rak", "Laporan", "WhatsApp"].map((x, i) => (
          <button key={x} onClick={() => { pilih(i); }} aria-pressed={i === tab}>
            {x}
          </button>
        ))}
        {status}
      </div>
      {tab >= 4 && <Rilis key={tab} tab={tab} data={d.rilis} />}
      {tab === 0 && (
        <>
          <div className={s.columns}>
            <section className={s.box}>
              <strong>
                <ClipboardCheck /> Opname bahan
              </strong>
              {bahan ? (
                <form className={s.stack} onSubmit={kirim("OPNAME")}>
                  <label>
                    Bahan
                    <select
                      name="kode"
                      value={bahan.kode}
                      onChange={(e) => {
                        setKode(e.target.value);
                        setFisik("");
                      }}
                    >
                      {d.stok.map((x) => (
                        <option key={x.kode} value={x.kode}>
                          {x.nama} · {x.kode}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input type="hidden" name="awal" value={bahan.stok} />
                  <div className={s.row}>
                    <label>
                      Stok tercatat
                      <input readOnly value={qty(bahan.stok) + " " + bahan.satuan} />
                    </label>
                    <label>
                      Jumlah fisik ({bahan.satuan})
                      <input
                        name="fisik"
                        type="number"
                        min="0"
                        step="0.001"
                        required
                        value={fisik}
                        onChange={(e) => { setFisik(e.target.value); }}
                      />
                    </label>
                  </div>
                  <div className={s.calc}>
                    Selisih{" "}
                    <b>{fisik ? qty(Math.round(Number(fisik) * 1000) - bahan.stok) + " " + bahan.satuan : "—"}</b>
                  </div>
                  {ref}
                  <small>Stok akan disesuaikan ke jumlah fisik. Untuk koreksi, catat opname baru.</small>
                  <button disabled={sibuk} className={s.primary}>
                    Catat opname
                  </button>
                </form>
              ) : (
                <p>Belum ada bahan aktif.</p>
              )}
            </section>
            <Tabel
              judul="Riwayat opname"
              kolom={["Waktu WIB", "Bahan", "Fisik", "Selisih", "Alasan"]}
              isi={d.opname.map((x) => [
                x.tanggal,
                x.nama,
                qty(x.fisik) + " " + x.satuan,
                qty(x.fisik - x.awal),
                x.alasan,
              ])}
            />
          </div>
          <Tabel
            judul="Bahan di batas minimum"
            kolom={["Bahan", "Stok", "Minimum", "Saran beli"]}
            isi={rendah.map((x) => [x.nama, qty(x.stok) + " " + x.satuan, qty(x.limit?.minimum ?? 0), qty(x.beli)])}
          />
        </>
      )}
      {tab === 1 && (
        <div className={s.columns}>
          <section className={s.box}>
            <strong>Pilih bahan atau produk</strong>
            <div className={s.row}>
              {["Bahan baku", "Produk jadi"].map((x, i) => (
                <button
                  key={x}
                  aria-pressed={produk === !!i}
                  onClick={() => {
                    setProduk(!!i);
                    setKode("");
                    setFisik("");
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            {label ? (
              <label>
                Nama dan kode
                <select
                  value={label.kode}
                  onChange={(e) => {
                    setKode(e.target.value);
                    setFisik("");
                  }}
                >
                  {item.map((x) => (
                    <option key={x.kode} value={x.kode}>
                      {x.nama} · {x.kode}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>Belum ada item aktif.</p>
            )}
            <small>Barcode dan QR memuat kode yang sama. Pilih cetak atau simpan PDF dari dialog perangkat.</small>
          </section>
          {label && <Label key={label.kode} {...label} />}
        </div>
      )}
      {tab === 2 && (
        <div className={s.columns}>
          <Tabel
            judul="HPP aktual per pesanan"
            kolom={["Pesanan", "Bahan SPK", "Tenaga", "Lain", "HPP"]}
            isi={d.hpp.map((x) => [
              <button key={x.id} onClick={() => { setOrder(x.id); }}>
                {x.nomor}
              </button>,
              rp(x.bahan),
              x.tenaga === null ? "—" : rp(x.tenaga),
              x.lain === null ? "—" : rp(x.lain),
              x.total === null ? "Belum lengkap" : rp(x.total),
            ])}
          />
          {pesanan && (
            <form key={pesanan.id} className={s.box} onSubmit={kirim("BIAYA")}>
              <strong>
                <Calculator /> Rincian HPP
              </strong>
              <label>
                Pesanan
                <select name="id" value={pesanan.id} onChange={(e) => { setOrder(e.target.value); }}>
                  {d.hpp.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nomor} · {x.nama ?? "Umum"}
                    </option>
                  ))}
                </select>
              </label>
              <div className={s.calc}>
                Bahan SPK <b>{rp(pesanan.bahan)}</b>
              </div>
              <label>
                Tenaga kerja (Rp)
                <input required type="number" min="0" name="tenaga" defaultValue={pesanan.tenaga ?? undefined} />
              </label>
              <label>
                Biaya lain di luar SPK (Rp)
                <input required type="number" min="0" name="lain" defaultValue={pesanan.lain ?? undefined} />
              </label>
              <small>
                Isi total terbaru, termasuk nol bila tidak ada biaya. HPP dan laba pesanan diperbarui bersama.
              </small>
              <button disabled={sibuk} className={s.primary}>
                Konfirmasi biaya
              </button>
            </form>
          )}
        </div>
      )}
      {tab === 3 && (
        <>
          <div className={s.columns}>
            <Tabel
              judul="Utang per pesanan pembelian"
              kolom={["PO", "Pemasok", "Diterima", "Jatuh tempo", "Sisa"]}
              isi={d.utang.map((x) => [
                <button key={x.id} onClick={() => { setId(x.id); }}>
                  {x.nomor}
                </button>,
                x.mitra,
                rp(x.diterima),
                <span key="tempo" className={x.terlambat ? s.warn : ""}>
                  {x.tempo ?? "Belum diatur"}
                </span>,
                x.sisa ? rp(x.sisa) : "Lunas",
              ])}
            />
            {po && (
              <section key={po.id} className={s.box}>
                <strong>
                  <ReceiptText /> Catatan pemasok
                </strong>
                <label>
                  Pesanan pembelian
                  <select value={po.id} onChange={(e) => { setId(e.target.value); }}>
                    {d.utang.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nomor} · {x.mitra}
                      </option>
                    ))}
                  </select>
                </label>
                <div className={s.calc}>
                  {po.nama} · Sisa tagihan <b>{rp(po.sisa)}</b>
                </div>
                {po.sisa > 0 && (
                  <>
                    <form key={po.dibayar} className={s.stack} onSubmit={kirim("BAYAR")}>
                      <input name="po" type="hidden" value={po.id} />
                      <label>
                        Jumlah dibayar (Rp)
                        <input name="nominal" type="number" min="1" max={po.sisa} required />
                      </label>
                      {ref}
                      <small>Catat pembayaran yang sudah dilakukan. Tidak ada transfer otomatis.</small>
                      <button className={s.primary} disabled={sibuk}>
                        Catat pembayaran
                      </button>
                    </form>
                    <form className={s.stack} onSubmit={kirim("TEMPO")}>
                      <input name="po" type="hidden" value={po.id} />
                      <label>
                        Jatuh tempo
                        <input type="date" name="tempo" defaultValue={po.tempo ?? ""} required />
                      </label>
                      {ref}
                      <button disabled={sibuk}>Simpan jatuh tempo</button>
                    </form>
                  </>
                )}
              </section>
            )}
          </div>
          <Tabel
            judul="Riwayat pemasok"
            kolom={["PO", "Referensi", "Nilai atau tempo", "Koreksi"]}
            isi={d.riwayat.map((x) => [
              x.nomor,
              x.referensi,
              x.tempo ?? rp(x.nominal ?? 0),
              x.dibalik ? (
                "Sudah dibalik"
              ) : (x.nominal ?? 0) > 0 ? (
                <button key={x.id} onClick={() => { setBalik(x.id); }}>
                  Balik pembayaran
                </button>
              ) : (
                "—"
              ),
            ])}
          />
          {koreksi && (
            <form className={s.box} onSubmit={kirim("KOREKSI")}>
              <strong>
                Balik {rp(koreksi.nominal ?? 0)} · {koreksi.nomor}
              </strong>
              <input type="hidden" name="po" value={koreksi.po} />
              <input type="hidden" name="id" value={koreksi.id} />
              {ref}
              <button disabled={sibuk}>Konfirmasi pembalikan</button>
              <button type="button" onClick={() => { setBalik(""); }}>
                Batal
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
