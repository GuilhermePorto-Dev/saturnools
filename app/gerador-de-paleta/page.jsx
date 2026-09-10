'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Clipboard, Copy, Palette, RefreshCw, Sparkles } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const defaultPalette = ['#0066A0', '#168AAD', '#52B69A', '#99D98C', '#D9ED92'];

function normalizeHex(value) {
  const hex = value.replace('#', '').trim();
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${hex.split('').map((digit) => digit + digit).join('').toUpperCase()}`;
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toUpperCase()}`;
  return null;
}

function hexToHsl(hex) {
  const normalized = normalizeHex(hex) || '#0066A0';
  const red = parseInt(normalized.slice(1, 3), 16) / 255;
  const green = parseInt(normalized.slice(3, 5), 16) / 255;
  const blue = parseInt(normalized.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const difference = max - min;
  let hue = 0;
  let saturation = 0;

  if (difference) {
    saturation = difference / (1 - Math.abs(2 * lightness - 1));
    if (max === red) hue = 60 * (((green - blue) / difference) % 6);
    else if (max === green) hue = 60 * ((blue - red) / difference + 2);
    else hue = 60 * ((red - green) / difference + 4);
  }

  return { hue: (hue + 360) % 360, saturation: saturation * 100, lightness: lightness * 100 };
}

function hslToHex(hue, saturation, lightness) {
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = l - chroma / 2;
  const [red, green, blue] = hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x] : hue < 240 ? [0, x, chroma] : hue < 300 ? [x, 0, chroma] : [chroma, 0, x];
  return `#${[red, green, blue].map((channel) => Math.round((channel + match) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function getColorDetails(hex) {
  const normalized = normalizeHex(hex);
  const red = parseInt(normalized.slice(1, 3), 16);
  const green = parseInt(normalized.slice(3, 5), 16);
  const blue = parseInt(normalized.slice(5, 7), 16);
  const { hue, saturation, lightness } = hexToHsl(normalized);
  return {
    hex: normalized,
    rgb: `rgb(${red}, ${green}, ${blue})`,
    hsl: `hsl(${Math.round(hue)}, ${Math.round(saturation)}%, ${Math.round(lightness)}%)`,
  };
}

function createRandomPalette() {
  const baseHue = Math.floor(Math.random() * 360);
  return [0, 1, 2, 3, 4].map((index) => hslToHex((baseHue + index * 28 + Math.random() * 18) % 360, 55 + Math.random() * 25, 30 + index * 11));
}

function createHarmoniousPalette(baseColor) {
  const { hue, saturation, lightness } = hexToHsl(baseColor);
  return [-28, 0, 28, 155, 205].map((offset, index) => hslToHex((hue + offset + 360) % 360, Math.min(88, Math.max(35, saturation + (index % 2 ? 5 : -3))), Math.min(82, Math.max(22, lightness + (index - 2) * 8))));
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  input.remove();
}

export default function PaletteGeneratorPage() {
  const [palette, setPalette] = useState(defaultPalette);
  const [baseColor, setBaseColor] = useState('#0066A0');
  const [copied, setCopied] = useState('');

  function showCopied(value) {
    setCopied(value);
    window.setTimeout(() => setCopied(''), 1800);
  }

  async function copyColor(color) {
    try {
      await copyText(color);
      showCopied(color);
    } catch {
      showCopied('error');
    }
  }

  async function copyPalette() {
    try {
      await copyText(palette.join('\n'));
      showCopied('palette');
    } catch {
      showCopied('error');
    }
  }

  function updateBaseColor(event) {
    const nextColor = normalizeHex(event.target.value);
    if (nextColor) setBaseColor(nextColor);
  }

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><Palette size={26} aria-hidden="true" /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Gerador de Paleta de Cores</h1><p>Crie combinações de cores para seus projetos de forma rápida e intuitiva.</p></div><FavoriteButton toolId="gerador-de-paleta" />
        </header>

        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="controls-title">
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>CRIE SUA PALETA</p><h2 id="controls-title">Escolha como começar</h2></div><span>1</span></div>
            <p className={styles.panelIntro}>Gere cores aleatórias ou use uma cor-base para criar uma combinação harmoniosa.</p>
            <button type="button" className={styles.generateButton} onClick={() => { setPalette(createRandomPalette()); setCopied(''); }}><RefreshCw size={18} aria-hidden="true" /> Gerar nova paleta</button>
            <div className={styles.divider} />
            <div className={styles.panelHeading}><h2>Cor base</h2><span>2</span></div>
            <label className={styles.colorPicker} htmlFor="base-color"><span>Escolha uma cor para harmonizar</span><div><input id="base-color" type="color" value={baseColor} onChange={updateBaseColor} /><code>{baseColor}</code></div></label>
            <button type="button" className={styles.secondaryButton} onClick={() => { setPalette(createHarmoniousPalette(baseColor)); setCopied(''); }}><Sparkles size={17} aria-hidden="true" /> Gerar a partir da cor base</button>
            <div className={styles.tip}><span aria-hidden="true">✦</span><p>Clique em qualquer cor da paleta para copiar seu código HEX.</p></div>
          </section>

          <section className={styles.previewPanel} aria-labelledby="palette-title">
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>PREVIEW</p><h2 id="palette-title">Sua paleta de cores</h2></div><span className={styles.ready}>5 cores</span></div>
            <div className={styles.paletteGrid}>
              {palette.map((color, index) => {
                const details = getColorDetails(color);
                const isCopied = copied === color;
                return <button type="button" className={styles.colorCard} key={`${color}-${index}`} onClick={() => copyColor(details.hex)} aria-label={`Copiar ${details.hex}`}>
                  <span className={styles.swatch} style={{ backgroundColor: details.hex }} />
                  <span className={styles.colorInfo}><span className={styles.colorName}>{isCopied ? <><Check size={14} /> Copiado!</> : `Cor ${index + 1}`}</span><code>{details.hex}</code><small>{details.rgb}</small><small>{details.hsl}</small></span>
                  <Copy size={16} className={styles.copyIcon} aria-hidden="true" />
                </button>;
              })}
            </div>
            <button type="button" className={styles.copyPalette} onClick={copyPalette}><Clipboard size={18} aria-hidden="true" /> {copied === 'palette' ? 'Paleta copiada!' : 'Copiar paleta inteira'}</button>
            <SaveButton item={{ toolId: 'gerador-de-paleta', name: 'Paleta - Resultado', type: 'text', content: palette.map((color) => getColorDetails(color).hex).join('\n'), category: 'Design' }} />
            {copied === 'error' && <p className={styles.error} role="alert">Não foi possível copiar. Tente novamente.</p>}
            <p className={styles.previewNote}>Tudo é processado somente no seu navegador.</p>
          </section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
