export type ToolCatalogItem = {
  name: string;
  category: string;
  href: string;
};

export const TOOL_CATALOG: Record<string, ToolCatalogItem> = {
  "removedor-de-fundo": { name: "Removedor de fundos", category: "Imagem", href: "/removedor-de-fundo" },
  "texto-voz": { name: "Texto → Voz", category: "IA / Áudio", href: "/texto-voz" },
  "gerador-de-prompts": { name: "Gerador de prompts", category: "IA", href: "/gerador-de-prompts" },
  "gerador-de-qr-code": { name: "Gerador de QR Code", category: "Utilidades", href: "/gerador-de-qr-code" },
  "compressor-de-imagem": { name: "Compressor de imagem", category: "Imagem", href: "/compressor-de-imagem" },
  "redimensionador-de-imagem": { name: "Redimensionador de imagem", category: "Imagem", href: "/redimensionador-de-imagem" },
  "gerador-de-paleta": { name: "Gerador de paleta", category: "Design", href: "/gerador-de-paleta" },
  "json-formatter": { name: "JSON Formatter", category: "Desenvolvimento", href: "/json-formatter" },
  "gerador-de-nomes": { name: "Gerador de nomes", category: "Criatividade", href: "/gerador-de-nomes" },
  "gerador-de-legendas": { name: "Gerador de legendas", category: "IA / Social", href: "/gerador-de-legendas" },
};
