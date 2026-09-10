'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Clipboard, Code2, Eraser, FileCheck2, Minimize2, Sparkles } from 'lucide-react';
import Navbar from '../../components/Navbar';
import FavoriteButton from '../../components/FavoriteButton';
import SaveButton from '../../components/SaveButton';
import styles from './page.module.css';

const exampleJson = '{\n  "nome": "Guilherme",\n  "idade": 20\n}';
const INVALID_JSON = Symbol('invalid-json');

function getErrorMessage(error) {
  const detail = error instanceof SyntaxError ? error.message.replace(/^JSON\.parse:\s*/i, '') : '';
  const positionMatch = detail.match(/position (\d+)/i);

  if (!positionMatch) {
    return detail ? `JSON inválido: ${detail}` : 'JSON inválido. Verifique a sintaxe e tente novamente.';
  }

  const position = Number(positionMatch[1]);
  return `JSON inválido na posição ${position}. Verifique aspas, vírgulas e chaves próximas desse ponto.`;
}

export default function JsonFormatterPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indentation, setIndentation] = useState('2');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  function parseInput() {
    if (!input.trim()) {
      setMessage('Cole ou digite um JSON para começar.');
      setMessageType('error');
      setOutput('');
      return null;
    }

    try {
      return JSON.parse(input);
    } catch (error) {
      setMessage(getErrorMessage(error));
      setMessageType('error');
      return INVALID_JSON;
    }
  }

  function formatJson() {
    const parsed = parseInput();
    if (parsed === INVALID_JSON) return;
    setOutput(JSON.stringify(parsed, null, Number(indentation)));
    setMessage('JSON válido e formatado com sucesso.');
    setMessageType('success');
    setIsCopied(false);
  }

  function minifyJson() {
    const parsed = parseInput();
    if (parsed === INVALID_JSON) return;
    setOutput(JSON.stringify(parsed));
    setMessage('JSON válido e minificado com sucesso.');
    setMessageType('success');
    setIsCopied(false);
  }

  function validateJson() {
    const parsed = parseInput();
    if (parsed === INVALID_JSON) return;
    setMessage(`JSON válido: ${Array.isArray(parsed) ? 'array' : typeof parsed === 'object' && parsed !== null ? 'objeto' : typeof parsed}.`);
    setMessageType('success');
  }

  async function copyOutput() {
    if (!output) {
      setMessage('Gere um resultado antes de copiar.');
      setMessageType('error');
      return;
    }

    try {
      await navigator.clipboard.writeText(output);
      setIsCopied(true);
      setMessage('Resultado copiado para a área de transferência.');
      setMessageType('success');
      window.setTimeout(() => setIsCopied(false), 1800);
    } catch {
      setMessage('Não foi possível copiar automaticamente. Selecione o resultado e copie manualmente.');
      setMessageType('error');
    }
  }

  function clearTool() {
    setInput('');
    setOutput('');
    setMessage('');
    setMessageType('');
    setIsCopied(false);
  }

  function updateInput(event) {
    setInput(event.target.value);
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
          <div className={styles.titleIcon}><Code2 size={26} aria-hidden="true" /></div>
          <div>
            <p className={styles.eyebrow}>FERRAMENTA GRATUITA</p>
            <h1>JSON Formatter Online</h1>
            <p>Formate, valide e organize seus códigos JSON com rapidez e privacidade.</p>
          </div><FavoriteButton toolId="json-formatter" />
        </header>

        <section className={styles.toolCard} aria-labelledby="editor-title">
          <div className={styles.cardHeader}>
            <div>
              <p className={styles.eyebrow}>EDITOR JSON</p>
              <h2 id="editor-title">Trabalhe no seu JSON</h2>
            </div>
            <span className={styles.localBadge}><span aria-hidden="true">●</span> 100% local</span>
          </div>

          <div className={styles.editorGrid}>
            <div className={styles.editorColumn}>
              <div className={styles.editorLabel}><label htmlFor="json-input">Entrada</label><span>JSON original</span></div>
              <textarea id="json-input" className={styles.editor} value={input} onChange={updateInput} placeholder={exampleJson} spellCheck="false" aria-describedby="input-help" />
              <p id="input-help" className={styles.helper}>Cole ou digite o JSON que deseja organizar.</p>
            </div>
            <div className={styles.editorColumn}>
              <div className={styles.editorLabel}><label htmlFor="json-output">Resultado</label><span>{output ? 'Pronto para copiar' : 'Aguardando ação'}</span></div>
              <textarea id="json-output" className={`${styles.editor} ${styles.output}`} value={output} readOnly placeholder="O resultado aparecerá aqui..." spellCheck="false" aria-label="Resultado do JSON" />
              <p className={styles.helper}>O resultado é atualizado quando você formata ou minifica.</p>
            </div>
          </div>

            <div className={styles.controls}>
              {output && <SaveButton item={{ toolId: 'json-formatter', name: 'JSON - Resultado formatado', type: 'text', content: output, category: 'Desenvolvimento' }} />}
            <label className={styles.indentField} htmlFor="indentation"><span>Indentação</span><select id="indentation" value={indentation} onChange={(event) => setIndentation(event.target.value)}><option value="2">2 espaços</option><option value="4">4 espaços</option></select></label>
            <div className={styles.actionGroup}>
              <button type="button" className={styles.primaryButton} onClick={formatJson}><Sparkles size={17} aria-hidden="true" /> Formatar</button>
              <button type="button" className={styles.secondaryButton} onClick={minifyJson}><Minimize2 size={17} aria-hidden="true" /> Minificar</button>
              <button type="button" className={styles.secondaryButton} onClick={validateJson}><FileCheck2 size={17} aria-hidden="true" /> Validar</button>
              <button type="button" className={styles.secondaryButton} onClick={copyOutput}>{isCopied ? <Check size={17} aria-hidden="true" /> : <Clipboard size={17} aria-hidden="true" />} {isCopied ? 'Copiado!' : 'Copiar'}</button>
              <button type="button" className={styles.clearButton} onClick={clearTool}><Eraser size={17} aria-hidden="true" /> Limpar</button>
            </div>
          </div>

          {message && <p className={`${styles.message} ${messageType === 'success' ? styles.success : styles.error}`} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
        </section>

        <p className={styles.privacyNote}><span aria-hidden="true">✦</span> Seu código nunca sai do dispositivo. Nenhum dado é enviado para servidores.</p>
      </div>
      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
