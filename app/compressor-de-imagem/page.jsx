'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Image as ImageIcon, Upload } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const acceptedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
const qualityOptions = [
  { value: 90, label: 'Alta', detail: 'Mais qualidade' },
  { value: 75, label: 'Equilibrada', detail: 'Recomendado' },
  { value: 55, label: 'Baixa', detail: 'Menor arquivo' },
];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFormat(file) {
  const name = file.name.toLowerCase();
  if (file.type === 'image/png' || name.endsWith('.png')) return { label: 'PNG', mime: 'image/png', extension: 'png' };
  if (file.type === 'image/webp' || name.endsWith('.webp')) return { label: 'WEBP', mime: 'image/webp', extension: 'webp' };
  return { label: 'JPEG', mime: 'image/jpeg', extension: 'jpg' };
}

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

function makeBlob(canvas, mime, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

export default function ImageCompressorPage() {
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState(null);
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [dimensions, setDimensions] = useState(null);
  const [resultBlob, setResultBlob] = useState(null);
  const [quality, setQuality] = useState(75);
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
      setFormat(getFormat(nextFile));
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

  const compressImage = async (event) => {
    event.preventDefault();
    if (!file || !originalUrl || !dimensions || !format) return;

    setIsProcessing(true);
    setError('');
    clearResult();
    try {
      const image = await loadImage(originalUrl);
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas indisponível');
      if (format.mime === 'image/jpeg') {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, dimensions.width, dimensions.height);
      }
      context.drawImage(image, 0, 0, dimensions.width, dimensions.height);
      let blob = await makeBlob(canvas, format.mime, quality / 100);
      if (!blob) throw new Error('Formato indisponível');
      const nextResultUrl = URL.createObjectURL(blob);
      resultUrlRef.current = nextResultUrl;
      setResultUrl(nextResultUrl);
      setResultBlob(blob);
    } catch {
      setError('Não foi possível comprimir esta imagem neste navegador.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!resultUrl || !format) return;
    const link = document.createElement('a');
    link.href = resultUrl;
    link.download = `imagem-comprimida.${format.extension}`;
    link.click();
  };

  const sizeChange = resultBlob && file ? ((file.size - resultBlob.size) / file.size) * 100 : 0;
  const isReduction = sizeChange >= 0;
  const changePercentage = Math.abs(sizeChange);

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><ImageIcon size={26} /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Compressor de Imagem Online</h1><p>Reduza o tamanho das suas imagens sem alterar suas dimensões.</p></div><FavoriteButton toolId="compressor-de-imagem" />
        </header>

        <div className={styles.workspace}>
          <form className={styles.panel} onSubmit={compressImage}>
            <div className={styles.panelHeading}><h2>Escolha uma imagem</h2><span>1</span></div>
            <div className={`${styles.dropzone} ${isDragging ? styles.dragging : ''}`} onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragging(false); }} onDrop={(event) => { event.preventDefault(); setIsDragging(false); void handleFile(event.dataTransfer.files?.[0]); }}>
              <div className={styles.uploadIcon}><Upload size={22} /></div>
              <p className={styles.dropTitle}>{file ? file.name : 'Arraste sua imagem para cá'}</p>
              <p className={styles.dropHint}>{file ? `${formatBytes(file.size)} · ${format?.label}` : 'ou selecione um arquivo do seu dispositivo'}</p>
              <button type="button" className={styles.chooseButton} onClick={() => inputRef.current?.click()}><Upload size={17} /> Selecionar imagem</button>
              <input ref={inputRef} className={styles.hiddenInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} />
              <small>JPG, PNG ou WEBP · processado no seu navegador</small>
            </div>

            {file && <>
              <div className={styles.divider} />
              <div className={styles.panelHeading}><h2>Defina a qualidade</h2><span>2</span></div>
              <div className={styles.qualityOptions} role="radiogroup" aria-label="Qualidade da compressão">
                {qualityOptions.map((option) => <label key={option.value} className={`${styles.qualityOption} ${quality === option.value ? styles.selectedQuality : ''}`}><input type="radio" name="quality" value={option.value} checked={quality === option.value} onChange={() => { setQuality(option.value); clearResult(); }} /><strong>{option.label}</strong><small>{option.detail}</small></label>)}
              </div>
              <p className={styles.qualityHint}>Maior qualidade geralmente significa um arquivo maior. As dimensões serão preservadas.</p>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button className={styles.compressButton} type="submit" disabled={isProcessing}>{isProcessing ? 'Comprimindo...' : 'Comprimir imagem'}</button>
            </>}
            {!file && error && <p className={styles.error} role="alert">{error}</p>}
          </form>

          <section className={styles.previewPanel} aria-label="Preview da imagem">
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>PREVIEW</p><h2>{resultUrl ? 'Resultado da compressão' : 'Suas imagens'}</h2></div><span className={resultUrl ? styles.ready : ''}>{isProcessing ? 'Processando...' : resultUrl ? 'Pronto' : 'Aguardando'}</span></div>
            <div className={styles.previewGrid}>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Original</span>{dimensions && <small>{dimensions.width} × {dimensions.height} px</small>}</div><div className={styles.imageBox}>{originalUrl ? <img src={originalUrl} alt="Imagem original selecionada" /> : <div className={styles.emptyPreview}><ImageIcon size={38} /><p>Selecione uma imagem<br />para começar</p></div>}</div><div className={styles.fileStats}>{file ? <><span>{formatBytes(file.size)}</span><span>{format?.label}</span></> : <span>—</span>}</div></div>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Comprimido</span>{resultUrl && <small>{dimensions.width} × {dimensions.height} px</small>}</div><div className={styles.imageBox}>{resultUrl ? <img src={resultUrl} alt="Imagem comprimida" /> : <div className={styles.emptyPreview}><ImageIcon size={38} /><p>O resultado aparecerá<br />aqui</p></div>}</div><div className={styles.fileStats}>{resultBlob ? <><span>{formatBytes(resultBlob.size)}</span><span>{format?.label}</span></> : <span>—</span>}</div></div>
            </div>
            {resultUrl && <div className={`${styles.reduction} ${!isReduction ? styles.increase : ''}`}><div><span>{isReduction ? 'Redução' : 'Aumento'}</span><strong>{changePercentage.toFixed(1)}%</strong></div><div className={styles.reductionBar}><span style={{ width: `${Math.min(100, changePercentage)}%` }} /></div><p>Original: {formatBytes(file.size)} <b>→</b> Comprimido: {formatBytes(resultBlob.size)}</p></div>}
            {resultUrl && <button type="button" className={styles.downloadButton} onClick={downloadResult}><Download size={18} /> Baixar imagem comprimida</button>}
            {resultBlob && <SaveButton item={{ toolId: 'compressor-de-imagem', name: 'Imagem - Resultado comprimido', type: 'image', file: resultBlob, fileName: `imagem-comprimida.${format?.extension || 'png'}`, metadata: { format: format?.extension }, category: 'Imagem' }} />}
            <p className={styles.previewNote}>Sua imagem nunca sai do dispositivo.</p>
          </section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
