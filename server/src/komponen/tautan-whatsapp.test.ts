import { describe, expect, it } from "vitest";
import { buatTautanWhatsApp, normalisasiNomorWhatsApp } from "./tautan-whatsapp";

// Setara TautanWhatsAppTest di Android. Panjang nomor belum diperiksa (keputusan terbuka I10).
describe("tautan WhatsApp", () => {
  it("mengubah nomor HP Indonesia ke format internasional", () => {
    expect(normalisasiNomorWhatsApp("0812-3456-7890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsApp("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsApp("6281234567890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsApp("(0812) 3456.7890")).toBe("6281234567890");
  });

  it("menolak nomor yang bukan nomor HP Indonesia", () => {
    expect(normalisasiNomorWhatsApp("021-555-1234")).toBeNull();
    expect(normalisasiNomorWhatsApp("+1 555 1234")).toBeNull();
    expect(normalisasiNomorWhatsApp("0812abc")).toBeNull();
    expect(normalisasiNomorWhatsApp("628")).toBeNull();
    expect(normalisasiNomorWhatsApp("")).toBeNull();
  });

  it("membuat tautan wa.me dengan pesan terkode", () => {
    expect(buatTautanWhatsApp("0812 3456 7890", "Halo, pesanan Anda siap & bisa diambil")).toBe(
      "https://wa.me/6281234567890?text=Halo%2C%20pesanan%20Anda%20siap%20%26%20bisa%20diambil",
    );
    expect(buatTautanWhatsApp("021", "Halo")).toBeNull();
  });
});
