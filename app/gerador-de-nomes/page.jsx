'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Copy, Lightbulb, RefreshCw, Sparkles, WandSparkles } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import { useAuth } from '../../components/AuthProvider';
import { getSupabaseClient } from '../../lib/supabase/client';
import styles from './page.module.css';

const nameTypes = [
  { value: 'empresa', label: 'Empresa' },
  { value: 'marca', label: 'Marca' },
  { value: 'startup', label: 'Startup' },
  { value: 'produto', label: 'Produto' },
  { value: 'canal', label: 'Canal/Perfil' },
  { value: 'nickname', label: 'Nickname' },
  { value: 'pet', label: 'Pet' },
  { value: 'outros', label: 'Outros' },
];

const stylesByName = {
  moderno: { label: 'Moderno' },
  criativo: { label: 'Criativo' },
  profissional: { label: 'Profissional' },
  elegante: { label: 'Elegante' },
  curto: { label: 'Curto' },
  divertido: { label: 'Divertido' },
  futurista: { label: 'Futurista' },
};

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

export default function NameGeneratorPage() {
  const [type, setType] = useState('empresa');
  const [style, setStyle] = useState('moderno');
  const [theme, setTheme] = useState('');
  const [amount, setAmount] = useState('10');
  const [names, setNames] = useState([]);
  const [copied, setCopied] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const { requireAuth } = useAuth();

  async function generateWithAI(authenticated = false) {
    if (!authenticated) {
      await requireAuth(
        { action: 'usar a ferramenta de IA', tool: 'gerador-de-nomes', context: { theme, type, style, amount } },
        () => generateWithAI(true),
      );
      return;
    }

    setIsLoading(true);
    setMessage('');
    setMessageType('');
    setCopied('');

    try {
      const supabase = getSupabaseClient();
      const { data: { session } = {} } = supabase
        ? await supabase.auth.getSession()
        : { data: {} };
      const response = await fetch('/api/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ tool: 'gerador-de-nomes', theme, type, style, amount: Number(amount) }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) throw new Error(data?.error || 'Não foi possível gerar nomes com IA agora.');

      const aiNames = String(data?.output || '')
        .split(/\r?\n/)
        .map((name) => name.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/^["'“”]+|["'“”]+$/g, '').trim())
        .filter(Boolean)
        .filter((name, index, list) => list.indexOf(name) === index)
        .slice(0, Number(amount));

      if (!aiNames.length) throw new Error('A resposta recebida não contém sugestões válidas.');

      setNames(aiNames);
      setMessage('Sugestões geradas com IA. A disponibilidade dos nomes não foi verificada.');
      setMessageType('success');
      window.dispatchEvent(new Event('saturnools:ai-usage-updated'));
      window.localStorage.setItem('saturnools-ai-usage-updated', String(Date.now()));
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.' : error.message || 'Não foi possível gerar nomes com IA agora.');
      setMessageType('error');
    } finally {
      setIsLoading(false);
    }
  }

  async function copyName(name) {
    try {
      await copyText(name);
      setCopied(name);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('error');
    }
  }

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><WandSparkles size={26} aria-hidden="true" /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA GRATUITA</p><h1>Gerador de Nomes</h1><p>Crie sugestões de nomes originais para seus projetos, marcas e ideias.</p></div><FavoriteButton toolId="gerador-de-nomes" />
        </header>

        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="config-title">
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>PERSONALIZE</p><h2 id="config-title">Como deve ser o nome?</h2></div><span>1</span></div>
            <div className={styles.fields}>
              <label className={styles.field} htmlFor="name-type"><span>Tipo de nome</span><select id="name-type" value={type} onChange={(event) => setType(event.target.value)}>{nameTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className={styles.field} htmlFor="name-style"><span>Estilo</span><select id="name-style" value={style} onChange={(event) => setStyle(event.target.value)}>{Object.entries(stylesByName).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}</select></label>
              <label className={styles.field} htmlFor="name-theme"><span>Palavra ou tema <small>(opcional)</small></span><input id="name-theme" value={theme} onChange={(event) => setTheme(event.target.value)} placeholder="Ex.: tecnologia" maxLength={35} /></label>
              <label className={styles.field} htmlFor="name-amount"><span>Quantidade de sugestões</span><select id="name-amount" value={amount} onChange={(event) => setAmount(event.target.value)}><option value="5">5 nomes</option><option value="10">10 nomes</option><option value="20">20 nomes</option></select></label>
            </div>
            <button type="button" className={styles.aiButton} onClick={() => generateWithAI()} disabled={isLoading}><Sparkles size={18} aria-hidden="true" /> {isLoading ? 'Gerando com IA...' : 'Gerar nomes com IA'}</button>
            {message && <p className={[styles.message, messageType === 'success' ? styles.success : styles.error].join(' ')} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
            <div className={styles.tip}><Lightbulb size={17} aria-hidden="true" /><p>Use uma palavra relacionada para deixar as sugestões mais próximas da sua ideia.</p></div>
          </section>

          <section className={styles.previewPanel} aria-labelledby="results-title" aria-busy={isLoading}>
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>SUGESTÕES DA IA</p><h2 id="results-title">Nomes para explorar</h2></div><span className={names.length ? styles.ready : ''}>{names.length ? `${names.length} nomes` : 'Aguardando'}</span></div>
            <p className={styles.resultIntro}>Clique em copiar para guardar uma sugestão que chamou sua atenção.</p>
            <div className={styles.resultsList}>
              {names.length ? names.map((name, index) => <div className={styles.resultItem} key={`${name}-${index}`}><span className={styles.resultNumber}>{String(index + 1).padStart(2, '0')}</span><strong>{name}</strong><button type="button" className={styles.copyButton} onClick={() => copyName(name)} aria-label={`Copiar ${name}`}>{copied === name ? <><Check size={16} aria-hidden="true" /> Copiado!</> : <><Copy size={16} aria-hidden="true" /> Copiar</>}</button></div>) : <div className={styles.emptyResults}><Sparkles size={30} aria-hidden="true" /><p>As sugestões geradas pela IA aparecerão aqui.</p><small>Escolha as opções e clique em “Gerar nomes com IA”.</small></div>}
            </div>
             {copied === 'error' && <p className={styles.error} role="alert">Não foi possível copiar. Tente novamente.</p>}
             {names.length > 0 && <SaveButton item={{ toolId: 'gerador-de-nomes', name: 'Nomes - Sugestões', type: 'text', content: names.join('\n'), category: 'Criatividade' }} />}
            {names.length > 0 && <button type="button" className={styles.newListButton} onClick={() => generateWithAI()} disabled={isLoading}><RefreshCw size={17} aria-hidden="true" /> Gerar nova lista com IA</button>}
            <p className={styles.previewNote}>Os nomes são sugestões geradas por IA. A disponibilidade em domínios, redes sociais ou registros de marca não é verificada.</p>
          </section>
        </div>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
