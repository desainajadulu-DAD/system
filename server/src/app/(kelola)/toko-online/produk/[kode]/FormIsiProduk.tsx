"use client";

import { useState, useTransition, type ReactNode } from "react";
import { KolomTeks } from "@/komponen/Kolom";
import { useJagaPerubahan } from "@/komponen/jaga-perubahan";
import { useSnackbar } from "@/komponen/Snackbar";
import { TombolTeks, TombolUtama } from "@/komponen/Tombol";
import { skemaPermintaanUbahProdukToko, type ProdukTokoStaf } from "@/kontrak/toko-pengaturan/kontrak";
import { atauNull, isianDariOpsi, opsiDariIsian, type IsianOpsi } from "../../_data/bentuk-produk-toko";
import { aksiUbahProdukToko } from "../../aksi-pengaturan-toko";
import gaya from "../../../_umum/layar.module.css";
import gayaToko from "../../toko-online.module.css";

interface IsianFoto {
  kunci: string;
  url: string;
  alt: string;
  izin: string;
}

function AreaTeks(props: {
  id: string;
  label: string;
  nilai: string;
  maks: number;
  keterangan: string;
  ubah: (v: string) => void;
}): ReactNode {
  return (
    <div className={gayaToko.labelArea}>
      <label htmlFor={props.id}>{props.label}</label>
      <textarea
        id={props.id}
        className={gayaToko.areaTeks}
        value={props.nilai}
        maxLength={props.maks}
        aria-describedby={`${props.id}-ket`}
        onChange={(e) => {
          props.ubah(e.target.value);
        }}
      />
      <span id={`${props.id}-ket`} className={gaya.samar}>
        {props.keterangan}
      </span>
    </div>
  );
}

