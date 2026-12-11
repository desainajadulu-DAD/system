/**
 * Tautan pendek `/s/{kode}` di nota dan pesan WhatsApp; diteruskan ke halaman status toko (TASK-058).
 * Kode hanya diteruskan, tidak dibaca di sini. Alamat tujuan relatif agar tetap benar di balik proxy.
 */
export async function GET(_permintaan: Request, { params }: { params: Promise<{ kode: string }> }): Promise<Response> {
  const { kode } = await params;
  return new Response(null, {
    status: 307,
    headers: { Location: `/toko/status/${encodeURIComponent(decodeURIComponent(kode))}`, "Cache-Control": "no-store" },
  });
}
