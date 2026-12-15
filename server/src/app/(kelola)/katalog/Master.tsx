"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { referensi, Bahan } from "@/modul/master/operasional";
import { simpanMaster } from "./aksi-katalog";
import s from "./master.module.css";

export function useSimpan(): { simpan: (data: unknown) => void; sibuk: boolean; status: React.ReactNode } {
  const router = useRouter();
  const [pesan, info] = useState("");
  const [sibuk, mulai] = useTransition();
  const kunci = useRef({ isi: "", id: "" });
  function simpan(data: unknown) {
    mulai(async () => {
      info("");
      const isi = JSON.stringify(data);
      if (isi !== kunci.current.isi) kunci.current = { isi, id: crypto.randomUUID() };
      try {
        const r = await simpanMaster({ data, kunciIdempotensi: kunci.current.id });
        if (r.kode) {
          kunci.current.isi = "";
          if (r.kode.length === 1) router.push("/katalog/" + r.kode[0]);
        }
        info(r.kode?.length ? "Draf tersimpan: " + r.kode.join(", ") : r.pesan);
      } catch {
        info("Koneksi terputus. Coba kembali.");
      }
    });
  }
  return { simpan, sibuk, status: <span role="status">{sibuk ? "Menyimpan…" : pesan}</span> };
}

