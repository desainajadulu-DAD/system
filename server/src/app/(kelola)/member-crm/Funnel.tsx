import type { CSSProperties, ReactNode } from "react";
import { ChipWarna } from "@/komponen/Kartu";
import type { Funnel } from "@/kontrak/member-crm/kontrak";
import gaya from "../_umum/layar.module.css";
import gayaCrm from "./crm.module.css";

const LABEL_JENIS = { TERUKUR: "Terukur", ESTIMASI: "Estimasi", BELUM_DIUKUR: "Belum diukur" } as const;
const WARNA_JENIS = { TERUKUR: "selesai", ESTIMASI: "menunggu", BELUM_DIUKUR: "draf" } as const;

/**
 * Funnel toko online. Rasio antartahap hanya dihitung bila kedua tahap terukur, supaya angka estimasi
 * atau tahap yang belum diukur tidak tercampur dengan angka dari peristiwa server.
 */
export function TampilanFunnel({ funnel }: { funnel: Funnel }): ReactNode {
  const maks = Math.max(1, ...funnel.tahap.map((t) => t.nilai ?? 0));
  return (
    <ol className={gayaCrm.funnel} aria-label={`Funnel toko online ${funnel.periode}`}>
      {funnel.tahap.map((t, i) => {
        const sebelum = i > 0 ? funnel.tahap[i - 1] : undefined;
        const rasio =
          sebelum !== undefined && sebelum.jenis === "TERUKUR" && t.jenis === "TERUKUR" && sebelum.nilai !== null && sebelum.nilai > 0 && t.nilai !== null
            ? Math.round((t.nilai / sebelum.nilai) * 100)
            : null;
        return (
          <li key={t.kode} className={gayaCrm.tahapFunnel}>
            <div className={gayaCrm.kepalaKartu}>
              <span className={gaya.judulBaris}>
                {t.label}
                {t.nilai !== null ? <span className={gaya.jumlah}> · {t.nilai}</span> : null}
                {rasio !== null ? <span className={gaya.samar}> ({rasio}% dari tahap sebelumnya)</span> : null}
              </span>
              <ChipWarna warna={WARNA_JENIS[t.jenis]} label={LABEL_JENIS[t.jenis]} />
            </div>
            {t.nilai !== null ? (
              <div className={gayaCrm.lintasan} aria-hidden="true">
                <div
                  className={`${gayaCrm.batang} ${t.jenis === "ESTIMASI" ? gayaCrm.batangEstimasi : ""}`}
                  style={{ "--lebar": `${String((t.nilai / maks) * 100)}%` } as CSSProperties}
                />
              </div>
            ) : null}
            <span className={gayaCrm.baris2}>{t.sumber}</span>
          </li>
        );
      })}
    </ol>
  );
}
