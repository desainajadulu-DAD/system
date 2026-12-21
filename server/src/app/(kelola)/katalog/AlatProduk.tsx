"use client";
import { useSearchParams } from "next/navigation";
import { KatalogPdf } from "./KatalogPdf";
import type { Saldo } from "@/modul/master/inventori";
import type { Tarif } from "@/modul/master/simulasi";

import { useState } from "react";
import Link from "next/link";
import { galeri } from "@/app/layanan/galeri";
import { situs } from "@/app/layanan/data";
import { buatTautanWhatsApp } from "@/komponen/tautan-whatsapp";
import type { Produk, UsulanHarga } from "@/kontrak/master/kontrak";
import { teksEstimasi } from "@/modul/master/katalog";
import type { biayaProduk } from "@/modul/master/operasional";
import { jenisBiaya, skemaBiaya, hitungBiaya, type Biaya } from "@/modul/master/biaya";
import { useSimpan } from "./Master";
import s from "./master.module.css";

type Riwayat = Awaited<ReturnType<typeof biayaProduk>>;
const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
function Kalkulator({ p, versi, bahan }: { bahan: Saldo[]; p: Produk; versi: Riwayat }) {
  const aktif = p.varian.filter((v) => v.aktif);
  const kosong: Biaya["baris"][number] = { jenis: "Bahan", nama: "", satuan: "", jumlahMili: 1000, tarifRp: 0 };
  const [b, set] = useState<Biaya>(
    versi.find((v) => aktif.some((a) => a.id === v.isi.varian))?.isi ?? { varian: aktif[0]?.id ?? "", hasilBaik: 1, marginBp: null, baris: [kosong] },
  );
  const { simpan, sibuk, status } = useSimpan();
  const cek = skemaBiaya.safeParse(b);
  const cariBahan = (nama: string) => {
    const tepat = bahan.find((a) => a.kode + " · " + a.nama === nama);
    if (tepat) return tepat;
    const lama = bahan.filter((a) => a.nama === nama);
    return lama.length === 1 ? lama[0] : undefined;
  };
  const tanpaHarga = b.baris.some((x) => x.jenis === "Bahan" && x.tarifRp === 0 && cariBahan(x.nama)?.harga === null);
  const hasil = (() => {
    try {
      return cek.success && !tanpaHarga ? hitungBiaya(cek.data) : null;
    } catch {
      return null;
    }
  })();
  function ubah(i: number, isi: Partial<typeof kosong>) {
    set({ ...b, baris: b.baris.map((x, j) => (i === j ? { ...x, ...isi } : x)) });
  }
  return (
    <section>
      <h3>Biaya produksi per varian</h3>
      <p>
        Pilih kode bahan untuk memakai harga pembelian terakhir. Periksa tarif manual bila belum ada pembelian. Memuat
        ulang harga hanya mengubah formulir ini.
      </p>
      <button
        type="button"
        onClick={() => {
          set({
            ...b,
            baris: b.baris.map((x) => {
              const r = cariBahan(x.nama);
              return x.jenis === "Bahan" && r && r.harga !== null && r.satuan === x.satuan
                ? { ...x, tarifRp: r.harga }
                : x;
            }),
          });
        }}
      >
        Muat harga beli terbaru
      </button>
      <datalist id="bahan-aktif">
        {bahan.map((x) => (
          <option key={x.kode} value={x.kode + " · " + x.nama}>
            {x.kode} · {x.satuan}
          </option>
        ))}
      </datalist>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hasil) simpan({ aksi: "BOM", kode: p.kode, biaya: b });
        }}
      >
        <div className={s.row}>
          <label>
            Varian
            <select
              required
              value={b.varian}
              onChange={(e) => {
                const varian = e.target.value;
                set(
                  versi.find((v) => v.isi.varian === varian)?.isi ?? {
                    varian,
                    baris: [kosong],
                    marginBp: null,
                    hasilBaik: 1,
                  },
                );
              }}
            >
              {aktif.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hasil baik ({p.satuanJual ?? "unit"})
            <input
              type="number"
              min={1}
              required
              value={b.hasilBaik || ""}
              onChange={(e) => {
                set({ ...b, hasilBaik: Number(e.target.value) });
              }}
            />
          </label>
          <label>
            Target margin (%)
            <input
              type="number"
              min={0}
              max={99.99}
              step="0.01"
              value={b.marginBp === null ? "" : b.marginBp / 100}
              onChange={(e) => {
                set({ ...b, marginBp: e.target.value ? Math.round(Number(e.target.value) * 100) : null });
              }}
            />
          </label>
        </div>
        {b.baris.map((x, i) => (
          <div className={s.cost} key={i}>
            <label>
              Jenis
              <select
                value={x.jenis}
                onChange={(e) => {
                  ubah(i, { jenis: e.target.value as typeof x.jenis });
                }}
              >
                {jenisBiaya.map((j) => (
                  <option key={j}>{j}</option>
                ))}
              </select>
            </label>
            <label>
              Komponen
              <input
                required
                list={x.jenis === "Bahan" ? "bahan-aktif" : undefined}
                value={x.nama}
                onChange={(e) => {
                  const r = x.jenis === "Bahan" ? cariBahan(e.target.value) : undefined;
                  ubah(i, {
                    nama: e.target.value,
                    satuan: r?.satuan ?? x.satuan,
                    tarifRp: r ? (r.harga ?? 0) : cariBahan(x.nama) ? 0 : x.tarifRp,
                  });
                }}
              />
            </label>
            <label>
              Satuan
              <input
                required
                value={x.satuan}
                onChange={(e) => {
                  ubah(i, { satuan: e.target.value });
                }}
              />
            </label>
            <label>
              Jumlah
              <input
                type="number"
                required
                min="0.001"
                step="0.001"
                value={x.jumlahMili ? x.jumlahMili / 1000 : ""}
                onChange={(e) => {
                  ubah(i, { jumlahMili: Math.round(Number(e.target.value) * 1000) });
                }}
              />
            </label>
            <label>
              Tarif (Rp)
              <input
                type="number"
                required
                min={0}
                value={x.tarifRp}
                onChange={(e) => {
                  ubah(i, { tarifRp: Number(e.target.value) });
                }}
              />
            </label>
            <button
              type="button"
              disabled={b.baris.length === 1}
              onClick={() => {
                set({ ...b, baris: b.baris.filter((_, j) => j !== i) });
              }}
            >
              Hapus
            </button>
          </div>
        ))}
        <div className={s.row}>
          <button
            type="button"
            onClick={() => {
              set({ ...b, baris: [...b.baris, kosong] });
            }}
          >
            + Komponen
          </button>
          <strong aria-live="polite">
            {hasil
              ? "Total " +
                rp(hasil.totalRp) +
                " · HPP " +
                rp(hasil.hppRp) +
                (hasil.saranRp === null ? "" : " · Saran harga " + rp(hasil.saranRp))
              : tanpaHarga
                ? "Harga beli belum ada. Isi tarif bahan."
                : "Lengkapi komponen biaya"}
          </strong>
          <button className={s.primary} disabled={sibuk || !hasil}>
            Simpan versi
          </button>
          {status}
        </div>
      </form>
      <p>Persetujuan HPP tidak mengubah harga jual. Ajukan harga melalui bagian Harga.</p>
      {versi.map((v, i) => (
        <div className={s.line} key={v.versi}>
          <button
            disabled={!aktif.some((a) => a.id === v.isi.varian)}
            onClick={() => {
              set(v.isi);
            }}
          >
            Muat v{v.versi} · {v.isi.varian} · {rp(v.hppRp)}
          </button>
          {!aktif.some((a) => a.id === v.isi.varian) ? (
            "Varian nonaktif"
          ) : v.disetujui ? (
            "Disetujui"
          ) : versi.findIndex((x) => x.isi.varian === v.isi.varian) === i ? (
            <button
              disabled={sibuk}
              onClick={() => {
                simpan({ aksi: "SETUJUI", kode: p.kode, versi: v.versi });
              }}
            >
              Setujui v{v.versi}
            </button>
          ) : (
            "Draf lama"
          )}
        </div>
      ))}
    </section>
  );
}

