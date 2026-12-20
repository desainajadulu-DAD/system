import { sumberDataDariEnv } from "@/contoh/sumber-data";
import { LogoDad } from "@/komponen/LogoDad";
import type { ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { LABEL_PERAN, menuWeb, type KelompokMenu, type Modul } from "./menu-peran";
import { bacaPeran } from "./pelaku";
import { TautanMenu } from "./TautanMenu";
import gaya from "./kelola.module.css";

const URUTAN_KELOMPOK: readonly KelompokMenu[] = ["Utama", "Operasional", "Keuangan", "Tim", "Lainnya"];

function kelompokkan(menu: readonly Modul[]): [KelompokMenu, Modul[]][] {
  return URUTAN_KELOMPOK.map((k): [KelompokMenu, Modul[]] => [k, menu.filter((m) => m.kelompok === k)]).filter(
    ([, isi]) => isi.length > 0,
  );
}

function KepalaBilah(): ReactNode {
  return (
    <div className={gaya.merek}>
      <LogoDad ukuran={40} />
      <span className={gaya.labelMenu}>Desain Aja Dulu</span>
    </div>
  );
}

/** Bilah samping bergaya dock dengan menu sesuai peran (PRD bagian 2). */
export async function BilahSamping(): Promise<ReactNode> {
  const peran = await bacaPeran();
  return (
    <aside className={gaya.bilah}>
      <KepalaBilah />
      <nav aria-label="Menu utama" className={gaya.menu}>
        {kelompokkan(menuWeb(peran, sumberDataDariEnv())).map(([kelompok, isi]) => (
          <div key={kelompok} className={gaya.kelompokMenu}>
            {kelompok !== "Utama" ? <span className={gaya.judulKelompok}>{kelompok}</span> : null}
            <ul>
              {isi.map((m) => (
                <li key={m.kode}>
                  <TautanMenu href={`/${m.kode}`} label={m.label}>
                    <Ikon nama={m.kode} />
                  </TautanMenu>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className={gaya.kakiBilah}>
        <TautanMenu href="/galeri-komponen" label="Galeri komponen">
          <Ikon nama="galeri" />
        </TautanMenu>
        <span className={gaya.peranAktif}>
          <span className={gaya.labelMenu}>Peran: {LABEL_PERAN[peran]}</span>
        </span>
      </div>
    </aside>
  );
}

/** Kerangka bilah samping selama peran dibaca. */
export function BilahSampingMemuat(): ReactNode {
  return (
    <aside className={gaya.bilah} aria-busy="true">
      <KepalaBilah />
      <div className={gaya.menu} />
    </aside>
  );
}
