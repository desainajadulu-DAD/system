import { describe, expect, it } from "vitest";
import { bacaTitikMaps } from "@/umum/titik-maps";

/** Titik lokasi dari tautan Google Maps yang ditempel staf (PLG-01, TASK-025a). */

describe("tautan Google Maps lengkap", () => {
  it.each([
    [
      "pin tempat (!3d…!4d…) diutamakan dari pusat tampilan (@…)",
      "https://www.google.com/maps/place/Tebing+Tinggi/@3.3200000,99.1500000,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d3.3285099!4d99.1625126",
      { lintang: 3.32851, bujur: 99.162513 },
    ],
    ["pusat tampilan @lintang,bujur", "https://www.google.com/maps/@3.3285099,99.1625126,17z", { lintang: 3.32851, bujur: 99.162513 }],
    ["parameter q", "https://maps.google.com/?q=3.3285,99.1625", { lintang: 3.3285, bujur: 99.1625 }],
    [
      "parameter query di tautan API pencarian",
      "https://www.google.com/maps/search/?api=1&query=3.3285%2C99.1625",
      { lintang: 3.3285, bujur: 99.1625 },
    ],
    ["parameter ll", "https://maps.google.co.id/maps?ll=-6.2,106.816666&z=12", { lintang: -6.2, bujur: 106.816666 }],
    ["tanpa https://", "google.com/maps/@3.3285,99.1625,17z", { lintang: 3.3285, bujur: 99.1625 }],
    ["spasi di awal dan akhir", "  https://www.google.com/maps/@3.3285,99.1625,17z  ", { lintang: 3.3285, bujur: 99.1625 }],
  ])("%s", (_, tautan, titik) => {
    expect(bacaTitikMaps(tautan)).toEqual({ ok: true, titik });
  });
});

describe("tautan yang tidak memberi titik", () => {
  it.each([
    ["tautan pendek maps.app.goo.gl", "https://maps.app.goo.gl/AbCdEf123", "TAUTAN_PENDEK"],
    ["tautan pendek goo.gl/maps", "https://goo.gl/maps/xfe6G7URBT4vQNRB8", "TAUTAN_PENDEK"],
    ["tautan Maps tanpa koordinat", "https://www.google.com/maps/place/Tebing+Tinggi", "TITIK_TIDAK_ADA"],
    ["situs lain yang meniru alamat Maps", "https://google.com.penipu.id/maps/@3.3,99.1,17z", "BUKAN_GOOGLE_MAPS"],
    ["domain tiga huruf yang belum tentu milik Google", "https://www.google.xyz/maps/@3.3,99.1,17z", "BUKAN_GOOGLE_MAPS"],
    ["situs peta lain", "https://www.openstreetmap.org/#map=17/3.3285/99.1625", "BUKAN_GOOGLE_MAPS"],
    ["Google tetapi bukan Maps", "https://www.google.com/search?q=3.3,99.1", "BUKAN_GOOGLE_MAPS"],
    ["bukan tautan", "Jl. Sudirman No. 1", "BUKAN_TAUTAN"],
    ["kosong", "   ", "BUKAN_TAUTAN"],
    ["skema berbahaya", "javascript:alert(1)//google.com/maps/@3.3,99.1", "BUKAN_TAUTAN"],
  ])("%s", (_, tautan, alasan) => {
    expect(bacaTitikMaps(tautan)).toEqual({ ok: false, alasan });
  });

  it.each([
    ["lintang di luar -90..90", "https://www.google.com/maps/@91.5,99.1625,17z"],
    ["bujur di luar -180..180", "https://www.google.com/maps/@3.3,181.2,17z"],
  ])("menolak koordinat yang mustahil: %s", (_, tautan) => {
    expect(bacaTitikMaps(tautan)).toEqual({ ok: false, alasan: "TITIK_TIDAK_ADA" });
  });
});
