'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Image as ImageIcon, LockKeyhole, Upload } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const acceptedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
const outputTypes = {
  png: { label: 'PNG', mime: 'image/png', extension: 'png' },
  jpeg: { label: 'JPEG', mime: 'image/jpeg', extension: 'jpg' },
  webp: { label: 'WEBP', mime: 'image/webp', extension: 'webp' },
};

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

export default function ImageResizerPage() {
  const [file, setFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [originalDimensions, setOriginalDimensions] = useState(null);
  const [resultDimensions, setResultDimensions] = useState(null);
  const [resultBlob, setResultBlob] = useState(null);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [keepAspect, setKeepAspect] = useState(true);
  const [outputFormat, setOutputFormat] = useState('png');
  const [quality, setQuality] = useState('90');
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

  const setNewResult = (url) => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = url;
    setResultUrl(url);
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
      setOriginalDimensions({ width: image.naturalWidth, height: image.naturalHeight });
      setWidth(String(image.naturalWidth));
      setHeight(String(image.naturalHeight));
      setNewResult('');
      setResultDimensions(null);
      setResultBlob(null);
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

  const updateWidth = (value) => {
    setWidth(value);
    if (keepAspect && originalDimensions && value) {
      setHeight(String(Math.max(1, Math.round(Number(value) * originalDimensions.height / originalDimensions.width))));
    }
    setNewResult('');
    setResultDimensions(null);
  };

  const updateHeight = (value) => {
    setHeight(value);
    if (keepAspect && originalDimensions && value) {
      setWidth(String(Math.max(1, Math.round(Number(value) * originalDimensions.width / originalDimensions.height))));
    }
    setNewResult('');
    setResultDimensions(null);
  };

  const resizeImage = async (event) => {
    event.preventDefault();
    if (!originalUrl || !file) return;

    const targetWidth = Number(width);
    const targetHeight = Number(height);
    if (!Number.isInteger(targetWidth) || !Number.isInteger(targetHeight) || targetWidth < 1 || targetHeight < 1 || targetWidth > 10000 || targetHeight > 10000) {
      setError('Informe largura e altura entre 1 e 10.000 pixels.');
      return;
    }

    setIsProcessing(true);
    setError('');
    try {
      const image = await loadImage(originalUrl);
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas indisponível');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      if (outputFormat === 'jpeg') {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, targetWidth, targetHeight);
      }
      context.drawImage(image, 0, 0, targetWidth, targetHeight);

      const output = outputTypes[outputFormat];
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, output.mime, Number(quality) / 100));
      if (!blob) throw new Error('Formato indisponível');
      setNewResult(URL.createObjectURL(blob));
      setResultDimensions({ width: targetWidth, height: targetHeight });
      setResultBlob(blob);
    } catch {
      setError('Não foi possível redimensionar a imagem neste navegador.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!resultUrl || !resultDimensions) return;
    const link = document.createElement('a');
    link.href = resultUrl;
    link.download = `imagem-redimensionada.${outputTypes[outputFormat].extension}`;
    link.click();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><ImageIcon size={26} /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Redimensionador de Imagem</h1><p>Ajuste o tamanho das suas imagens com rapidez e privacidade.</p></div><FavoriteButton toolId="redimensionador-de-imagem" />
        </header>

        <div className={styles.workspace}>
          <form className={styles.panel} onSubmit={resizeImage}>
            <div className={styles.panelHeading}><h2>Escolha uma imagem</h2><span>1</span></div>
            <div className={`${styles.dropzone} ${isDragging ? styles.dragging : ''}`} onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragging(false); }} onDrop={handleDrop}>
              <div className={styles.uploadIcon}><Upload size={22} /></div>
              <p className={styles.dropTitle}>{file ? file.name : 'Arraste sua imagem para cá'}</p>
              <p className={styles.dropHint}>{file ? `${formatBytes(file.size)} · imagem carregada` : 'ou selecione um arquivo do seu dispositivo'}</p>
              <button type="button" className={styles.chooseButton} onClick={() => inputRef.current?.click()}><Upload size={17} /> Selecionar imagem</button>
              <input ref={inputRef} className={styles.hiddenInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} />
              <small>JPG, PNG ou WEBP · processado no seu navegador</small>
            </div>

            {originalDimensions && <>
              <div className={styles.divider} />
              <div className={styles.panelHeading}><h2>Defina as dimensões</h2><span>2</span></div>
              <div className={styles.originalInfo}><span>Dimensão original</span><strong>{originalDimensions.width} × {originalDimensions.height} px</strong></div>
              <div className={styles.twoColumns}>
                <label className={styles.field} htmlFor="width"><span>Largura <b>px</b></span><input id="width" type="number" min="1" max="10000" value={width} onChange={(event) => updateWidth(event.target.value)} /></label>
                <label className={styles.field} htmlFor="height"><span>Altura <b>px</b></span><input id="height" type="number" min="1" max="10000" value={height} onChange={(event) => updateHeight(event.target.value)} /></label>
              </div>
              <label className={styles.checkbox}><input type="checkbox" checked={keepAspect} onChange={(event) => setKeepAspect(event.target.checked)} /><LockKeyhole size={15} /><span>Manter proporção da imagem</span></label>
              <div className={styles.divider} />
              <div className={styles.panelHeading}><h2>Formato de saída</h2><span>3</span></div>
              <div className={styles.twoColumns}>
                <label className={styles.field} htmlFor="format"><span>Formato</span><select id="format" value={outputFormat} onChange={(event) => { setOutputFormat(event.target.value); setNewResult(''); setResultDimensions(null); }}><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WEBP</option></select></label>
                <label className={styles.field} htmlFor="quality"><span>Qualidade</span><select id="quality" value={quality} disabled={outputFormat === 'png'} onChange={(event) => setQuality(event.target.value)}><option value="100">100%</option><option value="90">90%</option><option value="80">80%</option><option value="70">70%</option></select></label>
              </div>
              {outputFormat === 'jpeg' && <p className={styles.formatNote}>JPEG não suporta transparência; áreas transparentes serão preenchidas com branco.</p>}
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button className={styles.resizeButton} type="submit" disabled={isProcessing}>{isProcessing ? 'Redimensionando...' : 'Redimensionar imagem'}</button>
            </>}
            {!originalDimensions && error && <p className={styles.error} role="alert">{error}</p>}
          </form>

          <section className={styles.previewPanel} aria-label="Preview da imagem">
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>PREVIEW</p><h2>{resultUrl ? 'Imagem redimensionada' : 'Suas imagens'}</h2></div><span className={resultUrl ? styles.ready : ''}>{resultUrl ? 'Pronto' : 'Aguardando'}</span></div>
            <div className={styles.previewGrid}>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Original</span>{originalDimensions && <small>{originalDimensions.width} × {originalDimensions.height} px</small>}</div><div className={styles.imageBox}>{originalUrl ? <img src={originalUrl} alt="Imagem original selecionada" /> : <div className={styles.emptyPreview}><ImageIcon size={38} /><p>Selecione uma imagem<br />para começar</p></div>}</div></div>
              <div className={styles.imageCard}><div className={styles.imageCardHeading}><span>Resultado</span>{resultDimensions && <small>{resultDimensions.width} × {resultDimensions.height} px</small>}</div><div className={styles.imageBox}>{resultUrl ? <img src={resultUrl} alt="Imagem redimensionada" /> : <div className={styles.emptyPreview}><ImageIcon size={38} /><p>O resultado aparecerá<br />aqui</p></div>}</div></div>
            </div>
            {resultUrl && <button type="button" className={styles.downloadButton} onClick={downloadResult}><Download size={18} /> Baixar imagem redimensionada</button>}
            {resultBlob && <SaveButton item={{ toolId: 'redimensionador-de-imagem', name: 'Imagem - Resultado redimensionado', type: 'image', file: resultBlob, fileName: `imagem-redimensionada.${outputTypes[outputFormat].extension}`, metadata: { width: resultDimensions?.width, height: resultDimensions?.height }, category: 'Imagem' }} />}
            <p className={styles.previewNote}>Sua imagem nunca sai do dispositivo.</p>
          </section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