/** Isi produk toko (Owner dan Manager, N31): tampil, teks, foto berizin, opsi tanpa harga, kebutuhan berkas. */
export function FormIsiProduk({ produk }: { produk: ProdukTokoStaf }): ReactNode {
  const { tampilkan } = useSnackbar();
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [tampil, setTampil] = useState(produk.tampilDiToko);
  const [ringkasan, setRingkasan] = useState(produk.ringkasan ?? "");
  const [deskripsi, setDeskripsi] = useState(produk.deskripsi ?? "");
  const [berkas, setBerkas] = useState(produk.kebutuhanBerkas ?? "");
  const [foto, setFoto] = useState<IsianFoto[]>(() => produk.foto.map((f, i) => ({ kunci: `f${String(i)}`, ...f })));
  const [opsi, setOpsi] = useState<IsianOpsi[]>(() => isianDariOpsi(produk.opsi));
  const [urut, setUrut] = useState(0);
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [memproses, mulai] = useTransition();
  const bolehTampil = produk.statusKatalog === "AKTIF";

  // Penjaga "Buang perubahan?" saat isian berubah tetapi belum disimpan.
  const potret = JSON.stringify({ tampil, ringkasan, deskripsi, berkas, foto, opsi });
  const [potretAwal, setPotretAwal] = useState(potret);
  const { dialog } = useJagaPerubahan({ kotor: potret !== potretAwal || alasan !== "" });

  function ubahOpsi(k: string, ubah: Partial<IsianOpsi>): void {
    setOpsi((lama) => lama.map((o) => (o.kunci === k ? { ...o, ...ubah } : o)));
  }
  function ubahFoto(k: string, ubah: Partial<IsianFoto>): void {
    setFoto((lama) => lama.map((f) => (f.kunci === k ? { ...f, ...ubah } : f)));
  }

  function simpan(): void {
    const periksa = skemaPermintaanUbahProdukToko.safeParse({
      kunciIdempotensi: kunci,
      perubahan: {
        bagian: "ISI",
        tampilDiToko: tampil,
        ringkasan: atauNull(ringkasan),
        deskripsi: atauNull(deskripsi),
        foto: foto.map(({ url, alt, izin }) => ({
          url: url.trim(),
          alt: alt.trim(),
          izin: izin.trim(),
        })),
        opsi: opsiDariIsian(opsi, produk.opsi),
        kebutuhanBerkas: atauNull(berkas),
      },
      alasan,
    });
    if (!periksa.success) {
      setGalat(periksa.error.issues.at(0)?.message ?? "Isian belum benar.");
      return;
    }
    mulai(async () => {
      const jawaban = await aksiUbahProdukToko(produk.kode, periksa.data);
      if (jawaban.ok) {
        setGalat(null);
        setAlasan("");
        setPotretAwal(potret);
        setKunci(crypto.randomUUID());
        tampilkan({ pesan: "Isi produk toko tersimpan." });
      } else {
        setGalat(jawaban.galat.pesan);
      }
    });
  }

  return (
    <div className={gaya.formulir} role="group" aria-label="Isi produk toko">
      {dialog}
      <label className={gayaToko.centang}>
        <input
          type="checkbox"
          checked={tampil}
          disabled={!bolehTampil && !tampil}
          aria-describedby="ket-tampil"
          onChange={(e) => {
            setTampil(e.target.checked);
          }}
        />
        Tampilkan di toko online
      </label>
      <p id="ket-tampil" className={gaya.samar}>
        {bolehTampil
          ? "Produk aktif di katalog boleh ditampilkan."
          : "Aktifkan produk di Katalog dan harga dulu agar bisa ditampilkan."}
      </p>
      <KolomTeks
        label="Ringkasan"
        value={ringkasan}
        maxLength={200}
        keterangan="Satu kalimat untuk kartu produk. Kosongkan bila belum ada."
        onChange={(e) => {
          setRingkasan(e.target.value);
        }}
      />
      <AreaTeks
        id="deskripsi-produk"
        label="Deskripsi"
        nilai={deskripsi}
        maks={3000}
        keterangan="Jangan menulis harga, stok, bahan, waktu pengerjaan, atau garansi yang belum ditetapkan Owner."
        ubah={setDeskripsi}
      />
      <AreaTeks
        id="kebutuhan-berkas"
        label="Kebutuhan berkas dari pelanggan"
        nilai={berkas}
        maks={500}
        keterangan="Misalnya jenis dan ukuran desain yang perlu diunggah. Kosongkan bila belum ada."
        ubah={setBerkas}
      />

      <fieldset className={gayaToko.grupIsian}>
        <legend>Foto</legend>
        <p className={gaya.samar}>
          Pasang hanya foto yang izinnya jelas (milik DAD atau sudah disetujui pelanggan). Unggah foto tersedia di tahap backend.
        </p>
        {foto.map((f, i) => (
          <div key={f.kunci} className={gayaToko.kisiDua} role="group" aria-label={`Foto ${String(i + 1)}`}>
            <KolomTeks
              label="Alamat foto"
              value={f.url}
              maxLength={500}
              onChange={(e) => {
                ubahFoto(f.kunci, { url: e.target.value });
              }}
            />
            <KolomTeks
              label="Teks alternatif"
              value={f.alt}
              maxLength={150}
              keterangan="Gambaran foto untuk pembaca layar."
              onChange={(e) => {
                ubahFoto(f.kunci, { alt: e.target.value });
              }}
            />
            <KolomTeks
              label="Catatan izin"
              value={f.izin}
              maxLength={300}
              keterangan="Siapa pemilik foto atau persetujuan siapa."
              onChange={(e) => {
                ubahFoto(f.kunci, { izin: e.target.value });
              }}
            />
            <div className={gaya.aksiBaris}>
              <TombolTeks
                onClick={() => {
                  setFoto((lama) => lama.filter((x) => x.kunci !== f.kunci));
                }}
              >
                Hapus foto ini
              </TombolTeks>
            </div>
          </div>
        ))}
        {foto.length < 8 ? (
          <div className={gaya.aksiBaris}>
            <TombolTeks
              onClick={() => {
                setFoto((lama) => [...lama, { kunci: `baru-${String(urut)}`, url: "", alt: "", izin: "" }]);
                setUrut(urut + 1);
              }}
            >
              Tambah foto
            </TombolTeks>
          </div>
        ) : null}
      </fieldset>

      <fieldset className={gayaToko.grupIsian}>
        <legend>Opsi produk</legend>
        <p className={gaya.samar}>
          Tulis pilihan satu per baris. Harga tambahan tiap pilihan diatur Owner; pilihan baru tampil &ldquo;Belum diatur&rdquo;.
        </p>
        {opsi.map((o, i) => (
          <div key={o.kunci} className={gayaToko.grupIsian} role="group" aria-label={`Opsi ${String(i + 1)}`}>
            <KolomTeks
              label="Nama opsi"
              value={o.nama}
              maxLength={80}
              onChange={(e) => {
                ubahOpsi(o.kunci, { nama: e.target.value });
              }}
            />
            <label className={gayaToko.centang}>
              <input
                type="checkbox"
                checked={o.wajib}
                onChange={(e) => {
                  ubahOpsi(o.kunci, { wajib: e.target.checked });
                }}
              />
              Wajib dipilih pelanggan
            </label>
            <AreaTeks
              id={`pilihan-${o.kunci}`}
              label="Pilihan"
              nilai={o.pilihan}
              maks={2400}
              keterangan="Satu pilihan per baris. Mengganti nama pilihan menghapus harga tambahannya."
              ubah={(v) => {
                ubahOpsi(o.kunci, { pilihan: v });
              }}
            />
            <div className={gaya.aksiBaris}>
              <TombolTeks
                onClick={() => {
                  setOpsi((lama) => lama.filter((x) => x.kunci !== o.kunci));
                }}
              >
                Hapus opsi ini
              </TombolTeks>
            </div>
          </div>
        ))}
        {opsi.length < 10 ? (
          <div className={gaya.aksiBaris}>
            <TombolTeks
              onClick={() => {
                setOpsi((lama) => [
                  ...lama,
                  {
                    kunci: `baru-${String(urut)}`,
                    nama: "",
                    wajib: false,
                    pilihan: "",
                  },
                ]);
                setUrut(urut + 1);
              }}
            >
              Tambah opsi
            </TombolTeks>
          </div>
        ) : null}
      </fieldset>

      <KolomTeks
        label="Alasan perubahan"
        value={alasan}
        maxLength={500}
        keterangan="Wajib. Tercatat di jejak audit."
        onChange={(e) => {
          setAlasan(e.target.value);
        }}
      />
      {galat !== null ? (
        <p className={gaya.pesanGalat} role="alert">
          {galat}
        </p>
      ) : null}
      <div className={gaya.aksiBaris}>
        <TombolUtama onClick={simpan} memuat={memproses}>
          Simpan isi produk
        </TombolUtama>
      </div>
    </div>
  );
}
