'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Link as LinkIcon, Mail, Phone, QrCode, Type, Wifi } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const types = [
  { id: 'url', label: 'URL / Site', icon: LinkIcon },
  { id: 'text', label: 'Texto', icon: Type },
  { id: 'email', label: 'E-mail', icon: Mail },
  { id: 'phone', label: 'Telefone', icon: Phone },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
];

const initialValues = {
  url: '',
  text: '',
  email: '',
  subject: '',
  message: '',
  phone: '',
  ssid: '',
  password: '',
  security: 'WPA',
  hidden: false,
};

function buildContent(type, values) {
  switch (type) {
    case 'url':
      return values.url.trim();
    case 'text':
      return values.text.trim();
    case 'email':
      return `mailto:${values.email.trim()}?subject=${encodeURIComponent(values.subject)}&body=${encodeURIComponent(values.message)}`;
    case 'phone':
      return `tel:${values.phone.trim()}`;
    case 'wifi':
      return `WIFI:T:${values.security};S:${values.ssid.trim()};P:${values.password};H:${values.hidden ? 'true' : 'false'};;`;
    default:
      return '';
  }
}

function Field({ label, id, value, onChange, placeholder, type = 'text', required = false }) {
  return (
    <label className={styles.field} htmlFor={id}>
      <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
      <input id={id} name={id} type={type} value={value} onChange={onChange} placeholder={placeholder} required={required} />
    </label>
  );
}

