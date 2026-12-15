import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PosProvider } from "@/context/PosContext";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ANGKRINGAN 6 SKS — Cloud POS & Manajemen Kedai",
  description:
    "Website Point of Sale (POS) berbasis Cloud Computing (Vercel + Supabase PostgreSQL + Storage + Realtime) untuk operasional Angkringan 6 SKS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased bg-warm-cream text-dark-coffee min-h-screen">
        <PosProvider>{children}</PosProvider>
      </body>
    </html>
  );
}
