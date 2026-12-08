import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../components/AuthProvider";
import { SITE_URL, createPublicMetadata } from "./seo";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
      className={poppins.variable}
    >
      <body><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
