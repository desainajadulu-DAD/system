// Gateway OpenUI tiruan untuk tes ujung ke ujung asisten: menjawab Chat Completions SSE
// dengan program OpenUI Lang tetap, dikirim sepotong-sepotong seperti model sungguhan.
// Putaran pertama meminta alat `ringkasan_kasir`; setelah hasil alat diterima, angka di jawaban
// diambil dari hasil itu, sehingga tes membuktikan data mengalir dari server, bukan dikarang.
// Tidak memanggil internet dan tidak memakai kunci asli.
import { createServer } from "node:http";

const PORT = Number(process.env.PORT_GATEWAY_TIRUAN ?? 4010);

const rupiah = (n) => `Rp ${new Intl.NumberFormat("id-ID").format(n)}`;

function program(sesi) {
  const { ringkasan } = sesi;
  return [
    'root = Stack([kartu, tabel])',
    'kartu = Card([CardHeader("Tutup kasir hari ini", "Data contoh"), TextContent("Selisih kurang Rp 1.000, alasan sudah diisi.")])',
    `tabel = Table([Col("Uraian", ["Saldo awal", "Tunai masuk", "Seharusnya di laci"]), Col("Nilai", ["${rupiah(sesi.saldoAwalRp)}", "${rupiah(ringkasan.tunaiMasukRp)}", "${rupiah(ringkasan.seharusnyaDiLaciRp)}"])])`,
  ].join("\n");
}

function potongan(delta) {
  return `data: ${JSON.stringify({ id: "tiruan", object: "chat.completion.chunk", created: 0, model: "tiruan", choices: [{ index: 0, delta, finish_reason: null }] })}\n\n`;
}

createServer((permintaan, respons) => {
  if (permintaan.method === "GET") {
    respons.writeHead(200).end("siap");
    return;
  }
  if (permintaan.method !== "POST" || permintaan.url !== "/v1/chat/completions") {
    respons.writeHead(404).end();
    return;
  }
  let badan = "";
  permintaan.on("data", (b) => (badan += b));
  permintaan.on("end", () => {
    respons.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const { messages = [] } = JSON.parse(badan || "{}");
    const hasilAlat = messages.find((m) => m.role === "tool");
    if (!hasilAlat) {
      const panggil = { tool_calls: [{ index: 0, id: "alat-1", type: "function", function: { name: "ringkasan_kasir", arguments: "{}" } }] };
      setTimeout(() => respons.end(potongan(panggil) + "data: [DONE]\n\n"), 300);
      return;
    }
    const bagian = program(JSON.parse(hasilAlat.content).sesi).match(/[\s\S]{1,40}/g) ?? [];
    let i = 0;
    const kirim = () => {
      if (i < bagian.length) {
        respons.write(potongan({ content: bagian[i++] }));
        setTimeout(kirim, 15);
      } else {
        respons.end("data: [DONE]\n\n");
      }
    };
    kirim();
  });
}).listen(PORT, "127.0.0.1");
