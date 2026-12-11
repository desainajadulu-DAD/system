import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { waktuSingkat } from "@/komponen/format-waktu";
import { bacaPelakuContoh } from "../../_umum/peran-contoh";
import { repositoriMemberCrm } from "../_data/repositori-member-crm";
import { KerangkaCrm } from "../KerangkaCrm";
import { RingkasanProgram } from "./RingkasanProgram";
import { WizardProgram } from "./WizardProgram";
import gaya from "../../_umum/layar.module.css";
import gayaCrm from "../crm.module.css";

export const metadata: Metadata = { title: "Program member · Sistem DAD" };

async function IsiProgram(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  const hasil = await repositoriMemberCrm().program(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Program gagal dimuat" penjelasan={hasil.galat.pesan} />;
  const p = hasil.data;
  return (
    <>
      <div className={gayaCrm.kepalaKartu}>
        <ChipWarna warna={p.aktif ? "selesai" : "draf"} label={p.aktif ? "Program aktif" : "Program nonaktif"} />
        <span className={gaya.samar}>
          {p.diubah === null ? "Belum pernah diatur." : `Terakhir diubah ${p.diubah.oleh.nama} · ${waktuSingkat(p.diubah.pada)}`}
        </span>
      </div>
      {pelaku.peran === "OWNER" ? (
        <Kartu>
          <WizardProgram program={p} />
        </Kartu>
      ) : (
        <Kartu>
          <p className={gaya.samar} data-testid="hanya-owner">
            Aturan program berisi angka bisnis, jadi hanya Owner yang bisa mengubahnya.
          </p>
          <RingkasanProgram aturan={p.aturan} tier={p.tier} berlakuMulai={p.berlakuMulai} />
        </Kartu>
      )}
    </>
  );
}

/** Aturan program member lewat wizard (TASK-133). */
export default function HalamanProgramMember(): ReactNode {
  return (
    <KerangkaCrm
      judul="Program member"
      keterangan="Poin, penukaran, dan tier. Selama belum lengkap, program nonaktif."
      labelMemuat="Memuat program member"
    >
      <IsiProgram />
    </KerangkaCrm>
  );
}
