import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChipStatus, Kartu, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { KolomPilihan, KolomTeks } from "@/komponen/Kolom";
import { KotakCentang } from "@/komponen/KotakCentang";
import { DAFTAR_STATUS_PESANAN } from "@/komponen/status-pesanan";
import { Tabel } from "@/komponen/Tabel";
import {
  TombolAksiMengambang,
  TombolIkon,
  TombolKedua,
  TombolTeks,
  TombolUtama,
  TombolWhatsApp,
  type PropsTombol,
} from "@/komponen/Tombol";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { GaleriKolomRupiah, GaleriLapisan } from "./DemoInteraktif";
import gaya from "./galeri.module.css";

export const metadata: Metadata = { title: "Galeri komponen · Sistem DAD" };

function Bagian({ id, judul, keterangan, children }: { id: string; judul: string; keterangan: string; children: ReactNode }): ReactNode {
  return (
    <section className={gaya.bagian} data-testid={`galeri-${id}`} aria-labelledby={`judul-${id}`}>
      <h2 id={`judul-${id}`}>{judul}</h2>
      <p>{keterangan}</p>
      {children}
    </section>
  );
}

function Contoh({ judul, children, penuh = false }: { judul: string; children: ReactNode; penuh?: boolean }): ReactNode {
  return (
    <figure className={penuh ? `${gaya.contoh} ${gaya.penuh}` : gaya.contoh}>
      <figcaption>{judul}</figcaption>
      {children}
    </figure>
  );
}

/** Enam keadaan tombol berteks; Berhasil hanya untuk tombol utama dan kedua. */
function KeadaanTombol({
  Tombol,
  berhasil,
}: {
  Tombol: (props: PropsTombol) => ReactNode;
  berhasil: boolean;
}): ReactNode {
  return (
    <div className={gaya.kisi}>
      <Contoh judul="Normal">
        <Tombol>Simpan</Tombol>
      </Contoh>
      <Contoh judul="Ditekan">
        <Tombol pratinjau="ditekan">Simpan</Tombol>
      </Contoh>
      <Contoh judul="Fokus">
        <Tombol pratinjau="fokus">Simpan</Tombol>
      </Contoh>
      <Contoh judul="Nonaktif">
        <Tombol nonaktif alasanNonaktif="Lengkapi data pelanggan dulu">
          Simpan
        </Tombol>
      </Contoh>
      <Contoh judul="Memuat">
        <Tombol memuat>Menyimpan</Tombol>
      </Contoh>
      {berhasil ? (
        <Contoh judul="Berhasil">
          <Tombol berhasil>Tersimpan</Tombol>
        </Contoh>
      ) : null}
    </div>
  );
}

const BARIS_CONTOH = [
  { nomor: "CONTOH-0001", pelanggan: "Toko Sinar Abadi" },
  { nomor: "CONTOH-0002", pelanggan: "Kafe Senja" },
];

/**
 * Galeri komponen dasar web (TASK-008), setara pratinjau Compose Android (TASK-006).
 * Setiap komponen ditampilkan dalam semua keadaan yang relevan dari 8 keadaan wajib.
 */
