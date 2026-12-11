import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ChipStatus, ChipWarna, Kartu } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { DEFINISI_SEGMEN, LABEL_KANAL, LABEL_SUMBER_PERSETUJUAN } from "@/modul/member/crm";
import { LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { bacaPelakuContoh } from "../../../_umum/peran-contoh";
import { repositoriMemberCrm } from "../../_data/repositori-member-crm";
import { KerangkaCrm } from "../../KerangkaCrm";
import gayaKelola from "../../../_umum/kelola.module.css";
import gaya from "../../../_umum/layar.module.css";
import gayaCrm from "../../crm.module.css";

type PropsHalaman = { params: Promise<{ id: string }> };

export function generateMetadata(): { title: string } {
  return { title: "Profil pelanggan · Sistem DAD" };
}

async function IsiProfil({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ id }, pelaku] = await Promise.all([params, bacaPelakuContoh()]);
  const hasil = await repositoriMemberCrm().detailPelanggan(pelaku, decodeURIComponent(id));
  if (!hasil.ok) {
    if (hasil.galat.kode === "TIDAK_DITEMUKAN") notFound();
    return <LayarGalat judul="Profil gagal dimuat" penjelasan={hasil.galat.pesan} />;
  }
  const { pelanggan: p, segmen, riwayatPersetujuan, pesanan } = hasil.data;
  const persetujuan = [
    { kanal: "WHATSAPP" as const, nilai: p.persetujuan.promosiWhatsapp },
    { kanal: "EMAIL" as const, nilai: p.persetujuan.promosiEmail },
  ];

  return (
    <div className={gayaCrm.kisiDua}>
      <div>
        <h2 className={gayaKelola.judulBagian}>{p.nama}</h2>
        <Kartu>
          <dl className={gaya.rincian}>
            <dt>WhatsApp</dt>
            <dd>{p.whatsapp}</dd>
            <dt>Email</dt>
            <dd>{p.email ?? <span className={gaya.samar}>Tidak diisi</span>}</dd>
            <dt>Anggota sejak</dt>
            <dd>{waktuSingkat(p.anggotaSejak)}</dd>
            <dt>Pesanan selesai</dt>
            <dd className={gaya.jumlah}>{p.jumlahPesananSelesai}</dd>
            <dt>Total belanja</dt>
            <dd className={gaya.jumlah}>{teksRupiah(p.totalBelanjaRp)}</dd>
            <dt>Tier</dt>
            <dd>{p.tier ?? <span className={gaya.samar}>Program belum aktif</span>}</dd>
            <dt>Saldo poin</dt>
            <dd className={gaya.jumlah}>{p.saldoPoin}</dd>
          </dl>
        </Kartu>

        <section className={gayaKelola.bagian} aria-labelledby="judul-segmen">
          <h2 id="judul-segmen" className={gayaKelola.judulBagian}>
            Segmen
          </h2>
          <Kartu>
            {segmen.length === 0 ? (
              <p className={gaya.samar}>Belum masuk segmen mana pun.</p>
            ) : (
              <ul className={gaya.daftarBaris} aria-label="Segmen pelanggan">
                {segmen.map((s) => (
                  <li key={s}>
                    <span>
                      <span className={gaya.judulBaris}>{DEFINISI_SEGMEN[s].nama}</span>
                      <span className={gayaCrm.baris2}>Dasar: {DEFINISI_SEGMEN[s].dasar}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>
        </section>

        <section className={gayaKelola.bagian} aria-labelledby="judul-pesanan">
          <h2 id="judul-pesanan" className={gayaKelola.judulBagian}>
            Pesanan
          </h2>
          <Kartu>
            {pesanan.length === 0 ? (
              <p className={gaya.samar}>Belum ada pesanan pada data contoh ini.</p>
            ) : (
              <ul className={gaya.daftarBaris} aria-label="Pesanan pelanggan">
                {pesanan.map((o) => (
                  <li key={o.nomor}>
                    <span>
                      <span className={gaya.judulBaris}>{o.nomor}</span>
                      <span className={gayaCrm.baris2}>
                        {waktuSingkat(o.dibuatPada)} · {LABEL_STATUS_BAYAR[o.statusBayar]}
                      </span>
                    </span>
                    <span>
                      <ChipStatus status={o.status} /> <span className={gaya.jumlah}>{teksRupiah(o.totalRp)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>
        </section>
      </div>

      <div>
        <h2 className={gayaKelola.judulBagian}>Persetujuan promosi</h2>
        <Kartu>
          <ul className={gaya.daftarBaris} aria-label="Persetujuan saat ini">
            {persetujuan.map(({ kanal, nilai }) => (
              <li key={kanal}>
                <span>
                  <span className={gaya.judulBaris}>{LABEL_KANAL[kanal]}</span>
                  <span className={gayaCrm.baris2}>
                    {nilai.diubahPada === null || nilai.sumber === null
                      ? "Belum pernah diatur pelanggan"
                      : `${waktuSingkat(nilai.diubahPada)} · ${LABEL_SUMBER_PERSETUJUAN[nilai.sumber]}`}
                  </span>
                </span>
                <ChipWarna warna={nilai.aktif ? "selesai" : "draf"} label={nilai.aktif ? "Setuju" : "Tidak setuju"} />
              </li>
            ))}
          </ul>
          <p className={gaya.samar}>
            Pesan pesanan dan tagihan tetap dikirim karena diperlukan untuk menjalankan pesanan; itu bukan promosi.
          </p>
        </Kartu>

        <section className={gayaKelola.bagian} aria-labelledby="judul-riwayat">
          <h2 id="judul-riwayat" className={gayaKelola.judulBagian}>
            Riwayat persetujuan
          </h2>
          <Kartu>
            {riwayatPersetujuan.length === 0 ? (
              <p className={gaya.samar}>Belum ada perubahan persetujuan.</p>
            ) : (
              <ol className={gaya.daftarBaris} aria-label="Riwayat persetujuan">
                {riwayatPersetujuan.map((r) => (
                  <li key={`${r.waktu}-${r.kanal}`}>
                    <span>
                      <span className={gaya.judulBaris}>
                        {LABEL_KANAL[r.kanal]}: {r.aktif ? "setuju" : "berhenti"}
                      </span>
                      <span className={gayaCrm.baris2}>
                        {waktuSingkat(r.waktu)} · {LABEL_SUMBER_PERSETUJUAN[r.sumber]}
                      </span>
                      <span className={gayaCrm.baris2}>Teks yang ditampilkan: “{r.teksDitampilkan}”</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Kartu>
        </section>
      </div>
    </div>
  );
}

/** Profil pelanggan terpadu untuk CRM (TASK-133). */
export default function HalamanProfilPelanggan(props: PropsHalaman): ReactNode {
  return (
    <KerangkaCrm judul="Profil pelanggan" keterangan="Ringkasan belanja, segmen, dan persetujuan promosi." labelMemuat="Memuat profil">
      <IsiProfil {...props} />
    </KerangkaCrm>
  );
}
