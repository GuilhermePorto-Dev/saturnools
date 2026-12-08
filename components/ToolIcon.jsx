import { AudioLines, Braces, Eraser, FileImage, MessageCircle, Palette, QrCode, Scaling, Sparkles, Type, WandSparkles } from 'lucide-react';

const icons = {
  'removedor-de-fundo': Eraser,
  'texto-voz': AudioLines,
  'gerador-de-prompts': WandSparkles,
  'gerador-de-qr-code': QrCode,
  'compressor-de-imagem': FileImage,
  'redimensionador-de-imagem': Scaling,
  'gerador-de-paleta': Palette,
  'json-formatter': Braces,
  'gerador-de-nomes': Type,
  'gerador-de-legendas': MessageCircle,
};

export default function ToolIcon({ toolId, size = 18 }) {
  const Icon = icons[toolId] ?? Sparkles;
  return <Icon size={size} aria-hidden="true" />;
}
