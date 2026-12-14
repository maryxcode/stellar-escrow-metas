import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Semillas de Amor · Donaciones Verificables en Stellar",
  description: "Compras completas para niños y desembolsos 100% transparentes en Stellar",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
