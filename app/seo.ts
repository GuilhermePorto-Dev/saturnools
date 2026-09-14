import type { Metadata } from "next";

export const SITE_URL = "https://saturnools.com";

export type PublicPageSeo = {
  title: string;
  description: string;
  path: string;
};

export function createPublicMetadata({ title, description, path }: PublicPageSeo): Metadata {
  const url = new URL(path, SITE_URL).toString();

  return {
    title: { absolute: title },
    description,
    icons: {
      icon: [{ url: "/icon.png", type: "image/png", sizes: "1024x1024" }],
      apple: [{ url: "/icon.png", type: "image/png", sizes: "1024x1024" }],
    },
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "Saturnools",
      locale: "pt_BR",
    },
  };
}

export const PUBLIC_PAGES: PublicPageSeo[] = [
  {
    path: "/",
    title: "Saturnools — Ferramentas Online Grátis e IA",
    description: "Ferramentas online gratuitas para produtividade, imagens, texto, inteligência artificial e muito mais. Use ferramentas rápidas e fáceis no Saturnools.",
  },
  {
    path: "/removedor-de-fundo",
    title: "Removedor de Fundo de Imagem Online Grátis | Saturnools",
    description: "Remova o fundo de imagens online de forma rápida e fácil. Use o removedor de fundo do Saturnools para criar imagens com fundo transparente.",
  },
  {
    path: "/texto-voz",
    title: "Texto para Voz com IA Online | Conversor de Texto em Áudio",
    description: "Converta texto em voz com inteligência artificial. Transforme textos em áudio online de forma rápida e prática com o Saturnools.",
  },
  {
    path: "/gerador-de-prompts",
    title: "Gerador de Prompts com IA Online Grátis | Saturnools",
    description: "Crie prompts melhores para inteligência artificial com o gerador de prompts do Saturnools. Gere ideias e instruções mais claras para suas ferramentas de IA.",
  },
  {
    path: "/gerador-de-qr-code",
    title: "Gerador de QR Code Online Grátis | Saturnools",
    description: "Crie QR Codes online grátis de forma rápida e fácil. Gere seu código QR para links e outras informações diretamente no Saturnools.",
  },
  {
    path: "/compressor-de-imagem",
    title: "Compressor de Imagem Online Grátis | Reduza o Tamanho",
    description: "Comprima imagens online e reduza o tamanho de arquivos JPG, PNG e outros formatos. Diminua o peso das imagens sem complicação com o Saturnools.",
  },
  {
    path: "/redimensionador-de-imagem",
    title: "Redimensionar Imagem Online Grátis | Saturnools",
    description: "Redimensione imagens online de forma rápida e fácil. Altere largura e altura de fotos e imagens mantendo a proporção quando necessário.",
  },
  {
    path: "/gerador-de-paleta",
    title: "Gerador de Paleta de Cores Online | Saturnools",
    description: "Gere paletas de cores para seus projetos de forma rápida e prática. Crie combinações de cores para sites, design, redes sociais e outros projetos.",
  },
  {
    path: "/json-formatter",
    title: "JSON Formatter Online | Formate e Valide JSON",
    description: "Formate, organize e valide JSON online gratuitamente. Deixe seu código JSON mais legível e identifique erros de formatação com o Saturnools.",
  },
  {
    path: "/gerador-de-nomes",
    title: "Gerador de Nomes Online Grátis | Ideias de Nomes",
    description: "Encontre ideias de nomes de forma rápida e prática. Use o gerador de nomes do Saturnools para criar sugestões para projetos, marcas, personagens e muito mais.",
  },
  {
    path: "/gerador-de-legendas",
    title: "Gerador de Legendas com IA para Redes Sociais | Saturnools",
    description: "Crie legendas para Instagram, TikTok e outras redes sociais usando inteligência artificial. Gere ideias de legendas de forma rápida com o Saturnools.",
  },
  {
    path: "/termos-e-privacidade",
    title: "Termos de Uso e Política de Privacidade | Saturnools",
    description: "Consulte os Termos de Uso, Política de Privacidade, regras de assinatura e formas de contato do Saturnools.",
  },
];
