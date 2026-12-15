# Aturan untuk setiap agen AI

Berkas ini dibaca oleh agen AI selain Claude Code (Codex, Gemini, Copilot, dan lainnya). Aturan lengkap proyek ada di `CLAUDE.md` dan **berlaku sama** untuk semua agen.

## Wajib

1. **Desain UI memakai Stitch dan Stitch Agent** (keputusan Owner N46 di `docs/keputusan-terbuka.md`). Setiap layar baru atau rancang ulang, Android maupun web, dirancang dulu di Stitch, lalu hasilnya (tautan proyek, tangkapan layar, catatan keputusan) disimpan di `docs/desain/stitch/` sebelum diterapkan ke kode. Layar yang dibangun **wajib sama dengan rancangan Stitch**; setiap penyimpangan dicatat beserta alasannya, dan pull request layar wajib melampirkan gambar perbandingan berdampingan Stitch dan hasil (N68). Bila Stitch tidak tersedia, desain **ditunda** dan dicatat di pull request; jangan diganti alat lain diam-diam.
2. **Kunci API Stitch tidak pernah ditulis ke repositori**, commit, log, atau pull request. Pakai rahasia GitHub Actions `STITCH_API_KEY` atau konfigurasi MCP lokal.
3. Bahasa Indonesia untuk dokumen, komentar, commit, pull request, dan seluruh antarmuka.
4. Tidak ada pekerjaan langsung di `main`: cabang baru dan pull request.
5. Jangan mengarang angka bisnis (harga, HPP, batas persetujuan). Data contoh diberi label DEMO.
6. Uang dalam rupiah bulat, persen dalam basis poin. Transaksi tidak diedit atau dihapus; koreksi lewat transaksi pembalik.
7. Gerbang kualitas harus lulus: Android (ktlint, detekt, tes unit, tes Compose, assembleDebug) dan server (ESLint, tsc, tes, npm audit).

Urutan kerja ada di `docs/TASKS.md`; keputusan yang sudah diambil ada di `docs/keputusan-terbuka.md`.
