import Link from "next/link";
import { Fragment, Suspense, type ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { DAFTAR_BAGIAN_PENGATURAN, type BagianPengaturan, type PengaturanToko } from "@/kontrak/toko-pengaturan/kontrak";
import { khususOwner, LABEL_BAGIAN, samarkanRekening } from "@/modul/toko/pengaturan-toko";
import { JagaAkses } from "../../_umum/JagaAkses";
import { KepalaHalaman } from "../../_umum/KepalaHalaman";
import { LABEL_PERAN } from "../../_umum/menu-peran";
import { bacaPelakuContoh, type Pelaku } from "../../_umum/peran-contoh";
import { BELUM_DIATUR, LABEL_TIPE_BERKAS, PENJELASAN_KHUSUS_OWNER } from "../_data/label-pengaturan-toko";
import { repositoriPengaturanToko } from "../_data/repositori-pengaturan-toko";
import { FormBagianPengaturan } from "./FormBagianPengaturan";
import gaya from "../../_umum/layar.module.css";
import gayaToko from "../toko-online.module.css";

export function generateMetadata(): { title: string } {
  return { title: "Pengaturan toko online · Sistem DAD" };
}

const KOLOM_RIWAYAT: KolomTabel[] = ["Waktu", "Bagian", "Perubahan", "Alasan", "Oleh"].map((judul) => ({ kunci: judul, judul }));

function Nilai({ isi }: { isi: string | null }): ReactNode {
  return isi === null ? <span className={gayaToko.belum}>{BELUM_DIATUR}</span> : isi;
}

/** Pasangan label dan nilai tiap bagian; `null` tampil "Belum diatur". */
function rincian(p: PengaturanToko, bagian: BagianPengaturan): [string, string | null][] {
  switch (bagian) {
    case "IDENTITAS_KONTAK": {
      const k = p.identitasKontak;
      return [
        ["Nama toko", k.nama],
        ["Keterangan", k.keterangan],
        ["WhatsApp resmi", k.whatsapp],
        ["Email", k.email],
        ["Alamat pengambilan", k.alamat],
        ["Jam operasional", k.jamOperasional],
        ["Tautan Google Maps", k.tautanPeta],
      ];
    }
    case "PENGAMBILAN":
      return [
        ["Ambil di tempat", p.pengambilan.ambilDiTempat ? "Ya" : "Tidak"],
        ["Dikirim", p.pengambilan.kirim ? "Ya" : "Tidak"],
      ];
    case "UNGGAHAN": {
      const u = p.unggahan;
      return [
        ["Ukuran maksimal per berkas", u.ukuranMaksimalByte === null ? null : `${String(u.ukuranMaksimalByte / 1_000_000)} MB`],
        ["Jumlah berkas maksimal", String(u.jumlahMaksimal)],
        ["Jenis berkas", u.tipeDiizinkan.map((t) => LABEL_TIPE_BERKAS[t] ?? t).join(", ")],
      ];
    }
    case "PEMBAYARAN": {
      const b = p.pembayaran;
      return [
        [
          "Rekening transfer",
          b.transfer === null
            ? null
            : `${b.transfer.bank} ${samarkanRekening(b.transfer.nomorRekening)} a.n. ${b.transfer.atasNama}`,
        ],
        ["QRIS", b.qris === null ? null : `${b.qris.namaMerchant} (NMID ${b.qris.nmid})`],
        ["Batas waktu bayar", b.batasWaktuBayarJam === null ? null : `${String(b.batasWaktuBayarJam)} jam`],
      ];
    }
    case "CHECKOUT":
      return [
        ["Mode", p.checkout.mode === "DEMO" ? "DEMO (pesanan uji coba)" : "Produksi"],
        ["Saklar Owner", p.checkout.dibuka ? "Dibuka" : "Ditutup"],
      ];
  }
}

function KartuStatusCheckout({ p }: { p: PengaturanToko }): ReactNode {
  const demo = p.checkout.mode === "DEMO";
  return (
    <Kartu>
      <div className={gayaToko.kepalaKartu}>
        <h2 className={gayaToko.judulKartu}>Status checkout</h2>
        {p.checkoutTerbuka ? (
          <ChipWarna warna={demo ? "menunggu" : "selesai"} label={demo ? "Terbuka · DEMO" : "Terbuka"} />
        ) : (
          <ChipWarna warna="bermasalah" label="Tertutup" />
        )}
      </div>
      {p.checkoutTerbuka && demo ? (
        <p className={gaya.samar}>Pesanan dari checkout ditandai uji coba dan tidak diproses.</p>
      ) : null}
      {p.alasanCheckoutTertutup.length > 0 ? (
        <ul className={gayaToko.daftarAlasan}>
          {p.alasanCheckoutTertutup.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      ) : null}
      {demo ? (
        <p className={gaya.samar}>
          Sebelum mode produksi bisa dibuka, Owner perlu mengisi rekening atau QRIS resmi, WhatsApp, alamat pengambilan, batas
          waktu bayar, dan teks syarat, pembatalan, serta refund.
        </p>
      ) : null}
    </Kartu>
  );
}

function KartuBagian({ p, bagian, pelaku }: { p: PengaturanToko; bagian: BagianPengaturan; pelaku: Pelaku }): ReactNode {
  const terkunci = khususOwner(bagian) && pelaku.peran !== "OWNER";
  return (
    <Kartu>
      <section aria-labelledby={`bagian-${bagian}`}>
        <div className={gayaToko.kepalaKartu}>
          <h2 id={`bagian-${bagian}`} className={gayaToko.judulKartu}>
            {LABEL_BAGIAN[bagian]}
          </h2>
          {khususOwner(bagian) ? <ChipWarna warna="draf" label="Khusus Owner" /> : null}
        </div>
        <dl className={gaya.rincian}>
          {rincian(p, bagian).map(([label, isi]) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>
                <Nilai isi={isi} />
              </dd>
            </Fragment>
          ))}
        </dl>
        {terkunci ? (
          <p className={gayaToko.kunciOwner}>{PENJELASAN_KHUSUS_OWNER}</p>
        ) : (
          <details className={gayaToko.lipat}>
            <summary>Ubah {LABEL_BAGIAN[bagian].toLowerCase()}</summary>
            <FormBagianPengaturan pengaturan={p} bagian={bagian} />
          </details>
        )}
      </section>
    </Kartu>
  );
}

async function IsiPengaturan(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const hasil = await repositoriPengaturanToko().pengaturan(pelaku);
  if (!hasil.ok) {
    return (
      <LayarGalat
        judul="Pengaturan toko tidak bisa dibuka"
        penjelasan={`${hasil.galat.pesan} Pengaturan toko dibuka Owner dan Manager; peran Anda ${LABEL_PERAN[pelaku.peran]}.`}
      />
    );
  }
  const { pengaturan, riwayat } = hasil.data;
  return (
    <div className={gayaToko.daftarKartu}>
      <p className={gaya.pesanInfo} role="note">
        Data DEMO. Nilai yang belum diberikan Owner tampil &ldquo;{BELUM_DIATUR}
        &rdquo;; tidak ada rekening, QRIS, atau kontak contoh yang ditampilkan sebagai data asli.
      </p>
      <KartuStatusCheckout p={pengaturan} />
      {DAFTAR_BAGIAN_PENGATURAN.map((b) => (
        <KartuBagian key={b} p={pengaturan} bagian={b} pelaku={pelaku} />
      ))}
      <section aria-labelledby="judul-riwayat">
        <h2 id="judul-riwayat" className={gayaToko.judulBagian}>
          Riwayat perubahan
        </h2>
        <Tabel
          keterangan="Riwayat perubahan pengaturan toko"
          kolom={KOLOM_RIWAYAT}
          keadaan={riwayat.length === 0 ? "kosong" : "normal"}
          kosong={{
            judul: "Belum ada perubahan",
            penjelasan: "Setiap perubahan pengaturan tercatat di sini beserta alasannya.",
          }}
        >
          {riwayat.map((r) => (
            <tr key={r.id}>
              <td className={gayaToko.tanpaPatah}>{waktuSingkat(r.pada)}</td>
              <td>{LABEL_BAGIAN[r.bagian]}</td>
              <td>{r.ringkasan}</td>
              <td>{r.alasan}</td>
              <td>
                {r.oleh.nama}
                <span className={gayaToko.baris2}>{LABEL_PERAN[r.oleh.peran]}</span>
              </td>
            </tr>
          ))}
        </Tabel>
      </section>
      <p>
        <Link href="/toko-online/produk" className={gayaToko.tautanTombol}>
          Atur produk toko
        </Link>
      </p>
    </div>
  );
}

/** Pengaturan toko online (TASK-134): kontak, pengambilan, unggahan, pembayaran, dan checkout. */
export default function HalamanPengaturanToko(): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Pengaturan toko"
        keterangan="Kontak, cara ambil, unggahan berkas, pembayaran, dan checkout toko online."
      />
      <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat pengaturan toko" />}>
        <JagaAkses kode="toko-online">
          <IsiPengaturan />
        </JagaAkses>
      </Suspense>
    </>
  );
}
