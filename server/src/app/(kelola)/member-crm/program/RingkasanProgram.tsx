import type { ReactNode } from "react";
import { teksRupiah } from "@/komponen/format-rupiah";
import type { ProgramStaf } from "@/kontrak/member-crm/kontrak";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

const BELUM = "Belum diatur";

function Nilai({ isi }: { isi: string | null }): ReactNode {
  return isi === null ? <span className={gaya.samar}>{BELUM}</span> : isi;
}

/** Ringkasan aturan program; kolom kosong tampil "Belum diatur", tidak pernah diisi nilai contoh. */
export function RingkasanProgram({
  aturan,
  tier,
  berlakuMulai,
}: Pick<ProgramStaf, "aturan" | "tier" | "berlakuMulai">): ReactNode {
  const a = aturan;
  return (
    <>
      <dl className={gaya.rincian}>
        <dt>Perolehan poin</dt>
        <dd>
          <Nilai
            isi={
              a.setiapBelanjaRp !== null && a.poinPerKelipatan !== null
                ? `${String(a.poinPerKelipatan)} poin setiap ${teksRupiah(a.setiapBelanjaRp)}`
                : null
            }
          />
        </dd>
        <dt>Minimum transaksi</dt>
        <dd>
          <Nilai isi={a.minimumTransaksiRp === null ? null : a.minimumTransaksiRp === 0 ? "Tanpa minimum" : teksRupiah(a.minimumTransaksiRp)} />
        </dd>
        <dt>Syarat poin terbit</dt>
        <dd>
          <Nilai isi={a.syaratTerbit} />
        </dd>
        <dt>Kategori dikecualikan</dt>
        <dd>{a.kategoriDikecualikan.length === 0 ? <span className={gaya.samar}>Tidak ada</span> : a.kategoriDikecualikan.join(", ")}</dd>
        <dt>Nilai tukar</dt>
        <dd>
          <Nilai isi={a.nilaiTukarPoinRp === null ? null : `1 poin = ${teksRupiah(a.nilaiTukarPoinRp)}`} />
        </dd>
        <dt>Batas pemakaian poin</dt>
        <dd>
          <Nilai isi={a.plafonPemakaianBp === null ? null : `${String(a.plafonPemakaianBp / 100)}% dari total transaksi`} />
        </dd>
        <dt>Masa berlaku poin</dt>
        <dd>
          <Nilai isi={a.masaBerlakuPoinBulan === null ? null : `${String(a.masaBerlakuPoinBulan)} bulan`} />
        </dd>
        <dt>Gabung voucher</dt>
        <dd>
          <Nilai isi={a.bolehGabungVoucher === null ? null : a.bolehGabungVoucher ? "Boleh" : "Tidak boleh"} />
        </dd>
        <dt>Berlaku mulai</dt>
        <dd>
          <Nilai isi={berlakuMulai} />
        </dd>
      </dl>
      <h3 className={gaya.judulBaris}>Tier</h3>
      {tier.length === 0 ? (
        <p className={gaya.samar}>Belum ada tier. Program boleh berjalan tanpa tier.</p>
      ) : (
        <ul className={gaya.daftarBaris} aria-label="Tier program">
          {tier.map((t) => (
            <li key={t.kode}>
              <span>
                <span className={gaya.judulBaris}>{t.nama}</span>
                <span className={gayaCrm.baris2}>
                  Minimal belanja: {t.minimalBelanjaRp === null ? BELUM : teksRupiah(t.minimalBelanjaRp)}
                </span>
                <span className={gayaCrm.baris2}>Benefit: {t.benefit.length === 0 ? BELUM : t.benefit.join("; ")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
