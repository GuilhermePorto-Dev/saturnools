'use client';

import { Check, LoaderCircle, Save, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthProvider';
import { getSavedItemStatus, saveItem } from '../lib/saved-items/service';
import styles from './SaveButton.module.css';

const objectIds = new WeakMap();
let nextObjectId = 1;
function getObjectId(value) {
  if (!value || typeof value !== 'object') return value;
  if (!objectIds.has(value)) objectIds.set(value, nextObjectId++);
  return objectIds.get(value);
}

export default function SaveButton({ item, disabled = false }) {
  const [status, setStatus] = useState('idle');
  const [notice, setNotice] = useState('');
  const [isNameOpen, setIsNameOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const { requireAuth } = useAuth();
  const itemKey = useMemo(() => JSON.stringify({ toolId: item?.toolId, type: item?.type, content: item?.content ?? null, fileName: item?.fileName ?? null, file: getObjectId(item?.file) }), [item]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setStatus('idle'); setNotice(''); setIsNameOpen(false); setItemName('');
      return getSavedItemStatus(JSON.parse(itemKey));
    }).then((saved) => { if (active && saved) setStatus('saved'); }).catch(() => undefined);
    return () => { active = false; };
  }, [itemKey]);

  async function startSave() {
    if (status === 'saving' || status === 'saved' || disabled) return;
    setItemName('');
    await requireAuth({ action: 'salvar este resultado', tool: item?.toolId }, () => setIsNameOpen(true));
  }

  async function handleSave() {
    const name = itemName.trim();
    if (!name || status === 'saving' || status === 'saved' || disabled) return;
    setIsNameOpen(false);
    setStatus('saving'); setNotice('');
    try { await saveItem({ ...item, name }); setStatus('saved'); }
    catch (error) { setStatus('error'); setNotice(error instanceof Error ? error.message : 'Não foi possível salvar este resultado.'); }
  }

  return <>
    <button type="button" className={`${styles.button} ${status === 'saved' ? styles.saved : ''}`} onClick={startSave} disabled={status === 'saving' || status === 'saved' || disabled}>
      {status === 'saving' ? <LoaderCircle size={17} className={styles.spin} /> : status === 'saved' ? <Check size={17} /> : <Save size={17} />}
      {status === 'saving' ? 'Salvando...' : status === 'saved' ? 'Salvo' : status === 'error' ? 'Erro' : 'Salvar'}
    </button>
    {isNameOpen && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setIsNameOpen(false)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="save-name-title"><button type="button" className={styles.close} onClick={() => setIsNameOpen(false)} aria-label="Fechar"><X size={18} /></button><p className={styles.eyebrow}>Sua biblioteca</p><h2 id="save-name-title">Nome do item</h2><p>Escolha um nome fácil de reconhecer nos seus Salvos.</p><label className={styles.nameField} htmlFor="saved-item-name"><span>Nome do arquivo</span><input id="saved-item-name" value={itemName} onChange={(event) => setItemName(event.target.value)} maxLength={120} autoFocus /></label><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setIsNameOpen(false)}>Cancelar</button><button type="button" className={styles.primary} onClick={handleSave} disabled={!itemName.trim()}>Salvar item</button></div></section></div>}
    {notice && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setNotice('')}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="save-notice-title"><button type="button" className={styles.close} onClick={() => setNotice('')} aria-label="Fechar aviso"><X size={18} /></button><p className={styles.eyebrow}>Sua biblioteca</p><h2 id="save-notice-title">{notice.includes('limite') ? 'Limite atingido' : 'Não foi possível salvar'}</h2><p>{notice}</p></section></div>}
  </>;
}
