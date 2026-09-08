'use client';

import { LoaderCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthProvider';
import { FavoritesError, addFavorite, hasFavorite, removeFavorite } from '../lib/favorites/service';
import styles from './FavoriteButton.module.css';

export default function FavoriteButton({ toolId }) {
  const [isFavorite, setIsFavorite] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const { requireAuth } = useAuth();

  useEffect(() => {
    let mounted = true;
    hasFavorite(toolId).then((value) => mounted && setIsFavorite(value)).catch((error) => {
      if (mounted && !(error instanceof FavoritesError && error.code === 'NOT_AUTHENTICATED')) setNotice(error.message);
    }).finally(() => mounted && setIsLoading(false));
    return () => { mounted = false; };
  }, [toolId]);

  async function toggleFavorite() {
    if (isBusy) return;
    setNotice(null);
    if (!isFavorite) {
      await requireAuth({ action: 'favoritar esta ferramenta', tool: toolId }, () => performToggle());
      return;
    }
    await performToggle();
  }

  async function performToggle() {
    setIsBusy(true);
    try {
      if (isFavorite) {
        await removeFavorite(toolId);
        setIsFavorite(false);
      } else {
        await addFavorite(toolId);
        setIsFavorite(true);
      }
    } catch (error) {
      if (error instanceof FavoritesError && error.code === 'NOT_AUTHENTICATED') setNotice('Não foi possível verificar sua autenticação.');
      else setNotice(error instanceof Error ? error.message : 'Não foi possível atualizar o favorito.');
    } finally {
      setIsBusy(false);
    }
  }

  return <>
    <button type="button" className={`${styles.button} ${isFavorite ? styles.active : ''}`} onClick={toggleFavorite} disabled={isLoading || isBusy} aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'} aria-pressed={isFavorite} title={isFavorite ? 'Remover dos favoritos' : 'Favoritar ferramenta'}>
      {isLoading || isBusy ? <LoaderCircle size={18} className={styles.spinner} aria-hidden="true" /> : <span aria-hidden="true">{isFavorite ? '★' : '☆'}</span>}
    </button>
    {notice && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setNotice(null)}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="favorite-notice-title">
        <button type="button" className={styles.close} onClick={() => setNotice(null)} aria-label="Fechar aviso"><X size={18} /></button>
        <p className={styles.eyebrow}>Sua coleção</p><h2 id="favorite-notice-title">Não foi possível favoritar</h2><p>{notice}</p>
      </section>
    </div>}
  </>;
}
