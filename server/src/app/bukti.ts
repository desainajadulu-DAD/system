/** Hanya masukkan dokumentasi yang telah diperiksa pemilik dan disetujui untuk publikasi. */
export interface BuktiProyek {
  judul: string;
  izinTayang: boolean;
  sebelum: string;
  sesudah: string;
  video?: { sumber: string; teks: string };
  ulasan?: { nama: string; kutipan: string; terverifikasi: boolean };
}
export const proyek: BuktiProyek[] = [];