const judul = ["Divisi", "Nama", "Kategori", "Subkategori"];
type Baris = { nama: string; kategori: string; subkategori: string | null; jalur: string; sumber: string | null };
const divisi = (j: string) => (j === "CETAK" ? "Printshop" : "Workshop");
export function Master({
  bahan,
  satuan,
  daftar,
  refData,
  jalur,
}: {
  bahan: Bahan[];
  satuan: string[];
  daftar: (Baris & { kode: string })[];
  refData: Awaited<ReturnType<typeof referensi>>;
  jalur: string;
}): React.ReactNode {
  const [panel, buka] = useState("");
  const [jenis, ubah] = useState("KATEGORI");
  const [bagian, pilih] = useState(jalur === "PROYEK" ? "PROYEK" : "CETAK");
  const [asal, salin] = useState("");
  const [baris, muat] = useState<Baris[]>([]);
  const [galat, peringatan] = useState("");
  const { simpan, sibuk, status } = useSimpan();
  const sumber = daftar.find((p) => p.kode === asal);
  const kategori = jenis === "KATEGORI";
  const induk = refData.filter((r) => r.jenis === "KATEGORI" && r.jalur === bagian && r.aktif && !r.induk);
  async function baca(f: File) {
    muat([]);
    peringatan("");
    try {
      if (f.size > 2000000) throw Error("Batas berkas 2 MB.");
      const csv = await import("papaparse");
      const tabel = f.name.toLowerCase().endsWith(".xlsx")
        ? await (await import("read-excel-file/browser")).readSheet(f)
        : csv.parse<string[]>(await f.text(), { skipEmptyLines: "greedy" }).data;
      if (tabel[0]?.join() !== judul.join() || tabel.length < 2 || tabel.length > 100)
        throw Error("Gunakan kolom templat dan 1–99 baris produk.");
      const unik = new Set(daftar.map((p) => p.jalur + p.nama.toLowerCase()));
      muat(
        tabel.slice(1).map((row, i) => {
          const [d, nama, k, sub] = row.map((x) => String(x ?? "").trim());
          const j = d === "Printshop" ? "CETAK" : d === "Workshop" ? "PROYEK" : "";
          if (
            !j ||
            !nama ||
            !k ||
            row.length > 4 ||
            [nama, k, sub || ""].some((v) => v.length > 120) ||
            unik.has(j + nama.toLowerCase())
          )
            throw Error("Baris " + String(i + 2) + " tidak valid atau nama produk berulang.");
          unik.add(j + nama.toLowerCase());
          return { nama, kategori: k, subkategori: sub || null, jalur: j, sumber: null };
        }),
      );
    } catch (e) {
      peringatan(e instanceof Error ? e.message : "Berkas tidak terbaca.");
    }
  }
  async function ekspor() {
    const csv = await import("papaparse");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          "\ufeff",
          csv.unparse([judul, ...daftar.map((p) => [divisi(p.jalur), p.nama, p.kategori, p.subkategori])], {
            escapeFormulae: true,
          }),
        ],
        { type: "text/csv" },
      ),
    );
    a.download = "produk-dad.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <section className={s.box}>
      <div className={s.row}>
        <strong>Master produk</strong>
        {["Produk baru", "Kategori & referensi", "Impor"].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={panel === t}
            onClick={() => {
              buka(panel === t ? "" : t);
              ubah("KATEGORI");
              salin("");
            }}
          >
            {t}
          </button>
        ))}
        <button onClick={() => void ekspor()}>Ekspor CSV</button>
        {status}
      </div>
      {panel === "Impor" ? (
        <>
          <p>
            Impor draf dari CSV atau lembar pertama Excel. Gunakan Printshop atau Workshop pada kolom Divisi. Harga dan
            biaya diatur per produk.
          </p>
          <div className={s.row}>
            <a href="data:text/csv;charset=utf-8,Divisi,Nama,Kategori,Subkategori%0A" download="templat-dad.csv">
              Unduh templat
            </a>
            <input
              aria-label="Berkas produk"
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void baca(f);
              }}
            />
          </div>
          <span role="alert">{galat}</span>
          {baris.map((p) => (
            <p key={p.jalur + p.nama}>
              {divisi(p.jalur)} · {p.nama} · {p.kategori} {p.subkategori}
            </p>
          ))}
          <button
            className={s.primary}
            disabled={!baris.length || sibuk}
            onClick={() => {
              simpan({ aksi: "PRODUK", produk: baris });
            }}
          >
            Impor {baris.length} draf
          </button>
        </>
      ) : panel ? (
        <>
          <div className={s.row}>
            {panel === "Kategori & referensi" && (
              <label>
                Jenis
                <select
                  value={jenis}
                  onChange={(e) => {
                    ubah(e.target.value);
                  }}
                >
                  {["KATEGORI", "BAHAN", "FINISHING", "MESIN", "GUDANG", "RAK", "PEMASOK", "AREA"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            )}
            {kategori && (
              <label>
                Divisi
                <select
                  value={bagian}
                  onChange={(e) => {
                    pilih(e.target.value);
                    salin("");
                  }}
                >
                  <option value="CETAK">Printshop</option>
                  <option value="PROYEK">Workshop</option>
                </select>
              </label>
            )}
            {panel === "Produk baru" && (
              <label>
                Duplikat dari
                <select
                  value={asal}
                  onChange={(e) => {
                    salin(e.target.value);
                  }}
                >
                  <option value="">Mulai kosong</option>
                  {daftar
                    .filter((p) => p.jalur === bagian)
                    .map((p) => (
                      <option key={p.kode} value={p.kode}>
                        {p.kode} · {p.nama}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          <form
            className={s.row}
            key={bagian + jenis + asal + panel}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const nama = f.get("nama");
              if (jenis === "BAHAN") {
                simpan({ aksi: "BAHAN", nama, kode: f.get("kode"), satuan: f.get("satuan") });
                return;
              }
              simpan(
                panel === "Produk baru"
                  ? {
                      aksi: "PRODUK",
                      produk: [
                        {
                          nama,
                          jalur: bagian,
                          kategori: f.get("kategori"),
                          subkategori: f.get("sub") || null,
                          sumber: asal || null,
                        },
                      ],
                    }
                  : {
                      aksi: "REFERENSI",
                      nama,
                      jenis,
                      jalur: kategori ? bagian : "BERSAMA",
                      induk: f.get("induk") || null,
                      aktif: true,
                    },
              );
            }}
          >
            <label>
              Nama
              <input name="nama" maxLength={120} required defaultValue={sumber ? sumber.nama + " (salinan)" : ""} />
            </label>
            {jenis === "BAHAN" && (
              <>
                <label>
                  Kode bahan
                  <input name="kode" required maxLength={30} pattern="[A-Za-z][A-Za-z0-9\-]{1,29}" />
                </label>
                <label>
                  Satuan pakai
                  <select name="satuan">
                    {satuan.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {panel === "Produk baru" ? (
              <>
                <label>
                  Kategori
                  <input name="kategori" list="kategori-master" defaultValue={sumber?.kategori} required />
                </label>
                <datalist id="kategori-master">
                  {induk.map((r) => (
                    <option key={r.nama}>{r.nama}</option>
                  ))}
                </datalist>
                <label>
                  Subkategori
                  <input name="sub" defaultValue={sumber?.subkategori ?? ""} />
                </label>
              </>
            ) : (
              kategori && (
                <label>
                  Induk
                  <select name="induk">
                    <option value="">Kategori utama</option>
                    {induk.map((r) => (
                      <option key={r.nama}>{r.nama}</option>
                    ))}
                  </select>
                </label>
              )
            )}
            <button className={s.primary} disabled={sibuk}>
              {panel === "Produk baru" ? "Buat draf" : "Tambah"}
            </button>
          </form>
          {jenis === "BAHAN" &&
            bahan.map((b) => (
              <div key={b.kode} className={s.line}>
                {b.kode} · {b.nama}
                <strong>{b.satuan}</strong>
              </div>
            ))}
          {panel !== "Produk baru" &&
            refData
              .filter((r) => r.jenis === jenis && (!kategori || r.jalur === bagian))
              .map((r) => (
                <div className={s.line} key={r.induk + "/" + r.nama}>
                  <span>
                    {r.induk && r.induk + " / "}
                    {r.nama}
                  </span>
                  <button
                    disabled={sibuk}
                    onClick={() => {
                      simpan({ ...r, aksi: "REFERENSI", induk: r.induk || null, aktif: !r.aktif });
                    }}
                  >
                    {r.aktif ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              ))}
        </>
      ) : null}
    </section>
  );
}
