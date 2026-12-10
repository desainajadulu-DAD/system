/**
 * Pustaka komponen OpenUI untuk asisten AI di web manajemen.
 * Browser memakai pustaka ini untuk menggambar jawaban; server memakai spesifikasinya
 * (`openui.spec.json`) untuk membuat prompt sistem. Keduanya wajib berasal dari pustaka yang sama.
 * Setelah mengubah berkas ini, buat ulang spesifikasi: `npm run asisten:spesifikasi`.
 */
export { openuiLibrary as library } from "@openuidev/react-ui";