export function AlatProduk({
  khusus,
  bahan,
  kelola,
  p,
  biaya,
  harga,
  deskripsi,
  foto,
  publik,
}: {
  kelola: boolean;
  khusus: Tarif[];
  bahan: Saldo[];
  p: Produk;
  biaya: Riwayat | null;
  harga: UsulanHarga["tingkat"];
  deskripsi: string;
  foto: string[];
  publik: boolean;
}): React.ReactNode {
  const { simpan, sibuk, status } = useSimpan();
  const q = useSearchParams();
  const [panel, buka] = useState(q.get("panel") === "pdf" ? "Katalog PDF" : "WhatsApp");
  const konsep = galeri(p.kode);
  const gambar = [...foto, ...(konsep?.foto ?? [])];
  const [i, pilih] = useState(0);
  const url = gambar.at(i);
  const [hp, nomor] = useState("");
  const [info, kabar] = useState("");
  const [lampiran, atur] = useState<File[]>([]);
  const [nama, ganti] = useState(p.nama + " (salinan)");
  const aktif = p.varian.filter((v) => v.aktif);
  const [pesan, edit] = useState(
    [
      "*" + p.nama + " · Desain Aja Dulu*",
      deskripsi || konsep?.panduan,
      ...aktif.map((v) =>
        [
          v.nama === "Varian utama" ? "" : v.nama,
          v.spesifikasi,
          v.moq ? "Min. " + String(v.moq) + " " + (p.satuanJual ?? "") : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
      p.estimasi ? "Estimasi " + teksEstimasi(p.estimasi) : "",
      ...(harga.length
        ? harga
            .filter((h) => aktif.some((v) => v.id === h.idVarian))
            .map((h) =>
              [
                aktif.find((v) => v.id === h.idVarian)?.nama,
                String(h.jumlahMin) + (h.jumlahMaks ? "–" + String(h.jumlahMaks) : "+") + " " + (p.satuanJual ?? ""),
                rp(h.hargaRp) + " per " + (p.satuanJual ?? "unit"),
              ].join(" · "),
            )
        : ["Harga sesuai penawaran."]),
      konsep ? "Galeri konsep " + situs + "layanan/galeri/" + p.kode : "",
      publik ? "Detail produk " + situs + "toko/produk/" + p.kode : "",
      "Boleh infokan jumlah, ukuran dan kapan dibutuhkan?",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  const link = hp.trim() ? buatTautanWhatsApp(hp, pesan) : "https://wa.me/?text=" + encodeURIComponent(pesan);
  async function bagi() {
    try {
      let files = lampiran;
      if (!files.length && url?.startsWith("/produk/")) {
        const r = await fetch(url);
        if (!r.ok) throw Error();
        files = [new File([await r.blob()], p.kode + ".webp", { type: "image/webp" })];
      }
      if (!files.length || typeof navigator.canShare !== "function" || !navigator.canShare({ files })) {
        kabar("Gunakan WhatsApp untuk pesan, lalu lampirkan foto secara manual.");
        return;
      }
      await navigator.share({ files, text: pesan });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        kabar("Berbagi gagal. Unduh foto lalu lampirkan di WhatsApp.");
    }
  }
  return (
    <section className={s.box}>
      <div className={s.row}>
        {["WhatsApp", "Katalog PDF", ...(kelola ? ["Duplikat"] : []), ...(biaya ? ["HPP & BOM"] : [])].map((t) => (
          <button
            key={t}
            aria-pressed={t === panel}
            onClick={() => {
              buka(t);
            }}
          >
            {t}
          </button>
        ))}
        {kelola && <Link href={"/toko-online/produk/" + p.kode}>Kelola foto & deskripsi</Link>}
      </div>
      {panel === "Katalog PDF" ? (
        <KatalogPdf p={p} khusus={khusus} harga={harga} deskripsi={deskripsi} foto={foto} publik={publik} />
      ) : panel === "HPP & BOM" && biaya ? (
        <Kalkulator bahan={bahan} p={p} versi={biaya} />
      ) : panel === "Duplikat" ? (
        <form
          className={s.row}
          onSubmit={(e) => {
            e.preventDefault();
            simpan({
              aksi: "PRODUK",
              produk: [{ nama, jalur: p.jalur, kategori: p.kategori, subkategori: p.subkategori, sumber: p.kode }],
            });
          }}
        >
          <label>
            Nama salinan
            <input
              required
              maxLength={120}
              value={nama}
              onChange={(e) => {
                ganti(e.target.value);
              }}
            />
          </label>
          <button className={s.primary} disabled={sibuk}>
            Buat draf
          </button>
          <span>Harga, izin foto dan persetujuan perlu ditinjau ulang.</span>
          {status}
        </form>
      ) : (
        <div className={s.split}>
          <div>
            {url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- sumber foto eksternal dari pengaturan toko */}
                <img className={s.hero} src={url} alt={p.nama} />
                <div className={s.row}>
                  {gambar.map((x, j) => (
                    <button
                      key={j}
                      aria-label={"Foto " + String(j + 1)}
                      aria-pressed={i === j}
                      onClick={() => {
                        pilih(j);
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau foto katalog */}
                      <img width={42} height={42} src={x} alt="" />
                    </button>
                  ))}
                </div>
                {i >= foto.length && (
                  <p>
                    Ilustrasi konsep · Google Stitch ·{" "}
                    <a download href={url}>
                      Unduh foto
                    </a>
                  </p>
                )}
              </>
            ) : (
              "Tambahkan foto berizin melalui pengaturan toko."
            )}
          </div>
          <div>
            <label>
              Nomor pelanggan (opsional)
              <input
                type="tel"
                placeholder="Pilih kontak di WhatsApp"
                value={hp}
                onChange={(e) => {
                  nomor(e.target.value);
                }}
              />
            </label>
            <label>
              Pratinjau pesan
              <textarea
                rows={8}
                value={pesan}
                onChange={(e) => {
                  edit(e.target.value);
                }}
              />
            </label>
            <div className={s.row}>
              {link && pesan.trim() ? (
                <a className={s.wa} href={link} target="_blank" rel="noreferrer">
                  Buka WhatsApp
                </a>
              ) : (
                <span>Periksa nomor dan pesan.</span>
              )}
              <button
                onClick={() =>
                  void navigator.clipboard.writeText(pesan).then(
                    () => {
                      kabar("Pesan disalin.");
                    },
                    () => {
                      kabar("Salin teks secara manual.");
                    },
                  )
                }
              >
                Salin pesan
              </button>
            </div>
            <details>
              <summary>Bagikan foto dan pesan dari perangkat</summary>
              <label>
                Foto berizin dari perangkat (opsional)
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    atur(Array.from(e.target.files ?? []));
                  }}
                />
              </label>
              <button disabled={!lampiran.length && !url?.startsWith("/produk/")} onClick={() => void bagi()}>
                Bagikan {lampiran.length || 1} foto
              </button>
              <p>
                Pilih WhatsApp lalu kontak di menu berbagi perangkat. Tanpa berkas lokal, foto konsep terpilih akan
                digunakan.
              </p>
            </details>
            <span role="status">{info}</span>
          </div>
        </div>
      )}
    </section>
  );
}
