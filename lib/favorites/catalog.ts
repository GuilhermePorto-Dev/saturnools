export type ToolCatalogItem = {
  name: string;
  category: string;
  icon: string;
  href: string;
};

export const TOOL_CATALOG: Record<string, ToolCatalogItem> = {
  "removedor-de-fundo": { name: "Removedor de fundos", category: "Imagem", icon: "🪄", href: "/removedor-de-fundo" },
  "texto-voz": { name: "Texto → Voz", category: "IA / Áudio", icon: "🎙️", href: "/texto-voz" },
  "gerador-de-prompts": { name: "Gerador de prompts", category: "IA", icon: "🤖", href: "/gerador-de-prompts" },
  "gerador-de-qr-code": { name: "Gerador de QR Code", category: "IA", icon: "📲", href: "/gerador-de-qr-code" },
  "compressor-de-imagem": { name: "Compressor de imagem", category: "Imagem", icon: "🖼️", href: "/compressor-de-imagem" },
  "redimensionador-de-imagem": { name: "Redimensionador de imagem", category: "Imagem", icon: "📐", href: "/redimensionador-de-imagem" },
  "gerador-de-paleta": { name: "Gerador de paleta", category: "Design", icon: "🎨", href: "/gerador-de-paleta" },
  "json-formatter": { name: "JSON Formatter", category: "Desenvolvimento", icon: "💻", href: "/json-formatter" },
  "gerador-de-nomes": { name: "Gerador de nomes", category: "Criatividade", icon: "🔤", href: "/gerador-de-nomes" },
  "gerador-de-legendas": { name: "Gerador de legendas", category: "IA / Social", icon: "📱", href: "/gerador-de-legendas" },
};
