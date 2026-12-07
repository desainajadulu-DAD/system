import type { Metadata } from "next";
import "@/gaya/huruf.css";
import "@/gaya/token.css";
import "@/gaya/dasar.css";

// Tata letak dasar dengan token sistem desain (TASK-005). Komponen web manajemen menyusul di TASK-008.
export const metadata: Metadata = {
  title: "Sistem DAD",
  description: "Server dan web manajemen Desain Aja Dulu",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.ReactNode {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
