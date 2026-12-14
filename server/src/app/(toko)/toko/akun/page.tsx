import { BilahProgres } from "@/komponen/BilahProgres";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import type { AkunToko } from "@/kontrak/toko/kontrak";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import { progresTier } from "@/modul/toko/member";
import { LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { bacaAkunToko } from "../_data/repositori-toko";
import { BelumDiatur, LencanaDemo } from "../_komponen/Umum";
import gaya from "../toko.module.css";
import { PersetujuanPromosi } from "./PersetujuanPromosi";

export const metadata = { title: "Akun saya" };

type PropsHalaman = { searchParams: Promise<{ contoh?: string }> };

type Program = AkunToko["program"];

const LABEL_MUTASI: Record<Program["riwayatPoin"][number]["jenis"], string> = {
  DAPAT: "Poin masuk",
  PAKAI: "Poin dipakai",
  PEMBALIK: "Pembatalan poin",
  PENYESUAIAN: "Penyesuaian",
  KEDALUWARSA: "Poin kedaluwarsa",
};

function Fakta({ label, isi }: { label: string; isi: string | null }): ReactNode {
  return (
    <>
      <dt>{label}</dt>
      <dd>{isi ?? <BelumDiatur />}</dd>
    </>
  );
}

function teksAngka(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

function AturanProgram({ program }: { program: Program }): ReactNode {
  const a = program.aturan;
  return (
    <details className={gaya.kotak}>
      <summary className={gaya.namaProduk}>Aturan poin dan benefit {program.demo ? <LencanaDemo /> : null}</summary>
      <dl className={gaya.daftarFakta}>
        <Fakta
          label="Perolehan poin"
          isi={
            a.setiapBelanjaRp === null || a.poinPerKelipatan === null
              ? null
              : `${teksAngka(a.poinPerKelipatan)} poin setiap belanja ${teksRupiah(a.setiapBelanjaRp)}`
          }
        />
        <Fakta label="Nilai tukar" isi={a.nilaiTukarPoinRp === null ? null : `1 poin = ${teksRupiah(a.nilaiTukarPoinRp)}`} />
        <Fakta
          label="Minimum transaksi"
          isi={a.minimumTransaksiRp === null ? null : teksRupiah(a.minimumTransaksiRp)}
        />
        <Fakta
          label="Batas pemakaian poin"
          isi={a.plafonPemakaianBp === null ? null : `${String(a.plafonPemakaianBp / 100)}% dari total belanja`}
        />
        <Fakta
          label="Masa berlaku poin"
          isi={a.masaBerlakuPoinBulan === null ? null : `${String(a.masaBerlakuPoinBulan)} bulan`}
        />
        <Fakta label="Kapan poin terbit" isi={a.syaratTerbit} />
        <Fakta
          label="Kategori tanpa poin"
          isi={a.kategoriDikecualikan.length === 0 ? "Tidak ada" : a.kategoriDikecualikan.join(", ")}
        />
        <Fakta
          label="Digabung dengan voucher"
          isi={a.bolehGabungVoucher === null ? null : a.bolehGabungVoucher ? "Boleh" : "Tidak boleh"}
        />
      </dl>
      {program.tier.length > 0 ? (
        <ul className={gaya.daftarTier}>
          {program.tier.map((t) => (
            <li key={t.kode} aria-current={t.kode === program.tierSaatIni ? "true" : undefined}>
              <strong>{t.nama}</strong>
              <span className={gaya.opsiKecil}>
                {t.minimalBelanjaRp === null ? (
                  <BelumDiatur teks="Ambang belum diatur" />
                ) : (
                  `Mulai belanja ${teksRupiah(t.minimalBelanjaRp)}`
                )}
              </span>
              {t.benefit.length > 0 ? <span>{t.benefit.join(" · ")}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}

function BagianMember({ program }: { program: Program }): ReactNode {
  if (!program.aktif) {
    return (
      <section className={gaya.kotak} aria-labelledby="judul-member">
        <h2 id="judul-member">Poin member</h2>
        <p>
          Program member <BelumDiatur />.
        </p>
        <p className={gaya.keterangan}>
          Aturan poin, tier, dan voucher sedang disiapkan admin DAD. Poin belum berjalan sampai program diaktifkan.
        </p>
      </section>
    );
  }
  const tier = program.tier.find((t) => t.kode === program.tierSaatIni);
  const { berikut, kurangRp } = progresTier(program);
  const nilai = program.aturan.nilaiTukarPoinRp;
  return (
    <>
      <section className={gaya.kotak} aria-labelledby="judul-member">
        <h2 id="judul-member">Poin member {program.demo ? <LencanaDemo /> : null}</h2>
        <div className={gaya.saldoPoin}>
          <p className={gaya.nominalBesar}>
            {teksAngka(program.saldoPoin)} <small>poin</small>
          </p>
          <span className={gaya.chipBayar} data-status="LUNAS">
            {tier?.nama ?? "Belum punya tier"}
          </span>
        </div>
        <p className={gaya.keterangan}>
          {nilai === null ? "Nilai tukar poin belum diatur." : `Setara ${teksRupiah(program.saldoPoin * nilai)} saat dipakai.`}
        </p>
        {berikut !== null && kurangRp !== null && berikut.minimalBelanjaRp !== null ? (
          <div className={gaya.progresTier}>
            <BilahProgres
              label={`Belanja ${teksRupiah(kurangRp)} lagi untuk ${berikut.nama}`}
              nilai={program.belanjaTerhitungRp}
              maksimum={berikut.minimalBelanjaRp}
            />
          </div>
        ) : null}
      </section>

      <section className={gaya.kotak} aria-labelledby="judul-voucher">
        <h2 id="judul-voucher">Voucher</h2>
        {program.voucher.length === 0 ? (
          <p className={gaya.keterangan}>Belum ada voucher untuk Anda.</p>
        ) : (
          <ul className={gaya.daftarVoucher}>
            {program.voucher.map((v) => (
              <li key={v.kode} data-memenuhi={v.memenuhiSyarat}>
                <strong>
                  {v.potonganRp !== null ? `Potongan ${teksRupiah(v.potonganRp)}` : `Potongan ${String((v.potonganBp ?? 0) / 100)}%`}
                </strong>
                <span>
                  {v.nama} {v.demo ? <LencanaDemo /> : null}
                </span>
                <span className={gaya.opsiKecil}>
                  {v.minimumBelanjaRp !== null ? `Min. belanja ${teksRupiah(v.minimumBelanjaRp)} · ` : ""}
                  {v.berlakuSampai !== null ? `Berlaku sampai ${waktuSingkat(v.berlakuSampai)}` : "Masa berlaku belum diatur"}
                </span>
                {v.alasanTidakMemenuhi !== null ? <span className={gaya.opsiKecil}>{v.alasanTidakMemenuhi}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={gaya.kotak} aria-labelledby="judul-riwayat-poin">
        <h2 id="judul-riwayat-poin">Riwayat poin</h2>
        {program.riwayatPoin.length === 0 ? (
          <p className={gaya.keterangan}>Belum ada mutasi poin.</p>
        ) : (
          <dl className={gaya.ringkasan}>
            {program.riwayatPoin.map((m) => (
              <div key={m.id}>
                <dt>
                  {LABEL_MUTASI[m.jenis]}
                  <span className={gaya.opsiKecil}>
                    {" "}
                    · {waktuSingkat(m.waktu)} · {m.keterangan}
                  </span>
                </dt>
                <dd>{m.poin > 0 ? `+${teksAngka(m.poin)}` : teksAngka(m.poin)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <AturanProgram program={program} />
    </>
  );
}

async function IsiHalamanAkun({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const varian = (await searchParams).contoh === "belum-diatur" ? "belum-diatur" : "demo";
  const akun = await bacaAkunToko(varian);
  const p = akun.pelanggan;
  return (
    <>
      <h1 className={gaya.judulHalaman}>Akun saya {akun.demo ? <LencanaDemo /> : null}</h1>
      <p className={gaya.subjudul}>Profil, poin member, dan pilihan komunikasi.</p>
      {akun.demo ? (
        <div className={gaya.info} role="note">
          <span aria-hidden="true">ℹ</span>
          <div>
            Cara masuk akun member belum ditetapkan, jadi halaman ini memakai data DEMO.{" "}
            <Link href={varian === "demo" ? "/toko/akun?contoh=belum-diatur" : "/toko/akun"}>
              {varian === "demo" ? "Lihat contoh saat program member belum diatur" : "Lihat contoh program member aktif"}
            </Link>
          </div>
        </div>
      ) : null}

      <div className={`${gaya.tataCheckout} ${gaya.jarakAtas}`}>
        <div>
          <BagianMember program={akun.program} />
          <section className={gaya.kotak} aria-labelledby="judul-riwayat-pesanan">
            <h2 id="judul-riwayat-pesanan">Riwayat pesanan</h2>
            {akun.riwayatPesanan.length === 0 ? (
              <p className={gaya.keterangan}>
                Belum ada pesanan. <Link href="/toko/katalog">Mulai belanja</Link>
              </p>
            ) : (
              <ul className={gaya.daftarRiwayat}>
                {akun.riwayatPesanan.map((r) => (
                  <li key={r.nomor}>
                    <Link href={`/toko/pesanan/${encodeURIComponent(r.nomor)}`}>
                      <span className={gaya.nomorPesanan}>{r.nomor}</span>
                      <span className={gaya.opsiKecil}>
                        {waktuSingkat(r.dibuatPada)} · {teksRupiah(r.totalRp)}
                      </span>
                      <span className={gaya.chipBayar} data-status={r.statusBayar}>
                        {LABEL_STATUS_BAYAR[r.statusBayar]}
                      </span>
                    </Link>
                    <Ikon nama="kanan" ukuran={20} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div>
          <section className={gaya.kotak} aria-labelledby="judul-profil">
            <h2 id="judul-profil">Profil</h2>
            <dl className={gaya.daftarFakta}>
              <dt>Nama</dt>
              <dd>{p.nama}</dd>
              <dt>WhatsApp</dt>
              <dd>{p.whatsappTersamar}</dd>
              <dt>Email</dt>
              <dd>{p.email ?? <span className={gaya.keterangan}>Belum diisi</span>}</dd>
              <dt>Anggota sejak</dt>
              <dd>{waktuSingkat(p.anggotaSejak)}</dd>
            </dl>
          </section>
          <PersetujuanPromosi akun={akun} />
        </div>
      </div>
    </>
  );
}

/** Akun member pelanggan (TASK-131): profil, poin, tier, voucher, persetujuan, riwayat pesanan. */
export default function HalamanAkun(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat akun" />}>
      <IsiHalamanAkun {...props} />
    </Suspense>
  );
}
