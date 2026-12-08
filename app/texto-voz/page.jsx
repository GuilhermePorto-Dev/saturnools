'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Headphones, LoaderCircle, Play, Sparkles, Volume2 } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import { useAuth } from '../../components/AuthProvider';
import { getSupabaseClient } from '../../lib/supabase/client';
import { FREE_TTS_CHARACTERS_LIMIT, getPlanLimits } from '../../lib/plan/limits';
import styles from './page.module.css';

const voices = [
  { value: 'alloy', label: 'Alloy', description: 'Equilibrada' },
  { value: 'ash', label: 'Ash', description: 'Natural' },
  { value: 'coral', label: 'Coral', description: 'Expressiva' },
  { value: 'echo', label: 'Echo', description: 'Grave' },
  { value: 'fable', label: 'Fable', description: 'Narrativa' },
  { value: 'nova', label: 'Nova', description: 'Clara' },
  { value: 'onyx', label: 'Onyx', description: 'Profunda' },
  { value: 'sage', label: 'Sage', description: 'Serena' },
  { value: 'shimmer', label: 'Shimmer', description: 'Suave' },
  { value: 'verse', label: 'Verse', description: 'Versátil' },
];
const speechSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export default function TextToSpeechPage() {
  const [text, setText] = useState('');
  const [voice, setVoice] = useState('alloy');
  const [speed, setSpeed] = useState(1);
  const [audioUrl, setAudioUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [maxTextLength, setMaxTextLength] = useState(FREE_TTS_CHARACTERS_LIMIT);
  const audioUrlRef = useRef('');
  const { requireAuth } = useAuth();

  useEffect(() => {
    let active = true;
    async function loadLimit() {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (data.session?.user && active) setMaxTextLength((await getPlanLimits(supabase)).ttsCharactersLimit);
    }
    void loadLimit();
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
  }, []);

  function clearAudio() {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = '';
    setAudioUrl('');
  }

  function updateText(event) {
    setText(event.target.value);
    setMessage('');
    setMessageType('');
    clearAudio();
  }

  async function generateAudio(event, authenticated = false) {
    event?.preventDefault();
    if (!authenticated) {
      await requireAuth({ action: 'usar a ferramenta de IA', tool: 'texto-voz', context: { text, voice, speed } }, () => generateAudio(event, true));
      return;
    }
    if (!text.trim()) {
      setMessage('Digite ou cole um texto antes de gerar o áudio.');
      setMessageType('error');
      return;
    }

    setIsLoading(true);
    setMessage('');
    setMessageType('');
    clearAudio();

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
        body: JSON.stringify({ type: 'speech', input: text.trim(), voice, speed }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Não foi possível gerar o áudio agora.');
      }

      const blob = await response.blob();
      if (!blob.size) throw new Error('O áudio gerado está vazio. Tente novamente.');
      const nextUrl = URL.createObjectURL(blob);
      audioUrlRef.current = nextUrl;
      setAudioUrl(nextUrl);
      window.dispatchEvent(new Event('saturnools:ai-usage-updated'));
      window.localStorage.setItem('saturnools-ai-usage-updated', String(Date.now()));
      setMessage('Áudio gerado com sucesso.');
      setMessageType('success');
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.' : error.message || 'Não foi possível gerar o áudio agora.');
      setMessageType('error');
    } finally {
      setIsLoading(false);
    }
  }

  function downloadAudio() {
    if (!audioUrl) return;
    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = 'saturnools-texto-voz.mp3';
    link.click();
  }

  return (
    <main className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Voltar para ferramentas</Link>
        <header className={styles.header}>
          <div className={styles.titleIcon}><Headphones size={26} aria-hidden="true" /></div>
          <div><p className={styles.eyebrow}>FERRAMENTA COM IA</p><h1>Texto para Voz com IA</h1><p>Transforme suas palavras em um áudio natural, pronto para ouvir e baixar.</p></div><FavoriteButton toolId="texto-voz" />
        </header>

        <div className={styles.workspace}>
          <form className={styles.panel} onSubmit={generateAudio}>
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>SEU TEXTO</p><h2>O que você quer ouvir?</h2></div><span>1</span></div>
            <label className={styles.field} htmlFor="speech-text"><span>Digite ou cole seu texto</span><textarea id="speech-text" value={text} onChange={updateText} maxLength={maxTextLength} placeholder="Ex.: Bem-vindo ao Saturnools. Pequenas ferramentas, grandes possibilidades." aria-describedby="speech-text-help" /></label>
            <div className={styles.textareaMeta}><span id="speech-text-help">Textos de até {maxTextLength.toLocaleString('pt-BR')} caracteres.</span><span>{text.length}/{maxTextLength}</span></div>

            <div className={styles.divider} />
            <div className={styles.panelHeading}><div><p className={styles.eyebrow}>PERSONALIZE</p><h2>Escolha uma voz</h2></div><span>2</span></div>
            <div className={styles.voiceGrid} role="radiogroup" aria-label="Voz do áudio">
              {voices.map((item) => <label key={item.value} className={`${styles.voiceOption} ${voice === item.value ? styles.selectedVoice : ''}`}><input type="radio" name="voice" value={item.value} checked={voice === item.value} onChange={(event) => { setVoice(event.target.value); clearAudio(); }} /><span className={styles.voiceIcon}><Volume2 size={16} aria-hidden="true" /></span><span><strong>{item.label}</strong><small>{item.description}</small></span></label>)}
            </div>
            <label className={styles.speedField} htmlFor="speech-speed"><span>Velocidade da fala</span><select id="speech-speed" value={speed} onChange={(event) => { setSpeed(Number(event.target.value)); clearAudio(); }}><>{speechSpeeds.map((option) => <option key={option} value={option}>{option}x</option>)}</></select></label>
            <button className={styles.generateButton} type="submit" disabled={isLoading}>{isLoading ? <><LoaderCircle size={18} className={styles.spin} aria-hidden="true" /> Gerando áudio...</> : <><Sparkles size={18} aria-hidden="true" /> Gerar áudio</>}</button>
          </form>

          <section className={styles.previewPanel} aria-labelledby="audio-result-title" aria-busy={isLoading}>
            <div className={styles.previewHeading}><div><p className={styles.eyebrow}>RESULTADO</p><h2 id="audio-result-title">Seu áudio</h2></div><span className={audioUrl ? styles.ready : ''}>{isLoading ? 'Processando' : audioUrl ? 'Pronto' : 'Aguardando'}</span></div>
            <div className={`${styles.audioPreview} ${audioUrl ? styles.hasAudio : ''}`}>
              {isLoading ? <><LoaderCircle size={42} className={styles.loadingIcon} aria-hidden="true" /><p>Gerando uma voz natural para o seu texto...</p></> : audioUrl ? <><div className={styles.audioBadge}><Play size={22} fill="currentColor" aria-hidden="true" /></div><p>Seu áudio está pronto</p><small>Voz {voices.find((item) => item.value === voice)?.label}</small><audio className={styles.audioPlayer} controls src={audioUrl} aria-label="Áudio gerado" /></> : <><Headphones size={42} aria-hidden="true" /><p>O áudio aparecerá aqui</p><small>Digite um texto e escolha uma voz para começar.</small></>}
            </div>
            {audioUrl && <button type="button" className={styles.downloadButton} onClick={downloadAudio}><Download size={18} aria-hidden="true" /> Baixar áudio MP3</button>}
            {audioUrl && <SaveButton item={{ toolId: 'texto-voz', name: 'Áudio - Texto para voz', type: 'audio', file: audioUrl, fileName: 'texto-voz.mp3', metadata: { voice }, category: 'IA / Áudio' }} />}
            {message && <p className={`${styles.message} ${messageType === 'success' ? styles.success : styles.error}`} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
            <p className={styles.previewNote}><span aria-hidden="true">✦</span> O áudio é gerado com segurança no servidor e fica disponível apenas nesta página.</p>
          </section>
        </div>
        <p className={styles.privacyNote}>Cada geração usa uma cota diária da ferramenta de IA.</p>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
