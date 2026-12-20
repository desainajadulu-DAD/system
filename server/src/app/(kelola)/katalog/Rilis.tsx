"use client";
import { useState, type ReactNode, type SubmitEvent } from "react";
import type { DataRilis } from "@/modul/master/rilis";
import { Tabel } from "./Alur";
import { useSimpan } from "./Master";
import s from "./master.module.css";

const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
export function Rilis({ tab, data: d }: { tab: number; data: DataRilis }): ReactNode {
  const { simpan, sibuk, status } = useSimpan();
  const [kode, setKode] = useState(""),
    [cari, setCari] = useState(""),
    [dari, setDari] = useState(d.hari.slice(0, 8) + "01"),
    [sampai, setSampai] = useState(d.hari),
    [balik, setBalik] = useState("");
  const b = d.bahan.find((x) => x.kode === kode) ?? d.bahan.at(0);
  const catatan = (
    <label>
      Catatan
      <input name="catatan" maxLength={160} required />
    </label>
  );
  function rekam(jenis: string) {
    return (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const isi: Record<string, unknown> = { jenis };
      for (const [k, v] of new FormData(e.currentTarget)) isi[k] = k === "nominal" ? Number(v) : v;
      if (jenis === "LOKASI") isi.awal = b?.lokasi?.id ?? null;
      simpan({ aksi: "RILIS", isi });
    };
  }
  function buatReferensi(jenis: string) {
    return (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      simpan({
        aksi: "REFERENSI",
        jenis,
        nama: new FormData(e.currentTarget).get("nama"),
        jalur: "BERSAMA",
        induk: null,
        aktif: true,
      });
    };
  }
  if (tab === 4)
    return (
      <>
        {status}
        <div className={s.columns}>
          <section className={s.box}>
            <strong>Lokasi utama bahan</strong>
            {b && ["GUDANG", "RAK"].every((j) => d.referensi.some((r) => r.jenis === j)) ? (
              <form className={s.stack} onSubmit={rekam("LOKASI")} key={b.lokasi?.id ?? b.kode}>
                <label>
                  Bahan
                  <select name="kode" value={b.kode} onChange={(e) => { setKode(e.target.value); }}>
                    {d.bahan.map((x) => (
                      <option key={x.kode} value={x.kode}>
                        {x.nama} · {x.kode}
                      </option>
                    ))}
                  </select>
                </label>
                <div className={s.calc}>
                  Lokasi saat ini<b>{b.lokasi ? b.lokasi.gudang + " · " + b.lokasi.rak : "Belum ditempatkan"}</b>
                </div>
                <div className={s.row}>
                  {["GUDANG", "RAK"].map((j) => (
                    <label key={j}>
                      {j === "RAK" ? "Rak" : "Gudang"}
                      <select name={j.toLowerCase()} required defaultValue="">
                        <option value="" disabled>
                          Pilih
                        </option>
                        {d.referensi
                          .filter((x) => x.jenis === j)
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.nama}
                            </option>
                          ))}
                      </select>
                    </label>
                  ))}
                </div>
                {catatan}
                <small>Seluruh stok bahan memakai satu lokasi utama. Perpindahan tidak mengubah jumlah stok.</small>
                <button disabled={sibuk} className={s.primary}>
                  Simpan lokasi
                </button>
              </form>
            ) : (
              <p>Siapkan bahan, gudang, dan rak aktif untuk mulai menempatkan stok.</p>
            )}
            {["GUDANG", "RAK"].map((j) => (
              <form key={j + d.referensi.length.toString()} className={s.row} onSubmit={buatReferensi(j)}>
                <label>
                  {j === "RAK" ? "Nama rak" : "Nama gudang"}
                  <input required name="nama" maxLength={120} />
                </label>
                <button disabled={sibuk}>Tambah {j.toLowerCase()}</button>
              </form>
            ))}
          </section>
          <Tabel
            judul="Lokasi dan stok"
            kolom={["Bahan", "Gudang", "Rak", "Stok"]}
            isi={d.bahan.map((x) => [
              <button key={x.kode} onClick={() => { setKode(x.kode); }}>
                {x.nama}
              </button>,
              x.lokasi?.gudang ?? "—",
              x.lokasi?.rak ?? "—",
              (x.stok / 1000).toLocaleString("id-ID") + " " + x.satuan,
            ])}
          />
        </div>
        <Tabel
          judul="Riwayat penempatan"
          kolom={["Waktu WIB", "Bahan", "Gudang", "Rak", "Catatan"]}
          isi={d.riwayat.map((x) => [x.pada, x.nama, x.gudang, x.rak, x.catatan])}
        />
      </>
    );
  if (tab === 6) {
    const daftar = d.pesan.filter((x) => (x.nomor + " " + x.status).toLowerCase().includes(cari.trim().toLowerCase()));
    const pilih = daftar.find((x) => x.nomor === kode) ?? daftar.at(0);
    return (
      <div className={s.columns}>
        <div className={s.stack}>
          <label>
            Cari nomor atau status pesanan
            <input type="search" value={cari} onChange={(e) => { setCari(e.target.value); }} />
          </label>
          <Tabel
            judul="Pesan dari status terkini"
            kolom={["Nomor pesanan", "Status"]}
            isi={daftar.map((x) => [
              <button key={x.nomor} aria-pressed={x === pilih} onClick={() => { setKode(x.nomor); }}>
                {x.nomor}
              </button>,
              x.status,
            ])}
          />
        </div>
        <section className={s.box}>
          <strong>Pratinjau WhatsApp</strong>
          {pilih ? (
            <>
              <b>
                {pilih.nomor} · {pilih.status}
              </b>
              <div className={s.calc}>{pilih.isi}</div>
              <small>Periksa penerima dan isi pesan. Kirim melalui aplikasi WhatsApp.</small>
              <a href={pilih.url} className={s.wa} target="_blank" rel="noreferrer">
                Buka WhatsApp
              </a>
            </>
          ) : (
            <p>Tidak ada pesanan yang cocok dengan nomor WhatsApp yang valid.</p>
          )}
        </section>
      </div>
    );
  }
  const periode = (x: { tanggal: string }) => x.tanggal >= dari && x.tanggal <= sampai;
  const arus = d.arus.filter(periode),
    hasil = d.hasil.filter(periode),
    biaya = d.biaya.filter(periode);
  const masuk = arus.reduce((n, x) => n + Math.max(x.nilai, 0), 0),
    keluar = arus.reduce((n, x) => n - Math.min(x.nilai, 0), 0);
  const beban = biaya.reduce((n, x) => n + x.nominal, 0);
  const laba = hasil.reduce((n, x) => n + x.bersih - (x.hpp ?? 0), 0) - beban;
  const kurang = hasil.filter((x) => x.hpp === null).length;
  const koreksi = biaya.find((x) => x.id === balik && !x.dibalik);
  return (
    <>
      <div className={s.box}>
        <div className={s.row}>
          <label>
            Dari (WIB)
            <input type="date" value={dari} max={sampai} onChange={(e) => { setDari(e.target.value); }} />
          </label>
          <label>
            Sampai (WIB)
            <input type="date" value={sampai} min={dari} max={d.hari} onChange={(e) => { setSampai(e.target.value); }} />
          </label>
          {status}
        </div>
      </div>
      {!dari || !sampai || dari > sampai || sampai > d.hari ? (
        <p role="alert">Periksa rentang tanggal.</p>
      ) : (
        <>
          <div className={[s.cards, s.ownerGrid].join(" ")}>
            {[
              ["Kas masuk", rp(masuk)],
              ["Kas keluar", rp(keluar)],
              ["Selisih kas", rp(masuk - keluar)],
              ["Laba rugi operasional", kurang ? String(kurang) + " HPP belum lengkap" : rp(laba)],
            ].map(([judul, n]) => (
              <div key={judul} className={s.summaryOwner} style={{ cursor: "default" }}>
                {judul}
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <small>
            Kas mengikuti tanggal transaksi tercatat, termasuk pembalik dan refund. Laba memakai pembayaran bersih
            terkini pesanan yang selesai pada periode ini, dikurangi HPP dan beban. Data HPP tidak otomatis dianggap
            pengeluaran kas.
          </small>
          <div className={s.columns}>
            <div className={s.stack}>
              <Tabel
                judul="Hasil pesanan selesai"
                kolom={["Pesanan", "Bersih", "HPP", "Laba kotor"]}
                isi={hasil.map((x) => [
                  x.nomor,
                  rp(x.bersih),
                  x.hpp === null ? "Belum lengkap" : rp(x.hpp),
                  x.hpp === null ? "—" : rp(x.bersih - x.hpp),
                ])}
              />
              <Tabel
                judul="Arus kas"
                kolom={["Tanggal", "Jenis", "Referensi", "Nilai"]}
                isi={arus.map((x) => [x.tanggal, x.jenis, x.nomor, rp(x.nilai)])}
              />
            </div>
            <div className={s.stack}>
              <form className={s.box} key={d.biaya.length} onSubmit={rekam("BEBAN")}>
                <strong>Beban operasional</strong>
                <label>
                  Tanggal pembayaran
                  <input name="tanggal" type="date" required min={dari} max={sampai} defaultValue={sampai} />
                </label>
                <label>
                  Nominal (Rp)
                  <input name="nominal" type="number" min="1" required />
                </label>
                {catatan}
                <small>Hanya pengeluaran yang sudah dibayar di luar HPP, refund, dan pembayaran pemasok.</small>
                <button className={s.primary} disabled={sibuk}>
                  Catat beban
                </button>
              </form>
              <Tabel
                judul={"Total beban · " + rp(beban)}
                kolom={["Catatan", "Nilai", "Koreksi"]}
                isi={biaya.map((x) => [
                  x.catatan,
                  rp(x.nominal),
                  x.dibalik ? (
                    "Dibalik"
                  ) : x.nominal < 0 ? (
                    "—"
                  ) : (
                    <button key={x.id} onClick={() => { setBalik(x.id); }}>
                      Balik
                    </button>
                  ),
                ])}
              />
              {koreksi && (
                <form className={s.box} onSubmit={rekam("BALIK_BEBAN")}>
                  <strong>
                    Balik {rp(koreksi.nominal)} · {koreksi.catatan}
                  </strong>
                  <input type="hidden" name="id" value={koreksi.id} />
                  {catatan}
                  <button disabled={sibuk}>Konfirmasi pembalikan</button>
                  <button type="button" onClick={() => { setBalik(""); }}>
                    Batal
                  </button>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
