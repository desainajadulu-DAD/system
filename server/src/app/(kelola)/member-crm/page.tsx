import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { kelengkapanProgram } from "@/modul/member/crm";
import { tanggalWib } from "@/umum/waktu";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { repositoriMemberCrm } from "./_data/repositori-member-crm";
import { TampilanFunnel } from "./Funnel";
import { KerangkaCrm } from "./KerangkaCrm";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";
import gayaCrm from "./crm.module.css";

export const metadata: Metadata = { title: "Member dan CRM · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Periode dari URL bila sah; selain itu bulan berjalan menurut WIB. */
function bacaPeriode(nilai: string | string[] | undefined): string {
  return typeof nilai === "string" && /^\d{4}-\d{2}$/.test(nilai) ? nilai : tanggalWib(new Date()).slice(0, 7);
}

async function IsiRingkasan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  await connection();
  const periode = bacaPeriode(parameter.periode);
  const repo = repositoriMemberCrm();
  const [program, persetujuan, kampanye, funnel] = await Promise.all([
    repo.program(pelaku),
    repo.persetujuan(pelaku),
    repo.kampanye(pelaku),
    repo.funnel(pelaku, periode),
  ]);
  if (!program.ok) return <LayarGalat judul="Data CRM gagal dimuat" penjelasan={program.galat.pesan} />;
  if (!persetujuan.ok) return <LayarGalat judul="Data CRM gagal dimuat" penjelasan={persetujuan.galat.pesan} />;
  if (!kampanye.ok) return <LayarGalat judul="Data CRM gagal dimuat" penjelasan={kampanye.galat.pesan} />;
  if (!funnel.ok) return <LayarGalat judul="Funnel gagal dimuat" penjelasan={funnel.galat.pesan} />;
  const p = program.data;
  const kosong = kelengkapanProgram(p.aturan, p.berlakuMulai).filter((b) => !b.terisi).length;
  const draf = kampanye.data.filter((k) => k.status === "DRAF").length;

  return (
    <>
      <p className={gaya.pesanInfo} role="note">
        Data DEMO. Kanal pengiriman resmi belum dikonfigurasi (T7): kampanye hanya tersimpan sebagai draf atau disetujui,
        tidak ada pesan yang terkirim.
      </p>
      <div className={gayaCrm.kisi}>
        <Kartu>
          <div className={gayaCrm.kepalaKartu}>
            <span className={gaya.judulBaris}>Program member</span>
            <ChipWarna warna={p.aktif ? "selesai" : "draf"} label={p.aktif ? "Aktif" : "Nonaktif"} />
          </div>
          <p className={gaya.samar} data-testid="status-program">
            {p.aktif ? "Poin dihitung sesuai aturan yang berlaku." : `Program belum diatur: ${String(kosong)} isian wajib masih kosong. Poin tidak bertambah.`}
          </p>
          <Link href="/member-crm/program" className={gayaCrm.tautanTombol}>
            {pelaku.peran === "OWNER" ? "Atur program" : "Lihat aturan"}
          </Link>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>Setuju promosi WhatsApp</span>
          <span className={gayaCrm.angkaBesar}>{persetujuan.data.promosiWhatsapp}</span>
          <span className={gayaCrm.baris2}>
            dari {persetujuan.data.jumlahPelanggan} pelanggan · email {persetujuan.data.promosiEmail}
          </span>
        </Kartu>
        <Kartu>
          <span className={gaya.samar}>Draf kampanye menunggu Owner</span>
          <span className={gayaCrm.angkaBesar}>{draf}</span>
          <Link href="/member-crm/kampanye" className={gaya.tautanNama}>
            Buka kampanye
          </Link>
        </Kartu>
      </div>
      <section aria-labelledby="judul-funnel">
        <div className={gayaCrm.kepalaKartu}>
          <h2 id="judul-funnel" className={gayaKelola.judulBagian}>
            Funnel toko online · {periode}
          </h2>
          <form method="get" action="/member-crm" className={gaya.aksiBaris}>
            <label>
              Periode <input type="month" name="periode" defaultValue={periode} />
            </label>
            <button type="submit" className={gayaCrm.tautanTombol}>
              Tampilkan
            </button>
          </form>
        </div>
        <Kartu>
          <TampilanFunnel funnel={funnel.data} />
        </Kartu>
      </section>
    </>
  );
}

/** Ringkasan member dan CRM (TASK-133): status program, persetujuan, draf, dan funnel. */
export default function HalamanMemberCrm(props: PropsHalaman): ReactNode {
  return (
    <KerangkaCrm
      judul="Member dan CRM"
      keterangan="Program member, pelanggan, persetujuan promosi, dan kampanye."
      labelMemuat="Memuat ringkasan CRM"
    >
      <IsiRingkasan {...props} />
    </KerangkaCrm>
  );
}