export default function HalamanGaleri(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Galeri komponen"
        keterangan="Komponen dasar web dengan 8 keadaan wajib (komponen-dan-navigasi.md bagian 1). Hanya untuk tinjauan tampilan."
      />

      <Bagian id="tombol-utama" judul="Tombol utama" keterangan="Ungu, tulisan putih. Satu per layar.">
        <KeadaanTombol Tombol={TombolUtama} berhasil />
      </Bagian>
      <Bagian id="tombol-kedua" judul="Tombol kedua" keterangan="Garis teal dengan tulisan arang.">
        <KeadaanTombol Tombol={TombolKedua} berhasil />
      </Bagian>
      <Bagian id="tombol-teks" judul="Tombol teks" keterangan="Untuk aksi ringan.">
        <KeadaanTombol Tombol={TombolTeks} berhasil={false} />
      </Bagian>

      <Bagian id="tombol-ikon" judul="Tombol ikon" keterangan="Bulat 48 × 48 dengan label untuk pembaca layar.">
        <div className={gaya.kisi}>
          <Contoh judul="Normal">
            <TombolIkon label="Cari" ikon="cari" />
          </Contoh>
          <Contoh judul="Ditekan">
            <TombolIkon label="Cari" ikon="cari" pratinjau="ditekan" />
          </Contoh>
          <Contoh judul="Fokus">
            <TombolIkon label="Cari" ikon="cari" pratinjau="fokus" />
          </Contoh>
          <Contoh judul="Nonaktif">
            <TombolIkon label="Cari" ikon="cari" nonaktif />
          </Contoh>
          <Contoh judul="Memuat">
            <TombolIkon label="Cari" ikon="cari" memuat />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="tombol-aksi-mengambang" judul="Tombol aksi mengambang" keterangan="Aksi utama layar, misalnya Pesanan baru.">
        <div className={gaya.kisi}>
          <Contoh judul="Normal">
            <TombolAksiMengambang>Pesanan baru</TombolAksiMengambang>
          </Contoh>
          <Contoh judul="Ditekan">
            <TombolAksiMengambang pratinjau="ditekan">Pesanan baru</TombolAksiMengambang>
          </Contoh>
          <Contoh judul="Fokus">
            <TombolAksiMengambang pratinjau="fokus">Pesanan baru</TombolAksiMengambang>
          </Contoh>
          <Contoh judul="Nonaktif">
            <TombolAksiMengambang nonaktif>Pesanan baru</TombolAksiMengambang>
          </Contoh>
          <Contoh judul="Memuat">
            <TombolAksiMengambang memuat>Pesanan baru</TombolAksiMengambang>
          </Contoh>
        </div>
      </Bagian>

      <Bagian
        id="tombol-whatsapp"
        judul="Tombol WhatsApp satu ketuk"
        keterangan="Membuka WhatsApp dengan pesan siap kirim. Validasi nomor mengikuti keputusan terbuka I10."
      >
        <div className={gaya.kisi}>
          <Contoh judul="Normal">
            <TombolWhatsApp nomor="0812 0000 0000" pesan="Halo, pesanan Anda siap diambil." />
          </Contoh>
          <Contoh judul="Ditekan">
            <TombolWhatsApp nomor="0812 0000 0000" pesan="Halo" pratinjau="ditekan" />
          </Contoh>
          <Contoh judul="Fokus">
            <TombolWhatsApp nomor="0812 0000 0000" pesan="Halo" pratinjau="fokus" />
          </Contoh>
          <Contoh judul="Nonaktif">
            <TombolWhatsApp nomor="0812 0000 0000" pesan="Halo" nonaktif alasanNonaktif="Pelanggan belum setuju dihubungi" />
          </Contoh>
          <Contoh judul="Galat">
            <TombolWhatsApp nomor="021 555 0000" pesan="Halo" />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="kolom-teks" judul="Kolom teks" keterangan="Label di atas, petunjuk saat kosong, pesan galat di bawah.">
        <div className={gaya.kisiLebar}>
          <Contoh judul="Normal">
            <KolomTeks label="Nama pelanggan" defaultValue="Toko Sinar Abadi" />
          </Contoh>
          <Contoh judul="Fokus">
            <KolomTeks label="Nama pelanggan" defaultValue="Toko Sinar Abadi" pratinjau="fokus" />
          </Contoh>
          <Contoh judul="Kosong">
            <KolomTeks label="Nama pelanggan" petunjuk="Contoh: Toko Sinar Abadi" />
          </Contoh>
          <Contoh judul="Nonaktif">
            <KolomTeks label="Nama pelanggan" defaultValue="Toko Sinar Abadi" nonaktif alasanNonaktif="Pesanan sudah selesai" />
          </Contoh>
          <Contoh judul="Memuat">
            <KolomTeks label="Nama pelanggan" defaultValue="Toko Sinar Abadi" memuat />
          </Contoh>
          <Contoh judul="Galat">
            <KolomTeks label="Nama pelanggan" defaultValue="" pesanGalat="Nama pelanggan wajib diisi" />
          </Contoh>
          <Contoh judul="Berhasil">
            <KolomTeks label="Nama pelanggan" defaultValue="Toko Sinar Abadi" berhasil />
          </Contoh>
          <Contoh judul="Pilihan tunggal">
            <KolomPilihan
              label="Jalur"
              opsi={[
                { nilai: "CETAK", label: "Jalur Cetak" },
                { nilai: "PROYEK", label: "Jalur Proyek" },
              ]}
            />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="kolom-rupiah" judul="Kolom rupiah" keterangan="Pemisah ribuan otomatis, hanya bilangan bulat rupiah.">
        <GaleriKolomRupiah />
      </Bagian>

      <Bagian id="kotak-centang" judul="Kotak centang" keterangan="Seluruh baris bisa diklik. Dipakai checklist aktivasi produk.">
        <div className={gaya.kisiLebar}>
          <Contoh judul="Normal">
            <KotakCentang label="HPP sudah dihitung" />
          </Contoh>
          <Contoh judul="Ditekan">
            <KotakCentang label="HPP sudah dihitung" pratinjau="ditekan" />
          </Contoh>
          <Contoh judul="Fokus">
            <KotakCentang label="HPP sudah dihitung" defaultChecked pratinjau="fokus" />
          </Contoh>
          <Contoh judul="Nonaktif">
            <KotakCentang label="Harga jual sudah disetujui" nonaktif alasanNonaktif="Dihitung otomatis dari data produk" />
          </Contoh>
          <Contoh judul="Memuat">
            <KotakCentang label="HPP sudah dihitung" defaultChecked memuat />
          </Contoh>
          <Contoh judul="Galat">
            <KotakCentang label="HPP sudah dihitung" pesanGalat="Gagal menyimpan. Coba lagi." />
          </Contoh>
          <Contoh judul="Berhasil">
            <KotakCentang label="HPP sudah dihitung" defaultChecked berhasil keterangan="Tersimpan" />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="kartu" judul="Kartu" keterangan="Kartu kaca untuk ringkasan, kartu padat untuk kasir dan formulir.">
        <div className={gaya.kisi}>
          <Contoh judul="Normal (kaca)">
            <Kartu href="/pesanan" kaca>
              Pesanan hari ini
            </Kartu>
          </Contoh>
          <Contoh judul="Ditekan">
            <Kartu href="/pesanan" pratinjau="ditekan">
              Pesanan hari ini
            </Kartu>
          </Contoh>
          <Contoh judul="Fokus">
            <Kartu href="/pesanan" pratinjau="fokus">
              Pesanan hari ini
            </Kartu>
          </Contoh>
          <Contoh judul="Nonaktif">
            <Kartu href="/pesanan" nonaktif>
              Pesanan hari ini
            </Kartu>
          </Contoh>
          <Contoh judul="Memuat">
            <Kartu memuat />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="chip-status" judul="Chip status dan lencana" keterangan="12 status PRD 5.2 dalam 5 kelompok warna (keputusan terbuka I3, I7, I8).">
        <div className={gaya.kisi}>
          <div className={`${gaya.chip} ${gaya.penuh}`}>
            {DAFTAR_STATUS_PESANAN.map((s) => (
              <ChipStatus key={s} status={s} />
            ))}
          </div>
          <Contoh judul="Lencana">
            <Lencana>Terlambat</Lencana>
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="tabel" judul="Tabel" keterangan="Urut, saring, dan halaman tersimpan di URL. Contoh lengkap ada di layar Pesanan.">
        <div className={gaya.kisiLebar}>
          <Contoh judul="Normal" penuh>
            <Tabel
              keterangan="Contoh tabel"
              kolom={[
                { kunci: "nomor", judul: "Nomor", urut: { href: "/galeri-komponen", arah: "ascending" } },
                { kunci: "pelanggan", judul: "Pelanggan" },
              ]}
            >
              {BARIS_CONTOH.map((b) => (
                <tr key={b.nomor}>
                  <td>{b.nomor}</td>
                  <td>{b.pelanggan}</td>
                </tr>
              ))}
            </Tabel>
          </Contoh>
          <Contoh judul="Memuat" penuh>
            <Tabel keterangan="Contoh tabel memuat" kolom={[{ kunci: "a", judul: "Nomor" }, { kunci: "b", judul: "Pelanggan" }]} keadaan="memuat" />
          </Contoh>
          <Contoh judul="Kosong" penuh>
            <Tabel
              keterangan="Contoh tabel kosong"
              kolom={[{ kunci: "a", judul: "Nomor" }, { kunci: "b", judul: "Pelanggan" }]}
              keadaan="kosong"
              kosong={{ judul: "Belum ada pesanan", penjelasan: "Pesanan dibuat dari penawaran yang disetujui." }}
            />
          </Contoh>
          <Contoh judul="Galat" penuh>
            <Tabel keterangan="Contoh tabel galat" kolom={[{ kunci: "a", judul: "Nomor" }, { kunci: "b", judul: "Pelanggan" }]} keadaan="galat" />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="keadaan-layar" judul="Keadaan layar" keterangan="Kerangka memuat menggantikan ikon berputar.">
        <div className={gaya.kisiLebar}>
          <Contoh judul="Kerangka memuat">
            <KerangkaMemuat />
          </Contoh>
          <Contoh judul="Layar kosong">
            <LayarKosong tingkatJudul={3} judul="Belum ada pelanggan" penjelasan="Tambahkan pelanggan pertama untuk mulai membuat penawaran." />
          </Contoh>
          <Contoh judul="Layar galat">
            <LayarGalat tingkatJudul={3} />
          </Contoh>
        </div>
      </Bagian>

      <Bagian id="lapisan" judul="Dialog dan snackbar" keterangan="Dialog berbahaya wajib diisi alasan. Snackbar punya tombol Batalkan.">
        <GaleriLapisan />
      </Bagian>
    </>
  );
}
