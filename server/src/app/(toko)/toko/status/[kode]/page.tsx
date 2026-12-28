import { headers } from "next/headers";
import { situs } from "@/app/layanan/data";
import { tokoPublik, whatsapp } from "@/modul/toko/publik";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import { Ikon } from "@/komponen/ikon";
import { KerangkaMemuat } from "@/komponen/KeadaanLayar";
import type { StatusPublik } from "@/kontrak/status-pesanan/kontrak";
import { pesanBuktiPesanan, pesanTanyaPesanan } from "@/modul/komunikasi/whatsapp";
import { LABEL_STATUS_PELANGGAN, langkahPelanggan } from "@/modul/status-pesanan/status-publik";
import { klienDariHeader } from "@/modul/tautan/penawaran";
import { bacaStatusPesanan } from "../../_data/repositori-status";
import { BelumDiatur, LencanaDemo } from "../../_komponen/Umum";
import gaya from "../../toko.module.css";
import { TombolWa } from "./TombolWa";

type PropsHalaman = { params: Promise<{ kode: string }> };

export const metadata = { title: "Status pesanan", robots: { index: false, follow: false } };

const LABEL_JALUR = { CETAK: "Cetak", PROYEK: "Proyek workshop", GABUNGAN: "Cetak dan proyek" } as const;
const LABEL_CARA = { AMBIL_DI_TEMPAT: "Ambil di toko", KIRIM: "Dikirim", PASANG: "Dipasang di lokasi" } as const;
const LABEL_DESAIN = {
  BELUM_ADA: "Desain belum dibuat",
  MENUNGGU_PERSETUJUAN: "Draf desain menunggu persetujuan Anda",
  DISETUJUI: "Desain sudah Anda setujui",
} as const;

