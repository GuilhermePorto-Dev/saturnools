'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Clipboard, Eraser, Lightbulb, RefreshCw, Sparkles, WandSparkles } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import { useAuth } from '../../components/AuthProvider';
import { getSupabaseClient } from '../../lib/supabase/client';
import styles from './page.module.css';

const promptTypes = [
  { value: 'texto', label: 'Texto' },
  { value: 'imagem', label: 'Imagem' },
  { value: 'codigo', label: 'Código' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'geral', label: 'Geral' },
];

const detailLevels = [
  { value: 'basico', label: 'Básico' },
  { value: 'equilibrado', label: 'Equilibrado' },
  { value: 'detalhado', label: 'Detalhado' },
];

const languages = [
  { value: 'portugues', label: 'Português' },
  { value: 'ingles', label: 'Inglês' },
  { value: 'espanhol', label: 'Espanhol' },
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

export default function PromptGeneratorPage() {
  const [idea, setIdea] = useState('');
  const [type, setType] = useState('geral');
  const [detail, setDetail] = useState('equilibrado');
  const [language, setLanguage] = useState('portugues');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const { requireAuth } = useAuth();

  function updateIdea(event) {
    setIdea(event.target.value);
    setMessage('');
    setMessageType('');
    setIsCopied(false);
  }

  async function generatePrompt(event, authenticated = false) {
    event?.preventDefault();
    if (!authenticated) {
      await requireAuth({ action: 'usar a ferramenta de IA', tool: 'gerador-de-prompts', context: { idea, type, detail, language } }, () => generatePrompt(event, true));
      return;
    }
    if (!idea.trim()) {
      setMessage('Escreva uma ideia antes de gerar seu prompt.');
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
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({ tool: 'gerador-de-prompts', idea, type, detail, language }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Não foi possível gerar o prompt agora.');
      }
      if (!data || typeof data.output !== 'string' || !data.output.trim()) {
        throw new Error('A resposta recebida não contém um prompt válido.');
      }

      setResult(data.output.trim());
      window.dispatchEvent(new Event('saturnools:ai-usage-updated'));
      window.localStorage.setItem('saturnools-ai-usage-updated', String(Date.now()));
      setMessage('Prompt gerado com sucesso. Você pode editar o resultado antes de copiar.');
      setMessageType('success');
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.' : error.message || 'Não foi possível gerar o prompt agora.');
      setMessageType('error');
    } finally {
      setIsLoading(false);
    }
  }

  async function copyResult() {
    if (!result.trim()) {
      setMessage('Gere um prompt antes de copiar.');
      setMessageType('error');
      return;
    }

    try {
      await copyText(result);
      setIsCopied(true);
      setMessage('Prompt copiado para a área de transferência.');
      setMessageType('success');
      window.setTimeout(() => setIsCopied(false), 1800);
    } catch {
      setMessage('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.');
      setMessageType('error');
    }
  }

  function clearTool() {
    setIdea('');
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
          <div className={styles.titleIcon}><WandSparkles size={26} aria-hidden="true" /></div>
          <div>
            <p className={styles.eyebrow}>FERRAMENTA COM IA</p>
            <h1>Gerador de Prompts com IA</h1>
            <p>Transforme uma ideia simples em um prompt claro, completo e pronto para usar.</p>
          </div><FavoriteButton toolId="gerador-de-prompts" />
        </header>

        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="prompt-config-title">
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>COMECE SUA IDEIA</p><h2 id="prompt-config-title">O que você quer criar?</h2></div>
              <span>1</span>
            </div>

            <form onSubmit={generatePrompt}>
              <label className={styles.field} htmlFor="prompt-idea">
                <span>Sua ideia</span>
                <textarea id="prompt-idea" value={idea} onChange={updateIdea} placeholder="Ex.: Crie uma imagem de um carro esportivo preto em uma cidade futurista." maxLength={1000} aria-describedby="idea-help" />
              </label>
              <div className={styles.textareaMeta}><span id="idea-help">Descreva o resultado que você deseja alcançar.</span><span>{idea.length}/1000</span></div>

              <div className={styles.fields}>
                <label className={styles.field} htmlFor="prompt-type"><span>Tipo de prompt</span><select id="prompt-type" value={type} onChange={(event) => setType(event.target.value)}>{promptTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className={styles.field} htmlFor="prompt-detail"><span>Nível de detalhamento</span><select id="prompt-detail" value={detail} onChange={(event) => setDetail(event.target.value)}>{detailLevels.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className={styles.field} htmlFor="prompt-language"><span>Idioma do prompt</span><select id="prompt-language" value={language} onChange={(event) => setLanguage(event.target.value)}>{languages.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              </div>

              <button type="submit" className={styles.generateButton} disabled={isLoading}><Sparkles size={18} aria-hidden="true" /> {isLoading ? 'Gerando prompt...' : 'Gerar Prompt'}</button>
            </form>

            <div className={styles.tip}><Lightbulb size={17} aria-hidden="true" /><p>Quanto mais contexto você fornecer, mais útil e específico será o resultado.</p></div>
          </section>

          <section className={styles.previewPanel} aria-labelledby="prompt-result-title" aria-busy={isLoading}>
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>RESULTADO</p><h2 id="prompt-result-title">Seu prompt aprimorado</h2></div><span className={result ? styles.ready : ''}>{isLoading ? 'Processando' : result ? 'Pronto' : 'Aguardando'}</span></div>
            <textarea className={`${styles.resultEditor} ${result ? styles.hasResult : ''}`} value={result} onChange={(event) => { setResult(event.target.value); setIsCopied(false); }} placeholder={isLoading ? 'A IA está organizando sua ideia...' : 'Seu prompt aparecerá aqui...'} aria-label="Prompt gerado" />
            <p className={styles.resultHint}>{result ? 'Edite o texto livremente e use-o na ferramenta de IA de sua preferência.' : 'O resultado ficará disponível nesta área depois da geração.'}</p>

            <div className={styles.resultActions}>
              {result && <SaveButton item={{ toolId: 'gerador-de-prompts', name: 'Prompt - Resultado', type: 'text', content: result, category: 'IA' }} />}
              <button type="button" className={styles.copyButton} onClick={copyResult} disabled={!result.trim()}><>{isCopied ? <Check size={17} aria-hidden="true" /> : <Clipboard size={17} aria-hidden="true" />}</> {isCopied ? 'Copiado!' : 'Copiar prompt'}</button>
              <button type="button" className={styles.secondaryButton} onClick={generatePrompt} disabled={isLoading || !idea.trim()}><RefreshCw size={17} aria-hidden="true" /> Gerar novamente</button>
              <button type="button" className={styles.clearButton} onClick={clearTool}><Eraser size={17} aria-hidden="true" /> Limpar</button>
            </div>

            {message && <p className={`${styles.message} ${messageType === 'success' ? styles.success : styles.error}`} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
          </section>
        </div>

        <p className={styles.privacyNote}><span aria-hidden="true">✦</span> Sua chave de API permanece protegida no servidor. A ideia é enviada apenas para gerar o resultado solicitado.</p>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
