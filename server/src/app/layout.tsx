import type { Metadata } from "next";

// Tata letak dasar. Warna, huruf, dan komponen web manajemen menyusul di TASK-005 dan TASK-008.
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