/** Tanggal saja, misalnya `12 Des 2026`. */
function tanggal(iso: string): string {
  return new Date(`${iso}T00:00:00+07:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function Pembayaran({ s, tautan }: { s: StatusPublik; tautan: string }): ReactNode {
  const b = s.pembayaran;
  const lunas = b.sisaRp === 0;
  return (
    <section className={gaya.kotak} aria-labelledby="judul-bayar">
      <h2 id="judul-bayar">Pembayaran</h2>
      <dl className={gaya.ringkasan}>
        <div>
          <dt>Total</dt>
          <dd>{teksRupiah(b.totalRp)}</dd>
        </div>
        <div>
          <dt>Sudah diterima</dt>
          <dd>{teksRupiah(b.terverifikasiRp)}</dd>
        </div>
        <div className={gaya.total}>
          <dt>Sisa</dt>
          <dd>{lunas ? "Lunas" : teksRupiah(b.sisaRp)}</dd>
        </div>
      </dl>
      {b.menungguVerifikasi ? (
        <div className={gaya.info} role="status">
          <span aria-hidden="true">ℹ</span>
          <div>
            Bukti pembayaran Anda sedang dicocokkan staf dengan mutasi rekening. Angka di atas berubah setelah dana
            ditemukan.
          </div>
        </div>
      ) : null}
      {!lunas && s.kontak.whatsapp !== null && s.status !== "DIBATALKAN" ? (
        <TombolWa
          nomor={s.kontak.whatsapp}
          label="Kirim bukti lewat WhatsApp"
          pesan={pesanBuktiPesanan({
            nomor: s.nomor,
            judul: s.judul,
            sisaRp: b.sisaRp,
            demo: s.demo,
            tautanStatus: tautan,
          })}
        />
      ) : null}
      <p className={gaya.keterangan}>Hanya dana yang sudah dicocokkan staf yang dihitung sebagai diterima.</p>
    </section>
  );
}

async function IsiStatus({ params }: PropsHalaman): Promise<ReactNode> {
  const [{ kode }, h] = await Promise.all([params, headers()]);
  const s = await bacaStatusPesanan(decodeURIComponent(kode), klienDariHeader(h));
  if (s === undefined || (tokoPublik && s.demo)) notFound();
  const asal = tokoPublik
    ? new URL(situs).origin
    : `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
  const tautan = `${asal}/s/${encodeURIComponent(s.kode)}`;
  const langkah = langkahPelanggan(s);
  const st = s.serahTerima;

  return (
    <>
      <Link href="/toko/pesanan/lacak" className={gaya.kembali}>
        <Ikon nama="kiri" ukuran={20} />
        Lacak pesanan lain
      </Link>
      <p className={gaya.subjudul}>
        {LABEL_JALUR[s.jalur]} · dibuat {waktuSingkat(s.dibuatPada)}
      </p>
      <h1 className={gaya.judulHalaman}>
        <span className={gaya.nomorPesanan}>{s.nomor}</span> {s.demo ? <LencanaDemo /> : null}
      </h1>
      <p className={gaya.subjudul}>{s.judul}</p>
      <p className={gaya.subjudul}>
        <span
          className={gaya.chipBayar}
          data-status={s.status === "SELESAI" ? "LUNAS" : s.status === "DIBATALKAN" ? "DITOLAK" : "MENUNGGU_VERIFIKASI"}
          role="status"
        >
          {LABEL_STATUS_PELANGGAN[s.status]}
        </span>
      </p>

      <div className={gaya.tataCheckout}>
        <div>
          <section className={gaya.kotak} aria-labelledby="judul-proses">
            <h2 id="judul-proses">Sudah sampai mana?</h2>
            <p className={gaya.keterangan}>
              Perkiraan selesai: {s.perkiraanSelesai !== null ? tanggal(s.perkiraanSelesai) : "belum dijadwalkan tim"}
            </p>
            <ol className={gaya.garisWaktu}>
              {langkah.map((l) => (
                <li key={l.judul} aria-current={l.keadaan === "sekarang" ? "step" : undefined}>
                  <span className={gaya.titik} data-keadaan={l.keadaan}>
                    {l.keadaan === "selesai" ? <Ikon nama="centang" ukuran={16} /> : null}
                  </span>
                  <div>
                    <strong>{l.judul}</strong>
                    <p className={gaya.opsiKecil}>
                      {l.keterangan}
                      {l.pada !== null ? ` · ${waktuSingkat(l.pada)}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className={gaya.kotak} aria-labelledby="judul-item">
            <h2 id="judul-item">Rincian pesanan</h2>
            <ul className={gaya.daftarStatusItem} aria-label="Status per item">
              {s.item.map((i) => (
                <li key={`${i.nama}-${i.jumlah}`}>
                  <span>
                    <strong>{i.nama}</strong>
                    <span className={gaya.opsiKecil}>
                      {i.jumlah}
                      {s.jalur === "GABUNGAN" ? ` · ${LABEL_JALUR[i.jalur]}` : ""}
                    </span>
                  </span>
                  <span className={gaya.opsiKecil}>{LABEL_STATUS_PELANGGAN[i.status]}</span>
                </li>
              ))}
            </ul>
            {tokoPublik && s.item.length > 0 && (
              <a
                className={gaya.tautanUtama}
                href={whatsapp(
                  "saya ingin memesan ulang " +
                    s.nomor +
                    ". Mohon cek harga dan ketersediaan terbaru.\n" +
                    s.item.map((i) => i.nama + " · " + i.jumlah).join("\n"),
                )}
              >
                Minta harga pesan ulang
              </a>
            )}
          </section>

          {s.desain !== null ? (
            <section className={gaya.kotak} aria-labelledby="judul-desain">
              <h2 id="judul-desain">Desain</h2>
              <p>{LABEL_DESAIN[s.desain.status]}</p>
              <p className={gaya.keterangan}>
                Sisa jatah revisi: {s.desain.sisaRevisi !== null ? s.desain.sisaRevisi : <BelumDiatur />}
                {s.desain.status === "MENUNGGU_PERSETUJUAN" ? ". Balas draf desain lewat WhatsApp DAD." : ""}
              </p>
            </section>
          ) : null}

          <section className={gaya.kotak} aria-labelledby="judul-foto">
            <h2 id="judul-foto">Foto progres</h2>
            {s.fotoProgres.length === 0 ? (
              <p className={gaya.keterangan}>Belum ada foto progres. Foto ditambahkan tim saat pesanan dikerjakan.</p>
            ) : (
              <ul className={gaya.daftarStatusItem}>
                {s.fotoProgres.map((f) => (
                  <li key={f.url}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto progres dari penyimpanan berkas */}
                    <img src={f.url} alt={f.keterangan} width={320} height={240} loading="lazy" />
                    <span className={gaya.opsiKecil}>
                      {f.keterangan} · {waktuSingkat(f.pada)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div>
          <Pembayaran s={s} tautan={tautan} />
          <section className={gaya.kotak} aria-labelledby="judul-serah">
            <h2 id="judul-serah">Serah terima</h2>
            <dl className={gaya.daftarFakta}>
              <dt>Cara</dt>
              <dd>{st !== null ? LABEL_CARA[st.cara] : "Dikabari tim saat siap"}</dd>
              <dt>Jadwal</dt>
              <dd>{st !== null && st.jadwal !== null ? waktuSingkat(st.jadwal) : "Dikabari tim saat siap"}</dd>
              {st?.cara === "KIRIM" ? (
                <>
                  <dt>Nomor resi</dt>
                  <dd>{st.resi ?? "Belum ada"}</dd>
                </>
              ) : null}
            </dl>
          </section>
          <section className={gaya.kotak} aria-labelledby="judul-bantuan">
            <h2 id="judul-bantuan">Ada pertanyaan?</h2>
            {s.kontak.whatsapp !== null ? (
              <TombolWa
                nomor={s.kontak.whatsapp}
                label="Tanya lewat WhatsApp"
                pesan={pesanTanyaPesanan({ nomor: s.nomor, demo: s.demo, tautanStatus: tautan })}
              />
            ) : (
              <p className={gaya.keterangan}>
                WhatsApp DAD <BelumDiatur />
              </p>
            )}
            <p className={gaya.keterangan}>
              Lokasi toko:{" "}
              {s.kontak.tautanPeta !== null ? <a href={s.kontak.tautanPeta}>buka di Google Maps</a> : <BelumDiatur />}
            </p>
            <p className={gaya.keterangan}>Simpan halaman ini untuk mengecek pesanan kapan saja tanpa bertanya.</p>
          </section>
        </div>
      </div>
    </>
  );
}

/** Tautan status pelanggan untuk semua pesanan DAD (TASK-058; TTS-01 sampai TTS-05). */
export default function HalamanStatus(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat status pesanan" />}>
      <IsiStatus {...props} />
    </Suspense>
  );
}
