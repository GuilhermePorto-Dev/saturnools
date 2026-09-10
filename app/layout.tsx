import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { AuthProvider } from "../components/AuthProvider";
import { SITE_URL, createPublicMetadata } from "./seo";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  ...createPublicMetadata({
    path: "/",
    title: "Saturnools — Ferramentas Online Grátis e IA",
    description: "Ferramentas online gratuitas para produtividade, imagens, texto, inteligência artificial e muito mais. Use ferramentas rápidas e fáceis no Saturnools.",
  }),
  metadataBase: new URL(SITE_URL),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