export default function QrCodeGeneratorPage() {
  const [qrType, setQrType] = useState('url');
  const [values, setValues] = useState(initialValues);
  const [size, setSize] = useState(320);
  const [margin, setMargin] = useState(4);
  const [qrColor, setQrColor] = useState('#020617');
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [qrData, setQrData] = useState('');
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(false);

  const updateValue = (event) => {
    const { name, value, type, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    setUpdated(false);
  };

  const generateQr = async (event) => {
    event?.preventDefault();
    const content = buildContent(qrType, values);
    if (!content.trim() || (qrType === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))) {
      setError(qrType === 'email' ? 'Digite um endereço de e-mail válido.' : 'Preencha o conteúdo antes de gerar o QR Code.');
      setQrData('');
      return;
    }
    if (qrType === 'url' && !/^https?:\/\/[^\s]+$/i.test(values.url.trim())) {
      setError('Digite uma URL válida começando com http:// ou https://.');
      setQrData('');
      return;
    }
    if (qrType === 'wifi' && !values.ssid.trim()) {
      setError('Digite o nome da rede Wi-Fi.');
      setQrData('');
      return;
    }
    try {
      setQrData(await QRCode.toDataURL(content, {
        width: size,
        margin,
        color: { dark: qrColor, light: backgroundColor },
        errorCorrectionLevel: 'M',
      }));
      setError('');
      setUpdated(true);
    } catch {
      setError('Não foi possível gerar este QR Code. Tente novamente.');
      setQrData('');
    }
  };

  useEffect(() => {
    if (!qrData) return;
    const content = buildContent(qrType, values);
    QRCode.toDataURL(content, {
      width: size,
      margin,
      color: { dark: qrColor, light: backgroundColor },
      errorCorrectionLevel: 'M',
    }).then(setQrData).catch(() => setError('Não foi possível atualizar o QR Code.'));
    // A geração assíncrona mantém o preview sincronizado com a personalização.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, margin, qrColor, backgroundColor]);

  const downloadQr = async (format) => {
    if (!qrData) return;
    const content = buildContent(qrType, values);
    const link = document.createElement('a');
    if (format === 'svg') {
      const svg = await QRCode.toString(content, { type: 'svg', margin, width: size, color: { dark: qrColor, light: backgroundColor } });
      link.href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } else {
      link.href = qrData;
    }
    link.download = `saturnools-qr-code.${format}`;
    link.click();
  };

  const renderFields = () => {
    if (qrType === 'url') return <Field label="URL do site" id="url" value={values.url} onChange={updateValue} placeholder="https://exemplo.com" required />;
    if (qrType === 'text') return <label className={styles.field} htmlFor="text"><span>Seu texto <b aria-hidden="true"> *</b></span><textarea id="text" name="text" value={values.text} onChange={updateValue} placeholder="Digite qualquer texto..." rows="5" required /></label>;
    if (qrType === 'email') return <><Field label="Endereço de e-mail" id="email" value={values.email} onChange={updateValue} placeholder="voce@exemplo.com" type="email" required /><Field label="Assunto" id="subject" value={values.subject} onChange={updateValue} placeholder="Assunto do e-mail" /><label className={styles.field} htmlFor="message"><span>Mensagem</span><textarea id="message" name="message" value={values.message} onChange={updateValue} placeholder="Escreva sua mensagem..." rows="4" /></label></>;
    if (qrType === 'phone') return <Field label="Número de telefone" id="phone" value={values.phone} onChange={updateValue} placeholder="+55 (11) 99999-9999" type="tel" required />;
    return <><Field label="Nome da rede (SSID)" id="ssid" value={values.ssid} onChange={updateValue} placeholder="Minha rede Wi-Fi" required /><Field label="Senha" id="password" value={values.password} onChange={updateValue} placeholder="Senha da rede" type="password" /><label className={styles.field} htmlFor="security"><span>Tipo de segurança</span><select id="security" name="security" value={values.security} onChange={updateValue}><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">Sem senha</option></select></label><label className={styles.checkbox}><input id="hidden" name="hidden" type="checkbox" checked={values.hidden} onChange={updateValue} /><span>Rede oculta</span></label></>;
  };

  return (
    <main className={styles.page}>
      <Navbar />

      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} /> Voltar para ferramentas</Link>
        <header className={styles.header}><div className={styles.titleIcon}><QrCode size={26} /></div><div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Gerador de QR Code</h1><p>Crie QR Codes personalizados para compartilhar links, textos e muito mais.</p></div><FavoriteButton toolId="gerador-de-qr-code" /></header>

        <div className={styles.workspace}>
          <form className={styles.panel} onSubmit={generateQr}>
            <div className={styles.panelHeading}><h2>Configure seu QR Code</h2><span>1</span></div>
            <div className={styles.typeGrid}>{types.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={`${styles.typeButton} ${qrType === id ? styles.activeType : ''}`} onClick={() => { setQrType(id); setError(''); setUpdated(false); }}><Icon size={17} /><span>{label}</span></button>)}</div>
            <div className={styles.fields}>{renderFields()}</div>
            <div className={styles.divider} />
            <div className={styles.panelHeading}><h2>Personalização</h2><span>2</span></div>
            <div className={styles.twoColumns}><label className={styles.field} htmlFor="size"><span>Tamanho</span><select id="size" value={size} onChange={(event) => setSize(Number(event.target.value))}><option value="240">Pequeno (240px)</option><option value="320">Médio (320px)</option><option value="480">Grande (480px)</option><option value="640">Extra grande (640px)</option></select></label><label className={styles.field} htmlFor="margin"><span>Margem</span><select id="margin" value={margin} onChange={(event) => setMargin(Number(event.target.value))}><option value="1">Pequena</option><option value="4">Média</option><option value="8">Grande</option></select></label></div>
            <div className={styles.colorRow}><label className={styles.colorField} htmlFor="qrColor"><span>Cor do QR Code</span><input id="qrColor" type="color" value={qrColor} onChange={(event) => setQrColor(event.target.value)} /></label><label className={styles.colorField} htmlFor="backgroundColor"><span>Cor de fundo</span><input id="backgroundColor" type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} /></label></div>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.generate} type="submit"><QrCode size={19} /> {updated ? 'Atualizar QR Code' : 'Gerar QR Code'}</button>
          </form>

          <section className={styles.previewPanel} aria-label="Preview do QR Code"><div className={styles.previewHeading}><div><p className={styles.eyebrow}>PREVIEW</p><h2>Seu QR Code</h2></div><span className={qrData ? styles.ready : ''}>{qrData ? 'Pronto' : 'Aguardando'}</span></div><div className={styles.previewBox}>{qrData ? <img src={qrData} alt="QR Code gerado" className={styles.qrImage} /> : <div className={styles.emptyPreview}><QrCode size={42} /><p>Seu QR Code aparecerá aqui</p><small>Preencha os dados e clique em gerar</small></div>}</div>{qrData && <div className={styles.downloads}><button type="button" onClick={() => downloadQr('png')}><Download size={17} /> Baixar PNG</button><button type="button" className={styles.secondaryButton} onClick={() => downloadQr('svg')}><Download size={17} /> Baixar SVG</button></div>}{qrData && <SaveButton item={{ toolId: 'gerador-de-qr-code', name: `QR Code - ${values.url || values.text || 'Resultado'}`, type: 'qr_code', file: qrData, fileName: 'qr-code.png', metadata: { format: 'png', contentType: qrType }, category: 'IA' }} />}<p className={styles.previewNote}>O conteúdo é processado somente no seu navegador.</p></section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
