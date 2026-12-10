// Gateway OpenUI tiruan untuk tes ujung ke ujung asisten: menjawab Chat Completions SSE
// dengan program OpenUI Lang tetap, dikirim sepotong-sepotong seperti model sungguhan.
// Tidak memanggil internet dan tidak memakai kunci asli.
import { createServer } from "node:http";

const PORT = Number(process.env.PORT_GATEWAY_TIRUAN ?? 4010);

const PROGRAM = [
  'root = Stack([kartu, tabel])',
  'kartu = Card([CardHeader("Tutup kasir hari ini", "Data contoh"), TextContent("Selisih kurang Rp 1.000, alasan sudah diisi.")])',
  'tabel = Table([Col("Uraian", ["Saldo awal", "Tunai masuk", "Seharusnya di laci"]), Col("Nilai", ["Rp 200.000", "Rp 105.000", "Rp 305.000"])])',
].join("\n");

function potongan(isi) {
  return `data: ${JSON.stringify({ id: "tiruan", object: "chat.completion.chunk", created: 0, model: "tiruan", choices: [{ index: 0, delta: { content: isi }, finish_reason: null }] })}\n\n`;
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
  permintaan.resume();
  permintaan.on("end", () => {
    respons.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const bagian = PROGRAM.match(/[\s\S]{1,40}/g) ?? [];
    let i = 0;
    const kirim = () => {
      if (i < bagian.length) {
        respons.write(potongan(bagian[i++]));
        setTimeout(kirim, 15);
      } else {
        respons.end("data: [DONE]\n\n");
      }
    };
    kirim();
  });
}).listen(PORT, "127.0.0.1");
