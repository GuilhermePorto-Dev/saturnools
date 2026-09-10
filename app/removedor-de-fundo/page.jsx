'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Eraser, Image as ImageIcon, LoaderCircle, Palette, Upload } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const acceptedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
const colorPresets = [
  { label: 'Verde', value: '#00a651' },
  { label: 'Azul', value: '#087ab8' },
];

function isSupportedImage(file) {
  const name = file.name.toLowerCase();
  return acceptedTypes.includes(file.type) || acceptedExtensions.some((extension) => name.endsWith(extension));
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Não foi possível ler esta imagem.'));
    image.src = source;
  });
}

function hexToRgb(hex) {
  const cleanHex = hex.replace('#', '');
  return {
    r: Number.parseInt(cleanHex.slice(0, 2), 16),
    g: Number.parseInt(cleanHex.slice(2, 4), 16),
    b: Number.parseInt(cleanHex.slice(4, 6), 16),
  };
}

function makeBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export default function ColorBackgroundRemoverPage() {
  const [file, setFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [resultBlob, setResultBlob] = useState(null);
  const [dimensions, setDimensions] = useState(null);
  const [color, setColor] = useState('#00a651');
  const [tolerance, setTolerance] = useState(35);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const originalUrlRef = useRef('');
  const resultUrlRef = useRef('');

  useEffect(() => () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, []);

  const clearResult = () => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = '';
    setResultUrl('');
    setResultBlob(null);
  };

  const handleFile = async (nextFile) => {
    if (!nextFile) return;
    if (!isSupportedImage(nextFile)) {
      setError('Escolha uma imagem JPG, JPEG, PNG ou WEBP.');
      return;
    }

    const nextUrl = URL.createObjectURL(nextFile);
    try {
      const image = await loadImage(nextUrl);
      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
      originalUrlRef.current = nextUrl;
      setFile(nextFile);
      setOriginalUrl(nextUrl);
      setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
      clearResult();
      setError('');
    } catch {
      URL.revokeObjectURL(nextUrl);
      setError('Não foi possível carregar esta imagem. Tente outro arquivo.');
    }
  };

  const chooseFile = (event) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const processImage = async (event, nextColor = color, nextTolerance = tolerance) => {
    event?.preventDefault();
    if (!file || !originalUrl || !dimensions) return;

    setIsProcessing(true);
    setError('');
    try {
      const image = await loadImage(originalUrl);
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas indisponível');
      context.drawImage(image, 0, 0, dimensions.width, dimensions.height);

      const imageData = context.getImageData(0, 0, dimensions.width, dimensions.height);
      const pixels = imageData.data;
      const target = hexToRgb(nextColor);
      const maxDistance = 441.67;
      const threshold = (nextTolerance / 100) * maxDistance;
      const feather = Math.max(10, threshold * 0.2);

      for (let index = 0; index < pixels.length; index += 4) {
        const distance = Math.sqrt(
          ((pixels[index] - target.r) ** 2) +
          ((pixels[index + 1] - target.g) ** 2) +
          ((pixels[index + 2] - target.b) ** 2),
        );
        if (distance <= threshold) {
          pixels[index + 3] = 0;
        } else if (distance < threshold + feather) {
          pixels[index + 3] = Math.round(((distance - threshold) / feather) * pixels[index + 3]);
        }
      }

      context.putImageData(imageData, 0, 0);
      const blob = await makeBlob(canvas);
      if (!blob) throw new Error('PNG indisponível');
      const nextResultUrl = URL.createObjectURL(blob);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = nextResultUrl;
      setResultUrl(nextResultUrl);
      setResultBlob(blob);
    } catch {
      setError('Não foi possível processar esta imagem neste navegador.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!resultUrl) return;
    const link = document.createElement('a');
    link.href = resultUrl;
    link.download = 'imagem-sem-fundo.png';
    link.click();
  };

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><Eraser size={26} /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Removedor de Fundo de Imagem</h1><p>Remova fundos verdes, azuis ou de qualquer outra cor direto no navegador.</p></div><FavoriteButton toolId="removedor-de-fundo" />
        </header>

        <div className={styles.workspace}>
          <form className={styles.panel} onSubmit={processImage}>
            <div className={styles.panelHeading}><h2>Escolha uma imagem</h2><span>1</span></div>
            <div className={`${styles.dropzone} ${isDragging ? styles.dragging : ''}`} onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragging(false); }} onDrop={(event) => { event.preventDefault(); setIsDragging(false); void handleFile(event.dataTransfer.files?.[0]); }}>
              <div className={styles.uploadIcon}><Upload size={22} /></div>
              <p className={styles.dropTitle}>{file ? file.name : 'Arraste sua imagem para cá'}</p>
              <p className={styles.dropHint}>{file ? 'Imagem carregada com sucesso' : 'ou selecione um arquivo do seu dispositivo'}</p>
              <button type="button" className={styles.chooseButton} onClick={() => inputRef.current?.click()}><Upload size={17} /> Selecionar imagem</button>
              <input ref={inputRef} className={styles.hiddenInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} />
              <small>JPG, PNG ou WEBP · processado no seu navegador</small>
            </div>

            {file && <>
              <div className={styles.divider} />
              <div className={styles.panelHeading}><h2>Escolha a cor do fundo</h2><span>2</span></div>
              <div className={styles.colorOptions} role="radiogroup" aria-label="Cor do fundo">
                {colorPresets.map((preset) => <button type="button" key={preset.value} className={`${styles.colorOption} ${color === preset.value ? styles.selectedColor : ''}`} onClick={() => { setColor(preset.value); clearResult(); void processImage(null, preset.value, tolerance); }}><span style={{ backgroundColor: preset.value }} />{preset.label}</button>)}
                <label className={`${styles.colorOption} ${!colorPresets.some((preset) => preset.value === color) ? styles.selectedColor : ''}`}><input type="color" value={color} onChange={(event) => { setColor(event.target.value); clearResult(); void processImage(null, event.target.value, tolerance); }} /><Palette size={18} /> Personalizada</label>
              </div>
              <div className={styles.toleranceHeader}><h2>Tolerância</h2><output htmlFor="tolerance">{tolerance}%</output></div>
              <input id="tolerance" className={styles.range} type="range" min="0" max="100" value={tolerance} onChange={(event) => { const nextTolerance = Number(event.target.value); setTolerance(nextTolerance); clearResult(); void processImage(null, color, nextTolerance); }} />
              <div className={styles.rangeLabels}><span>Mais preciso</span><span>Mais abrangente</span></div>
              <p className={styles.hint}>A tolerância define quantos tons próximos da cor escolhida serão removidos.</p>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button className={styles.processButton} type="submit" disabled={isProcessing}>{isProcessing ? <><LoaderCircle size={17} className={styles.spin} /> Processando...</> : <><Eraser size={17} /> Remover fundo</>}</button>
            </>}
            {!file && error && <p className={styles.error} role="alert">{error}</p>}
          </form>

          <section className={styles.previewPanel} aria-label="Preview da imagem">
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>PREVIEW</p><h2>{resultUrl ? 'Resultado sem fundo' : 'Suas imagens'}</h2></div><span className={resultUrl ? styles.ready : ''}>{isProcessing ? 'Processando...' : resultUrl ? 'Pronto' : 'Aguardando'}</span></div>
            <div className={styles.previewGrid}>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Original</span>{dimensions && <small>{dimensions.width} × {dimensions.height} px</small>}</div><div className={styles.imageBox + ' ' + styles.originalBox}>{originalUrl ? <img src={originalUrl} alt="Imagem original selecionada" /> : <div className={styles.emptyPreview}><ImageIcon size={38} /><p>Selecione uma imagem<br />para começar</p></div>}</div><div className={styles.fileStats}><span>{file ? file.name : '—'}</span><span>Original</span></div></div>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Resultado</span>{resultUrl && <small>PNG · transparência</small>}</div><div className={styles.imageBox}>{resultUrl ? <img src={resultUrl} alt="Imagem com fundo removido" /> : <div className={styles.emptyPreview}><Eraser size={38} /><p>O resultado aparecerá<br />aqui</p></div>}</div><div className={styles.fileStats}><span>{resultBlob ? 'PNG transparente' : '—'}</span><span>{resultBlob ? `${Math.round(resultBlob.size / 1024)} KB` : '—'}</span></div></div>
            </div>
            {resultUrl && <button type="button" className={styles.downloadButton} onClick={downloadResult}><Download size={18} /> Baixar PNG transparente</button>}
            {resultBlob && <SaveButton item={{ toolId: 'removedor-de-fundo', name: 'Imagem - Resultado sem fundo', type: 'image', file: resultBlob, fileName: 'imagem-sem-fundo.png', metadata: { transparent: true }, category: 'Imagem' }} />}
            <p className={styles.previewNote}>Sua imagem nunca sai do dispositivo.</p>
          </section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
