'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Clipboard, Eraser, Lightbulb, RefreshCw, Sparkles, MessageCircle } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import { useAuth } from '../../components/AuthProvider';
import { getSupabaseClient } from '../../lib/supabase/client';
import styles from './page.module.css';

const platforms = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'outra', label: 'Outra' },
];

const tones = [
  { value: 'profissional', label: 'Profissional' },
  { value: 'descontraido', label: 'Descontraído' },
  { value: 'criativo', label: 'Criativo' },
  { value: 'engracado', label: 'Engraçado' },
  { value: 'inspirador', label: 'Inspirador' },
  { value: 'persuasivo', label: 'Persuasivo' },
];

const objectives = [
  { value: 'engajamento', label: 'Engajamento' },
  { value: 'divulgacao', label: 'Divulgação' },
  { value: 'venda', label: 'Venda' },
  { value: 'informacao', label: 'Informação' },
  { value: 'outro', label: 'Outro' },
];

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement('textarea');
  temporaryInput.value = text;
  temporaryInput.style.position = 'fixed';
  temporaryInput.style.opacity = '0';
  document.body.appendChild(temporaryInput);
  temporaryInput.select();
  document.execCommand('copy');
  temporaryInput.remove();
}

export default function CaptionGeneratorPage() {
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('instagram');
  const [tone, setTone] = useState('descontraido');
  const [objective, setObjective] = useState('engajamento');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const { requireAuth } = useAuth();

  function updateDescription(event) {
    setDescription(event.target.value);
    setMessage('');
    setMessageType('');
    setIsCopied(false);
  }

  async function generateCaption(event, authenticated = false) {
    event?.preventDefault();
    if (!authenticated) {
      await requireAuth({ action: 'usar a ferramenta de IA', tool: 'gerador-de-legendas', context: { description, platform, tone, objective } }, () => generateCaption(event, true));
      return;
    }
    if (!description.trim()) {
      setMessage('Descreva o conteúdo antes de gerar sua legenda.');
      setMessageType('error');
      return;
    }

    setIsLoading(true);
    setMessage('');
    setMessageType('');
    setIsCopied(false);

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
        body: JSON.stringify({ tool: 'gerador-de-legendas', description, platform, tone, objective }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) throw new Error(data?.error || 'Não foi possível gerar a legenda agora.');
      if (!data || typeof data.output !== 'string' || !data.output.trim()) {
        throw new Error('A resposta recebida não contém uma legenda válida.');
      }

      setResult(data.output.trim());
      window.dispatchEvent(new Event('saturnools:ai-usage-updated'));
      window.localStorage.setItem('saturnools-ai-usage-updated', String(Date.now()));
      setMessage('Legenda gerada com sucesso. Você pode editar o resultado antes de copiar.');
      setMessageType('success');
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.' : error.message || 'Não foi possível gerar a legenda agora.');
      setMessageType('error');
    } finally {
      setIsLoading(false);
    }
  }

  async function copyResult() {
    if (!result.trim()) {
      setMessage('Gere uma legenda antes de copiar.');
      setMessageType('error');
      return;
    }

    try {
      await copyText(result);
      setIsCopied(true);
      setMessage('Legenda copiada para a área de transferência.');
      setMessageType('success');
      window.setTimeout(() => setIsCopied(false), 1800);
    } catch {
      setMessage('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.');
      setMessageType('error');
    }
  }

  function clearTool() {
    setDescription('');
    setResult('');
    setMessage('');
    setMessageType('');
    setIsCopied(false);
  }

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Voltar para ferramentas</Link>

        <header className={styles.header}>
          <div className={styles.titleIcon}><MessageCircle size={26} aria-hidden="true" /></div>
          <div>
            <p className={styles.eyebrow}>FERRAMENTA COM IA</p>
            <h1>Gerador de Legendas com IA</h1>
            <p>Crie legendas naturais e adequadas para cada conteúdo, plataforma e objetivo.</p>
          </div><FavoriteButton toolId="gerador-de-legendas" />
        </header>

        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="caption-config-title">
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>CONTEÚDO DA LEGENDA</p><h2 id="caption-config-title">Sobre o que é o conteúdo?</h2></div>
              <span>1</span>
            </div>

            <form onSubmit={generateCaption}>
              <label className={styles.field} htmlFor="caption-description">
                <span>Tema ou descrição</span>
                <textarea id="caption-description" value={description} onChange={updateDescription} placeholder="Ex.: Foto da equipe comemorando o lançamento de um novo produto sustentável." maxLength={1000} aria-describedby="description-help" />
              </label>
              <div className={styles.textareaMeta}><span id="description-help">Conte o que aparece, para quem é e o que deseja comunicar.</span><span>{description.length}/1000</span></div>

              <div className={styles.fields}>
                <label className={styles.field} htmlFor="caption-platform"><span>Plataforma</span><select id="caption-platform" value={platform} onChange={(event) => setPlatform(event.target.value)}>{platforms.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className={styles.field} htmlFor="caption-tone"><span>Tom da legenda</span><select id="caption-tone" value={tone} onChange={(event) => setTone(event.target.value)}>{tones.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className={styles.field} htmlFor="caption-objective"><span>Objetivo</span><select id="caption-objective" value={objective} onChange={(event) => setObjective(event.target.value)}>{objectives.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              </div>

              <button type="submit" className={styles.generateButton} disabled={isLoading}><Sparkles size={18} aria-hidden="true" /> {isLoading ? 'Gerando legenda...' : 'Gerar legenda'}</button>
            </form>

            <div className={styles.tip}><Lightbulb size={17} aria-hidden="true" /><p>Inclua detalhes do conteúdo para deixar a legenda mais autêntica e específica.</p></div>
          </section>

          <section className={styles.previewPanel} aria-labelledby="caption-result-title" aria-busy={isLoading}>
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>RESULTADO</p><h2 id="caption-result-title">Sua legenda pronta</h2></div><span className={result ? styles.ready : ''}>{isLoading ? 'Processando' : result ? 'Pronto' : 'Aguardando'}</span></div>
            <textarea className={`${styles.resultEditor} ${result ? styles.hasResult : ''}`} value={result} onChange={(event) => { setResult(event.target.value); setIsCopied(false); }} placeholder={isLoading ? 'A IA está escrevendo sua legenda...' : 'Sua legenda aparecerá aqui...'} aria-label="Legenda gerada" />
            <p className={styles.resultHint}>{result ? 'Edite o texto livremente e copie quando estiver pronto para publicar.' : 'O resultado ficará disponível nesta área depois da geração.'}</p>

            <div className={styles.resultActions}>
              {result && <SaveButton item={{ toolId: 'gerador-de-legendas', name: 'Legenda - Resultado', type: 'text', content: result, category: 'IA / Social' }} />}
              <button type="button" className={styles.copyButton} onClick={copyResult} disabled={!result.trim()}>{isCopied ? <Check size={17} aria-hidden="true" /> : <Clipboard size={17} aria-hidden="true" />} {isCopied ? 'Copiado!' : 'Copiar legenda'}</button>
              <button type="button" className={styles.secondaryButton} onClick={generateCaption} disabled={isLoading || !description.trim()}><RefreshCw size={17} aria-hidden="true" /> Gerar novamente</button>
              <button type="button" className={styles.clearButton} onClick={clearTool}><Eraser size={17} aria-hidden="true" /> Limpar</button>
            </div>

            {message && <p className={`${styles.message} ${messageType === 'success' ? styles.success : styles.error}`} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
          </section>
        </div>

        <p className={styles.privacyNote}><span aria-hidden="true">✦</span> Sua chave de API permanece protegida no servidor. A descrição é enviada apenas para gerar o resultado solicitado.</p>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
