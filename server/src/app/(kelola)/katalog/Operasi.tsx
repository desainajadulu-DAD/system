"use client";
import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Workflow, Boxes, Truck, ChartNoAxesCombined, FileText, Layers } from "lucide-react";
import type { Inventori, ItemSimulasi } from "@/modul/master/inventori";
import { simulasi, tarifUntuk, segmen, type Segmen } from "@/modul/master/simulasi";
import { useSimpan } from "./Master";
import s from "./master.module.css";
const rp = (n: number | null) => (n === null ? "Belum diatur" : "Rp" + n.toLocaleString("id-ID"));
const jumlah = (n: number) => (n / 1000).toLocaleString("id-ID");
export function Navigasi({
  aktif,
  owner,
  kelola = true,
}: {
  aktif: string;
  owner: boolean;
  kelola?: boolean;
}): React.ReactNode {
  return (
    <nav className={s.tabs} aria-label="Operasi katalog">
      {(
        [
          ["produk", "Produk", Layers],
          ["inventori", "Inventori", Boxes],
          ["alur", "Operasi", Workflow],
          ["kendali", "Kendali", LayoutDashboard],
          ["laba", "Harga & laba", ChartNoAxesCombined],
          ["pdf", "Katalog PDF", FileText],
        ] as const
      ).map(([kode, label, Icon]) =>
        ((kode === "inventori" || kode === "alur") && !kelola) || ((kode === "laba" || kode === "kendali") && !owner) ? null : (
          <Link key={kode} aria-current={aktif === kode ? "page" : undefined} href={"/katalog?panel=" + kode}>
            <Icon size={17} />
            {label}
          </Link>
        ),
      )}
    </nav>
  );
}
export function Gudang({ data, owner }: { data: Inventori; owner: boolean }): React.ReactNode {
  const supplier = useSimpan(),
    gerak = useSimpan();
  const [masuk, pilih] = useState(true);
  const [cari, filter] = useState("");
  const [bahan, set] = useState(data.saldo.at(0)?.kode ?? "");
  const [balik, ubah] = useState("");
  const unit = data.saldo.find((b) => b.kode === bahan)?.satuan;
  return (
    <div className={s.stack}>
      <section className={s.box}>
        <div className={s.row}>
          <Truck size={22} />
          <strong>Pemasok</strong>
          {supplier.status}
        </div>
        <form
          className={s.row}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            supplier.simpan({ aksi: "PEMASOK", nama: f.get("nama"), nomor: f.get("hp") || null });
          }}
        >
          <label>
            Nama pemasok
            <input required name="nama" maxLength={120} placeholder="Nama usaha" />
          </label>
          <label>
            WhatsApp (opsional)
            <input name="hp" type="tel" placeholder="08…" />
          </label>
          <button className={s.primary} disabled={supplier.sibuk}>
            Simpan pemasok
          </button>
        </form>
        <details>
          <summary>Daftar pemasok ({data.pemasok.length})</summary>
          <p>Nama yang sama memperbarui kontak. Nomor kosong menghapus kontak.</p>
          {data.pemasok.map((x) => (
            <div className={s.line} key={x.id}>
              {x.nama}
              {x.nomor && (
                <a href={"https://wa.me/" + x.nomor} target="_blank" rel="noreferrer">
                  +{x.nomor}
                </a>
              )}
            </div>
          ))}
        </details>
      </section>
      <section className={s.box}>
        <div className={s.row}>
          <strong>Catat mutasi</strong>
          {gerak.status}
        </div>
        {data.saldo.length ? (
          <form
            className={s.row}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              gerak.simpan({
                aksi: "MUTASI",
                kode: bahan,
                jumlah: Math.round(Number(f.get("qty")) * 1000) * (masuk ? 1 : -1),
                harga: masuk ? Number(f.get("harga")) : null,
                pemasok: f.get("pemasok") || null,
                referensi: f.get("ref"),
              });
            }}
          >
            <label>
              Jenis
              <select
                onChange={(e) => {
                  pilih(e.target.value === "in");
                }}
              >
                <option value="in">Pembelian</option>
                <option value="out">Pemakaian</option>
              </select>
            </label>
            <label>
              Bahan
              <select
                required
                value={bahan}
                onChange={(e) => {
                  set(e.target.value);
                }}
              >
                {data.saldo.map((b) => (
                  <option key={b.kode} value={b.kode}>
                    {b.kode} · {b.nama}
                  </option>
                ))}
              </select>
            </label>
            {masuk && (
              <label>
                Pemasok
                <select required name="pemasok">
                  <option value="">Pilih pemasok</option>
                  {data.pemasok.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nama}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Jumlah ({unit})<input name="qty" type="number" required min=".001" step=".001" />
            </label>
            {masuk && (
              <label>
                Harga per {unit} (Rp)
                <input name="harga" type="number" min="1" required />
              </label>
            )}
            <label>
              Referensi
              <input required name="ref" maxLength={120} placeholder={masuk ? "Nomor nota" : "Nomor SPK"} />
            </label>
            <button disabled={gerak.sibuk} className={s.wa}>
              Simpan mutasi
            </button>
          </form>
        ) : (
          <p>
            Tambahkan bahan lewat <Link href="/katalog">Produk</Link> → Kategori & referensi → Bahan.
          </p>
        )}
      </section>
      <section className={s.box}>
        <div className={s.row}>
          <strong>Saldo bahan</strong>
          <label>
            Cari bahan
            <input
              type="search"
              value={cari}
              onChange={(e) => {
                filter(e.target.value);
              }}
            />
          </label>
        </div>
        <div className={s.scroll}>
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama bahan</th>
                <th>Satuan</th>
                <th>Stok</th>
                <th>Harga beli terakhir</th>
              </tr>
            </thead>
            <tbody>
              {data.saldo
                .filter((x) => (x.kode + " " + x.nama).toLowerCase().includes(cari.toLowerCase()))
                .map((b) => (
                  <tr key={b.kode}>
                    <td>{b.kode}</td>
                    <td>{b.nama}</td>
                    <td>{b.satuan}</td>
                    <td>{b.tercatat ? jumlah(b.stok) : "Belum tercatat"}</td>
                    <td>{rp(b.harga)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={s.box}>
        <strong>Riwayat pembelian dan pemakaian</strong>
        {balik && (
          <form
            className={s.row}
            onSubmit={(e) => {
              e.preventDefault();
              gerak.simpan({ aksi: "BALIK", id: balik, referensi: new FormData(e.currentTarget).get("alasan") });
              ubah("");
            }}
          >
            <label>
              Alasan pembalik · {data.riwayat.find((x) => x.id === balik)?.referensi}
              <input name="alasan" required maxLength={120} />
            </label>
            <button className={s.primary}>Konfirmasi pembalik</button>
            <button
              type="button"
              onClick={() => {
                ubah("");
              }}
            >
              Batal
            </button>
          </form>
        )}
        {data.riwayat.length ? (
          <div className={s.scroll}>
            <table>
              <thead>
                <tr>
                  {["Waktu (WIB)", "Jenis", "Bahan", "Pemasok / Referensi", "Jumlah", "Harga satuan", "Status"].map(
                    (x) => (
                      <th key={x}>{x}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {data.riwayat.map((x) => (
                  <tr key={x.id}>
                    <td>{new Date(x.pada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</td>
                    <td>{x.balik ? "Pembalik" : x.jumlah > 0 ? "Pembelian" : "Pemakaian"}</td>
                    <td>{x.nama}</td>
                    <td>
                      {x.pemasok} {x.referensi}
                    </td>
                    <td>{jumlah(x.jumlah)}</td>
                    <td>{x.harga ? rp(x.harga) : "—"}</td>
                    <td>
                      {x.dibalik ? (
                        "Dibalik"
                      ) : owner && !x.balik ? (
                        <button
                          disabled={gerak.sibuk}
                          onClick={() => {
                            ubah(x.id);
                          }}
                        >
                          Balik
                        </button>
                      ) : (
                        "Tercatat"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Belum ada mutasi bahan.</p>
        )}
      </section>
    </div>
  );
}
export function Laba({ items }: { items: ItemSimulasi[] }): React.ReactNode {
  const { simpan, sibuk, status } = useSimpan();
  const [v, pilih] = useState(items.at(0)?.varian ?? "");
  const [tipe, atur] = useState<Segmen>("Retail");
  const [daftar, set] = useState([{ varian: v, qty: items.at(0)?.moq ?? 1 }]);
  const [biaya, tambah] = useState(0);
  const aktif = items.find((i) => i.varian === v);
  const opsi = items.map((i) => (
    <option key={i.varian} value={i.varian}>
      {i.varian} · {i.nama}
    </option>
  ));
  const baris = daftar.map(({ varian, qty }) => {
    const item = items.find((x) => x.varian === varian);
    const total = daftar.reduce((n, x) => n + (x.varian === varian ? x.qty : 0), 0);
    const sah = item && total >= (item.moq ?? 1) && total % (item.kelipatan ?? 1) === 0;
    return { jumlah: qty, harga: sah ? tarifUntuk(item.tarif, varian, tipe, total) : null, hpp: item?.hpp ?? null };
  });
  const hasil = simulasi(baris, biaya);
  if (!aktif) return <p>Belum ada varian aktif.</p>;
  return (
    <div className={s.columns}>
      <div className={s.stack}>
        <section className={s.box}>
          <strong>Atur harga jual & segmen</strong>
          <label>
            Varian produk
            <select
              value={v}
              onChange={(e) => {
                pilih(e.target.value);
              }}
            >
              {opsi}
            </select>
          </label>
          <div>
            HPP disetujui · {rp(aktif.hpp)} ·{" "}
            <Link href={"/katalog/" + v.split("-")[0] + "#harga"}>Kelola harga retail</Link>
          </div>
          <form
            className={s.row}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              simpan({
                aksi: "TARIF",
                varian: v,
                segmen: f.get("jenis"),
                minimum: Number(f.get("min")),
                harga: Number(f.get("rp")),
              });
            }}
          >
            <label>
              Segmen
              <select name="jenis">
                <option>Reseller</option>
                <option>Grosir</option>
              </select>
            </label>
            <label>
              Jumlah minimum
              <input name="min" required type="number" min={1} />
            </label>
            <label>
              Harga jual (Rp)
              <input name="rp" required type="number" min={1} />
            </label>
            <button disabled={sibuk} className={s.primary}>
              Tetapkan harga
            </button>
            {status}
          </form>
          <p>
            Harga khusus berlaku untuk simulasi, PDF dan WhatsApp. Minimum yang sama mengganti tarif sebelumnya. Kasir
            dan toko tetap menggunakan harga retail.
          </p>
        </section>
        <section className={s.box}>
          <strong>Harga per segmen · {v}</strong>
          {aktif.tarif.length ? (
            <div className={s.scroll}>
              <table>
                <thead>
                  <tr>
                    <th>Segmen</th>
                    <th>Min.</th>
                    <th>Harga</th>
                    <th>Laba/unit</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {aktif.tarif.map((t) => (
                    <tr key={t.segmen + String(t.minimum)}>
                      <td>{t.segmen}</td>
                      <td>{t.minimum}</td>
                      <td>{rp(t.harga)}</td>
                      <td>{rp(aktif.hpp === null ? null : t.harga - aktif.hpp)}</td>
                      <td>
                        {t.segmen !== "Retail" && (
                          <button
                            disabled={sibuk}
                            onClick={() => {
                              if (window.confirm("Nonaktifkan harga ini?"))
                                simpan({ aksi: "TARIF", segmen: t.segmen, varian: v, minimum: t.minimum, harga: null });
                            }}
                          >
                            Nonaktifkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Belum ada harga untuk varian ini.</p>
          )}
        </section>
      </div>
      <section className={s.box}>
        <strong>Simulasi laba pesanan</strong>
        <label>
          Segmen pelanggan
          <select
            value={tipe}
            onChange={(e) => {
              atur(e.target.value as Segmen);
            }}
          >
            {segmen.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {daftar.map((b, i) => (
          <div className={s.calc} key={i}>
            <label>
              Produk {i + 1}
              <select
                value={b.varian}
                onChange={(e) => {
                  const varian = e.target.value;
                  set(
                    daftar.map((x, j) =>
                      j === i ? { varian, qty: items.find((a) => a.varian === varian)?.moq ?? 1 } : x,
                    ),
                  );
                }}
              >
                {opsi}
              </select>
            </label>
            <div className={s.row}>
              <label>
                Jumlah
                <input
                  type="number"
                  min={1}
                  value={b.qty || ""}
                  onChange={(e) => {
                    set(daftar.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) } : x)));
                  }}
                />
              </label>
              <button
                disabled={daftar.length === 1}
                onClick={() => {
                  set(daftar.filter((_, j) => i !== j));
                }}
              >
                Hapus
              </button>
            </div>
            <p>
              Harga {rp(baris[i].harga)} · HPP {rp(baris[i].hpp)}
            </p>
          </div>
        ))}
        <button
          onClick={() => {
            set([...daftar, { varian: v, qty: aktif.moq ?? 1 }]);
          }}
        >
          + Tambah produk
        </button>
        <label>
          Biaya tambahan (Rp)
          <input
            type="number"
            defaultValue={0}
            min={0}
            onChange={(e) => {
              tambah(Number(e.target.value));
            }}
          />
        </label>
        <div aria-live="polite" className={s.calc}>
          {hasil ? (
            <>
              <div className={s.line}>
                Omzet <b>{rp(hasil.omzet)}</b>
              </div>
              <div className={s.line}>
                Total biaya <b>{rp(hasil.biaya)}</b>
              </div>
              <div className={s.line}>
                <strong>Estimasi laba</strong>
                <b>
                  {rp(hasil.laba)} · {hasil.margin}%
                </b>
              </div>
            </>
          ) : (
            <p>Periksa minimum, kelipatan, tarif segmen, HPP disetujui dan biaya tambahan.</p>
          )}
        </div>
      </section>
    </div>
  );
}
