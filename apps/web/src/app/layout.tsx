import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { QueryProvider } from '@/providers/query-provider';
import { AuthProvider } from '@/providers/auth-provider';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "IT Asset Management System — Kelola Siklus Hidup Aset TI",
  description:
    "Platform manajemen aset TI internal untuk inventarisasi perangkat, serah terima karyawan, transfer, maintenance, monitoring garansi, label QR, laporan, dan audit trail.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className={inter.className}>
        <QueryProvider>
          <AuthProvider>
            <AntdRegistry>{children}</AntdRegistry>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
