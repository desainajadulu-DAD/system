import { describe, expect, it } from "vitest";
import { tanggalPanjang, waktuSingkat } from "./format-waktu";

describe("format waktu WIB", () => {
  it("menampilkan tanggal dan jam WIB dari waktu ISO berzona", () => {
    expect(waktuSingkat("2026-12-08T07:45:00+07:00")).toBe("8 Des 2026, 07.45");
  });

  it("mengubah waktu UTC ke WIB", () => {
    expect(waktuSingkat("2026-12-08T00:30:00Z")).toBe("8 Des 2026, 07.30");
  });

  it("menampilkan tanggal kalender tanpa geser zona", () => {
    expect(tanggalPanjang("2026-12-15")).toBe("15 Desember 2026");
  });
});
