import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChipWarna, Kartu, Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { DEFINISI_SEGMEN, LABEL_KANAL } from "@/modul/member/crm";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriMemberCrm } from "../_data/repositori-member-crm";
import { KerangkaCrm } from "../KerangkaCrm";
import { FormKampanye } from "./FormKampanye";
import { TombolSetujui } from "./TombolSetujui";
import gayaKelola from "../../_umum/kelola.module.css";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

export const metadata: Metadata = { title: "Kampanye · Sistem DAD" };

async function IsiKampanye(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const repo = repositoriMemberCrm();
  const [kampanye, segmen] = await Promise.all([repo.kampanye(pelaku), repo.segmen(pelaku)]);
  if (!kampanye.ok) return <LayarGalat judul="Kampanye gagal dimuat" penjelasan={kampanye.galat.pesan} />;
  if (!segmen.ok) return <LayarGalat judul="Segmen gagal dimuat" penjelasan={segmen.galat.pesan} />;
  const owner = pelaku.peran === "OWNER";

  return (
    <>
      <p className={gaya.pesanInfo} role="note">
        Kanal pengiriman resmi belum dikonfigurasi (T7). Kampanye berhenti di draf atau disetujui; tidak ada pesan yang
        terkirim dari sistem ini.
      </p>
      <div className={gayaCrm.kisiDua}>
        <section aria-labelledby="judul-daftar">
          <h2 id="judul-daftar" className={gayaKelola.judulBagian}>
            Draf dan kampanye disetujui
          </h2>
          {kampanye.data.length === 0 ? <p className={gaya.samar}>Belum ada draf kampanye.</p> : null}
          {kampanye.data.map((k) => (
            <Kartu key={k.id} className={gayaCrm.kartuKampanye}>
              <div className={gayaCrm.kepalaKartu}>
                <span className={gaya.judulBaris}>{k.judul}</span>
                <span>
                  {k.sumber === "SARAN_AI" ? <Lencana warna="menunggu">Saran AI</Lencana> : null}{" "}
                  <ChipWarna warna={k.status === "DISETUJUI" ? "selesai" : "menunggu"} label={k.status === "DISETUJUI" ? "Disetujui, belum dikirim" : "Draf"} />
                </span>
              </div>
              <p className={gayaCrm.baris2}>
                {k.id} · {LABEL_KANAL[k.kanal]} · {DEFINISI_SEGMEN[k.segmen].nama} · perkiraan penerima {k.perkiraanPenerima}
              </p>
              <p className={gayaCrm.pratinjauPesan}>{k.isi}</p>
              <p className={gayaCrm.baris2}>
                Disusun {k.disusun.oleh.nama} · {waktuSingkat(k.disusun.pada)}
                {k.disetujui !== null ? ` · disetujui ${k.disetujui.oleh.nama} ${waktuSingkat(k.disetujui.pada)}` : ""}
              </p>
              {k.status === "DRAF" ? (
                owner ? (
                  <div className={gaya.aksiBaris}>
                    <TombolSetujui id={k.id} judul={k.judul} penerima={k.perkiraanPenerima} />
                  </div>
                ) : (
                  <p className={gaya.samar}>Menunggu persetujuan Owner.</p>
                )
              ) : null}
            </Kartu>
          ))}
        </section>
        <section aria-labelledby="judul-baru">
          <h2 id="judul-baru" className={gayaKelola.judulBagian}>
            Draf baru
          </h2>
          <FormKampanye segmen={segmen.data} />
        </section>
      </div>
    </>
  );
}

/** Draf kampanye dan persetujuan Owner (TASK-133). */
export default function HalamanKampanye(): ReactNode {
  return (
    <KerangkaCrm
      judul="Kampanye"
      keterangan="Susun draf untuk segmen yang setuju promosi; Owner menyetujui."
      labelMemuat="Memuat kampanye"
    >
      <IsiKampanye />
    </KerangkaCrm>
  );
}
