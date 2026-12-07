"""Menggabungkan PRD dan seluruh dokumen workflow menjadi satu berkas docs/PRD-LENGKAP.md.

Jalankan ulang setiap kali salah satu dokumen sumber berubah:
    python scripts/gabung-prd.py
"""
from datetime import date
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
SUMBER = [
    ("PRD", "docs/PRD.md"),
    ("Alur pengembangan", "docs/alur-pengembangan.md"),
    ("Model satu inti, dua jalur", "docs/model-dua-jalur.md"),
    ("Workflow tim", "docs/workflow-tim.md"),
    ("Workflow pelanggan", "docs/workflow-pelanggan.md"),
    ("Alur pembayaran", "docs/alur-pembayaran.md"),
    ("Kanal digital", "docs/kanal-digital.md"),
    ("Fitur tambahan", "docs/fitur-tambahan.md"),
    ("Penggajian", "docs/penggajian.md"),
    ("Arah visual", "docs/desain/arah-visual.md"),
    ("Komponen dan navigasi", "docs/desain/komponen-dan-navigasi.md"),
    ("Daftar fitur", "docs/FITUR.md"),
    ("Daftar task", "docs/TASKS.md"),
    ("Keputusan terbuka", "docs/keputusan-terbuka.md"),
]


def turunkan_judul(teks: str) -> str:
    """Menurunkan semua judul satu tingkat, kecuali di dalam blok kode."""
    hasil, dalam_kode = [], False
    for baris in teks.splitlines():
        if baris.lstrip().startswith("```"):
            dalam_kode = not dalam_kode
        if not dalam_kode and baris.startswith("#"):
            baris = "#" + baris
        hasil.append(baris)
    return "\n".join(hasil)


def jangkar(judul: str) -> str:
    return judul.lower().replace(",", "").replace(" ", "-")


bagian = [
    "# PRD Lengkap Sistem Desain Aja Dulu",
    "",
    f"Gabungan PRD dan seluruh workflow dalam satu berkas. Dibuat otomatis pada {date.today():%d-%m-%Y} "
    "oleh `scripts/gabung-prd.py`. **Jangan diedit langsung**; ubah dokumen sumbernya lalu jalankan ulang skrip.",
    "",
    "## Daftar isi",
    "",
]
for no, (judul, jalur) in enumerate(SUMBER, 1):
    bagian.append(f"{no}. [{judul}](#{no}-{jangkar(judul)}) (sumber: `{jalur}`)")
for no, (judul, jalur) in enumerate(SUMBER, 1):
    isi = (AKAR / jalur).read_text(encoding="utf-8")
    bagian += ["", "---", "", f"# {no}. {judul}", "", f"Sumber: `{jalur}`", "", turunkan_judul(isi).strip()]

(AKAR / "docs/PRD-LENGKAP.md").write_text("\n".join(bagian) + "\n", encoding="utf-8")
print("docs/PRD-LENGKAP.md selesai dibuat")
